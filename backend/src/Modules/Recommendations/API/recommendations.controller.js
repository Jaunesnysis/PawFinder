// Controller responsible for handling recommendation requests

const recommendationService = require("../Application/recommendation.service");

const MESSAGES = {
  missingPetType: "Trūksta augintinio tipo.",
  success: "Rekomendacijos sėkmingai gautos.",
  invalidPetType: "Neteisingas augintinio tipas.",
  unavailable: "Rekomendacijų paslauga šiuo metu nepasiekiama.",
};

// Žinomos serviso klaidos -> HTTP atsakymas. Visos kitos laikomos išorinės paslaugos gedimu (503).
const KNOWN_ERRORS = {
  "Invalid pet type": { status: 400, messageLt: MESSAGES.invalidPetType },
};
const SERVICE_UNAVAILABLE = { status: 503, messageLt: MESSAGES.unavailable };
const MISSING_PET_TYPE = { status: 400, messageLt: MESSAGES.missingPetType };

const sendFailure = (res, { status, messageLt }) =>
  res.status(status).json({ success: false, messageLt });

const logRecommendationError = (error) => {
  console.error("Recommendation error message:", error.message);
  console.error("Recommendation error status:", error.response?.status);
  console.error("Recommendation error data:", error.response?.data);
};

async function submitQuestionnaire(req, res) {
  try {
    const payload = req.body;
    if (!payload.petType) {
      return sendFailure(res, MISSING_PET_TYPE);
    }

    const recommendations = await recommendationService.getRecommendations(payload);
    return res.json({ success: true, messageLt: MESSAGES.success, recommendations });
  } catch (error) {
    logRecommendationError(error);
    return sendFailure(res, KNOWN_ERRORS[error.message] ?? SERVICE_UNAVAILABLE);
  }
}

module.exports = { submitQuestionnaire };
