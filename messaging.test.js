const test = require('node:test');
const assert = require('node:assert/strict');

const { ensureContentScriptReady } = require('./messaging.js');

test('reinjects content script when the previous receiver is stale', async () => {
  const calls = [];
  const injections = [];

  const tabs = {
    async sendMessage(tabId, message) {
      calls.push({ tabId, message });
      if (calls.length === 1) {
        throw new Error('Could not establish connection. Receiving end does not exist.');
      }
      return { pong: true };
    }
  };

  const scripting = {
    async executeScript(payload) {
      injections.push({ type: 'script', payload });
    },
    async insertCSS(payload) {
      injections.push({ type: 'css', payload });
    }
  };

  const result = await ensureContentScriptReady({
    tabs,
    scripting,
    tabId: 17,
    waitMs: 0
  });

  assert.deepEqual(calls.map((call) => call.message.action), ['ping', 'ping']);
  assert.deepEqual(injections, [
    {
      type: 'script',
      payload: {
        target: { tabId: 17 },
        files: ['content.js']
      }
    },
    {
      type: 'css',
      payload: {
        target: { tabId: 17 },
        files: ['content.css']
      }
    }
  ]);
  assert.equal(result.injected, true);
});

test('skips reinjection when the content script already responds', async () => {
  const tabs = {
    async sendMessage(tabId, message) {
      assert.equal(tabId, 23);
      assert.deepEqual(message, { action: 'ping' });
      return { pong: true };
    }
  };

  const scripting = {
    async executeScript() {
      throw new Error('should not inject when ping succeeds');
    },
    async insertCSS() {
      throw new Error('should not inject when ping succeeds');
    }
  };

  const result = await ensureContentScriptReady({
    tabs,
    scripting,
    tabId: 23,
    waitMs: 0
  });

  assert.equal(result.injected, false);
});
