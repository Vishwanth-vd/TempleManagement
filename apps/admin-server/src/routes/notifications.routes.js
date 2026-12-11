const express = require('express');
const router = express.Router();
const { successResponse, errorResponse, ErrorCode, TargetAudience, PaymentStatus } = require('@temple/contracts');
const { Notification, Member, Contribution, isDatabaseConnected } = require('@temple/database');
const { validateNotification, EmailTransport } = require('@temple/shared');
const { adminAuthMiddleware } = require('../middlewares/auth.middleware');
const { fallbackStore } = require('../services/fallbackStore');

async function dispatchBroadcastEmails(notificationDoc) {
  try {
    const activeMembers = await Member.find({ isActive: true }).select('_id name email');
    if (!activeMembers.length) return;

    let recipients = activeMembers;

    if (notificationDoc.targetAudience === TargetAudience.INDIVIDUAL) {
      const targetSet = new Set((notificationDoc.targetMemberIds || []).map(String));
      recipients = activeMembers.filter((m) => targetSet.has(String(m._id)));
    } else if (
      notificationDoc.targetAudience === TargetAudience.PAID ||
      notificationDoc.targetAudience === TargetAudience.UNPAID
    ) {
      const paidMemberIds = await Contribution.distinct('memberId', { status: PaymentStatus.PAID });
      const paidSet = new Set(paidMemberIds.map(String));
      recipients = activeMembers.filter((m) =>
        notificationDoc.targetAudience === TargetAudience.PAID
          ? paidSet.has(String(m._id))
          : !paidSet.has(String(m._id))
      );
    }

    await Promise.allSettled(
      recipients.map((member) =>
        EmailTransport.sendMail({
          to: member.email,
          subject: `[Temple Notice] ${notificationDoc.title}`,
          text: `Vanakkam ${member.name},\n\n${notificationDoc.message}\n\n— Sree Bathira Kaali Amman Kovil`,
          consoleDetails: [
            `Audience: ${notificationDoc.targetAudience}`,
            `Message: ${notificationDoc.message}`
          ]
        })
      )
    );
  } catch (err) {
    console.warn('[Admin Notifications] Email broadcast failed:', err.message);
  }
}

// GET /api/v1/admin/notifications
router.get('/', adminAuthMiddleware, async (req, res) => {
  try {
    if (!isDatabaseConnected()) {
      const list = [...fallbackStore.notifications].sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
      );
      return res.json(successResponse(list));
    }

    const list = await Notification.find().sort({ createdAt: -1 });
    return res.json(successResponse(list));
  } catch (error) {
    return res.status(500).json(errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, error.message));
  }
});

// POST /api/v1/admin/notifications
router.post('/', adminAuthMiddleware, async (req, res) => {
  try {
    const { isValid, errors } = validateNotification(req.body);
    if (!isValid) {
      return res.status(400).json(errorResponse(ErrorCode.VALIDATION_ERROR, 'Notification validation failed', errors));
    }

    if (!isDatabaseConnected()) {
      const newNotif = {
        _id: 'notif_' + Date.now(),
        title: req.body.title.trim(),
        message: req.body.message.trim(),
        targetAudience: req.body.targetAudience,
        targetMemberIds: req.body.targetMemberIds || [],
        expiryDate: new Date(req.body.expiryDate).toISOString(),
        createdByAdminId: req.admin._id,
        createdAt: new Date().toISOString()
      };
      fallbackStore.notifications.unshift(newNotif);
      return res.status(201).json(successResponse(newNotif, 'Notification broadcasted successfully'));
    }

    const notif = new Notification({
      title: req.body.title.trim(),
      message: req.body.message.trim(),
      targetAudience: req.body.targetAudience,
      targetMemberIds: req.body.targetMemberIds || [],
      expiryDate: new Date(req.body.expiryDate),
      createdByAdminId: req.admin._id
    });

    const saved = await notif.save();

    // SRS 8.4: Dispatch broadcast emails asynchronously without blocking response
    dispatchBroadcastEmails(saved);

    return res.status(201).json(successResponse(saved, 'Notification broadcasted successfully'));
  } catch (error) {
    return res.status(500).json(errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, error.message));
  }
});

// PUT /api/v1/admin/notifications/:id
router.put('/:id', adminAuthMiddleware, async (req, res) => {
  try {
    if (!isDatabaseConnected()) {
      const notif = fallbackStore.notifications.find(n => String(n._id) === String(req.params.id));
      if (!notif) {
        return res.status(404).json(errorResponse(ErrorCode.NOT_FOUND, 'Notification not found'));
      }
      if (req.body.title) notif.title = req.body.title.trim();
      if (req.body.message) notif.message = req.body.message.trim();
      if (req.body.targetAudience) notif.targetAudience = req.body.targetAudience;
      if (req.body.targetMemberIds) notif.targetMemberIds = req.body.targetMemberIds;
      if (req.body.expiryDate) notif.expiryDate = new Date(req.body.expiryDate).toISOString();
      return res.json(successResponse(notif, 'Notification updated successfully'));
    }

    const notif = await Notification.findById(req.params.id);
    if (!notif) {
      return res.status(404).json(errorResponse(ErrorCode.NOT_FOUND, 'Notification not found'));
    }

    if (req.body.title) notif.title = req.body.title.trim();
    if (req.body.message) notif.message = req.body.message.trim();
    if (req.body.targetAudience) notif.targetAudience = req.body.targetAudience;
    if (req.body.targetMemberIds) notif.targetMemberIds = req.body.targetMemberIds;
    if (req.body.expiryDate) notif.expiryDate = new Date(req.body.expiryDate);

    const updated = await notif.save();
    return res.json(successResponse(updated, 'Notification updated successfully'));
  } catch (error) {
    return res.status(500).json(errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, error.message));
  }
});

// DELETE /api/v1/admin/notifications/:id
router.delete('/:id', adminAuthMiddleware, async (req, res) => {
  try {
    if (!isDatabaseConnected()) {
      const idx = fallbackStore.notifications.findIndex(n => String(n._id) === String(req.params.id));
      if (idx === -1) {
        return res.status(404).json(errorResponse(ErrorCode.NOT_FOUND, 'Notification not found'));
      }
      fallbackStore.notifications.splice(idx, 1);
      return res.json(successResponse({ id: req.params.id }, 'Notification deleted successfully'));
    }

    const notif = await Notification.findByIdAndDelete(req.params.id);
    if (!notif) {
      return res.status(404).json(errorResponse(ErrorCode.NOT_FOUND, 'Notification not found'));
    }
    return res.json(successResponse({ id: req.params.id }, 'Notification deleted successfully'));
  } catch (error) {
    return res.status(500).json(errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, error.message));
  }
});

module.exports = router;
