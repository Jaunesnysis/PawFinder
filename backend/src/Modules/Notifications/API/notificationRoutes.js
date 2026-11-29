const express = require('express');
const router = express.Router();
const notificationService = require('../Application/notificationService');
const authorizeUser = require('../../../Infrastructure/Middleware/authMiddleware');
const { asyncRoute } = require('../../../Infrastructure/Http/asyncRoute');

const SERVER_ERROR = { fallbackMessage: 'Serverio klaida.' };

/**
 * GET /api/notifications
 * Get notifications for the logged-in user(volunteer or shelter)
 */
router.get('/', authorizeUser, asyncRoute(async (req, res) => {
    res.json(await notificationService.getNotifications(req.user.id));
}, { ...SERVER_ERROR, logLabel: 'Klaida gaunant pranešimus:' }));

/**
 * PUT /api/notifications/:id/read
 * Mark notification as read
 */
router.put('/:id/read', authorizeUser, asyncRoute(async (req, res) => {
    const notificationId = parseInt(req.params.id);
    const notification = await notificationService.markNotificationAsRead(notificationId);
    if (!notification) {
        return res.status(404).json({ error: 'Pranešimas nerastas.' });
    }
    res.json(notification);
}, { ...SERVER_ERROR, logLabel: 'Klaida žymint pranešimą:' }));

module.exports = router;
