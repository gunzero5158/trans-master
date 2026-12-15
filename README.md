# TransMaster

TransMaster is a Chrome/Edge extension for AI-powered translation. It supports quick selected-text translation and full-page translation, with one retry for transient API errors.

## Features

- Translate selected text directly on the current page.
- Translate the whole visible page from the extension popup, context menu, or `Alt+T`.
- Choose target language from the popup.
- Configure and test Gemini, GPT, Claude, DeepSeek or GLM in Options.
- Stop translation, restore original text or retry failed paragraphs from the page panel.
- Dynamic translation and cross-page caching are opt-in. The default limit is 100 batches per run.
- Reconnects/reinjects the content script when Chrome extension reloads leave old tabs with stale receivers.

## Install From Source

1. Open Chrome or Edge and go to `chrome://extensions`.
2. Turn on `Developer mode`.
3. Click `Load unpacked`.
4. Select this project folder: the directory containing manifest.json.
5. Open the extension options page and choose your provider, enter its API key and select a model.

For a Gemini API key, visit [Google AI Studio](https://aistudio.google.com/app/apikey).

## Usage

- Select text on a web page to show the quick translation tooltip.
- Click the extension icon and choose `Translate full page` to translate page text.
- Use the page context menu item `Translate full page (TransMaster)`.
- Press `Alt+T` to trigger full-page translation on the active tab.

## Development

This is a Manifest V3 browser extension. The main files are:

- `manifest.json` - extension metadata, permissions, popup, content script, and service worker.
- `background.js` - translation requests and cancellation, context menu, and shortcut handling.
- `content.js` - selected-text tooltip and full-page DOM text translation.
- `popup.html` / `popup.js` - popup UI and full-page translation trigger.
- `options.html` / `options.js` - provider, cache and page settings.
- `messaging.js` - content-script readiness checks and reinjection helper.
- `translation-strategy.js` - response validation, caching and retries.
- `providers.js` - provider adapters and model discovery.

Run the lightweight checks with Node.js:

```powershell
node .\messaging.test.js
node .\translation-strategy.test.js
node --check .\background.js
node --check .\popup.js
node --check .\messaging.js
node --check .\translation-strategy.js
```

When changing extension behavior, update the `version` field in `manifest.json` before publishing.

## Privacy And Security

- New keys use local extension storage. Legacy Gemini configurations may still exist in synced storage.
- Page text selected for translation, or page text included in full-page translation batches, is sent to the selected provider. Optional dynamic translation includes newly loaded text. Optional disk caching stores translations locally until cleared or evicted.
- Do not commit local secrets, `.env` files, or packaged release archives.

## Suggested GitHub About

Description:

```text
AI translation browser extension with selected-text and full-page translation with selectable AI providers.
```

Topics:

```text
chrome-extension, edge-extension, translation, ai-translation, gemini-api, manifest-v3
```

## License

No license has been specified yet.
