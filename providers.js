const bases = {
    gemini: 'https://generativelanguage.googleapis.com/v1beta',
    openai: 'https://api.openai.com/v1',
    claude: 'https://api.anthropic.com/v1',
    deepseek: 'https://api.deepseek.com',
    glm: 'https://open.bigmodel.cn/api/paas/v4'
};

async function providerRequest(provider, path, key, body, timeout = 20000, signal) {
    if (!Object.hasOwn(bases, provider) || !key) throw new Error('请先配置服务商 API Key');
    const headers = {'Content-Type':'application/json'};
    if (provider === 'gemini') headers['x-goog-api-key'] = key;
    else if (provider === 'claude') Object.assign(headers, {
        'x-api-key':key, 'anthropic-version':'2023-06-01', 'anthropic-dangerous-direct-browser-access':'true'
    });
    else headers.Authorization = 'Bearer ' + key;
    const response = await fetch(bases[provider] + path, {
        method:body ? 'POST' : 'GET', headers, body:JSON.stringify(body),
        signal:AbortSignal.any([AbortSignal.timeout(Math.max(1,timeout)), ...(signal ? [signal] : [])]), redirect:'error'
    });
    const data = await response.json().catch(error => {
        if (response.ok) throw error;
        return {};
    });
    if (!response.ok) throw Object.assign(new Error(data.error?.message || 'HTTP ' + response.status), {status:response.status});
    return data;
}

async function listModels(provider,key) {
    const models = new Set();
    let cursor = '';
    do {
        const query = new URLSearchParams();
        if (provider === 'gemini') query.set('pageSize','100');
        if (cursor) query.set(provider === 'gemini' ? 'pageToken' : 'after_id',cursor);
        const page = await providerRequest(provider,'/models?' + query,key);
        for (const item of page.models || page.data || []) {
            const id = item.id || item.name?.replace(/^models\//,'');
            if (!id) continue;
            if (provider === 'gemini' && !item.supportedGenerationMethods?.includes('generateContent')) continue;
            if (provider === 'openai' && !/^(gpt-|chatgpt-|o\d)/.test(id)) continue;
            if (/image|audio|tts|transcribe|realtime|embedding|robotics|computer-use|moderation|deep-research|search-preview|codex|live-|native-audio|video|ocr|asr|instruct/i.test(id)) continue;
            if (provider === 'glm' && !/^glm-/i.test(id)) continue;
            if (provider === 'claude' && !/^claude-/i.test(id)) continue;
            models.add(id);
        }
        cursor = page.nextPageToken || (page.has_more && page.last_id);
    } while (cursor);
    return [...models].sort();
}

async function loadProfile() {
    const {provider = 'gemini', profiles = {}} = await chrome.storage.local.get(['provider','profiles']);
    if (profiles[provider]) return {...profiles[provider], provider};
    if (provider !== 'gemini') return {provider};
    const old = await chrome.storage.sync.get(['activeModel','geminiKey']);
    return {provider, key:old.geminiKey, model:old.activeModel === 'gemini-3-flash' ? 'gemini-3-flash-preview' : old.activeModel || 'gemini-2.5-flash'};
}

async function generate({provider,key,model}, instructions, text, timeout, signal) {
    if (!key || !model) throw new Error("请先配置当前服务商的 API Key 和模型");
    const messages = [{role:"system",content:instructions},{role:'user',content:text}];
    let output;
    if (provider === 'gemini') {
        const data = await providerRequest(provider,'/models/'+encodeURIComponent(model)+':generateContent',key,
            {systemInstruction:{parts:[{text:instructions}]}, contents:[{role:"user",parts:[{text}]}]},timeout,signal);
        if (data.candidates?.[0]?.finishReason === 'MAX_TOKENS') throw new RangeError('模型输出被截断');
        output = data.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text).join('');
    } else if (provider === 'claude') {
        const data = await providerRequest(provider,'/messages',key,{model,system:instructions,messages:[{role:"user",content:text}],max_tokens:4096},timeout,signal);
        if (data.stop_reason === 'max_tokens') throw new RangeError('模型输出被截断');
        output = data.content?.filter(p=>p.type==='text').map(p=>p.text).join('');
    } else if (provider === 'openai') {
        const data = await providerRequest(provider,'/responses',key,{model,instructions,input:text,store:false},timeout,signal);
        if (data.status === 'incomplete') throw new RangeError('模型输出被截断');
        output = data.output?.flatMap(item=>item.content || []).filter(p=>p.type==='output_text').map(p=>p.text).join('');
    } else {
        const data = await providerRequest(provider,'/chat/completions',key,{model,messages},timeout,signal);
        if (data.choices?.[0]?.finish_reason === 'length') throw new RangeError('模型输出被截断');
        output = data.choices?.[0]?.message?.content;
    }
    if (!output?.trim()) throw new Error('模型未返回译文');
    return output.trim();
}
