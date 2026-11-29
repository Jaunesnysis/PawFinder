const shelterRepository = require('../Infrastructure/shelterRepository');
// Kito modulio duomenys pasiekiami per jo Application sluoksnį, ne per Infrastructure.
const petService = require('../../Animals/Application/petService');

/**
 * Returns shelter profile with associated active pets.
 * This is where we apply transformation/formatting logic before sending to the client.
 */
const getShelterProfile = async (shelterId) => {
    const shelter = await shelterRepository.findShelterById(shelterId);
    if (!shelter) {
        return null;
    }

    // We only return active pets (status === "Laisvas") for this shelter
    const shelterPets = await petService.getAvailablePetsByShelter(shelterId);

    // Format contact info consistently to make frontend rendering easier
    const formattedContact = {
        email: shelter.contact.email || null,
        phone: shelter.contact.phone || null,
        address: shelter.contact.address || null,
        website: shelter.contact.website || null,
    };

    return {
        shelter_id: shelter.shelter_id,
        name: shelter.name,
        description: shelter.description,
        city: shelter.city,
        contact: formattedContact,
        pets: shelterPets
    };
};

/**
 * Returns a list of all shelters (without detailed pet info for performance)
 */
const getAllShelters = async () => {
    const shelters = await shelterRepository.getAllShelters();
    return shelters.map(shelter => ({
        shelter_id: shelter.shelter_id,
        name: shelter.name,
        description: shelter.description,
        city: shelter.city,
        contact: shelter.contact
    }));
};

module.exports = { getShelterProfile, getAllShelters };