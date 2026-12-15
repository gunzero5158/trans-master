// Only successful, structurally validated responses enter the cache.
const translations = new Map();
let cacheEpoch = 0;
let diskQueue = Promise.resolve();

function updateDisk(operation) {
    const next = diskQueue.then(operation);
    diskQueue = next.catch(() => {});
    return next;
}

function clearTranslations() {
    cacheEpoch++;
    translations.clear();
    return updateDisk(() => chrome.storage.local.remove('translationCache'));
}

async function cacheId(parts) {
    const bytes = new TextEncoder().encode(JSON.stringify(parts));
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2,'0')).join('');
}

async function cachedTranslation(request, sender, signal, onRetry) {
    const epoch = cacheEpoch;
    const profile = await loadProfile();
    const quick = request.action === 'translate-quick';
    const prompt = translationStyle(request.targetLang) + (quick
        ? ' Return only the translation.'
        : ' Each inner array is one paragraph with ordered inline text slots. Translate every paragraph, including text interrupted by links. Keep link and emphasis meanings in their slots. Return only JSON of identical nested array shape with one nonempty translated string per slot. Keep URLs, code and numbers unchanged.');
    const id = await cacheId([profile.provider, profile.model, prompt, request.text]);
    const memoryKey = (sender.documentId || sender.tab?.id) + ':' + id;
    const {persistTranslations} = await chrome.storage.local.get('persistTranslations');
    const persist = persistTranslations && !sender.tab?.incognito;
    if (translations.has(memoryKey)) return translations.get(memoryKey);
    if (persist) {
        const {translationCache} = await chrome.storage.local.get('translationCache');
        if (translationCache?.[id] && epoch === cacheEpoch) return translationCache[id];
    }

    const result = await requestTranslation(profile, prompt, request, signal, onRetry);
    if (!quick) {
        const rows = JSON.parse(request.text);
        const values = JSON.parse(result);
        if (!Array.isArray(values) || values.length !== rows.length ||
            !values.every((row,i) => Array.isArray(row) && row.length === rows[i].length &&
                row.every(value => typeof value === 'string' && value.trim()))) {
            throw new RangeError('译文段落或文本片段数量不匹配');
        }
        if (request.targetLang.startsWith('zh') && rows.some((row,i) =>
            row.some((source,j) => /[ぁ-ゖ].*[ぁ-ゖ]/su.test(source) && source.trim() === values[i][j].trim())
        )) {
            throw new RangeError('模型原样返回了日文正文');
        }
    }
    if (signal.aborted || epoch !== cacheEpoch || result.length > 32000) return result;
    translations.set(memoryKey, result);
    if (translations.size > 256) translations.delete(translations.keys().next().value);
    if (persist) {
        await updateDisk(async () => {
            const {translationCache = {}, persistTranslations} = await chrome.storage.local.get(['translationCache','persistTranslations']);
            if (epoch !== cacheEpoch || !persistTranslations) return;
            translationCache[id] = result;
            const entries = Object.entries(translationCache).slice(-200);
            while (JSON.stringify(entries).length > 500000) entries.shift();
            await chrome.storage.local.set({translationCache:Object.fromEntries(entries)});
        }).catch(() => console.warn('无法写入翻译缓存'));
    }
    return result;
}

async function requestTranslation(profile, prompt, request, signal, onRetry) {
    for (let attempt = 0; ; attempt++) {
        signal.throwIfAborted();
        const remaining = request.deadline - Date.now();
        if (remaining <= 0) throw new Error('翻译超时');
        try {
            const result = await generate(profile, prompt, request.text, Math.min(30000, remaining), signal);
            if (request.action === 'translate-quick') return result;
            return result.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
        } catch (error) {
            if (attempt || ![429,500,502,503,504].includes(error.status) || signal.aborted) throw error;
            onRetry();
            await new Promise(resolve => setTimeout(resolve, 900));
        }
    }
}
