// Mėgstamiausių gyvūnų maršrutai. Montuojami petRoutes.js po /favorites,
// todėl pilni keliai nepasikeitė: /api/pets/favorites/...
const express = require("express");
const router = express.Router();

const petService = require("../Application/petService");
const { asyncRoute } = require("../../../Infrastructure/Http/asyncRoute");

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
  }, { logLabel: "Klaida tikrinant mėgstamiausią:", fallbackMessage: "Nepavyko patikrinti mėgstamiausio gyvūno." }),
);

router.post(
  "/:userId/:petId",
  asyncRoute(async (req, res) => {
    const { userId, petId } = req.params;
    res.json(await petService.addFavorite(userId, petId));
  }, { logLabel: "Klaida pridedant mėgstamiausią:", fallbackMessage: "Nepavyko pridėti prie mėgstamiausių." }),
);

router.delete(
  "/:userId/:petId",
  asyncRoute(async (req, res) => {
    const { userId, petId } = req.params;
    res.json(await petService.removeFavorite(userId, petId));
  }, { logLabel: "Klaida šalinant mėgstamiausią:", fallbackMessage: "Nepavyko pašalinti iš mėgstamiausių." }),
);

module.exports = router;
