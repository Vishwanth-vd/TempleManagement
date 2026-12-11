let database;
try {
  database = require('@temple/database');
} catch {
  database = require('../../../../packages/database');
}
const { Member } = database;

let shared;
try {
  shared = require('@temple/shared');
} catch {
  shared = require('../../../../packages/shared');
}
const { validateAddressFields, formatAddress, parseAddressParts } = shared;

function formatMemberAddressFields(member) {
  const parsed = parseAddressParts(member.address);
  const building = (member.building || parsed.building || '').trim();
  const district = (member.district || parsed.district || '').trim();
  const pinCode = (member.pinCode || parsed.pinCode || '').trim();
  return {
    building,
    district,
    pinCode,
    address: member.address || formatAddress({ building, district, pinCode })
  };
}

class MemberService {
  /**
   * Retrieve Member Profile
   */
  async getProfile(memberId) {
    const member = await Member.findById(memberId);
    if (!member || !member.isActive) {
      const err = new Error('Member account not found or has been deactivated.');
      err.status = 404;
      throw err;
    }

    const addr = formatMemberAddressFields(member);
    return {
      id: member._id,
      name: member.name,
      email: member.email,
      mobileNumber: member.mobileNumber,
      ...addr,
      profilePhotoUrl: member.profilePhotoUrl,
      hasRedBorder: Boolean(member.hasRedBorder),
      fakePaymentCount: member.fakePaymentCount || 0,
      createdAt: member.createdAt
    };
  }

  /**
   * Update Member Profile
   * Allowed fields: name, mobileNumber, address, profilePhotoUrl.
   * Note: email is strictly immutable per SRS 1.3.
   */
  async updateProfile(memberId, updates) {
    const member = await Member.findById(memberId);
    if (!member || !member.isActive) {
      const err = new Error('Member account not found.');
      err.status = 404;
      throw err;
    }

    // Check mobile uniqueness if updating mobile number
    if (updates.mobileNumber && updates.mobileNumber !== member.mobileNumber) {
      const existing = await Member.findOne({
        mobileNumber: updates.mobileNumber.trim(),
        _id: { $ne: memberId },
        isActive: true
      });

      if (existing) {
        const err = new Error('An active account with this mobile number already exists.');
        err.status = 409;
        throw err;
      }
      member.mobileNumber = updates.mobileNumber.trim();
    }

    if (updates.name) member.name = updates.name.trim();

    const hasStructuredAddress =
      updates.building !== undefined ||
      updates.district !== undefined ||
      updates.pinCode !== undefined;

    if (hasStructuredAddress) {
      const currentAddr = formatMemberAddressFields(member);
      const nextAddress = {
        building: updates.building !== undefined ? updates.building : currentAddr.building,
        district: updates.district !== undefined ? updates.district : currentAddr.district,
        pinCode: updates.pinCode !== undefined ? updates.pinCode : currentAddr.pinCode
      };
      const validation = validateAddressFields(nextAddress);
      if (!validation.isValid) {
        const err = new Error(validation.errors[0]);
        err.status = 400;
        throw err;
      }
      member.building = String(nextAddress.building).trim();
      member.district = String(nextAddress.district).trim();
      member.pinCode = String(nextAddress.pinCode).trim();
      member.address = formatAddress(nextAddress);
    } else if (updates.address) {
      member.address = updates.address.trim();
    }

    if (updates.profilePhotoUrl !== undefined) member.profilePhotoUrl = updates.profilePhotoUrl;

    await member.save();

    const addr = formatMemberAddressFields(member);
    return {
      id: member._id,
      name: member.name,
      email: member.email,
      mobileNumber: member.mobileNumber,
      ...addr,
      profilePhotoUrl: member.profilePhotoUrl,
      hasRedBorder: Boolean(member.hasRedBorder),
      fakePaymentCount: member.fakePaymentCount || 0
    };
  }

  /**
   * Soft-Delete Member Account
   * Invariant: Sets isActive = false. All contribution records remain intact permanently.
   */
  async deleteAccount(memberId) {
    const member = await Member.findById(memberId);
    if (!member || !member.isActive) {
      const err = new Error('Member account not found or already deactivated.');
      err.status = 404;
      throw err;
    }

    member.isActive = false;
    await member.save();

    return {
      message: 'Account deleted successfully. Historical contributions remain preserved for audit compliance.'
    };
  }
}

module.exports = new MemberService();
