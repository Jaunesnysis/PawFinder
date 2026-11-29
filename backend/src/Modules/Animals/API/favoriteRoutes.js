// Mėgstamiausių gyvūnų maršrutai. Montuojami petRoutes.js po /favorites,
// todėl pilni keliai nepasikeitė: /api/pets/favorites/...
const express = require("express");
const router = express.Router();

const petService = require("../Application/petService");
const { asyncRoute } = require("../../../Infrastructure/Http/asyncRoute");

// Šie trys maršrutai iki šiol klientui grąžindavo klaidos tekstą – elgesys išsaugotas.
const legacyErrors = { logLabel: "Klaida (mėgstamiausi):", exposeMessage: true };

router.get(
  "/:userid",
  asyncRoute(
    async (req, res) => {
      res.json(await petService.getFavoritesByUserId(req.params.userid));
    },
    {
      logLabel: "Klaida gaunant mėgstamiausius gyvūnus:",
      fallbackMessage: "Nepavyko gauti mėgstamiausių gyvūnų.",
    },
  ),
);

router.get(
  "/:userId/:petId",
  asyncRoute(async (req, res) => {
    const { userId, petId } = req.params;
    res.json({ isFavorite: await petService.isFavorite(userId, petId) });
  }, legacyErrors),
);

router.post(
  "/:userId/:petId",
  asyncRoute(async (req, res) => {
    const { userId, petId } = req.params;
    res.json(await petService.addFavorite(userId, petId));
  }, legacyErrors),
);

router.delete(
  "/:userId/:petId",
  asyncRoute(async (req, res) => {
    const { userId, petId } = req.params;
    res.json(await petService.removeFavorite(userId, petId));
  }, legacyErrors),
);

module.exports = router;
