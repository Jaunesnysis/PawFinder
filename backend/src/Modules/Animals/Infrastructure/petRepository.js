const db = require("../../../Infrastructure/db");
const { Pet } = require("../Domain/Pet");
const { AppError, NotFoundError } = require("../../../Infrastructure/Errors/errors");

// Klaidų tvarkymo taisyklė visam failui: repository klaidų negaudo ir nelogina.
// DB klaidos perduodamos aukštyn ir apdorojamos API sluoksnyje (vienoje vietoje).

const toPets = (rows) => rows.map((row) => new Pet(row));

// Gyvūno eilutė kartu su jo nuotraukomis (JSON masyvu).
const PET_WITH_IMAGES_SELECT = `
        SELECT p.*,
        COALESCE(
            (SELECT json_agg(json_build_object(
                'image_id', img.image_id,
                'url', img.image_url,
                'is_primary', img.is_primary
            ))
             FROM pet_images img
             WHERE img.pet_id = p.pet_id),
        '[]') as images
        FROM pets p`;

// getAllAvailablePets filtrai: užklausos raktas -> SQL sąlyga.
// Tvarka svarbi: pagal ją numeruojami parametrai $1..$n.
const PET_FILTERS = [
  { key: "species", condition: "species =" },
  { key: "breed", condition: "breed =" },
  { key: "size", condition: "size =" },
  { key: "activity", condition: "activity_level =" },
  { key: "city", condition: "city =" },
  { key: "ageMin", condition: "age >=", toValue: Number },
  { key: "ageMax", condition: "age <=", toValue: Number },
  { key: "weightMin", condition: "weight >=", toValue: Number },
  { key: "weightMax", condition: "weight <=", toValue: Number },
];

/**
 * Iš filtrų objekto sudaro WHERE dalį ir parametrų masyvą.
 * Filtrai su falsy reikšme (undefined, "", 0) praleidžiami.
 */
const buildFilterClause = (filters) => {
  const values = [];
  let clause = "";

  for (const { key, condition, toValue = (v) => v } of PET_FILTERS) {
    if (!filters[key]) continue;
    values.push(toValue(filters[key]));
    clause += ` AND ${condition} $${values.length}`;
  }

  return { clause, values };
};

const findAvailableByCity = async (city) => {
  const query = `${PET_WITH_IMAGES_SELECT}
        WHERE p.status = 'available' AND p.city ILIKE $1
    `;
  const result = await db.query(query, [city]);
  return toPets(result.rows);
};

const getAllAvailablePets = async (filters = {}) => {
  const { clause, values } = buildFilterClause(filters);
  const result = await db.query(`SELECT * FROM pets WHERE 1=1${clause}`, values);
  return toPets(result.rows);
};

const findAvailableByShelterId = async (shelterId) => {
  const result = await db.query(
    "SELECT * FROM pets WHERE status = 'available' AND shelter_id = $1",
    [shelterId],
  );
  return toPets(result.rows);
};

const findPetById = async (id) => {
  const query = `${PET_WITH_IMAGES_SELECT}
        WHERE p.pet_id = $1
    `;
  const result = await db.query(query, [id]);
  return result.rows[0] ? new Pet(result.rows[0]) : null;
};

const SPECIES_ALIASES = { dog: "Šuo", cat: "Katė" };

const getDistinctBreeds = async (species) => {
  const result = await db.query(
    "SELECT DISTINCT breed FROM pets WHERE breed IS NOT NULL AND species ILIKE $1 ORDER BY breed",
    [SPECIES_ALIASES[species] || species],
  );
  return result.rows.map((row) => row.breed);
};

const isFavorite = async (userId, petId) => {
  const result = await db.query(
    "SELECT * FROM favourites WHERE user_id = $1 AND pet_id = $2",
    [userId, petId],
  );
  return result.rows.length > 0;
};

const addFavorite = async (userId, petId) => {
  if (await isFavorite(userId, petId)) {
    return { alreadyExists: true };
  }

  const result = await db.query(
    `INSERT INTO favourites (pet_id, user_id, date)
      VALUES ($2, $1, NOW())
      RETURNING *`,
    [userId, petId],
  );
  return result.rows[0];
};

const removeFavorite = async (userId, petId) => {
  const result = await db.query(
    "DELETE FROM favourites WHERE user_id = $1 AND pet_id = $2 RETURNING *",
    [userId, petId],
  );
  return result.rows[0];
};

const getFavoritesByUser = async (userId) => {
  const result = await db.query(
    `SELECT p.*
      FROM favourites f
      JOIN pets p ON p.pet_id = f.pet_id
      WHERE f.user_id = $1`,
    [userId],
  );
  return toPets(result.rows);
};

// Laikina atminties rezervacijų saugykla (iš ankstesnės versijos).
// Rezervacijų kūrimą jau tvarko Reservations modulis, todėl čia rezervacijos niekada neatsiranda.
// TODO(US-15): atšaukimą perkelti į Reservations modulį ir šią funkciją pašalinti.
const inMemoryReservations = [];

const cancelReservation = async (reservationId) => {
  const reservation = inMemoryReservations.find((r) => r.reservation_id === reservationId);
  if (!reservation) throw new NotFoundError("Reservation not found");
  if (reservation.status === "cancelled") throw new AppError(409, "Already cancelled");

  reservation.status = "cancelled";
  reservation.cancelled_at = new Date();
  return reservation;
};

module.exports = {
  findAvailableByCity,
  getAllAvailablePets,
  findAvailableByShelterId,
  cancelReservation,
  findPetById,
  getDistinctBreeds,
  addFavorite,
  removeFavorite,
  getFavoritesByUser,
  isFavorite,
};
