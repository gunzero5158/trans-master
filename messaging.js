(function (root, factory) {
  const api = factory();

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }

  root.TransMasterMessaging = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  async function pingContentScript(tabs, tabId) {
    try {
      const response = await tabs.sendMessage(tabId, { action: 'ping' });
      return response && response.pong === true;
    } catch (error) {
      return false;
    }
  }

  async function injectContentScript(scripting, tabId) {
    await scripting.executeScript({
      target: { tabId },
      files: ['content.js']
    });
    await scripting.insertCSS({
      target: { tabId },
      files: ['content.css']
    });
  }

  async function ensureContentScriptReady({
    tabs,
    scripting,
    tabId,
    waitMs = 100
  }) {
    if (await pingContentScript(tabs, tabId)) {
      return { injected: false };
    }

    await injectContentScript(scripting, tabId);

    if (waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }

    if (!(await pingContentScript(tabs, tabId))) {
      throw new Error('Content script unavailable after injection.');
    }

    return { injected: true };
  }

  return {
    ensureContentScriptReady,
    pingContentScript
  };
});
