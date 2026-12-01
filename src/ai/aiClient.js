const { GoogleGenAI, ApiError } = require("@google/genai");

/**
 * Thin wrapper around the Gemini API for Aido Care's AI features.
 * - The API key lives only on the server (GEMINI_API_KEY); the apps never see it.
 * - Every call asks for JSON matching a schema (structured output), so the apps never render free text.
 * - Safety blocks and cut-off answers are surfaced as AiUnavailableError instead of empty output.
 *
 * Note: Google's terms say not to send sensitive or personal data with an unpaid (free tier) key.
 * Use a paid key before real patients use the feature.
 */

const MODEL = process.env.AI_MODEL || "gemini-3.5-flash-lite";
let client;
let testClient;

class AiUnavailableError extends Error {
  constructor(message = "The AI assistant isn't available right now.") {
    super(message);
    this.code = "AI_UNAVAILABLE";
  }
}

function isAiConfigured() {
  return Boolean(testClient || process.env.GEMINI_API_KEY);
}

function getClient() {
  if (testClient) return testClient;
  if (!process.env.GEMINI_API_KEY) throw new AiUnavailableError("AI is not configured on this server.");
  if (!client) {
    client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { timeout: 30_000 } });
  }
  return client;
}

/** Tests inject a fake client here (anything with `models.generateContent`). */
function setClientForTesting(fake) {
  testClient = fake;
}

/**
 * Ask Gemini for a JSON object that matches `schema` (standard JSON Schema).
 * @returns {Promise<object>} the parsed object
 */
async function generateJson({ system, userContent, schema, maxTokens = 2000 }) {
  const ai = getClient();

  let response;
  try {
    response = await ai.models.generateContent({
      model: MODEL,
      contents: userContent,
      config: {
        systemInstruction: system,
        maxOutputTokens: maxTokens,
        responseMimeType: "application/json",
        responseJsonSchema: schema,
      },
    });
  } catch (error) {
    if (error instanceof ApiError || error?.name === "ApiError" || error?.name === "AbortError" || error?.name === "TypeError") {
      console.error(`[ai] Gemini API error ${error.status || ""}: ${error.message}`);
      throw new AiUnavailableError();
    }
    throw error;
  }

  const blockReason = response?.promptFeedback?.blockReason;
  if (blockReason) {
    console.error(`[ai] request blocked (${blockReason})`);
    throw new AiUnavailableError("The AI assistant couldn't help with this request.");
  }

  const finishReason = response?.candidates?.[0]?.finishReason;
  if (finishReason === "MAX_TOKENS") {
    throw new AiUnavailableError("The AI response was cut off. Try a shorter description.");
  }
  if (finishReason && finishReason !== "STOP") {
    console.error(`[ai] response stopped early (${finishReason})`);
    throw new AiUnavailableError("The AI assistant couldn't help with this request.");
  }

  try {
    return JSON.parse(response.text || "");
  } catch {
    console.error("[ai] response was not valid JSON");
    throw new AiUnavailableError();
  }
}

module.exports = { generateJson, isAiConfigured, setClientForTesting, AiUnavailableError, MODEL };
