(function (root, factory) {
  const api = factory();

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }

  root.TransMasterTranslationStrategy = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const STABLE_MODEL = 'gemini-2.5-flash';
  const PREVIEW_MODEL = 'gemini-3-flash-preview';

  function resolveModelName(activeModel) {
    return activeModel === STABLE_MODEL ? STABLE_MODEL : PREVIEW_MODEL;
  }

  function buildModelAttemptPlan(activeModel) {
    const primaryModel = resolveModelName(activeModel);
    if (primaryModel === STABLE_MODEL) {
      return [STABLE_MODEL, STABLE_MODEL];
    }
    return [primaryModel, STABLE_MODEL, STABLE_MODEL];
  }

  function estimateMaxOutputTokens(textLength, mode) {
    if (mode === 'quick') {
      return clamp(Math.ceil(textLength / 3) + 128, 256, 1024);
    }

    return clamp(Math.ceil(textLength / 2) + 256, 512, 4096);
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function isRetryableGeminiError(error) {
    const message = String(error?.message || '').toLowerCase();
    const status = Number(error?.status || error?.statusCode || 0);

    if ([429, 500, 503].includes(status)) {
      return true;
    }

    return (
      message.includes('high demand') ||
      message.includes('try again later') ||
      message.includes('temporarily unavailable') ||
      message.includes('service unavailable') ||
      message.includes('503') ||
      message.includes('429') ||
      message.includes('overloaded') ||
      message.includes('unavailable')
    );
  }

  async function runModelAttemptPlan({
    activeModel,
    execute,
    sleep = defaultSleep
  }) {
    const plan = buildModelAttemptPlan(activeModel);
    let lastError = null;

    for (let index = 0; index < plan.length; index += 1) {
      const modelName = plan[index];

      try {
        return await execute(modelName, index);
      } catch (error) {
        lastError = error;

        if (!isRetryableGeminiError(error) || index === plan.length - 1) {
          throw error;
        }

        const nextModel = plan[index + 1];
        if (nextModel === modelName) {
          await sleep(getRetryDelayMs(index));
        }
      }
    }

    throw lastError || new Error('Translation request failed.');
  }

  function getRetryDelayMs(index) {
    return 900 * (index + 1);
  }

  function defaultSleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  return {
    STABLE_MODEL,
    PREVIEW_MODEL,
    buildModelAttemptPlan,
    estimateMaxOutputTokens,
    isRetryableGeminiError,
    resolveModelName,
    runModelAttemptPlan
  };
});
