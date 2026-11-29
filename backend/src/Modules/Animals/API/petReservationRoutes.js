// Su rezervacijomis susiję /api/pets maršrutai (laisvi laikai, rezervacijos kūrimas, atšaukimas).
// Išskirti iš petRoutes.js; keliai nepasikeitė. Visa rezervacijų logika pasiekiama tik per
// petService, todėl API sluoksnis nebepriklauso tiesiogiai nuo Reservations modulio.
// TODO(US-15): ilgainiui šiuos maršrutus perkelti į Reservations modulį.
const express = require("express");
const router = express.Router();

const petService = require("../Application/petService");

router.get("/:id/timeslots", async (req, res) => {
  try {
    const petId = parseInt(req.params.id, 10);
    const date = req.query.date || new Date().toISOString().split("T")[0];

    const slots = await petService.getAvailableTimeslots(petId, date);
    res.json({ pet_id: petId, date, slots });
  } catch (error) {
    console.error("Klaida gaunant laisvus slotus:", error);
    res
      .status(error.status || 500)
      .json({ error: error.message || "Nepavyko gauti laisvų slotų." });
  }
});

const REQUIRED_RESERVATION_FIELDS = ["user_id", "pet_id", "date", "reservation_start", "reservation_end"];

router.post("/reservations", async (req, res) => {
  try {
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

    res
      .status(201)
      .json({ message: "Reservation successfully created.", reservation });
  } catch (error) {
    console.error("Klaida kuriant rezervaciją:", error);
    res
      .status(error.status || 500)
      .json({ error: error.message || "Nepavyko sukurti rezervacijos." });
  }
});

router.post("/reservations/:id/cancel", async (req, res) => {
  try {
    const reservationId = parseInt(req.params.id);
    const reservation = await petService.cancelReservation(reservationId);
    res.json(reservation);
  } catch (error) {
    console.error("Klaida atšaukiant rezervaciją:", error);
    res
      .status(500)
      .json({ error: error.message || "Nepavyko atšaukti rezervacijos." });
  }
});

module.exports = router;
