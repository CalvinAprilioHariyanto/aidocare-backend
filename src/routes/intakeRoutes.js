const express = require("express");
const intakeController = require("./controllers/intakeController");
const { authenticate, requireRole } = require("../middleware/authMiddleware");

const router = express.Router();

/**
 * @openapi
 * /api/ai/intake/status:
 *   get:
 *     tags: [AI]
 *     summary: Whether the AI visit brief is available on this server
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: "{ available: boolean }"
 */
router.get("/intake/status", authenticate, intakeController.status);

/**
 * @openapi
 * /api/ai/intake/questions:
 *   post:
 *     tags: [AI]
 *     summary: Screen a visit description for emergencies and get up to 3 follow-up questions
 *     description: Runs a rules-based emergency screen first. Never returns a diagnosis.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [description, consent]
 *             properties:
 *               description: { type: string, maxLength: 1500 }
 *               consent: { type: boolean, description: "Must be true" }
 *     responses:
 *       200:
 *         description: "{ emergency: false, questions: string[] } or { emergency: true, redFlags, guidance }"
 *       400:
 *         description: Missing description or consent
 *       503:
 *         description: AI unavailable
 */
router.post("/intake/questions", authenticate, requireRole("PATIENT"), intakeController.questions);

/**
 * @openapi
 * /api/ai/chat:
 *   post:
 *     tags: [AI]
 *     summary: Health assistant chat turn (general info and triage, never a diagnosis)
 *     description: Stateless. Send the conversation so far; the last message must come from the patient. Emergency signs are screened before the model is called.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [messages, consent]
 *             properties:
 *               consent: { type: boolean }
 *               messages:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     role: { type: string, enum: [user, assistant] }
 *                     content: { type: string, maxLength: 800 }
 *     responses:
 *       200:
 *         description: "{ reply, emergency, urgency, suggestedSpecialty, readyToBook, guidance? }"
 *       503:
 *         description: AI unavailable
 */
router.post("/chat", authenticate, requireRole("PATIENT"), intakeController.chat);

/**
 * @openapi
 * /api/appointments/{id}/intake:
 *   post:
 *     tags: [AI]
 *     summary: Save the patient's visit details and prepare the doctor's brief
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [description, consent]
 *             properties:
 *               description: { type: string }
 *               answers:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     question: { type: string }
 *                     answer: { type: string }
 *               chat:
 *                 type: array
 *                 description: Optional health chat transcript to prepare the brief from, instead of description and answers
 *                 items:
 *                   type: object
 *                   properties:
 *                     role: { type: string }
 *                     content: { type: string }
 *               consent: { type: boolean }
 *     responses:
 *       200:
 *         description: "{ brief, emergency, guidance? }"
 *       404:
 *         description: Not the patient's appointment
 *       503:
 *         description: AI unavailable
 */
const appointmentIntakeRouter = express.Router({ mergeParams: true });
appointmentIntakeRouter.post("/", authenticate, requireRole("PATIENT"), intakeController.submit);

module.exports = { router, appointmentIntakeRouter };
