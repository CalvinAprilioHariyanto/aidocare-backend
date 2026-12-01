/**
 * Deterministic emergency screen. Runs BEFORE any AI call and does not depend on the model.
 *
 * If any pattern matches, the patient is told to seek emergency care instead of continuing the
 * pre-visit form. False positives are acceptable here; missed emergencies are not.
 * The list covers English and Indonesian phrasing and should be reviewed by a clinician
 * before real patients use it.
 */

const RED_FLAGS = [
  {
    id: "chest_pain",
    label: "Chest pain or pressure",
    patterns: [
      /chest (pain|pressure|tightness|hurts?)/i,
      /pain in (my )?chest/i,
      /nyeri dada/i,
      /sakit dada/i,
      /dada.{0,15}(sesak|sakit|nyeri|tertekan|berat)/i,
    ],
  },
  {
    id: "breathing",
    label: "Severe trouble breathing",
    patterns: [
      /can(no|')t breathe/i,
      /(severe|very) (short(ness)? of breath|trouble breathing)/i,
      /struggling to breathe/i,
      /lips? (turning )?(blue|purple)/i,
      /tidak bisa (ber)?napas/i,
      /sulit (ber)?napas/i,
      /sesak napas (berat|parah)/i,
      /bibir (membiru|biru)/i,
    ],
  },
  {
    id: "stroke",
    label: "Possible stroke signs",
    patterns: [
      /face (is )?droop/i,
      /(sudden|suddenly).{0,20}(numb|weak|can'?t (move|speak|talk)|slurred)/i,
      /slurred speech/i,
      /wajah (mencong|miring|turun sebelah)/i,
      /bicara (pelo|cadel tiba-tiba)/i,
      /(lumpuh|mati rasa) (sebelah|separuh|mendadak|tiba-tiba)/i,
    ],
  },
  {
    id: "bleeding",
    label: "Heavy bleeding",
    patterns: [
      /(heavy|severe|uncontrolled|won'?t stop) bleeding/i,
      /bleeding (heavily|a lot|won'?t stop)/i,
      /vomit(ing)? blood/i,
      /coughing (up )?blood/i,
      /pendarahan (hebat|banyak|tidak berhenti)/i,
      /(muntah|batuk) darah/i,
    ],
  },
  {
    id: "consciousness",
    label: "Fainting, seizure or confusion",
    patterns: [
      /(passed|passing) out/i,
      /unconscious/i,
      /faint(ed|ing)/i,
      /seizure/i,
      /convuls/i,
      /pingsan/i,
      /tidak sadar(kan diri)?/i,
      /kejang/i,
    ],
  },
  {
    id: "self_harm",
    label: "Thoughts of self-harm or suicide",
    patterns: [
      /suicid/i,
      /kill (myself|me)/i,
      /end my life/i,
      /(hurt|harm) myself/i,
      /don'?t want to (live|be alive)/i,
      /bunuh diri/i,
      /ingin mati/i,
      /mengakhiri hidup/i,
      /menyakiti diri/i,
    ],
  },
  {
    id: "allergic_reaction",
    label: "Severe allergic reaction",
    patterns: [
      /(throat|tongue|face) (is )?(swelling|swollen|closing)/i,
      /anaphyla/i,
      /(tenggorokan|lidah|wajah) (bengkak|membengkak)/i,
    ],
  },
  {
    id: "poisoning",
    label: "Poisoning or overdose",
    patterns: [/overdose/i, /poison(ed|ing)/i, /keracunan/i, /overdosis/i],
  },
];

/** Returns the red flags found in any of the given texts. */
function screenForRedFlags(...texts) {
  const joined = texts.filter((t) => typeof t === "string" && t.trim()).join("\n");
  if (!joined) return [];
  return RED_FLAGS.filter((flag) => flag.patterns.some((pattern) => pattern.test(joined))).map(
    ({ id, label }) => ({ id, label })
  );
}

/** What the apps show when an emergency sign is found. Numbers apply to Indonesia. */
const EMERGENCY_GUIDANCE = {
  title: "This may need emergency care",
  message:
    "What you described can be a sign of a medical emergency. Don't wait for your appointment: call 119 for an ambulance (or 112), or go to the nearest emergency department (IGD) now.",
  numbers: [
    { label: "Ambulance (PSC 119)", phone: "119" },
    { label: "Emergency line", phone: "112" },
  ],
};

module.exports = { screenForRedFlags, EMERGENCY_GUIDANCE, RED_FLAGS };
