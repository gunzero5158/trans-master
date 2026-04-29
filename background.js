importScripts('messaging.js', 'translation-strategy.js');

chrome.runtime.onInstalled.addListener(() => {
    chrome.storage.sync.get(['targetLang', 'enabled', 'activeModel'], (existing) => {
        const defaults = {};
        if (existing.targetLang === undefined) defaults.targetLang = 'zh-CN';
        if (existing.enabled === undefined) defaults.enabled = true;
        if (existing.activeModel === undefined) {
            defaults.activeModel = TransMasterTranslationStrategy.STABLE_MODEL;
        }
        if (Object.keys(defaults).length > 0) {
            chrome.storage.sync.set(defaults);
        }
    });

    chrome.contextMenus.create({
        id: 'translate-page-context',
        title: '翻译整页 (TransMaster)',
        contexts: ['all']
    });

    console.log('TransMaster installed / updated');

    chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] }, (tabs) => {
        for (const tab of tabs) {
            chrome.scripting.executeScript({
                target: { tabId: tab.id },
                files: ['content.js']
            }).then(() => {
                return chrome.scripting.insertCSS({
                    target: { tabId: tab.id },
                    files: ['content.css']
                });
            }).then(() => {
                console.log(`Injected content script into tab ${tab.id}: ${tab.url}`);
            }).catch((error) => {
                console.log(`Skip tab ${tab.id}: ${error.message}`);
            });
        }
    });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === 'translate-page-context') {
        triggerPageTranslation(tab);
    }
});

chrome.commands.onCommand.addListener((command) => {
    if (command === 'translate_page') {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) triggerPageTranslation(tabs[0]);
        });
    }
});

async function triggerPageTranslation(tab) {
    try {
        const { injected } = await TransMasterMessaging.ensureContentScriptReady({
            tabs: chrome.tabs,
            scripting: chrome.scripting,
            tabId: tab.id
        });
        if (injected) {
            console.log(`Re-injected content script into tab ${tab.id}`);
        }
    } catch (error) {
        console.error('Cannot access tab for content script injection:', error.message);
        return;
    }

    const result = await chrome.storage.sync.get(['targetLang']);
    try {
        await chrome.tabs.sendMessage(tab.id, {
            action: 'translate-page',
            targetLang: result.targetLang || 'zh-CN'
        });
    } catch (error) {
        console.error('Failed to send translate-page message:', error.message);
    }
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'translate-quick') {
        console.log('Quick translate request, length:', request.text.length);
        (async () => {
            try {
                const translatedText = await handleQuickTranslation(request.text, request.targetLang);
                sendResponse({ translatedText });
            } catch (error) {
                console.error('Quick translate failed:', error.message);
                sendResponse({ error: error.message });
            }
        })();
        return true;
    }

    if (request.action === 'translate') {
        console.log('Received translation request, length:', request.text.length);
        (async () => {
            try {
                const translatedText = await handleTranslation(request.text, request.targetLang);
                sendResponse({ translatedText });
            } catch (error) {
                console.error('Translation failed:', error.message);
                sendResponse({ error: error.message });
            }
        })();
        return true;
    }
});

let _configCache = null;
let _configCacheTime = 0;

async function getConfig() {
    const now = Date.now();
    if (_configCache && (now - _configCacheTime) < 5000) {
        return _configCache;
    }

    const stored = await chrome.storage.sync.get(['geminiKey', 'activeModel']);
    _configCache = {
        geminiKey: stored.geminiKey,
        activeModel: stored.activeModel || TransMasterTranslationStrategy.STABLE_MODEL
    };
    _configCacheTime = now;
    return _configCache;
}

chrome.storage.onChanged.addListener(() => {
    _configCache = null;
    _configCacheTime = 0;
});

