// Su rezervacijomis susiję /api/pets maršrutai (laisvi laikai, rezervacijos kūrimas, atšaukimas).
// Išskirti iš petRoutes.js; keliai nepasikeitė. Visa rezervacijų logika pasiekiama tik per
// petService, todėl API sluoksnis nebepriklauso tiesiogiai nuo Reservations modulio.
// TODO(US-15): ilgainiui šiuos maršrutus perkelti į Reservations modulį.
const express = require("express");
const router = express.Router();

const petService = require("../Application/petService");
const { asyncRoute } = require("../../../Infrastructure/Http/asyncRoute");

const REQUIRED_RESERVATION_FIELDS = ["user_id", "pet_id", "date", "reservation_start", "reservation_end"];

const today = () => new Date().toISOString().split("T")[0];

router.get(
  "/:id/timeslots",
  asyncRoute(
    async (req, res) => {
      const petId = parseInt(req.params.id, 10);
      const date = req.query.date || today();
      const slots = await petService.getAvailableTimeslots(petId, date);
      res.json({ pet_id: petId, date, slots });
    },
    { logLabel: "Klaida gaunant laisvus slotus:", fallbackMessage: "Nepavyko gauti laisvų slotų.", exposeMessage: true },
  ),
);

router.post(
  "/reservations",
  asyncRoute(
    async (req, res) => {
      if (REQUIRED_RESERVATION_FIELDS.some((field) => !req.body[field])) {
        return res.status(400).json({ error: "Trūksta duomenų." });
      }

      const { user_id, pet_id, date, reservation_start, reservation_end } = req.body;
      const reservation = await petService.createReservation({
        user_id: parseInt(user_id),
        pet_id: parseInt(pet_id),
        date,
        reservation_start,
        reservation_end,
      });

      res.status(201).json({ message: "Reservation successfully created.", reservation });
    },
    { logLabel: "Klaida kuriant rezervaciją:", fallbackMessage: "Nepavyko sukurti rezervacijos.", exposeMessage: true },
  ),
);

router.post(
  "/reservations/:id/cancel",
  asyncRoute(
    async (req, res) => {
      const reservation = await petService.cancelReservation(parseInt(req.params.id));
      res.json(reservation);
    },
    { logLabel: "Klaida atšaukiant rezervaciją:", fallbackMessage: "Nepavyko atšaukti rezervacijos.", exposeMessage: true },
  ),
);

module.exports = router;
