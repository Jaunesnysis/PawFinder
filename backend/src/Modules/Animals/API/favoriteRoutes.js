// Mėgstamiausių gyvūnų maršrutai. Montuojami petRoutes.js po /favorites,
// todėl pilni keliai nepasikeitė: /api/pets/favorites/...
const express = require("express");
const router = express.Router();

const petService = require("../Application/petService");

router.get("/:userid", async (req, res) => {
  try {
    const userId = req.params.userid;
    const favorites = await petService.getFavoritesByUserId(userId);
    res.json(favorites);
  } catch (error) {
    console.error("Klaida gaunant mėgstamiausius gyvūnus:", error);
    res.status(500).json({ error: "Nepavyko gauti mėgstamiausių gyvūnų." });
  }
});

router.get("/:userId/:petId", async (req, res) => {
  try {
    const { userId, petId } = req.params;
    const isFav = await petService.isFavorite(userId, petId);
    res.json({ isFavorite: isFav });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/:userId/:petId", async (req, res) => {
  try {
    const { userId, petId } = req.params;
    const result = await petService.addFavorite(userId, petId);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Pašalinti iš mėgstamiausių
router.delete("/:userId/:petId", async (req, res) => {
  try {
    const { userId, petId } = req.params;
    const result = await petService.removeFavorite(userId, petId);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
