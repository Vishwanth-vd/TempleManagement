const express = require('express');
const router = express.Router();
const { successResponse, errorResponse, ErrorCode, EventStatus } = require('@temple/contracts');
const { Event, isDatabaseConnected } = require('@temple/database');
const { validateEvent } = require('@temple/shared');
const { adminAuthMiddleware } = require('../middlewares/auth.middleware');
const { handleEventImagesUpload } = require('../middlewares/upload.middleware');
const { fallbackStore } = require('../services/fallbackStore');

// POST /api/v1/admin/events/upload
router.post('/upload', adminAuthMiddleware, handleEventImagesUpload, (req, res) => {
  return res.status(201).json(
    successResponse({ urls: req.uploadedImages }, 'Event images uploaded successfully')
  );
});

// GET /api/v1/admin/events
router.get('/', adminAuthMiddleware, async (req, res) => {
  try {
    if (!isDatabaseConnected()) {
      const now = new Date();
      fallbackStore.events.forEach(evt => {
        if (evt.status === EventStatus.UPCOMING && new Date(evt.expiryTime) < now) {
          evt.status = EventStatus.PAST;
        }
      });
      const list = [...fallbackStore.events].sort(
        (a, b) => new Date(b.eventDateTime) - new Date(a.eventDateTime)
      );
      return res.json(successResponse(list));
    }

    // SRS 3.4: Auto-transition expired UPCOMING events to PAST
    await Event.updateMany(
      { status: EventStatus.UPCOMING, expiryTime: { $lt: new Date() } },
      { $set: { status: EventStatus.PAST } }
    );

    const events = await Event.find().sort({ eventDateTime: -1 });
    return res.json(successResponse(events));
  } catch (error) {
    return res.status(500).json(errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, error.message));
  }
});

// POST /api/v1/admin/events
router.post('/', adminAuthMiddleware, async (req, res) => {
  try {
    const { isValid, errors } = validateEvent(req.body);
    if (!isValid) {
      return res.status(400).json(errorResponse(ErrorCode.VALIDATION_ERROR, 'Event validation failed', errors));
    }

    if (!isDatabaseConnected()) {
      const newEvent = {
        _id: 'evt_' + Date.now(),
        title: req.body.title.trim(),
        description: (req.body.description || '').trim(),
        eventDateTime: new Date(req.body.eventDateTime).toISOString(),
        expiryTime: new Date(req.body.expiryTime).toISOString(),
        images: Array.isArray(req.body.images) ? req.body.images : [],
        isContributionRequired: Boolean(req.body.isContributionRequired),
        status: EventStatus.UPCOMING,
        cancelledAt: null,
        createdAt: new Date().toISOString()
      };
      fallbackStore.events.unshift(newEvent);
      return res.status(201).json(successResponse(newEvent, 'Event created successfully'));
    }

    const newEvent = new Event({
      title: req.body.title.trim(),
      description: req.body.description.trim(),
      eventDateTime: new Date(req.body.eventDateTime),
      expiryTime: new Date(req.body.expiryTime),
      images: Array.isArray(req.body.images) ? req.body.images : [],
      isContributionRequired: Boolean(req.body.isContributionRequired),
      status: EventStatus.UPCOMING
    });

    const saved = await newEvent.save();
    return res.status(201).json(successResponse(saved, 'Event created successfully'));
  } catch (error) {
    return res.status(500).json(errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, error.message));
  }
});

// PUT /api/v1/admin/events/:id
router.put('/:id', adminAuthMiddleware, async (req, res) => {
  try {
    if (!isDatabaseConnected()) {
      const event = fallbackStore.events.find(e => String(e._id) === String(req.params.id));
      if (!event) {
        return res.status(404).json(errorResponse(ErrorCode.NOT_FOUND, 'Event not found'));
      }
      if (req.body.title) event.title = req.body.title;
      if (req.body.description) event.description = req.body.description;
      if (req.body.eventDateTime) event.eventDateTime = new Date(req.body.eventDateTime).toISOString();
      if (req.body.expiryTime) event.expiryTime = new Date(req.body.expiryTime).toISOString();
      if (req.body.images) event.images = req.body.images;
      if (req.body.isContributionRequired !== undefined) {
        event.isContributionRequired = req.body.isContributionRequired;
      }
      return res.json(successResponse(event, 'Event updated successfully'));
    }

    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json(errorResponse(ErrorCode.NOT_FOUND, 'Event not found'));
    }

    event.title = req.body.title || event.title;
    event.description = req.body.description || event.description;
    if (req.body.eventDateTime) event.eventDateTime = new Date(req.body.eventDateTime);
    if (req.body.expiryTime) event.expiryTime = new Date(req.body.expiryTime);
    if (req.body.images) event.images = req.body.images;
    if (req.body.isContributionRequired !== undefined) {
      event.isContributionRequired = req.body.isContributionRequired;
    }

    const updated = await event.save();
    return res.json(successResponse(updated, 'Event updated successfully'));
  } catch (error) {
    return res.status(500).json(errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, error.message));
  }
});

// PATCH /api/v1/admin/events/:id/cancel (SRS 3.3)
router.patch('/:id/cancel', adminAuthMiddleware, async (req, res) => {
  try {
    if (!isDatabaseConnected()) {
      const event = fallbackStore.events.find(e => String(e._id) === String(req.params.id));
      if (!event) {
        return res.status(404).json(errorResponse(ErrorCode.NOT_FOUND, 'Event not found'));
      }
      event.status = EventStatus.CANCELLED;
      event.cancelledAt = new Date().toISOString();
      return res.json(successResponse(event, 'Event cancelled. Contributions and audit trails preserved.'));
    }

    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json(errorResponse(ErrorCode.NOT_FOUND, 'Event not found'));
    }

    event.status = EventStatus.CANCELLED;
    event.cancelledAt = new Date();
    await event.save();

    return res.json(successResponse(event, 'Event cancelled. Contributions and audit trails preserved.'));
  } catch (error) {
    return res.status(500).json(errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, error.message));
  }
});

module.exports = router;
