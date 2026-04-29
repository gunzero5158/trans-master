const test = require('node:test');
const assert = require('node:assert/strict');

const {
  buildModelAttemptPlan,
  estimateMaxOutputTokens,
  isRetryableGeminiError,
  runModelAttemptPlan
} = require('./translation-strategy.js');

test('uses stable fallback plan for preview model selections', () => {
  assert.deepEqual(
    buildModelAttemptPlan('gemini-3-flash'),
    ['gemini-3-flash-preview', 'gemini-2.5-flash', 'gemini-2.5-flash']
  );
});

test('retries stable model when it is selected directly', () => {
  assert.deepEqual(
    buildModelAttemptPlan('gemini-2.5-flash'),
    ['gemini-2.5-flash', 'gemini-2.5-flash']
  );
});

test('keeps short quick translations on a much smaller token budget', () => {
  assert.equal(estimateMaxOutputTokens(80, 'quick'), 256);
  assert.equal(estimateMaxOutputTokens(900, 'quick'), 428);
});

test('treats Gemini high-demand errors as retryable', () => {
  assert.equal(
    isRetryableGeminiError(new Error('This model is currently experiencing high demand. Please try again later.')),
    true
  );
  assert.equal(
    isRetryableGeminiError(new Error('API key invalid')),
    false
  );
});

test('falls back to stable model after a high-demand error', async () => {
  const attemptedModels = [];

  const result = await runModelAttemptPlan({
    activeModel: 'gemini-3-flash',
    execute: async (modelName) => {
      attemptedModels.push(modelName);
      if (modelName === 'gemini-3-flash-preview') {
        throw new Error('This model is currently experiencing high demand. Please try again later.');
      }
      return `ok:${modelName}`;
    },
    sleep: async () => {}
  });

  assert.equal(result, 'ok:gemini-2.5-flash');
  assert.deepEqual(attemptedModels, ['gemini-3-flash-preview', 'gemini-2.5-flash']);
});

test('stops immediately on non-retryable errors', async () => {
  let attempts = 0;

  await assert.rejects(
    runModelAttemptPlan({
      activeModel: 'gemini-3-flash',
      execute: async () => {
        attempts += 1;
        throw new Error('API key invalid');
      },
      sleep: async () => {}
    }),
    /API key invalid/
  );

  assert.equal(attempts, 1);
});
