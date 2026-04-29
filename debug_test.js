const readline = require('readline');
const https = require('https');

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

console.log('\n=== TransMaster Gemini API Logic Test (Updated) ===');
console.log('This script validates the simplified prompt logic used in the fixed content.js.');

rl.question('\nPlease enter your Gemini API Key: ', async (apiKey) => {
    if (!apiKey) {
        console.error('API Key is required to run the test.');
        rl.close();
        return;
    }

    const targetLang = "zh-CN";

    // --- Test 1: Simple Selection Translation (Popup/Tooltip) ---
    console.log('\n[Test 1] Simulating Selection Translation...');
    const simpleText = "Hello, world! This is a simple test.";
    await runTest("Selection", simpleText, targetLang, apiKey);

    // --- Test 2: Content Script Batch Translation (Page Translation) ---
    console.log('\n[Test 2] Simulating Content Script Batch Logic...');

    // Mimic the fixed content.js logic (simplified prompt)
    const batchNodes = ["Title of the page", "Click here to login", "Copyright 2024"];
    const batchPrompt = batchNodes.map((t, idx) => `[${idx}] ${t}`).join('\n');

    console.log('--- Batch Prompt being sent as "Text" ---');
    console.log(batchPrompt);
    console.log('---------------------------------------');

    await runTest("Batch (Simplified Logic)", batchPrompt, targetLang, apiKey);

    rl.close();
});

async function runTest(testName, inputPayload, targetLang, apiKey) {
    try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;

        // Mimic background.js translateWithGemini Prompt Construction exactly
        const promptLogic = `Task: Translate the following text to ${targetLang}.
Instructions:
1. Only return the translated text.
2. Do not include any explanations, greetings, or meta-comments.
3. If the input contains marks like [0], [1], keep them at the start of each corresponding line.

Original Text:
${inputPayload}`;

        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{
                    parts: [{ text: promptLogic }]
                }],
                generationConfig: {
                    temperature: 0.1,
                }
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error?.message || `API Request Failed: ${response.status}`);
        }

        const data = await response.json();

        if (data.error) throw new Error(data.error.message);

        if (!data.candidates || data.candidates.length === 0 || !data.candidates[0].content) {
            if (data.promptFeedback?.blockReason) {
                throw new Error(`Filter Blocked: ${data.promptFeedback.blockReason}`);
            }
            throw new Error('No valid result returned from API');
        }

        const translatedText = data.candidates[0].content.parts[0].text.trim();
        console.log(`\n> Result for ${testName}:`);
        console.log(translatedText);

        // Validation for Batch Test
        if (testName.startsWith("Batch")) {
            // Check if user instructions were translated (unexpected)
            if (translatedText.includes("Translate the following")) {
                console.warn("\n[WARNING] The model somehow translated phantom instructions! Check background.js prompt wrapper.");
            } else if (translatedText.match(/\[\d+\]/)) {
                console.log("\n[SUCCESS] Model preserved index markers correctly.");
            } else {
                console.warn("\n[WARNING] Model stripped index markers! This might break mapping back to DOM nodes.");
            }
        }

    } catch (error) {
        console.error(`\n[FAIL] ${testName} Error:`, error.message);
    }
}
