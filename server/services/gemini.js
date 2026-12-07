import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function askGeminiJson(prompt, attempts = 3) {
  let lastErr;
  for (let i = 1; i <= attempts; i++) {
    try {
      const response = await ai.models.generateContent({
        model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          temperature: 0,
        },
      });

      // sometimes models wrap JSON in ```json fences, so remove them
      const raw = (response.text || '').replace(/```json|```/g, '').trim();
      return JSON.parse(raw); // throws if it's not valid JSON
    } catch (err) {
      lastErr = err;
      const msg = String(err.message);
      // retry only temporary problems: overloaded model (503), server errors, network blips, broken JSON
      const retryable =
        err instanceof SyntaxError ||
        /"code":\s*5\d\d|UNAVAILABLE|overloaded|high demand|fetch failed|ECONNRESET/i.test(msg);
      if (!retryable || i === attempts) break; // quota (429) and other errors: don't retry
      console.log(`Gemini attempt ${i} failed, retrying...`);
      await sleep(1500 * i); // wait 1.5s, then 3s
    }
  }
  throw lastErr;
}