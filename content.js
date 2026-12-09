// TransMaster Content Script

// Guard against duplicate injection
// After extension reload/update, the old _transmasterLoaded flag persists on
// the window object but the old script context is dead (chrome.runtime disconnected).
// We must detect this and allow re-initialization.
(function () {
    let shouldInit = false;
    if (!window._transmasterLoaded) {
        shouldInit = true;
    } else {
        // Check if existing context is still alive
        try {
            // If extension was reloaded, chrome.runtime.id becomes undefined
            if (!chrome.runtime?.id) {
                shouldInit = true;
            }
        } catch (e) {
            shouldInit = true;
        }
    }
    if (!shouldInit) {
        console.log('TransMaster already loaded, skipping re-init');
        return;
    }
    window._transmasterLoaded = true;

    // Cache settings for faster access
    let _settingsCache = { enabled: true, targetLang: 'zh-CN' };
    let _settingsCacheTime = 0;
    function getCachedSettings(callback) {
        const now = Date.now();
        if (now - _settingsCacheTime < 3000) {
            callback(_settingsCache);
            return;
        }
        chrome.storage.sync.get(['enabled', 'targetLang'], (result) => {
            _settingsCache = { enabled: result.enabled !== false, targetLang: result.targetLang || 'zh-CN' };
            _settingsCacheTime = now;
            callback(_settingsCache);
        });
    }

    document.addEventListener('mouseup', (e) => {
        const tooltip = document.getElementById('transmaster-tooltip');
        if (tooltip && tooltip.contains(e.target)) return;

        const selection = window.getSelection().toString().trim();
        if (selection && selection.length > 0) {
            setTimeout(() => {
                const currentSelection = window.getSelection().toString().trim();
                if (currentSelection === selection) {
                    getCachedSettings((settings) => {
                        if (settings.enabled) {
                            showTranslator(selection, e.pageX, e.pageY, settings.targetLang);
                        }
                    });
                }
            }, 50);
        }
    });

    function showTranslator(text, x, y, targetLang) {
        let tooltip = document.getElementById('transmaster-tooltip');
        if (!tooltip) {
            tooltip = document.createElement('div');
            tooltip.id = 'transmaster-tooltip';
            document.body.appendChild(tooltip);
        }

        // Boundary detection to prevent overflow
        const maxLeft = Math.max(0, Math.min(x, window.innerWidth + window.scrollX - 480));
        const maxTop = Math.max(0, Math.min(y + 10, window.innerHeight + window.scrollY - 200));
        tooltip.style.left = `${maxLeft}px`;
        tooltip.style.top = `${maxTop}px`;
        tooltip.style.display = 'block';
        tooltip.innerHTML = '<div class="tm-loading">翻译中...</div>';

        // Send plain text directly via quick translate path
        let responded = false;
        const timeout = setTimeout(() => {
            if (!responded) {
                responded = true;
                tooltip.innerHTML = '';
                const errHeader = document.createElement('div');
                errHeader.className = 'tm-header';
                errHeader.textContent = '超时';
                const errBody = document.createElement('div');
                errBody.className = 'tm-translated';
                errBody.textContent = '翻译请求超时，请检查网络和 API Key 设置';
                tooltip.append(errHeader, errBody);
            }
        }, 8000);

        chrome.runtime.sendMessage({
            action: 'translate-quick',
            text: text,
            targetLang: targetLang
        }, (response) => {
            if (responded) return;
            responded = true;
            clearTimeout(timeout);

            if (chrome.runtime.lastError) {
                tooltip.innerHTML = '';
                const errHeader = document.createElement('div');
                errHeader.className = 'tm-header';
                errHeader.textContent = '错误';
                const errBody = document.createElement('div');
                errBody.className = 'tm-translated';
                errBody.textContent = chrome.runtime.lastError.message;
                tooltip.append(errHeader, errBody);
                return;
            }

            if (response && response.translatedText) {
                tooltip.innerHTML = '';
                const translatedDiv = document.createElement('div');
                translatedDiv.className = 'tm-translated';
                translatedDiv.textContent = response.translatedText;
                tooltip.append(translatedDiv);
            } else {
                tooltip.innerHTML = '';
                const errHeader = document.createElement('div');
                errHeader.className = 'tm-header';
                errHeader.textContent = '出错';
                const errBody = document.createElement('div');
                errBody.className = 'tm-translated';
                errBody.textContent = response ? response.error : '无法连接到翻译服务';
                tooltip.append(errHeader, errBody);
            }
        });
    }

    document.addEventListener('mousedown', (e) => {
        const tooltip = document.getElementById('transmaster-tooltip');
        if (tooltip && !tooltip.contains(e.target)) {
            tooltip.style.display = 'none';
        }
    });

    // 全文翻译逻辑

    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.action === 'translation-retrying') session?.retrying(request.deadline);
        if (request.action === 'ping') {
            sendResponse({ pong: true });
            return;
        }
        if (request.action === 'translate-page') {
            console.log('Action: translate-page received');
            sendResponse({ received: true });
            translatePage(request.targetLang);
        }
    });


    let session;
    const originals = new WeakMap();
    const excluded = 'script,style,textarea,pre,code,kbd,var,samp,svg,noscript,[translate="no"],[hidden],#tm-page-progress,#transmaster-tooltip';
    function translatePage(lang) {
        session?.stop();
        const panel = createProgressIndicator();
        const label = document.createElement('span');
        const retry = document.createElement('button');
        retry.textContent = '重试失败段落';
        panel.append(label, retry);
        const pending = new Set();
        const failures = new Set();
        const deadlines = new Set();
        let busy = false, written = 0, hide;
        const current = session = {
            stop() { observer.disconnect(); clearTimeout(hide); panel.remove(); },
            retrying(id) { if (deadlines.has(id)) label.textContent = '翻译服务正在重试…'; }
        };
        const selector = 'p,li,h1,h2,h3,h4,h5,h6,button,td,th,label,div,article,section,body';
        function walk(root, visit) {
            const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
            let node = root.nodeType === 3 ? root : walker.nextNode();
            while (node) {
                const el = node.parentElement;
                if (el && !el.closest(excluded) && !el.isContentEditable && /\p{L}/u.test(node.data) && el.getClientRects().length)
                    visit(node, el.closest(selector) || el);
                node = walker.nextNode();
            }
        }
        function collect(root) {
            walk(root, (node, block) => {
                const old = originals.get(node);
                if (old?.lang !== lang || old.output !== node.data) pending.add(block);
            });
        }
        function snapshot(block) {
            const parts = [];
            walk(block, (node, owner) => {
                if (owner !== block) return;
                const old = originals.get(node);
                parts.push({node, value:node.data, source:old?.output === node.data ? old.source : node.data});
            });
            return parts;
        }
        async function translate(batch) {
            const rows = batch.map(snapshot);
            const deadline = Date.now()+65000;
            deadlines.add(deadline);
            let timer;
            try {
                const request = chrome.runtime.sendMessage({action:'translate', targetLang:lang, deadline,
                    text:JSON.stringify(rows.map(parts => parts.map(p => p.source)))});
                const timeout = new Promise((_,reject) => {
                    timer=setTimeout(() => reject(new Error('翻译超时')), deadline-Date.now()+1000);
                });
                const response = await Promise.race([request,timeout]);
                if (current !== session) return;
                if (response?.error) throw new Error(response.error);
                const result = JSON.parse(response.translatedText);
                if (!Array.isArray(result) || result.length !== rows.length) throw new Error('段落数量不匹配');
                rows.forEach((parts,i) => {
                    const block=batch[i], values=result[i];
                    if (!block.isConnected || !parts.length) return;
                    const latest=snapshot(block);
                    if (latest.length !== parts.length || latest.some((p,j)=>p.node !== parts[j].node || p.value !== parts[j].value)) {
                        collect(block);
                        return;
                    }
                    if (!Array.isArray(values) || values.length !== parts.length || !values.every(v=>typeof v==='string' && v.trim())) {
                        failures.add(block);
                        return;
                    }
                    parts.forEach(({node,source},j)=>{
                        const output=source.match(/^\s*/)[0]+values[j].trim()+source.match(/\s*$/)[0];
                        originals.set(node,{source,output,lang});
                        if (node.data !== output) node.data=output;
                    });
                    failures.delete(block);
                    written++;
                });
            } catch(error) {
                console.warn('整页翻译失败',error.message);
                batch.filter(block=>block.isConnected).forEach(block=>failures.add(block));
            } finally { clearTimeout(timer); deadlines.delete(deadline); }
        }
        async function run() {
            if (busy || session !== current) return;
            busy=true;
            clearTimeout(hide);
            panel.style.display='flex';
            retry.hidden=true;
            while (pending.size && current===session) {
                label.textContent='正在翻译 · 已写入 '+written+' 段';
                const next=Array.from(pending).slice(0,20);
                next.forEach(block=>pending.delete(block));
                await Promise.all([next.slice(0,10),next.slice(10)].filter(b=>b.length).map(translate));
            }
            busy=false;
            label.textContent='已写入 '+written+' 段'+(failures.size?' · '+failures.size+' 段失败':'');
            retry.hidden=!failures.size;
            if (!failures.size) hide=setTimeout(()=>panel.style.display='none',3000);
        }
        retry.onclick=()=>{
            for (const block of failures) if (block.isConnected) pending.add(block);
            failures.clear();
            run();
        };
        const observer=new MutationObserver(records=>{
            for (const record of records) {
                if (panel.contains(record.target)) continue;
                if (record.type==='characterData') collect(record.target);
                else for (const node of record.addedNodes) collect(node);
            }
            if (pending.size) run();
        });
        observer.observe(document.body,{subtree:true,childList:true,characterData:true});
        collect(document.body);
        for (const block of Array.from(pending)) {
            const rect=block.getBoundingClientRect();
            if (rect.bottom<=0 || rect.top>=innerHeight) {pending.delete(block); pending.add(block);}
        }
        run();
    }
    function createProgressIndicator() {
        let div = document.getElementById('tm-page-progress');
        if (div) div.remove();
        div = document.createElement('div');
        div.id = 'tm-page-progress';
        div.style.cssText = 'position:fixed;bottom:20px;right:20px;background:#0f172a;color:white;padding:12px 20px;border-radius:8px;z-index:99999;box-shadow:0 10px 25px -5px rgba(0,0,0,0.3);font-family:sans-serif;font-size:14px;border:1px solid #334155;display:flex;align-items:center;gap:10px;';
        document.body.appendChild(div);
        return div;
    }

})();
