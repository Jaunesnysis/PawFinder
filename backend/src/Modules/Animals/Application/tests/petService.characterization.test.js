// Charakterizacijos testai petService.js (2 ND, parašyti PRIEŠ pertvarkymą).
jest.mock("../../Infrastructure/petRepository");
jest.mock("../../../Notifications/Application/notificationService");
jest.mock("../../../Reservations/Application/reservationService");
jest.mock("../../../../Infrastructure/db", () => ({ query: jest.fn() }));

const petService = require("../petService");
const petRepository = require("../../Infrastructure/petRepository");
const notificationService = require("../../../Notifications/Application/notificationService");
const reservationService = require("../../../Reservations/Application/reservationService");

beforeEach(() => jest.resetAllMocks());

describe("delegavimas į repository / kitus modulius", () => {
  test("getAllAvailablePets perduoda filtrus", async () => {
    petRepository.getAllAvailablePets.mockResolvedValue(["p"]);
    await expect(petService.getAllAvailablePets({ city: "Vilnius" })).resolves.toEqual(["p"]);
    expect(petRepository.getAllAvailablePets).toHaveBeenCalledWith({ city: "Vilnius" });
  });

  test("getAllAvailablePets be argumentų perduoda {}", async () => {
    petRepository.getAllAvailablePets.mockResolvedValue([]);
    await petService.getAllAvailablePets();
    expect(petRepository.getAllAvailablePets).toHaveBeenCalledWith({});
  });

  test("getDistinctBreeds", async () => {
    petRepository.getDistinctBreeds.mockResolvedValue(["Taksas"]);
    await expect(petService.getDistinctBreeds("dog")).resolves.toEqual(["Taksas"]);
    expect(petRepository.getDistinctBreeds).toHaveBeenCalledWith("dog");
  });

  test("createReservation deleguoja į Reservations modulį", async () => {
    reservationService.createReservation.mockResolvedValue({ reservation_id: 1 });
    const data = { user_id: 1, pet_id: 2 };
    await expect(petService.createReservation(data)).resolves.toEqual({ reservation_id: 1 });
    expect(reservationService.createReservation).toHaveBeenCalledWith(data);
  });

  test("isFavorite perduoda ID be konvertavimo", async () => {
    petRepository.isFavorite.mockResolvedValue(true);
    await expect(petService.isFavorite("1", "2")).resolves.toBe(true);
    expect(petRepository.isFavorite).toHaveBeenCalledWith("1", "2");
  });
});

describe("getPetById", () => {
  test("rado – grąžina gyvūną", async () => {
    petRepository.findPetById.mockResolvedValue({ id: 5 });
    await expect(petService.getPetById("5")).resolves.toEqual({ id: 5 });
    expect(petRepository.findPetById).toHaveBeenCalledWith("5");
  });

  test("nerado – klaida su 'nerastas' tekstu", async () => {
    petRepository.findPetById.mockResolvedValue(null);
    await expect(petService.getPetById("5")).rejects.toThrow("Apgailestaujame, šis gyvūnas nerastas.");
  });
});

