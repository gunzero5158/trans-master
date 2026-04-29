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
    const INVALID_TAGS = new Set(['script', 'style', 'noscript', 'textarea', 'pre', 'code', 'kbd', 'var', 'samp', 'svg']);
    let _isTranslating = false;

    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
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

    // Helper for concurrency control
    async function pMap(array, mapper, concurrency = 2) {
        const results = [];
        let nextIndex = 0;

        async function runWorker() {
            while (nextIndex < array.length) {
                const index = nextIndex++;
                try {
                    results[index] = await mapper(array[index], index);
                } catch (err) {
                    results[index] = { error: err };
                }
            }
        }

        const workers = [];
        for (let i = 0; i < Math.min(concurrency, array.length); i++) {
            workers.push(runWorker());
        }
        await Promise.all(workers);
        return results;
    }

    async function translatePage(targetLang) {
        if (_isTranslating) {
            console.log('Translation already in progress, skipping.');
            showPageNotification('翻译正在进行中...', 'warning');
            return;
        }
        _isTranslating = true;

        try {
            console.log('Starting page translation to:', targetLang);

            // 1. Extract text nodes
            const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
                acceptNode: function (node) {
                    try {
                        const parent = node.parentElement;
                        if (!parent) return NodeFilter.FILTER_REJECT;

                        const tag = parent.tagName.toLowerCase();
                        if (INVALID_TAGS.has(tag)) return NodeFilter.FILTER_REJECT;

                        // Skip contentEditable areas
                        if (parent.isContentEditable) return NodeFilter.FILTER_REJECT;

                        // Skip already translated
                        if (parent.hasAttribute('data-tm-translated')) return NodeFilter.FILTER_REJECT;

                        // Lightweight visibility check
                        if (parent.offsetWidth === 0 && parent.offsetHeight === 0) {
                            return NodeFilter.FILTER_REJECT;
                        }

                        const text = node.textContent.trim();
                        // Filter out pure numbers, symbols, or very short text
                        if (text.length < 2 || /^[\d\s\W]+$/.test(text)) {
                            return NodeFilter.FILTER_REJECT;
                        }

                        return NodeFilter.FILTER_ACCEPT;
                    } catch (e) {
                        // Safety: if any check throws, skip this node
                        return NodeFilter.FILTER_REJECT;
                    }
                }
            });

            const nodes = [];
            let node;
            while (node = walker.nextNode()) {
                nodes.push(node);
            }

            if (nodes.length === 0) {
                console.log('No text nodes found to translate');
                showPageNotification('未找到可翻译的文本', 'warning');
                return;
            }

            console.log(`Found ${nodes.length} text nodes. Batching...`);

            // 2. Batch text nodes (smaller batches = more reliable)
            const BATCH_SIZE = 10;
            const batches = [];
            for (let i = 0; i < nodes.length; i += BATCH_SIZE) {
                batches.push(nodes.slice(i, i + BATCH_SIZE));
            }

            console.log(`Processing ${batches.length} batches with concurrency 2...`);

            // 3. Show progress indicator
            const progressDiv = createProgressIndicator();
            updateProgress(progressDiv, 0, batches.length, 0);

            // Inject spinner style if needed
            if (!document.getElementById('tm-spin-style')) {
                const style = document.createElement('style');
                style.id = 'tm-spin-style';
                style.textContent = '@keyframes spin {to{transform:rotate(360deg)}}';
                document.head.appendChild(style);
            }

            let completed = 0;
            let errorCount = 0;

            // 4. Process batches with concurrency 2
            await pMap(batches, async (batch, i) => {
                try {
                    await translateBatch(batch, targetLang);
                } catch (err) {
                    errorCount++;
                    console.error(`Batch ${i + 1}/${batches.length} failed:`, err.message);
                } finally {
                    completed++;
                    updateProgress(progressDiv, completed, batches.length, errorCount);
                }
            }, 2);

            // 5. Show completion
            const translatedCount = nodes.length - errorCount * BATCH_SIZE;
            if (errorCount === 0) {
                progressDiv.innerHTML = `<span style="color:#10b981">✓</span> 翻译完成 (${nodes.length} 段)`;
            } else if (errorCount === batches.length) {
                progressDiv.innerHTML = `<span style="color:#ef4444">✗</span> 翻译失败，请检查 API Key 和网络`;
                progressDiv.style.borderColor = '#ef4444';
            } else {
                progressDiv.innerHTML = `<span style="color:#f59e0b">⚠</span> 翻译完成，${errorCount}/${batches.length} 批次失败`;
            }

            setTimeout(() => {
                if (progressDiv && progressDiv.parentNode) progressDiv.remove();
            }, errorCount > 0 ? 6000 : 3000);

            console.log(`Page translation complete. Errors: ${errorCount}/${batches.length}`);

        } catch (err) {
            console.error('Page translation error:', err);
            showPageNotification('翻译出错: ' + err.message, 'error');
        } finally {
            _isTranslating = false;
        }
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

    function updateProgress(div, completed, total, errors) {
        const spinner = '<div style="width:16px;height:16px;border:2px solid #6366f1;border-top-color:transparent;border-radius:50%;animation:spin 1s linear infinite;flex-shrink:0;"></div>';
        let text = `正在翻译: ${completed}/${total}`;
        if (errors > 0) text += ` <span style="color:#ef4444">(${errors} 失败)</span>`;
        div.innerHTML = `${spinner} <span>${text}</span>`;
    }

    function showPageNotification(message, type = 'info') {
        const div = createProgressIndicator();
        const color = type === 'warning' ? '#f59e0b' : type === 'error' ? '#ef4444' : '#10b981';
        const icon = type === 'warning' ? '⚠' : type === 'error' ? '✗' : 'ℹ';
        div.innerHTML = `<span style="color:${color}">${icon}</span> ${message}`;
        setTimeout(() => { if (div.parentNode) div.remove(); }, 4000);
    }

    async function translateBatch(nodes, targetLang) {
        // Filter out nodes that may have been removed from DOM
        const validNodes = nodes.filter(n => n.parentElement && n.parentElement.isConnected);
        if (validNodes.length === 0) return;

        const texts = validNodes.map(n => n.nodeValue.trim());
        const jsonPayload = JSON.stringify(texts);

        return new Promise((resolve, reject) => {
            let settled = false;
            const timeout = setTimeout(() => {
                if (!settled) {
                    settled = true;
                    reject(new Error('翻译批次超时'));
                }
            }, 25000);

            try {
                chrome.runtime.sendMessage({
                    action: 'translate',
                    text: jsonPayload,
                    targetLang: targetLang
                }, (response) => {
                    if (settled) return;
                    settled = true;
                    clearTimeout(timeout);

                    // Check runtime errors first
                    if (chrome.runtime.lastError) {
                        reject(new Error(chrome.runtime.lastError.message));
                        return;
                    }

                    if (response && response.translatedText) {
                        try {
                            const translatedArray = JSON.parse(response.translatedText);

                            if (!Array.isArray(translatedArray)) {
                                throw new Error("Response is not an array");
                            }

                            // Apply translations 1:1
                            validNodes.forEach((node, index) => {
                                if (index < translatedArray.length) {
                                    const newText = translatedArray[index];
                                    if (newText && typeof newText === 'string' && node.parentElement) {
                                        const parent = node.parentElement;
                                        if (!parent.hasAttribute('data-tm-original')) {
                                            parent.setAttribute('data-tm-original', node.nodeValue);
                                            parent.setAttribute('data-tm-translated', 'true');
                                        }
                                        node.nodeValue = newText;
                                    }
                                }
                            });
                            resolve();
                        } catch (e) {
                            console.error("Parse error:", e, response.translatedText?.substring(0, 200));
                            reject(new Error("AI 返回格式解析失败"));
                        }
                    } else {
                        reject(new Error(response ? response.error : '翻译服务无响应'));
                    }
                });
            } catch (e) {
                settled = true;
                clearTimeout(timeout);
                reject(e);
            }
        });
    }

})(); // end of TransMaster IIFE
