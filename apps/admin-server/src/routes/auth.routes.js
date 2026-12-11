const crypto = require('crypto');
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { adminAuthMiddleware } = require('../middlewares/auth.middleware');

let contracts;
try {
  contracts = require('@temple/contracts');
} catch {
  contracts = require('../../../../packages/contracts');
}
const { successResponse, errorResponse, ErrorCode } = contracts;

let database;
try {
  database = require('@temple/database');
} catch {
  database = require('../../../../packages/database');
}
const { Admin, isDatabaseConnected } = database;

let shared;
try {
  shared = require('@temple/shared');
} catch {
  shared = require('../../../../packages/shared');
}
const { EmailTransport } = shared;

function hashResetToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

// POST /api/v1/admin/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json(errorResponse(ErrorCode.VALIDATION_ERROR, 'Email and password are required.'));
    }

    if (!isDatabaseConnected()) {
      return res.status(503).json(
        errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, 'Database is unavailable. Please try again shortly.')
      );
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const dbAdmin = await Admin.findOne({ email: normalizedEmail });

    if (!dbAdmin || !dbAdmin.passwordHash) {
      return res.status(401).json(errorResponse(ErrorCode.UNAUTHORIZED, 'Invalid email or password.'));
    }

    const isPasswordValid = await bcrypt.compare(String(password), dbAdmin.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json(errorResponse(ErrorCode.UNAUTHORIZED, 'Invalid email or password.'));
    }

    const token = jwt.sign(
      {
        _id: String(dbAdmin._id),
        email: dbAdmin.email,
        name: dbAdmin.name,
        scope: 'ADMIN'
      },
      env.ADMIN_JWT_SECRET,
      { expiresIn: env.JWT_EXPIRES_IN || '7d' }
    );

    return res.json(successResponse({
      token,
      admin: {
        _id: dbAdmin._id,
        name: dbAdmin.name,
        email: dbAdmin.email
      }
    }, 'Login successful'));
  } catch (error) {
    return res.status(500).json(errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, error.message));
  }
});

// GET /api/v1/admin/auth/me
router.get('/me', adminAuthMiddleware, async (req, res) => {
  try {
    if (!isDatabaseConnected()) {
      return res.status(503).json(
        errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, 'Database is unavailable. Please try again shortly.')
      );
    }

    const dbAdmin = await Admin.findById(req.admin._id).select('-passwordHash');
    if (!dbAdmin) {
      return res.status(401).json(errorResponse(ErrorCode.UNAUTHORIZED, 'Admin account no longer exists.'));
    }
    return res.json(successResponse({
      _id: dbAdmin._id,
      name: dbAdmin.name,
      email: dbAdmin.email
    }));
  } catch (error) {
    return res.status(500).json(errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, error.message));
  }
});

// POST /api/v1/admin/auth/forgot-password (SRS 9.7 email-based)
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body || {};
    if (!email || !String(email).trim()) {
      return res.status(400).json(errorResponse(ErrorCode.VALIDATION_ERROR, 'Admin email is required.'));
    }

    if (!isDatabaseConnected()) {
      return res.status(503).json(
        errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, 'Database is unavailable. Please try again shortly.')
      );
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const dbAdmin = await Admin.findOne({ email: normalizedEmail });

    if (dbAdmin) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      dbAdmin.passwordResetToken = hashResetToken(rawToken);
      dbAdmin.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
      await dbAdmin.save();

      const resetUrl = `${env.ADMIN_URL}/reset-password?token=${rawToken}`;
      await EmailTransport.sendMail({
        to: dbAdmin.email,
        subject: 'Admin Password Reset — Sree Bathira Kaali Amman Kovil',
        text: `Vanakkam ${dbAdmin.name},\n\nReset your trustee admin password via:\n${resetUrl}\n\nThis link expires in 1 hour.`,
        consoleDetails: [
          `Admin: ${dbAdmin.name}`,
          `Reset URL: ${resetUrl}`
        ]
      });
    }

    return res.json(successResponse({
      message: `If ${normalizedEmail} matches our Sree Bathira Kaali Amman Kovil trustee account, password reset instructions have been dispatched.`
    }));
  } catch (error) {
    return res.status(500).json(errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, error.message));
  }
});

// POST /api/v1/admin/auth/reset-password
router.post('/reset-password', async (req, res) => {
  try {
    const { token, newPassword } = req.body || {};
    if (!token || !newPassword || String(newPassword).length < 8) {
      return res.status(400).json(
        errorResponse(ErrorCode.VALIDATION_ERROR, 'Valid reset token and a new password (min 8 characters) are required.')
      );
    }

    if (!isDatabaseConnected()) {
      return res.status(503).json(
        errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, 'Database is unavailable. Please try again shortly.')
      );
    }

    const hashedToken = hashResetToken(token);
    const dbAdmin = await Admin.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: new Date() }
    });

    if (!dbAdmin) {
      return res.status(400).json(
        errorResponse(ErrorCode.VALIDATION_ERROR, 'Invalid or expired password reset token.')
      );
    }

    const salt = await bcrypt.genSalt(10);
    dbAdmin.passwordHash = await bcrypt.hash(String(newPassword), salt);
    dbAdmin.passwordResetToken = null;
    dbAdmin.passwordResetExpires = null;
    await dbAdmin.save();

    return res.json(successResponse({ message: 'Admin password updated successfully. You may now sign in.' }));
  } catch (error) {
    return res.status(500).json(errorResponse(ErrorCode.INTERNAL_SERVER_ERROR, error.message));
  }
});

module.exports = router;