describe("mėgstamiausių ID validacija", () => {
  test.each([
    ["abc", "1"],
    ["1", "abc"],
    [undefined, "1"],
    ["", ""],
  ])("addFavorite(%p, %p) – 'Neteisingi ID.'", async (u, p) => {
    await expect(petService.addFavorite(u, p)).rejects.toThrow("Neteisingi ID.");
    expect(petRepository.addFavorite).not.toHaveBeenCalled();
  });

  test("addFavorite – gyvūnas neegzistuoja", async () => {
    petRepository.findPetById.mockResolvedValue(null);
    await expect(petService.addFavorite("1", "2")).rejects.toThrow("Gyvūnas nerastas.");
    expect(petRepository.addFavorite).not.toHaveBeenCalled();
  });

  test("addFavorite – ID paverčiami skaičiais (parseInt semantika: '12abc' -> 12)", async () => {
    petRepository.findPetById.mockResolvedValue({ id: 12 });
    petRepository.addFavorite.mockResolvedValue({ ok: 1 });
    await expect(petService.addFavorite("3", "12abc")).resolves.toEqual({ ok: 1 });
    expect(petRepository.findPetById).toHaveBeenCalledWith(12);
    expect(petRepository.addFavorite).toHaveBeenCalledWith(3, 12);
  });

  test.each([
    ["x", "1"],
    ["1", "y"],
  ])("removeFavorite(%p, %p) – 'Neteisingi ID.'", async (u, p) => {
    await expect(petService.removeFavorite(u, p)).rejects.toThrow("Neteisingi ID.");
    expect(petRepository.removeFavorite).not.toHaveBeenCalled();
  });

  test("removeFavorite – skaitiniai ID", async () => {
    petRepository.removeFavorite.mockResolvedValue({ id: 1 });
    await expect(petService.removeFavorite("4", "5")).resolves.toEqual({ id: 1 });
    expect(petRepository.removeFavorite).toHaveBeenCalledWith(4, 5);
  });

  test("getFavoritesByUserId – neteisingas ID", async () => {
    await expect(petService.getFavoritesByUserId("abc")).rejects.toThrow("Neteisingas user ID.");
  });

  test("getFavoritesByUserId – skaitinis ID", async () => {
    petRepository.getFavoritesByUser.mockResolvedValue([]);
    await petService.getFavoritesByUserId("8");
    expect(petRepository.getFavoritesByUser).toHaveBeenCalledWith(8);
  });
});

describe("cancelReservation", () => {
  const reservation = {
    reservation_id: 11,
    pet_id: 7,
    date: "2026-12-01",
    reservation_start: "10:00:00",
    reservation_end: "11:00:00",
  };
  // Gyvūnas pateikiamas abiem būdais (per sąrašą ir pagal ID), kad testas tikrintų
  // elgseną (kokį pranešimą sukuria), o ne tai, kaip gyvūnas surandamas.
  const pet = { id: 7, pet_id: 7, shelter_id: 3, name: "Rikis" };

  test("sukuria atšaukimo pranešimą prieglaudai ir grąžina rezervaciją", async () => {
    petRepository.cancelReservation.mockResolvedValue(reservation);
    petRepository.getAllAvailablePets.mockResolvedValue([pet]);
    petRepository.findPetById.mockResolvedValue(pet);

    await expect(petService.cancelReservation(11)).resolves.toBe(reservation);
    expect(notificationService.createCancellationNotification).toHaveBeenCalledWith(
      3,
      11,
      "Rikis",
      "2026-12-01",
      "10:00:00",
      "11:00:00",
    );
  });

  test("rezervacija nerasta – klaida perduodama, pranešimas nesiunčiamas", async () => {
    petRepository.cancelReservation.mockRejectedValue(new Error("Reservation not found"));
    await expect(petService.cancelReservation(1)).rejects.toThrow("Reservation not found");
    expect(notificationService.createCancellationNotification).not.toHaveBeenCalled();
  });

  test("gyvūnas nerastas – atmetama, pranešimas nesiunčiamas", async () => {
    petRepository.cancelReservation.mockResolvedValue(reservation);
    petRepository.getAllAvailablePets.mockResolvedValue([]);
    petRepository.findPetById.mockResolvedValue(null);
    await expect(petService.cancelReservation(11)).rejects.toThrow();
    expect(notificationService.createCancellationNotification).not.toHaveBeenCalled();
  });
});

describe("klaidų tipai (2 ND fix)", () => {
  const { NotFoundError, ValidationError } = require("../../../../Infrastructure/Errors/errors");

  test("neteisingi ID -> ValidationError (400)", async () => {
    await expect(petService.addFavorite("x", "1")).rejects.toBeInstanceOf(ValidationError);
    await expect(petService.getFavoritesByUserId("x")).rejects.toMatchObject({ status: 400 });
  });

  test("nerastas gyvūnas -> NotFoundError (404)", async () => {
    petRepository.findPetById.mockResolvedValue(null);
    await expect(petService.getPetById("1")).rejects.toBeInstanceOf(NotFoundError);
    await expect(petService.addFavorite("1", "2")).rejects.toMatchObject({ status: 404 });
  });
});
