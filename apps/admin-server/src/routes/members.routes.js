const express = require('express');
const router = express.Router();
const { successResponse, errorResponse, ErrorCode, PaymentStatus } = require('@temple/contracts');
const { Member, Contribution, FraudRecord, isDatabaseConnected } = require('@temple/database');
const { validateAddressFields, formatAddress } = require('@temple/shared');
const { adminAuthMiddleware } = require('../middlewares/auth.middleware');
const { fallbackStore, normalizeMemberAddress } = require('../services/fallbackStore');

function formatMemberRecord(m, contributions) {
  const memContrs = contributions.filter(c => String(c.memberId) === String(m._id));
  const totalContributed = memContrs.reduce((sum, c) => sum + Number(c.amount || 0), 0);
  const { building, district, pinCode, address } = normalizeMemberAddress(m);

  return {
    _id: m._id,
    name: m.name,
    email: m.email,
    mobileNumber: m.mobileNumber,
    building,
    district,
    pinCode,
    address,
    profilePhotoUrl: m.profilePhotoUrl,
    isActive: m.isActive,
    fakePaymentCount: m.fakePaymentCount || 0,
    hasRedBorder: m.hasRedBorder || false,
    totalContributed,
    contributionCount: memContrs.length,
    createdAt: m.createdAt
  };
}

// GET /api/v1/admin/members (SRS 9.5)
router.get('/', adminAuthMiddleware, async (req, res) => {
  try {
    if (!isDatabaseConnected()) {
      const paidContributions = fallbackStore.contributions.filter(c => c.status === PaymentStatus.PAID);
      const formatted = [...fallbackStore.members]
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .map(m => formatMemberRecord(m, paidContributions));
      return res.json(successResponse(formatted));
    }

    const members = await Member.find().sort({ createdAt: -1 });
    const contributions = await Contribution.find({ status: PaymentStatus.PAID });

    const formatted = members.map(m => formatMemberRecord(m, contributions));
    return res.json(successResponse(formatted));
  } catch (error) {
    return res.status(500).json(errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, error.message));
  }
});

// GET /api/v1/admin/members/:id/fraud-history (SRS Section 7)
router.get('/:id/fraud-history', adminAuthMiddleware, async (req, res) => {
  try {
    if (!isDatabaseConnected()) {
      const member = fallbackStore.members.find(m => String(m._id) === String(req.params.id));
      if (!member) {
        return res.status(404).json(errorResponse(ErrorCode.NOT_FOUND, 'Member not found'));
      }
      const history = fallbackStore.fraudRecords
        .filter(f => String(f.memberId) === String(member._id))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      return res.json(successResponse({
        member: {
          _id: member._id,
          name: member.name,
          fakePaymentCount: member.fakePaymentCount,
          hasRedBorder: member.hasRedBorder
        },
        history
      }));
    }

    const member = await Member.findById(req.params.id);
    if (!member) {
      return res.status(404).json(errorResponse(ErrorCode.NOT_FOUND, 'Member not found'));
    }

    const history = await FraudRecord.find({ memberId: member._id }).sort({ createdAt: -1 });
    return res.json(successResponse({
      member: {
        _id: member._id,
        name: member.name,
        fakePaymentCount: member.fakePaymentCount,
        hasRedBorder: member.hasRedBorder
      },
      history
    }));
  } catch (error) {
    return res.status(500).json(errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, error.message));
  }
});

// PATCH /api/v1/admin/members/:id/address
router.patch('/:id/address', adminAuthMiddleware, async (req, res) => {
  try {
    const { building, district, pinCode } = req.body || {};
    const { isValid, errors } = validateAddressFields({ building, district, pinCode });
    if (!isValid) {
      return res.status(400).json(errorResponse(ErrorCode.VALIDATION_ERROR, errors[0], errors));
    }

    const cleanedBuilding = building.trim();
    const cleanedDistrict = district.trim();
    const cleanedPinCode = String(pinCode).trim();
    const formattedAddress = formatAddress({
      building: cleanedBuilding,
      district: cleanedDistrict,
      pinCode: cleanedPinCode
    });

    if (!isDatabaseConnected()) {
      const member = fallbackStore.members.find(m => String(m._id) === String(req.params.id));
      if (!member) {
        return res.status(404).json(errorResponse(ErrorCode.NOT_FOUND, 'Member not found'));
      }
      member.building = cleanedBuilding;
      member.district = cleanedDistrict;
      member.pinCode = cleanedPinCode;
      member.address = formattedAddress;
      return res.json(successResponse(member, 'Member address updated successfully'));
    }

    const member = await Member.findById(req.params.id);
    if (!member) {
      return res.status(404).json(errorResponse(ErrorCode.NOT_FOUND, 'Member not found'));
    }

    member.building = cleanedBuilding;
    member.district = cleanedDistrict;
    member.pinCode = cleanedPinCode;
    member.address = formattedAddress;
    await member.save();

    return res.json(successResponse(member, 'Member address updated successfully'));
  } catch (error) {
    return res.status(500).json(errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, error.message));
  }
});

// PATCH /api/v1/admin/members/:id/red-border (SRS 7 & 9.5 manual override)
router.patch('/:id/red-border', adminAuthMiddleware, async (req, res) => {
  try {
    const { hasRedBorder } = req.body;

    if (!isDatabaseConnected()) {
      const member = fallbackStore.members.find(m => String(m._id) === String(req.params.id));
      if (!member) {
        return res.status(404).json(errorResponse(ErrorCode.NOT_FOUND, 'Member not found'));
      }
      member.hasRedBorder = Boolean(hasRedBorder);
      return res.json(successResponse(member, `Red border status updated to ${member.hasRedBorder}`));
    }

    const member = await Member.findById(req.params.id);
    if (!member) {
      return res.status(404).json(errorResponse(ErrorCode.NOT_FOUND, 'Member not found'));
    }

    member.hasRedBorder = Boolean(hasRedBorder);
    await member.save();

    return res.json(successResponse(member, `Red border status updated to ${member.hasRedBorder}`));
  } catch (error) {
    return res.status(500).json(errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, error.message));
  }
});

module.exports = router;

