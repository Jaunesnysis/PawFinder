const petRepository = require("../Infrastructure/petRepository");
const notificationService = require("../../Notifications/Application/notificationService");
const reservationService = require("../../Reservations/Application/reservationService");
const { NotFoundError, ValidationError } = require("../../../Infrastructure/Errors/errors");

/**
 * Paverčia ID reikšmes (iš URL) sveikaisiais skaičiais.
 * Jei bent viena reikšmė nėra skaičius, metama ValidationError (400).
 */
const parseIds = (values, errorMessage) => {
  const ids = values.map((value) => Number.parseInt(value, 10));
  if (ids.some(Number.isNaN)) {
    throw new ValidationError(errorMessage);
  }
  return ids;
};

/**
 * Laisvi gyvūnai pasirinktame mieste
 */
const getAvailablePets = (city) => petRepository.findAvailableByCity(city);

const getAllAvailablePets = (filters = {}) => petRepository.getAllAvailablePets(filters);

const getAvailablePetsByShelter = (shelterId) => petRepository.findAvailableByShelterId(shelterId);

const getDistinctBreeds = (species) => petRepository.getDistinctBreeds(species);

const createReservation = (reservationData) => reservationService.createReservation(reservationData);

const getAvailableTimeslots = (petId, date) => reservationService.getAvailableTimeslots(petId, date);

const cancelReservation = async (reservationId) => {
  const reservation = await petRepository.cancelReservation(reservationId);

  const pet = await petRepository.findPetById(reservation.pet_id);
  if (!pet) {
    throw new NotFoundError("Gyvūnas nerastas.");
  }

  await notificationService.createCancellationNotification(
    pet.shelter_id,
    reservation.reservation_id,
    pet.name,
    reservation.date,
    reservation.reservation_start,
    reservation.reservation_end,
  );

  return reservation;
};

const getPetById = async (id) => {
  const pet = await petRepository.findPetById(id);
  if (!pet) {
    throw new NotFoundError("Apgailestaujame, šis gyvūnas nerastas.");
  }
  return pet;
};

const addFavorite = async (userId, petId) => {
  const [userIdNum, petIdNum] = parseIds([userId, petId], "Neteisingi ID.");

  const pet = await petRepository.findPetById(petIdNum);
  if (!pet) {
    throw new NotFoundError("Gyvūnas nerastas.");
  }

  return petRepository.addFavorite(userIdNum, petIdNum);
};

const removeFavorite = async (userId, petId) => {
  const [userIdNum, petIdNum] = parseIds([userId, petId], "Neteisingi ID.");
  return petRepository.removeFavorite(userIdNum, petIdNum);
};

const getFavoritesByUserId = async (userId) => {
  const [userIdNum] = parseIds([userId], "Neteisingas user ID.");
  return petRepository.getFavoritesByUser(userIdNum);
};

const isFavorite = (userId, petId) => petRepository.isFavorite(userId, petId);

module.exports = {
  getAvailablePets,
  getAllAvailablePets,
  getAvailablePetsByShelter,
  createReservation,
  getAvailableTimeslots,
  cancelReservation,
  getPetById,
  getDistinctBreeds,
  addFavorite,
  removeFavorite,
  getFavoritesByUserId,
  isFavorite,
};
