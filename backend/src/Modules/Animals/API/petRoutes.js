const express = require("express");
const router = express.Router();

const petService = require("../Application/petService");
const { asyncRoute } = require("../../../Infrastructure/Http/asyncRoute");
const favoriteRoutes = require("./favoriteRoutes");
const petReservationRoutes = require("./petReservationRoutes");

const FILTER_KEYS = ["species", "breed", "size", "activity", "city", "ageMin", "ageMax", "weightMin", "weightMax"];

const pickFilters = (query) => Object.fromEntries(FILTER_KEYS.map((key) => [key, query[key]]));

/**
 * GET /api/pets/mainAnimals?species=&breed=&...  – filtruojamas pagrindinis sąrašas
 */
router.get(
  "/mainAnimals",
  asyncRoute(
    async (req, res) => {
      const pets = await petService.getAllAvailablePets(pickFilters(req.query));
      res.json(pets);
    },
    { logLabel: "Klaida mainAnimals API:", fallbackMessage: "Nepavyko užkrauti pagrindinio sąrašo." },
  ),
);

/**
 * GET /api/pets?city=Vilnius – laisvi gyvūnai mieste
 */
router.get(
  "/",
  asyncRoute(
    async (req, res) => {
      const { city } = req.query;
      if (!city) {
        return res.status(400).json({
          error: "Miestas yra privalomas. Prašome nurodyti ?city=MiestoPavadinimas",
        });
      }
      res.json(await petService.getAvailablePets(city));
    },
    { logLabel: "Klaida API sluoksnyje:", fallbackMessage: "Įvyko nenumatyta serverio klaida." },
  ),
);

/**
 * GET /api/pets/breeds?species=dog – rūšies veislės
 */
router.get(
  "/breeds",
  asyncRoute(
    async (req, res) => {
      res.json(await petService.getDistinctBreeds(req.query.species));
    },
    { logLabel: "Klaida gaunant veisles:", fallbackMessage: "Nepavyko gauti veislių." },
  ),
);

/**
 * GET /api/pets/:id – gyvūno detalės (404, jei nerastas)
 */
router.get(
  "/:id",
  asyncRoute(
    async (req, res) => {
      res.json(await petService.getPetById(req.params.id));
    },
    {
      logLabel: "Klaida gaunant gyvūno detales:",
      fallbackMessage: "Sistemos klaida bandant gauti gyvūno duomenis.",
    },
  ),
);

/**
 * POST /api/pets/broadcast-status – AC1.2: statuso pasikeitimas realiu laiku (Socket.IO)
 */
router.post("/broadcast-status", (req, res) => {
  const io = req.app.get("io");
  io.emit("StatusChanged", {
    message: "Gyvūno statusas pasikeitė!",
    updateAt: new Date(),
  });
  res.json({ success: true, message: "Real-time pranešimas išsiųstas" });
});

// Sub-maršrutai montuojami po pagrindinių, kad išliktų ta pati maršrutų tikrinimo tvarka.
router.use("/", petReservationRoutes);
router.use("/favorites", favoriteRoutes);

module.exports = router;
