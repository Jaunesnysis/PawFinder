// HTTP lygio charakterizacijos testai /api/pets maršrutams (2 ND, parašyti PRIEŠ pertvarkymą).
// Naudojamas tikras petService; mock'inami tik infrastruktūros ir kitų modulių sluoksniai,
// todėl testai nepriklauso nuo to, kaip maršrutai išskaidyti į failus.
jest.mock("../../Infrastructure/petRepository");
jest.mock("../../../Reservations/Application/reservationService");
jest.mock("../../../Notifications/Application/notificationService");
jest.mock("../../../../Infrastructure/db", () => ({ query: jest.fn() }));

const express = require("express");
const request = require("supertest");
const petRepository = require("../../Infrastructure/petRepository");
const reservationService = require("../../../Reservations/Application/reservationService");
const petRoutes = require("../petRoutes");
const { NotFoundError } = require("../../../../Infrastructure/Errors/errors");

const io = { emit: jest.fn() };
const app = express();
app.use(express.json());
app.set("io", io);
app.use("/api/pets", petRoutes);

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => console.error.mockRestore());

const boom = () => new Error("connection refused: secret-host:5432");

describe("GET /api/pets/mainAnimals", () => {
  test("200 ir perduoda visus 9 filtrus iš query", async () => {
    petRepository.getAllAvailablePets.mockResolvedValue([{ id: 1 }]);
    const res = await request(app).get("/api/pets/mainAnimals?species=Šuo&ageMin=2&city=Vilnius");
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ id: 1 }]);
    expect(petRepository.getAllAvailablePets).toHaveBeenCalledWith({
      species: "Šuo",
      breed: undefined,
      size: undefined,
      activity: undefined,
      city: "Vilnius",
      ageMin: "2",
      ageMax: undefined,
      weightMin: undefined,
      weightMax: undefined,
    });
  });

  test("500 su bendru pranešimu", async () => {
    petRepository.getAllAvailablePets.mockRejectedValue(boom());
    const res = await request(app).get("/api/pets/mainAnimals");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Nepavyko užkrauti pagrindinio sąrašo." });
  });
});

describe("GET /api/pets?city=", () => {
  test("400 be miesto", async () => {
    const res = await request(app).get("/api/pets");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: "Miestas yra privalomas. Prašome nurodyti ?city=MiestoPavadinimas",
    });
  });

  test("200 su miestu", async () => {
    petRepository.findAvailableByCity.mockResolvedValue([{ id: 2 }]);
    const res = await request(app).get("/api/pets?city=Kaunas");
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ id: 2 }]);
    expect(petRepository.findAvailableByCity).toHaveBeenCalledWith("Kaunas");
  });

  test("500 su bendru pranešimu", async () => {
    petRepository.findAvailableByCity.mockRejectedValue(boom());
    const res = await request(app).get("/api/pets?city=Kaunas");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Įvyko nenumatyta serverio klaida." });
  });
});

describe("GET /api/pets/breeds", () => {
  test("200 su veislių sąrašu", async () => {
    petRepository.getDistinctBreeds.mockResolvedValue(["Taksas"]);
    const res = await request(app).get("/api/pets/breeds?species=dog");
    expect(res.status).toBe(200);
    expect(res.body).toEqual(["Taksas"]);
    expect(petRepository.getDistinctBreeds).toHaveBeenCalledWith("dog");
  });

  test("klaida – 500", async () => {
    petRepository.getDistinctBreeds.mockRejectedValue(boom());
    const res = await request(app).get("/api/pets/breeds?species=dog");
    expect(res.status).toBe(500);
  });
});

describe("GET /api/pets/:id", () => {
  test("200 su gyvūnu", async () => {
    petRepository.findPetById.mockResolvedValue({ id: 5, name: "Rikis" });
    const res = await request(app).get("/api/pets/5");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: 5, name: "Rikis" });
  });

  test("404 kai nerastas", async () => {
    petRepository.findPetById.mockResolvedValue(null);
    const res = await request(app).get("/api/pets/5");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Apgailestaujame, šis gyvūnas nerastas." });
  });

  test("500 kai DB klaida, vidinė klaida klientui nerodoma", async () => {
    petRepository.findPetById.mockRejectedValue(boom());
    const res = await request(app).get("/api/pets/5");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Sistemos klaida bandant gauti gyvūno duomenis." });
  });
});

describe("POST /api/pets/broadcast-status", () => {
  test("transliuoja StatusChanged ir grąžina success", async () => {
    const res = await request(app).post("/api/pets/broadcast-status");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, message: "Real-time pranešimas išsiųstas" });
    expect(io.emit).toHaveBeenCalledWith(
      "StatusChanged",
      expect.objectContaining({ message: "Gyvūno statusas pasikeitė!" }),
    );
  });
});

