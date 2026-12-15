document.addEventListener('DOMContentLoaded', async () => {
    const field = id => document.getElementById(id);
    const active = await loadProfile();
    const {profiles = {}, dynamicTranslation = false, persistTranslations = false, pageLimit = 100} =
        await chrome.storage.local.get(['profiles','dynamicTranslation','persistTranslations','pageLimit']);
    field('dynamicTranslation').checked = dynamicTranslation;
    field('persistTranslations').checked = persistTranslations;
    field('pageLimit').value = pageLimit;
    profiles[active.provider] = active;
    let provider = active.provider;
    field('provider').value = provider;
    function display() {
        const profile = profiles[provider] || {};
        field('key').value = profile.key || '';
        field('model').value = profile.model || '';
        field('status').textContent = '';
        const ids = profile.models || (provider === 'glm' ? ['glm-5.4','glm-5.3','glm-5.3-flash','glm-5.3-flashx'] : []);
        field('catalog').replaceChildren(...ids.map(id=>new Option(id,id)));
    }
    function capture() {
        profiles[provider] = {...profiles[provider],key:field('key').value.trim(),model:field('model').value.trim()};
    }
    display();
    field('provider').onchange = () => {
        capture();
        provider = field('provider').value;
        display();
    };
    field('refresh').onclick = async () => {
        const selected = provider;
        const key = field('key').value.trim();
        field('status').textContent = '正在读取官方目录…';
        try {
            const models = await listModels(selected,key);
            if (selected !== provider || key !== field('key').value.trim()) return;
            if (!models.length) throw new Error('目录未返回可选文本模型');
            capture();
            profiles[provider].models = models;
            display();
            field('status').textContent = '已读取 '+models.length+' 个模型，请在模型框中选择';
            field('model').focus();
        } catch(error) {
            if (selected === provider) field('status').textContent = '目录读取失败，可手动填写模型 ID。'+error.message;
        }
    };
    function clearTest() {
        field('modelStatus').textContent = '';
    }
    for (const id of ['key','model','provider']) field(id).addEventListener('input',clearTest);
    field('testModel').onclick = async () => {
        capture();
        const selected = provider;
        const {key, model} = profiles[selected];
        field('testModel').disabled = true;
        field('modelStatus').textContent = '正在测试…';
        let message;
        try {
            const result = await generate({provider:selected,key,model},
                'Translate to Simplified Chinese. Return only the translation.', 'Hello', 15000);
            message = '模型已响应 · ' + result.slice(0,120);
        } catch (error) {
            message = '测试失败 · ' + error.message;
        } finally {
            field('testModel').disabled = false;
        }
        if (selected === provider && key === field('key').value.trim() && model === field('model').value.trim())
            field('modelStatus').textContent = message;
    };
    field('clearCache').onclick = async () => {
        const result = await chrome.runtime.sendMessage({action:'clear-translations'});
        field('status').textContent = result?.ok ? '翻译缓存已清空' : '清空失败';
    };
    field('save').onclick = async () => {
        capture();
        if (!profiles[provider].model || !profiles[provider].key) {
            field('status').textContent='请填写 API Key 并选择模型';
            return;
        }
        if (!field('pageLimit').reportValidity()) return;
        await chrome.storage.local.set({
            provider, profiles, pageLimit:field('pageLimit').valueAsNumber,
            dynamicTranslation:field('dynamicTranslation').checked,
            persistTranslations:field('persistTranslations').checked
        });
        field('status').textContent='已保存，划词与整页翻译均使用 '+profiles[provider].model;
    };
});
