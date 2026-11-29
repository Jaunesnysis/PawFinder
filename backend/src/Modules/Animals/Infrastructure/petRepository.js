const db = require("../../../Infrastructure/db");
const { Pet } = require("../Domain/Pet");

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

const findAvailableByCity = async (city) => {
  const query = `${PET_WITH_IMAGES_SELECT}
        WHERE p.status = 'available' AND p.city ILIKE $1
    `;
  const result = await db.query(query, [city]);
  return toPets(result.rows);
};

const getAllAvailablePets = async (filters = {}) => {
  let query = "SELECT * FROM pets WHERE 1=1";
  const values = [];
  let index = 1;

  if (filters.species) {
    query += ` AND species = $${index++}`;
    values.push(filters.species);
  }

  if (filters.breed) {
    query += ` AND breed = $${index++}`;
    values.push(filters.breed);
  }

  if (filters.size) {
    query += ` AND size = $${index++}`;
    values.push(filters.size);
  }

  if (filters.activity) {
    query += ` AND activity_level = $${index++}`;
    values.push(filters.activity);
  }

  if (filters.city) {
    query += ` AND city = $${index++}`;
    values.push(filters.city);
  }

  if (filters.ageMin) {
    query += ` AND age >= $${index++}`;
    values.push(Number(filters.ageMin));
  }

  if (filters.ageMax) {
    query += ` AND age <= $${index++}`;
    values.push(Number(filters.ageMax));
  }

  if (filters.weightMin) {
    query += ` AND weight >= $${index++}`;
    values.push(Number(filters.weightMin));
  }

  if (filters.weightMax) {
    query += ` AND weight <= $${index++}`;
    values.push(Number(filters.weightMax));
  }

  const result = await db.query(query, values);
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
  if (!reservation) throw new Error("Reservation not found");
  if (reservation.status === "cancelled") throw new Error("Already cancelled");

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
