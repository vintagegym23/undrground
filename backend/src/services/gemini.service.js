'use strict';

const { GoogleGenAI } = require('@google/genai');
const config = require('../config');

let client = null;

function getClient() {
  if (!client && config.gemini.apiKey) {
    client = new GoogleGenAI({ apiKey: config.gemini.apiKey });
  }
  return client;
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function computeGroupCompatibility(candidates, capacity = 22) {
  const ai = getClient();
  if (!ai) throw new Error('Gemini API key not configured');

  const sanitized = candidates.map((c) => ({
    id: c.id,
    vector: c.personality_vector,
  }));

  const prompt = `You are a social compatibility expert for UNDRGROUND, an exclusive social events platform in Hyderabad.

Your task: Select the best ${capacity} people from the candidate pool for a social gathering, maximizing collective chemistry and diversity of personalities.

Rules:
- Balance introvert/ambivert/extrovert types (roughly equal thirds where possible)
- Avoid pairing people with directly conflicting red flags and green flags
- Prefer diverse professions and social styles for richer conversations
- Respect stated boundaries (people who prefer small groups should not dominate)
- Each selected person gets a compatibility score (0-100) and a brief rationale

Return valid JSON only, matching this schema exactly:
{
  "selected": [{ "applicantId": "uuid-string", "score": 85.5, "rationale": "brief reason" }],
  "groupSummary": "overall cohort description"
}

Candidates (anonymous personality vectors, no PII):
${JSON.stringify(sanitized, null, 2)}`;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: config.gemini.model,
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });
      const text = response.text;
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed.selected)) throw new Error('Invalid Gemini response shape');
      return parsed;
    } catch (err) {
      if (attempt === 2) throw err;
      await sleep(1000 * Math.pow(2, attempt));
    }
  }
}

module.exports = { computeGroupCompatibility };
