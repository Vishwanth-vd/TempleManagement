const express = require('express');
const router = express.Router();
const { successResponse, errorResponse, ErrorCode } = require('@temple/contracts');
const { DarshanSettings, isDatabaseConnected } = require('@temple/database');
const { adminAuthMiddleware } = require('../middlewares/auth.middleware');
const { fallbackStore } = require('../services/fallbackStore');

// GET /api/v1/admin/darshan-settings
router.get('/', adminAuthMiddleware, async (req, res) => {
  try {
    if (!isDatabaseConnected()) {
      return res.json(successResponse(fallbackStore.darshanSettings));
    }

    let settings = await DarshanSettings.findOne();
    if (!settings) {
      settings = fallbackStore.darshanSettings;
    }
    return res.json(successResponse(settings));
  } catch (error) {
    return res.status(500).json(errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, error.message));
  }
});

// PUT /api/v1/admin/darshan-settings
router.put('/', adminAuthMiddleware, async (req, res) => {
  try {
    if (!isDatabaseConnected()) {
      const target = fallbackStore.darshanSettings;
      if (req.body.dailyKaryakrams) target.dailyKaryakrams = req.body.dailyKaryakrams;
      if (req.body.poojaTimings) target.poojaTimings = req.body.poojaTimings;
      if (req.body.openingHours) target.openingHours = req.body.openingHours;
      if (req.body.closingHours) target.closingHours = req.body.closingHours;
      if (req.body.generalInfo !== undefined) target.generalInfo = req.body.generalInfo;
      return res.json(successResponse(target, 'Darshan schedule updated successfully'));
    }

    let settings = await DarshanSettings.findOne();
    if (!settings) {
      settings = new DarshanSettings(req.body);
    } else {
      if (req.body.dailyKaryakrams) settings.dailyKaryakrams = req.body.dailyKaryakrams;
      if (req.body.poojaTimings) settings.poojaTimings = req.body.poojaTimings;
      if (req.body.openingHours) settings.openingHours = req.body.openingHours;
      if (req.body.closingHours) settings.closingHours = req.body.closingHours;
      if (req.body.generalInfo !== undefined) settings.generalInfo = req.body.generalInfo;
    }
    settings.updatedByAdminId = req.admin._id;
    const saved = await settings.save();
    return res.json(successResponse(saved, 'Darshan schedule updated successfully'));
  } catch (error) {
    return res.status(500).json(errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, error.message));
  }
});

module.exports = router;