async function fetchWithTimeout(url, options, timeoutMs = 15000) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
        return await fetch(url, { ...options, signal: controller.signal });
    } catch (error) {
        if (error.name === 'AbortError') {
            throw new Error(`API 请求超时 (${timeoutMs / 1000}s)`);
        }
        throw error;
    } finally {
        clearTimeout(timeoutId);
    }
}

async function requestGemini({
    activeModel,
    apiKey,
    prompt,
    mode,
    timeoutMs,
    generationConfig
}) {
    if (!apiKey) {
        throw new Error('请先在插件选项中配置 Gemini API Key');
    }

    return TransMasterTranslationStrategy.runModelAttemptPlan({
        activeModel,
        execute: async (modelName, attemptIndex) => {
            if (attemptIndex > 0) {
                console.warn(`Retrying translation with model ${modelName}`);
            }

            const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
            const response = await fetchWithTimeout(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: {
                        ...generationConfig,
                        max_output_tokens: TransMasterTranslationStrategy.estimateMaxOutputTokens(
                            prompt.length,
                            mode
                        ),
                        thinking_config: { thinking_budget: 0 }
                    }
                })
            }, timeoutMs);

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                const error = new Error(data.error?.message || `Gemini API error: ${response.status}`);
                error.status = response.status;
                throw error;
            }

            if (data.error) {
                const error = new Error(data.error.message);
                error.status = data.error.code;
                throw error;
            }

            return { data, modelName };
        }
    });
}

function normalizeTranslationError(error) {
    if (TransMasterTranslationStrategy.isRetryableGeminiError(error)) {
        return new Error('当前模型繁忙，已自动重试并切换稳定模型；如果仍失败，请稍后再试。');
    }
    return error;
}

async function handleQuickTranslation(text, targetLang) {
    const config = await getConfig();
    const prompt = `Translate to ${targetLang}. Output ONLY the translation, nothing else:\n${text}`;

    try {
        const { data, modelName } = await requestGemini({
            activeModel: config.activeModel,
            apiKey: config.geminiKey,
            prompt,
            mode: 'quick',
            timeoutMs: 10000,
            generationConfig: {
                temperature: 0
            }
        });

        if (!data.candidates?.[0]?.content?.parts?.[0]?.text) {
            throw new Error('API 未返回有效翻译结果');
        }

        console.log('Quick translation model:', modelName);
        return data.candidates[0].content.parts[0].text.trim();
    } catch (error) {
        throw normalizeTranslationError(error);
    }
}

async function handleTranslation(text, targetLang) {
    const config = await getConfig();
    const prompt = `Translate the following JSON array of texts to ${targetLang}. Return ONLY a JSON array of translated strings with the same length. Keep formatting, URLs, code, numbers unchanged.\n\n${text}`;

    try {
        const { data, modelName } = await requestGemini({
            activeModel: config.activeModel,
            apiKey: config.geminiKey,
            prompt,
            mode: 'batch',
            timeoutMs: 20000,
            generationConfig: {
                temperature: 0.1,
                response_mime_type: 'application/json'
            }
        });

        if (!data.candidates?.[0]?.content?.parts?.[0]?.text) {
            if (data.promptFeedback?.blockReason) {
                throw new Error(`内容被安全过滤器拦截: ${data.promptFeedback.blockReason}`);
            }
            throw new Error('API 未返回有效结果，请检查 API Key 或网络');
        }

        if (data.candidates[0].finishReason === 'MAX_TOKENS') {
            throw new Error('API 输出被截断，当前批次过大');
        }

        let rawText = data.candidates[0].content.parts[0].text.trim();
        rawText = rawText.replace(/^```json\s*/, '').replace(/^```\s*/, '').replace(/\s*```$/, '');

        if (!rawText.startsWith('[')) {
            console.warn("AI didn't return JSON array:", rawText.substring(0, 100));
            throw new Error('AI 未返回有效的 JSON 数组，请重试');
        }

        console.log('Batch translation model:', modelName);
        return rawText;
    } catch (error) {
        throw normalizeTranslationError(error);
    }
}
