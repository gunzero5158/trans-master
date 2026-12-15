const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function worker(fetch, provider = 'openai') {
    const local = {provider, profiles:{[provider]:{model:'fixture',key:'test'}}};
    let receive;
    const chrome = {
        storage: {
            local: {
                get:async () => structuredClone(local),
                set:async data => Object.assign(local, data),
                remove:async key => delete local[key]
            },
            sync:{get:async () => ({geminiKey:'legacy'})}
        },
        tabs:{sendMessage:async () => {}},
        commands:{onCommand:{addListener() {}}},
        contextMenus:{onClicked:{addListener() {}}},
        runtime:{
            onInstalled:{addListener() {}},
            onMessage:{addListener(listener) { receive = listener; }}
        }
    };
    const context = vm.createContext({
        chrome, fetch, crypto, TextEncoder, AbortSignal, AbortController, URLSearchParams,
        setTimeout, console,
        importScripts(...paths) {
            for (const path of paths) vm.runInContext(fs.readFileSync(path,'utf8'),context);
        }
    });
    context.importScripts('background.js');
    let id = 0;
    function send(overrides = {}, documentId = 'a') {
        const message = {action:'translate-quick', text:'Hello', targetLang:'zh-CN',
            deadline:Date.now()+15000, id:++id, ...overrides};
        return new Promise(resolve => receive(message, {documentId,tab:{id:1}}, resolve));
    }
    return {send,local,context};
}

const responses = {
    gemini:['/models/fixture:generateContent',{candidates:[{content:{parts:[{text:'你好'}]}}]}],
    claude:['/messages',{content:[{type:'text',text:'你好'}]}],
    openai:['/responses',{output:[{content:[{type:'output_text',text:'你好'}]}]}],
    deepseek:['/chat/completions',{choices:[{message:{content:'你好'}}]}],
    glm:['/chat/completions',{choices:[{message:{content:'你好'}}]}]
};
for (const [provider,[path,data]] of Object.entries(responses)) {
    test(provider + ' routes selection through its adapter',async () => {
        const {send} = worker(async (url,init) => {
            assert.ok(url.endsWith(path));
            assert.ok(init.body.includes('Hello'));
            assert.ok(init.body.includes('zh-CN'));
            return Response.json(data);
        },provider);
        assert.equal((await send()).translatedText,'你好');
    });
}

test('missing provider profile never borrows a Gemini key',async () => {
    const {send,local} = worker(() => assert.fail('unexpected request'));
    local.profiles = {};
    assert.match((await send()).error,/配置/);
});

test('cache respects document, opt-in, language, model and clear',async () => {
    let count = 0;
    const {send,local} = worker(async () => {
        count++;
        return Response.json(responses.openai[1]);
    });
    await send();
    await send();
    assert.equal(count,1);
    assert.equal(local.translationCache,undefined);
    local.persistTranslations = true;
    await send({},'b');
    await send({},'c');
    assert.equal(count,2);
    await send({targetLang:'fr'});
    local.profiles.openai.model = 'different';
    await send();
    assert.equal(count,4);
    await send({action:'clear-translations'});
    await send();
    assert.equal(count,5);
});

test('truncated output and missing rows request splitting and never enter cache',async () => {
    const results = [{status:'incomplete'}, {output:[{content:[{type:'output_text',text:'[]'}]}]}];
    const {send} = worker(async () => Response.json(results.shift()));
    for (let i=0;i<2;i++) {
        const result = await send({action:'translate',text:'[["one"],["two"]]'});
        assert.equal(result.split,true);
    }
    assert.equal(results.length,0);
});

test('quick translation retries transient errors once',async () => {
    let calls = 0;
    const {send} = worker(async () => ++calls === 1
        ? new Response('busy',{status:503}) : Response.json(responses.openai[1]));
    assert.equal((await send()).translatedText,'你好');
    assert.equal(calls,2);
});

test('cancelling a request aborts the provider fetch',async () => {
    let ready;
    const started = new Promise(resolve => { ready = resolve; });
    const {send} = worker(async (url,{signal}) => new Promise((resolve,reject) => {
        signal.addEventListener('abort',()=>reject(new Error('cancelled')));
        ready();
    }));
    const pending = send({id:'old'});
    await started;
    send({action:'cancel-translation',id:'old'});
    assert.equal((await pending).error,'cancelled');
});
