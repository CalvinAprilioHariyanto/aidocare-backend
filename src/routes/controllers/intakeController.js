const intakeService = require("../../ai/intakeService");
const chatService = require("../../ai/chatService");
const { isAiConfigured } = require("../../ai/aiClient");
const { sanitizeErrorMessage } = require("../../lib/redact");

function sendError(response, error) {
  if (error instanceof intakeService.IntakeError) {
    return response.status(error.status).json({ error: { code: error.code, message: error.message } });
  }
  if (error instanceof intakeService.AiUnavailableError) {
    return response.status(503).json({ error: { code: "AI_UNAVAILABLE", message: error.message } });
  }
  console.error(`[intakeController] error${error?.code ? ` [${error.code}]` : ""}: ${sanitizeErrorMessage(error)}`);
  return response.status(500).json({ error: { code: "INTERNAL_SERVER_ERROR", message: "An unexpected error occurred." } });
}

function status(request, response) {
  return response.status(200).json({ available: isAiConfigured() });
}

async function questions(request, response) {
  try {
    const result = await intakeService.getFollowUpQuestions(request.body || {});
    return response.status(200).json(result);
  } catch (error) {
    return sendError(response, error);
  }
}

async function submit(request, response) {
  try {
    const result = await intakeService.submitIntake(request.user.id, request.params.id, request.body || {});
    return response.status(200).json(result);
  } catch (error) {
    return sendError(response, error);
  }
}

async function chat(request, response) {
  try {
    const result = await chatService.chat(request.body || {});
    return response.status(200).json(result);
  } catch (error) {
    return sendError(response, error);
  }
}

module.exports = { status, questions, submit, chat };
