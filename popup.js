document.addEventListener('DOMContentLoaded', () => {
  const messaging = globalThis.TransMasterMessaging;
  const langSelect = document.getElementById('targetLanguage');
  const enableCheckbox = document.getElementById('enableSelection');
  const openSettingsBtn = document.getElementById('openSettings');
  const translatePageBtn = document.getElementById('translatePage');

  const resetTranslateButton = () => {
    translatePageBtn.textContent = '翻译整个网页';
    translatePageBtn.disabled = false;
    translatePageBtn.style.opacity = '1';
    translatePageBtn.style.background = '';
  };

  const showTranslateError = (text) => {
    translatePageBtn.textContent = text;
    translatePageBtn.style.background = '#ef4444';
    setTimeout(resetTranslateButton, 2000);
  };

  const manifest = chrome.runtime.getManifest();
  document.getElementById('version').textContent = `v${manifest.version}`;

  chrome.storage.sync.get(['targetLang', 'enabled'], (result) => {
    if (result.targetLang) langSelect.value = result.targetLang;
    if (result.enabled !== undefined) enableCheckbox.checked = result.enabled;
  });

  langSelect.addEventListener('change', (e) => {
    chrome.storage.sync.set({ targetLang: e.target.value });
  });

  enableCheckbox.addEventListener('change', (e) => {
    chrome.storage.sync.set({ enabled: e.target.checked });
  });

  openSettingsBtn.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  translatePageBtn.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) return;

    translatePageBtn.textContent = '正在连接页面...';
    translatePageBtn.disabled = true;
    translatePageBtn.style.opacity = '0.7';

    try {
      const { injected } = await messaging.ensureContentScriptReady({
        tabs: chrome.tabs,
        scripting: chrome.scripting,
        tabId: tab.id
      });

      if (injected) {
        console.log('Content script re-injected from popup');
      }
    } catch (error) {
      showTranslateError('此页面不支持翻译');
      return;
    }

    try {
      await chrome.tabs.sendMessage(tab.id, {
        action: 'translate-page',
        targetLang: langSelect.value
      });

      translatePageBtn.textContent = '已发送翻译指令';
      setTimeout(() => window.close(), 500);
    } catch (error) {
      showTranslateError('无法连接页面');
    }
  });
});
