const test = require("node:test");
const assert = require("node:assert/strict");

process.env.GEMINI_API_KEY = "";
const { screenForRedFlags } = require("../src/ai/redFlags");
const ai = require("../src/ai/aiClient");
const intake = require("../src/ai/intakeService");

/** Fake Gemini client: records requests and returns a canned JSON reply. */
function fakeClient(reply, { finishReason = "STOP", blockReason } = {}) {
  const calls = [];
  return {
    calls,
    models: {
      generateContent: async (params) => {
        calls.push(params);
        return {
          text: JSON.stringify(reply),
          promptFeedback: blockReason ? { blockReason } : undefined,
          candidates: [{ finishReason }],
        };
      },
    },
  };
}

test.afterEach(() => ai.setClientForTesting(undefined));

test("red flags catch English and Indonesian emergency phrases", () => {
  assert.deepEqual(screenForRedFlags("I have chest pain when I walk").map((f) => f.id), ["chest_pain"]);
  assert.deepEqual(screenForRedFlags("Dada saya sesak dan nyeri").map((f) => f.id), ["chest_pain"]);
  assert.ok(screenForRedFlags("kemarin saya pingsan di kantor").some((f) => f.id === "consciousness"));
  assert.ok(screenForRedFlags("sometimes I think about suicide").some((f) => f.id === "self_harm"));
  assert.deepEqual(screenForRedFlags("Itchy rash on my arm for 3 days"), []);
  assert.deepEqual(screenForRedFlags("Batuk pilek sudah seminggu"), []);
});

test("questions require consent and a description", async () => {
  await assert.rejects(intake.getFollowUpQuestions({ description: "Rash on arm" }), { code: "CONSENT_REQUIRED" });
  await assert.rejects(intake.getFollowUpQuestions({ description: "  ", consent: true }), { code: "VALIDATION_ERROR" });
});

test("emergency descriptions never reach the model", async () => {
  const fake = fakeClient({ emergency: false, questions: ["?"] });
  ai.setClientForTesting(fake);
  const result = await intake.getFollowUpQuestions({ description: "Sudden chest pain and I can't breathe", consent: true });
  assert.equal(result.emergency, true);
  assert.ok(result.guidance.message.includes("119"));
  assert.equal(fake.calls.length, 0);
});

test("follow-up questions come back trimmed and capped at 3", async () => {
  const fake = fakeClient({ emergency: false, questions: [" How long? ", "Is it itchy?", "Any fever?", "Extra?"] });
  ai.setClientForTesting(fake);
  const result = await intake.getFollowUpQuestions({ description: "Rash on my arm", consent: true });
  assert.deepEqual(result, { emergency: false, questions: ["How long?", "Is it itchy?", "Any fever?"] });

  const request = fake.calls[0];
  assert.equal(request.config.responseMimeType, "application/json");
  assert.equal(request.config.responseJsonSchema.type, "object");
  assert.match(request.contents, /<patient_description>\nRash on my arm\n<\/patient_description>/);
  assert.match(request.config.systemInstruction, /Never suggest a diagnosis/);
});

test("the model's own emergency flag is respected", async () => {
  ai.setClientForTesting(fakeClient({ emergency: true, questions: [] }));
  const result = await intake.getFollowUpQuestions({ description: "My dad is acting very strange and confused", consent: true });
  assert.equal(result.emergency, true);
});

test("a safety block becomes an AI-unavailable error, not empty output", async () => {
  ai.setClientForTesting(fakeClient({}, { blockReason: "SAFETY" }));
  await assert.rejects(intake.getFollowUpQuestions({ description: "Rash on my arm", consent: true }), { code: "AI_UNAVAILABLE" });
});

test("a cut-off answer is reported, not half-parsed", async () => {
  ai.setClientForTesting(fakeClient({}, { finishReason: "MAX_TOKENS" }));
  await assert.rejects(intake.getFollowUpQuestions({ description: "Rash on my arm", consent: true }), { code: "AI_UNAVAILABLE" });
});

test("without an API key the feature reports itself unavailable", async () => {
  assert.equal(ai.isAiConfigured(), false);
  await assert.rejects(intake.getFollowUpQuestions({ description: "Rash on my arm", consent: true }), { code: "AI_UNAVAILABLE" });
});

/* ---------- Health chat ---------- */
const chatService = require("../src/ai/chatService");

test("chat requires consent and a patient message last", async () => {
  await assert.rejects(chatService.chat({ messages: [{ role: "user", content: "hi" }] }), { code: "CONSENT_REQUIRED" });
  await assert.rejects(
    chatService.chat({ messages: [{ role: "user", content: "hi" }, { role: "assistant", content: "hello" }], consent: true }),
    { code: "VALIDATION_ERROR" }
  );
});

test("chat emergencies are answered without calling the model", async () => {
  const fake = fakeClient({});
  ai.setClientForTesting(fake);
  const result = await chatService.chat({ messages: [{ role: "user", content: "Tiba-tiba wajah mencong dan bicara pelo" }], consent: true });
  assert.equal(result.emergency, true);
  assert.equal(result.readyToBook, false);
  assert.equal(fake.calls.length, 0);
});

test("chat returns the reply and drops a specialty the clinic doesn't have", async () => {
  const fake = fakeClient({ reply: "Rest and drink fluids. Not a diagnosis; a doctor should confirm.", emergency: false, urgency: "see_doctor", suggestedSpecialty: "Neurosurgery", readyToBook: true });
  ai.setClientForTesting(fake);
  const result = await chatService.chat({ messages: [{ role: "user", content: "I have had a cough for 5 days" }], consent: true });
  assert.equal(result.emergency, false);
  assert.equal(result.urgency, "see_doctor");
  assert.equal(result.suggestedSpecialty, null);
  assert.equal(result.readyToBook, true);
  assert.match(fake.calls[0].config.systemInstruction, /Never tell the patient what condition/);
});