describe("GET /api/pets/:id/timeslots", () => {
  test("200 su nurodyta data", async () => {
    reservationService.getAvailableTimeslots.mockResolvedValue([{ reservation_start: "09:00:00" }]);
    const res = await request(app).get("/api/pets/5/timeslots?date=2026-12-01");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ pet_id: 5, date: "2026-12-01", slots: [{ reservation_start: "09:00:00" }] });
    expect(reservationService.getAvailableTimeslots).toHaveBeenCalledWith(5, "2026-12-01");
  });

  test("be datos naudojama šiandiena", async () => {
    reservationService.getAvailableTimeslots.mockResolvedValue([]);
    const today = new Date().toISOString().split("T")[0];
    const res = await request(app).get("/api/pets/5/timeslots");
    expect(res.body.date).toBe(today);
  });

  test("serviso klaida su statusu perduodama klientui", async () => {
    reservationService.getAvailableTimeslots.mockRejectedValue({ status: 404, message: "Pet not found" });
    const res = await request(app).get("/api/pets/5/timeslots?date=2026-12-01");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Pet not found" });
  });

  test("klaida be statuso ir pranešimo – 500 su numatytuoju pranešimu", async () => {
    reservationService.getAvailableTimeslots.mockRejectedValue({});
    const res = await request(app).get("/api/pets/5/timeslots?date=2026-12-01");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Nepavyko gauti laisvų slotų." });
  });
});

describe("POST /api/pets/reservations", () => {
  const body = { user_id: "1", pet_id: "2", date: "2026-12-01", reservation_start: "10:00", reservation_end: "11:00" };

  test.each(["user_id", "pet_id", "date", "reservation_start", "reservation_end"])(
    "400 kai trūksta %s",
    async (field) => {
      const res = await request(app).post("/api/pets/reservations").send({ ...body, [field]: undefined });
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: "Trūksta duomenų." });
    },
  );

  test("201 ir ID paverčiami skaičiais", async () => {
    reservationService.createReservation.mockResolvedValue({ reservation_id: 9 });
    const res = await request(app).post("/api/pets/reservations").send(body);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ message: "Reservation successfully created.", reservation: { reservation_id: 9 } });
    expect(reservationService.createReservation).toHaveBeenCalledWith({
      user_id: 1,
      pet_id: 2,
      date: "2026-12-01",
      reservation_start: "10:00",
      reservation_end: "11:00",
    });
  });

  test("serviso klaida su statusu (409)", async () => {
    reservationService.createReservation.mockRejectedValue({ status: 409, message: "Time slot already taken" });
    const res = await request(app).post("/api/pets/reservations").send(body);
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: "Time slot already taken" });
  });
});

describe("POST /api/pets/reservations/:id/cancel", () => {
  // 2 ND fix: anksčiau 500 { error: "Reservation not found" }
  test("nežinoma rezervacija – 404", async () => {
    petRepository.cancelReservation.mockRejectedValue(new NotFoundError("Reservation not found"));
    const res = await request(app).post("/api/pets/reservations/3/cancel");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Reservation not found" });
    expect(petRepository.cancelReservation).toHaveBeenCalledWith(3);
  });
});

describe("/api/pets/favorites", () => {
  test("GET /favorites/:userid – 200 sąrašas", async () => {
    petRepository.getFavoritesByUser.mockResolvedValue([{ id: 1 }]);
    const res = await request(app).get("/api/pets/favorites/4");
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ id: 1 }]);
    expect(petRepository.getFavoritesByUser).toHaveBeenCalledWith(4);
  });

  // 2 ND fix: anksčiau 500 { error: "Nepavyko gauti mėgstamiausių gyvūnų." }
  test("GET /favorites/:userid – neteisingas ID -> 400", async () => {
    const res = await request(app).get("/api/pets/favorites/abc");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Neteisingas user ID." });
  });

  test("GET /favorites/:userId/:petId – { isFavorite }", async () => {
    petRepository.isFavorite.mockResolvedValue(true);
    const res = await request(app).get("/api/pets/favorites/4/5");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ isFavorite: true });
  });

  // 2 ND fix: anksčiau 500 { error: "db" } (vidinė klaida klientui)
  test("GET /favorites/:userId/:petId – klaida -> 500 be vidinio teksto", async () => {
    petRepository.isFavorite.mockRejectedValue(new Error("db"));
    const res = await request(app).get("/api/pets/favorites/4/5");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Nepavyko patikrinti mėgstamiausio gyvūno." });
  });

  test("POST /favorites/:userId/:petId – 200 rezultatas", async () => {
    petRepository.findPetById.mockResolvedValue({ id: 5 });
    petRepository.addFavorite.mockResolvedValue({ id: 77 });
    const res = await request(app).post("/api/pets/favorites/4/5");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: 77 });
    expect(petRepository.addFavorite).toHaveBeenCalledWith(4, 5);
  });

  // 2 ND fix: anksčiau 500
  test("POST /favorites/:userId/:petId – neteisingi ID -> 400 'Neteisingi ID.'", async () => {
    const res = await request(app).post("/api/pets/favorites/x/5");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Neteisingi ID." });
  });

  // 2 ND fix: anksčiau 500
  test("POST /favorites/:userId/:petId – gyvūnas nerastas -> 404 'Gyvūnas nerastas.'", async () => {
    petRepository.findPetById.mockResolvedValue(null);
    const res = await request(app).post("/api/pets/favorites/4/5");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Gyvūnas nerastas." });
  });

  test("DELETE /favorites/:userId/:petId – 200 rezultatas", async () => {
    petRepository.removeFavorite.mockResolvedValue({ id: 77 });
    const res = await request(app).delete("/api/pets/favorites/4/5");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: 77 });
  });

  // 2 ND fix: anksčiau klientui grąžindavo DB klaidos tekstą (host:port)
  test("DELETE /favorites/:userId/:petId – DB klaida -> 500 be vidinio teksto", async () => {
    petRepository.removeFavorite.mockRejectedValue(boom());
    const res = await request(app).delete("/api/pets/favorites/4/5");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Nepavyko pašalinti iš mėgstamiausių." });
  });
});
