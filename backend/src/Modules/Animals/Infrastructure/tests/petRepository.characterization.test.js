// Charakterizacijos testai petRepository.js (2 ND, parašyti PRIEŠ pertvarkymą).
// Jie fiksuoja dabartinę elgseną: kokia SQL užklausa siunčiama, kokie parametrai,
// kas grąžinama ir kaip perduodamos klaidos. DB pakeista mock'u.
jest.mock("../../../../Infrastructure/db", () => ({ query: jest.fn() }));

const db = require("../../../../Infrastructure/db");
const repo = require("../petRepository");
const { Pet } = require("../../Domain/Pet");

const row = (over = {}) => ({ pet_id: 1, name: "Rikis", species: "Šuo", city: "Vilnius", ...over });
const lastCall = () => db.query.mock.calls[db.query.mock.calls.length - 1];

beforeEach(() => {
  db.query.mockReset();
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => console.error.mockRestore());

describe("getAllAvailablePets – dinaminis filtrų SQL", () => {
  beforeEach(() => db.query.mockResolvedValue({ rows: [] }));

  test("be filtrų siunčia bazinę užklausą be parametrų", async () => {
    await repo.getAllAvailablePets();
    expect(lastCall()).toEqual(["SELECT * FROM pets WHERE 1=1", []]);
  });

  test("tuščias filtrų objektas – ta pati bazinė užklausa", async () => {
    await repo.getAllAvailablePets({});
    expect(lastCall()).toEqual(["SELECT * FROM pets WHERE 1=1", []]);
  });

  test.each([
    ["species", "Šuo", "species = $1", "Šuo"],
    ["breed", "Labradoras", "breed = $1", "Labradoras"],
    ["size", "large", "size = $1", "large"],
    ["activity", "high", "activity_level = $1", "high"],
    ["city", "Vilnius", "city = $1", "Vilnius"],
    ["ageMin", "2", "age >= $1", 2],
    ["ageMax", "8", "age <= $1", 8],
    ["weightMin", "5", "weight >= $1", 5],
    ["weightMax", "30", "weight <= $1", 30],
  ])("filtras %s -> ' AND %s'", async (key, value, sql, expectedValue) => {
    await repo.getAllAvailablePets({ [key]: value });
    expect(lastCall()).toEqual([`SELECT * FROM pets WHERE 1=1 AND ${sql}`, [expectedValue]]);
  });

  test("visi filtrai – fiksuota tvarka ir numeracija $1..$9, skaitiniai paverčiami Number", async () => {
    await repo.getAllAvailablePets({
      weightMax: "30",
      species: "Šuo",
      city: "Vilnius",
      ageMin: "1",
      breed: "Mišrūnas",
      size: "medium",
      activity: "low",
      ageMax: "10",
      weightMin: "3",
    });
    expect(lastCall()).toEqual([
      "SELECT * FROM pets WHERE 1=1" +
        " AND species = $1 AND breed = $2 AND size = $3 AND activity_level = $4 AND city = $5" +
        " AND age >= $6 AND age <= $7 AND weight >= $8 AND weight <= $9",
      ["Šuo", "Mišrūnas", "medium", "low", "Vilnius", 1, 10, 3, 30],
    ]);
  });

  test("falsy reikšmės (undefined, '', 0) ignoruojamos", async () => {
    await repo.getAllAvailablePets({ species: undefined, city: "", ageMin: 0, breed: "Taksas" });
    expect(lastCall()).toEqual(["SELECT * FROM pets WHERE 1=1 AND breed = $1", ["Taksas"]]);
  });

  test("nežinomi raktai ignoruojami", async () => {
    await repo.getAllAvailablePets({ color: "black", status: "available" });
    expect(lastCall()).toEqual(["SELECT * FROM pets WHERE 1=1", []]);
  });

  test("eilutes paverčia Pet objektais (pet_id -> id)", async () => {
    db.query.mockResolvedValue({ rows: [row({ pet_id: 7 })] });
    const result = await repo.getAllAvailablePets({});
    expect(result[0]).toBeInstanceOf(Pet);
    expect(result[0].id).toBe(7);
  });

  test("DB klaida perduodama kviečiančiajam", async () => {
    db.query.mockRejectedValue(new Error("db down"));
    await expect(repo.getAllAvailablePets({})).rejects.toThrow("db down");
  });
});

describe("findAvailableByCity", () => {
  test("filtruoja pagal status = 'available' ir ILIKE miestą", async () => {
    db.query.mockResolvedValue({ rows: [row()] });
    const result = await repo.findAvailableByCity("vilnius");
    const [sql, params] = lastCall();
    expect(sql).toContain("p.status = 'available' AND p.city ILIKE $1");
    expect(sql).toContain("json_agg");
    expect(params).toEqual(["vilnius"]);
    expect(result[0]).toBeInstanceOf(Pet);
  });

  test("DB klaida perduodama toliau", async () => {
    db.query.mockRejectedValue(new Error("timeout"));
    await expect(repo.findAvailableByCity("Kaunas")).rejects.toThrow("timeout");
  });
});

describe("findAvailableByShelterId", () => {
  test("grąžina prieglaudos laisvus gyvūnus", async () => {
    db.query.mockResolvedValue({ rows: [row(), row({ pet_id: 2 })] });
    const result = await repo.findAvailableByShelterId(3);
    expect(lastCall()).toEqual(["SELECT * FROM pets WHERE status = 'available' AND shelter_id = $1", [3]]);
    expect(result).toHaveLength(2);
    expect(result[1]).toBeInstanceOf(Pet);
  });
});

describe("findPetById", () => {
  test("rado – grąžina Pet su nuotraukomis", async () => {
    db.query.mockResolvedValue({
      rows: [row({ pet_id: 5, images: [{ image_id: 1, url: "a.png", is_primary: true }] })],
    });
    const pet = await repo.findPetById(5);
    expect(lastCall()[1]).toEqual([5]);
    expect(lastCall()[0]).toContain("WHERE p.pet_id = $1");
    expect(pet).toBeInstanceOf(Pet);
    expect(pet.getPrimaryImageUrl()).toBe("a.png");
  });

  test("nerado – grąžina null", async () => {
    db.query.mockResolvedValue({ rows: [] });
    await expect(repo.findPetById(99)).resolves.toBeNull();
  });

  test("DB klaida – metama klaida su originaliu pranešimu", async () => {
    db.query.mockRejectedValue(new Error("syntax error"));
    await expect(repo.findPetById("abc")).rejects.toThrow("syntax error");
  });
});

describe("getDistinctBreeds", () => {
  test.each([
    ["dog", "Šuo"],
    ["cat", "Katė"],
    ["Šuo", "Šuo"],
    [undefined, undefined],
  ])("rūšis %s užklausoje tampa %s", async (input, mapped) => {
    db.query.mockResolvedValue({ rows: [{ breed: "A" }, { breed: "B" }] });
    const breeds = await repo.getDistinctBreeds(input);
    expect(lastCall()[0]).toBe(
      "SELECT DISTINCT breed FROM pets WHERE breed IS NOT NULL AND species ILIKE $1 ORDER BY breed",
    );
    expect(lastCall()[1]).toEqual([mapped]);
    expect(breeds).toEqual(["A", "B"]);
  });
});

describe("mėgstamiausi gyvūnai", () => {
  test("addFavorite – jau yra: { alreadyExists: true }, INSERT nevykdomas", async () => {
    db.query.mockResolvedValueOnce({ rows: [{ user_id: 1, pet_id: 2 }] });
    await expect(repo.addFavorite(1, 2)).resolves.toEqual({ alreadyExists: true });
    expect(db.query).toHaveBeenCalledTimes(1);
    expect(db.query.mock.calls[0][1]).toEqual([1, 2]);
  });

  test("addFavorite – naujas: INSERT su parametrais [userId, petId], grąžina eilutę", async () => {
    db.query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ id: 10 }] });
    await expect(repo.addFavorite(1, 2)).resolves.toEqual({ id: 10 });
    expect(db.query.mock.calls[1][0]).toContain("INSERT INTO favourites (pet_id, user_id, date)");
    expect(db.query.mock.calls[1][0]).toContain("VALUES ($2, $1, NOW())");
    expect(db.query.mock.calls[1][1]).toEqual([1, 2]);
  });

  test("addFavorite – DB klaida perduodama", async () => {
    db.query.mockRejectedValue(new Error("fk violation"));
    await expect(repo.addFavorite(1, 2)).rejects.toThrow("fk violation");
  });

  test("removeFavorite – DELETE ... RETURNING, grąžina pašalintą eilutę", async () => {
    db.query.mockResolvedValue({ rows: [{ id: 3 }] });
    await expect(repo.removeFavorite(1, 2)).resolves.toEqual({ id: 3 });
    expect(lastCall()[0]).toContain("DELETE FROM favourites");
    expect(lastCall()[1]).toEqual([1, 2]);
  });

  test("removeFavorite – nieko nebuvo: undefined", async () => {
    db.query.mockResolvedValue({ rows: [] });
    await expect(repo.removeFavorite(1, 2)).resolves.toBeUndefined();
  });

  test("removeFavorite – DB klaida perduodama", async () => {
    db.query.mockRejectedValue(new Error("x"));
    await expect(repo.removeFavorite(1, 2)).rejects.toThrow("x");
  });

  test("getFavoritesByUser – JOIN su pets, grąžina Pet objektus", async () => {
    db.query.mockResolvedValue({ rows: [row({ pet_id: 4 })] });
    const pets = await repo.getFavoritesByUser(1);
    expect(lastCall()[0]).toContain("JOIN pets p ON p.pet_id = f.pet_id");
    expect(lastCall()[1]).toEqual([1]);
    expect(pets[0]).toBeInstanceOf(Pet);
    expect(pets[0].id).toBe(4);
  });

  test("getFavoritesByUser – DB klaida perduodama", async () => {
    db.query.mockRejectedValue(new Error("y"));
    await expect(repo.getFavoritesByUser(1)).rejects.toThrow("y");
  });

  test.each([
    [[{ id: 1 }], true],
    [[], false],
  ])("isFavorite – eilutės %j -> %s", async (rows, expected) => {
    db.query.mockResolvedValue({ rows });
    await expect(repo.isFavorite(1, 2)).resolves.toBe(expected);
    expect(lastCall()[1]).toEqual([1, 2]);
  });

  test("isFavorite – DB klaida perduodama", async () => {
    db.query.mockRejectedValue(new Error("z"));
    await expect(repo.isFavorite(1, 2)).rejects.toThrow("z");
  });
});

describe("cancelReservation (atminties rezervacijos)", () => {
  // Rezervacijų atminties masyvas niekada neužpildomas (createReservation niekas nekviečia),
  // todėl atšaukimas visada baigiasi klaida. Testas fiksuoja šią dabartinę elgseną.
  test("nežinoma rezervacija – 'Reservation not found'", async () => {
    await expect(repo.cancelReservation(1)).rejects.toThrow("Reservation not found");
  });
});
