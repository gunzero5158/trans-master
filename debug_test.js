// Run with Playwright and an extension-capable Chromium browser.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function checkExtension(context) {
    const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
    assert.equal(await worker.evaluate(() => chrome.runtime.getManifest().version), require('./manifest.json').version);
    await worker.evaluate(async () => {
        await chrome.storage.local.set({
            provider:'openai', profiles:{openai:{key:'fixture', model:'gpt-test'}}
        });
        self.calls = [];
        self.fetch = async (url, init) => {
            let {input} = JSON.parse(init.body);
            self.calls.push(input);
            if (input === 'first') await new Promise(resolve => setTimeout(resolve, 600));
            if (input.startsWith('[')) {
                const rows = JSON.parse(input);
                // Force multi-row batches to split, then respond to each part.
                input = JSON.stringify(rows.length > 1 ? [] : rows.map(row => row.map(value => '译' + value)));
            } else {
                input = '译' + input;
            }
            return Response.json({output:[{content:[{type:'output_text', text:input}]}]});
        };
    });

    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const long = 'Long sentence. '.repeat(420);
    await page.route('https://fixture.invalid/**', route => route.fulfill({
        contentType:'text/html',
        body:`<!doctype html><html lang="ja"><meta charset="utf-8">
            <p id="a">first</p><p id="b">second</p><p>second</p>
            <p id="domain">www.4gamer.net</p><p id="url">https://docs.example.co.jp/a?q=1#top</p>
            <p id="mixed">Visit example.com for details</p>
            <p id="c">设置</p><p>這是繁體中文</p><p>AI 翻译</p><p id="long">${long}</p></html>`
    }));
    await page.goto('https://fixture.invalid/');
    const select = id => page.evaluate(id => {
        const el = document.getElementById(id);
        window.getSelection().selectAllChildren(el);
        el.dispatchEvent(new MouseEvent('mouseup',{bubbles:true, button:2}));
    }, id);
    for (const id of ['domain','url']) {
        await select(id);
        await page.waitForTimeout(150);
        assert.equal(await page.locator('#transmaster-tooltip').count(),0);
    }
    await select('a');
    await page.waitForTimeout(200);
    await select('b');
    await page.waitForTimeout(800);
    assert.equal(await page.locator('#transmaster-tooltip').textContent(),'译second');
    await select('c');
    await page.waitForTimeout(160);
    assert.deepEqual(await worker.evaluate(() => self.calls),['first','second']);
    await select('mixed');
    await page.waitForFunction(() => document.querySelector('#transmaster-tooltip').textContent === '译Visit example.com 译for details');

    const start = () => worker.evaluate(async () => {
        const tab = (await chrome.tabs.query({})).find(tab => tab.url.includes('fixture.invalid'));
        await chrome.tabs.sendMessage(tab.id,{action:'translate-page',targetLang:'zh-CN'});
    });
    await start();
    await page.waitForFunction(() => document.querySelector('#a').textContent === '译first');
    const calls = await worker.evaluate(() => self.calls.slice(2));
    assert(!calls.some(text => /设置|翻译|繁體/.test(text)));
    assert(!calls.some(text => /4gamer|example\./.test(text)));
    assert.equal(await page.locator('#mixed').textContent(),'译Visit example.com 译for details');
    assert(calls.every(text => text.length < 2700));
    assert.equal((await page.locator('#long').textContent()).replaceAll('译',''),long);
    await page.getByText('恢复原文',{exact:true}).click();
    assert.equal(await page.locator('#a').textContent(),'first');

    await worker.evaluate(() => chrome.storage.local.set({dynamicTranslation:true}));
    await start();
    await page.waitForFunction(() => document.querySelector('#a').textContent === '译first');
    await page.evaluate(() => document.querySelector('#a').textContent = 'new text');
    await page.waitForFunction(() => document.querySelector('#a').textContent === '译new text');
    await page.evaluate(() => document.querySelector('#a').textContent = 'store.example.net');
    await page.waitForTimeout(700);
    assert.equal(await page.locator('#a').textContent(),'store.example.net');
    assert(!await worker.evaluate(() => self.calls.some(input => input.includes('store.example.net'))));
    await page.getByText('停止',{exact:true}).click();
    await page.evaluate(() => document.querySelector('#a').textContent = 'another');
    await page.waitForTimeout(750);
    assert.equal(await page.locator('#a').textContent(),'another');

    await worker.evaluate(() => chrome.storage.local.set({dynamicTranslation:false}));
    await page.evaluate(() => {
        document.body.innerHTML = '<div id="article">配信を開始した。<a href="#game">ゲーム</a><br><br>' +
            '<span id="changing">変更される行</span><br>衣装を追加した。<strong>特典</strong></div>';
    });
    await worker.evaluate(() => {
        const previous = self.fetch;
        self.fetch = async (...args) => {
            await new Promise(resolve => setTimeout(resolve, 150));
            return previous(...args);
        };
    });
    await start();
    await page.waitForFunction(() => document.querySelector('#tm-page-progress').textContent.includes('正在翻译'));
    await page.locator('#changing').evaluate(el => el.textContent = '更新された行');
    await page.waitForFunction(() => document.querySelector('#article').textContent.startsWith('译配信'));
    assert.equal(await page.locator('#changing').textContent(),'更新された行');
    assert.equal(await page.locator('#article strong').textContent(),'译特典');
    assert.equal(await page.locator('#article a').getAttribute('href'),'#game');
    const summary = page.locator('#tm-page-progress .tm-summary');
    await summary.waitFor();
    assert.equal(await page.locator('#tm-page-progress').innerText(),'1 处未完成');
    await summary.click();
    await page.getByText('收起',{exact:true}).click();
    await summary.click();
    await page.getByText('重试失败段落',{exact:true}).click();
    await page.waitForFunction(() => document.querySelector('#changing').textContent === '译更新された行');
    await page.getByText('恢复原文',{exact:true}).click();
    assert.equal(await page.locator('#article strong').textContent(),'特典');

    const options = await context.newPage();
    await options.route('https://api.openai.com/**', route => route.fulfill({
        json:{output:[{content:[{type:'output_text',text:'你好'}]}]}
    }));
    await options.goto(worker.url().replace('background.js','options.html'));
    await options.waitForFunction(() => document.querySelector('#model').value === 'gpt-test');
    await options.click('#testModel');
    await options.waitForFunction(() => document.querySelector('#modelStatus').textContent.includes('你好'));
    await options.fill('#pageLimit','1');
    await options.click('#save');
    await options.waitForFunction(() => document.querySelector('#status').textContent.includes('已保存'));
    assert.equal(await worker.evaluate(async () => (await chrome.storage.local.get('pageLimit')).pageLimit),1);
    await page.reload();
    await start();
    await page.getByText(/已达本次翻译上限/).waitFor();
    console.log('Extension browser checks passed with simulated provider responses.');
}

async function main() {
    const context = await chromium.launchPersistentContext('',{
        executablePath:process.env.TEST_BROWSER,
        headless:true,
        args:['--disable-extensions-except=' + __dirname,'--load-extension=' + __dirname,'--headless=new']
    });
    try {
        await checkExtension(context);
    } finally {
        await context.close();
    }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
