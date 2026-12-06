import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function askGemini(prompt) {
  const response = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    contents: prompt,
  });
  return response.text;
}

export async function askGeminiJson(prompt) {
  const response = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    contents: prompt,
    config: {
      responseMimeType: 'application/json', // ask for JSON output
      temperature: 0, // 0 = least creative, most consistent
    },
  });

  // sometimes models wrap JSON in ```json fences, so remove them
  const raw = response.text.replace(/```json|```/g, '').trim();
  return JSON.parse(raw); // throws an error if it's not valid JSON
}