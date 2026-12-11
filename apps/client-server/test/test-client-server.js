/**
 * Comprehensive Automated Verification Suite for Member API Server (apps/client-server)
 * Sree Bathira Kaali Amman Kovil
 *
 * Runs fully in-memory without TCP socket binding.
 */

process.env.NODE_ENV = 'test';

const assert = require('assert');
const { EventEmitter } = require('events');
const app = require('../src/app');
const env = require('../src/config/env');
const cache = require('../src/config/cache');
const { generateSecureToken, hashToken } = require('../src/utils/tokenGenerator');
const emailService = require('../src/utils/email.service');
const { validateRequest } = require('../src/middlewares/validate.middleware');
const { cacheMiddleware } = require('../src/middlewares/cache.middleware');
const errorHandler = require('../src/middlewares/error.middleware');
const storageService = require('../src/services/storage.service');

let contracts;
try {
  contracts = require('@temple/contracts');
} catch {
  contracts = require('../../../packages/contracts');
}
const { ErrorCode, PaymentStatus, EventStatus } = contracts;

let shared;
try {
  shared = require('@temple/shared');
} catch {
  shared = require('../../../packages/shared');
}
const { validateRegistration, validateContributionSubmission } = shared;

/**
 * In-Memory Request Dispatcher for Express App
 */
function dispatchRequest(expressApp, { method = 'GET', url = '/', body = {}, headers = {} }) {
  return new Promise((resolve) => {
    const req = new EventEmitter();
    req.method = method.toUpperCase();
    req.url = url;
    req.originalUrl = url;
    req.headers = Object.fromEntries(
      Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
    );
    if (!req.headers['content-type']) {
      req.headers['content-type'] = 'application/json';
    }
    req.body = body;

    let statusCode = 200;
    const responseHeaders = {};
    let resolved = false;

    const res = new EventEmitter();
    res.statusCode = 200;
    res.status = function(code) {
      statusCode = code;
      this.statusCode = code;
      return this;
    };
    res.setHeader = function(k, v) {
      responseHeaders[k.toLowerCase()] = v;
    };
    res.getHeader = function(k) {
      return responseHeaders[k.toLowerCase()];
    };
    res.removeHeader = function(k) {
      delete responseHeaders[k.toLowerCase()];
    };
    res.getHeaders = function() {
      return { ...responseHeaders };
    };
    res.json = function(data) {
      if (!resolved) {
        resolved = true;
        resolve({ status: this.statusCode, headers: responseHeaders, body: data });
      }
      return this;
    };
    res.send = function(data) {
      if (!resolved) {
        resolved = true;
        resolve({ status: this.statusCode, headers: responseHeaders, body: data });
      }
      return this;
    };
    res.end = function(data) {
      if (!resolved) {
        resolved = true;
        resolve({ status: this.statusCode, headers: responseHeaders, body: data });
      }
    };

    expressApp(req, res);
  });
}

async function runTests() {
  console.log('----------------------------------------------------');
  console.log('Running client-server Reusable & Modular Components Tests');
  console.log('----------------------------------------------------\n');

  let passed = 0;
  let failed = 0;

  function test(name, fn) {
    try {
      fn();
      console.log(`  ✓ ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ ${name}`);
      console.error(`    ${err.message}`);
      failed++;
    }
  }

  async function asyncTest(name, fn) {
    try {
      await fn();
      console.log(`  ✓ ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ ${name}`);
      console.error(`    ${err.message}`);
      failed++;
    }
  }

  // 1. Utilities Tests
  test('TokenGenerator creates secure 64-char hex token', () => {
    const token = generateSecureToken(32);
    assert.strictEqual(typeof token, 'string');
    assert.strictEqual(token.length, 64);
    assert.match(token, /^[0-9a-f]{64}$/);
  });

  test('TokenGenerator hashToken generates sha256 output', () => {
    const hash = hashToken('bathirakaali');
    assert.strictEqual(hash.length, 64);
  });

  await asyncTest('EmailService generates valid verification URL', async () => {
    const res = await emailService.sendVerificationEmail('arun@example.com', 'Arun Kumar', 'testtoken123');
    assert.strictEqual(res.success, true);
    assert(res.verificationUrl.includes('/verify-email?token=testtoken123'));
  });

  // 2. Middlewares Tests
  await asyncTest('Validation Middleware rejects invalid registration data', async () => {
    const req = { body: { name: '', email: 'invalid-email' } };
    let statusSent = null;
    let jsonSent = null;
    const res = {
      status(code) { statusSent = code; return this; },
      json(payload) { jsonSent = payload; }
    };
    const next = () => {};

    const middleware = validateRequest(validateRegistration);
    middleware(req, res, next);

    assert.strictEqual(statusSent, 400);
    assert.strictEqual(jsonSent.success, false);
    assert.strictEqual(jsonSent.error.code, ErrorCode.VALIDATION_ERROR);
    assert(jsonSent.error.details.length > 0);
  });

  await asyncTest('Validation Middleware passes valid registration data', async () => {
    const req = {
      body: {
        name: 'Suresh Kumar',
        email: 'suresh@bathirakaali.org',
        mobileNumber: '9876543210',
        building: '12 Temple Street',
        district: 'Madurai',
        pinCode: '625001',
        password: 'SecurePassword123!'
      }
    };
    let nextCalled = false;
    const res = {};
    const next = () => { nextCalled = true; };

    const middleware = validateRequest(validateRegistration);
    middleware(req, res, next);

    assert.strictEqual(nextCalled, true);
  });

  await asyncTest('Validation Middleware rejects registration missing Building, District, or valid PIN Code', async () => {
    const req = {
      body: {
        name: 'Suresh Kumar',
        email: 'suresh@bathirakaali.org',
        mobileNumber: '9876543210',
        building: '',
        district: 'Madurai',
        pinCode: '123',
        password: 'SecurePassword123!'
      }
    };
    let statusSent = null;
    let jsonSent = null;
    const res = {
      status(code) { statusSent = code; return this; },
      json(payload) { jsonSent = payload; }
    };

    validateRequest(validateRegistration)(req, res, () => {});
    assert.strictEqual(statusSent, 400);
    assert.strictEqual(jsonSent.success, false);
    assert.strictEqual(jsonSent.error.code, ErrorCode.VALIDATION_ERROR);
  });

  await asyncTest('In-Memory Cache Middleware stores and serves HIT', async () => {
    cache.flushAll();
    const req = { method: 'GET', originalUrl: '/api/v1/test-cache' };
    const headers = {};

    const res = {
      statusCode: 200,
      setHeader(k, v) { headers[k] = v; },
      json(body) { return body; }
    };

    const middleware = cacheMiddleware(10);

    // 1st request -> Cache MISS
    let nextCalled = false;
    middleware(req, res, () => {
      nextCalled = true;
      res.json({ success: true, data: { items: [1, 2, 3] } });
    });

    assert.strictEqual(nextCalled, true);
    assert.strictEqual(headers['X-Cache-Status'], 'MISS');

    // 2nd request -> Cache HIT
    let secondResBody = null;
    const res2 = {
      statusCode: 200,
      setHeader(k, v) { headers[k] = v; },
      json(body) { secondResBody = body; return body; }
    };

    middleware(req, res2, () => {});
    assert.strictEqual(headers['X-Cache-Status'], 'HIT');
    assert.deepStrictEqual(secondResBody, { success: true, data: { items: [1, 2, 3] } });
  });

  await asyncTest('Error Middleware formats E11000 duplicate key error properly', async () => {
    const err = new Error('E11000 duplicate key error');
    err.code = 11000;
    err.keyPattern = { email: 1 };

    let statusSent = null;
    let jsonSent = null;
    const res = {
      status(code) { statusSent = code; return this; },
      json(payload) { jsonSent = payload; }
    };

    errorHandler(err, { method: 'POST', originalUrl: '/api/v1/auth/register' }, res, () => {});

    assert.strictEqual(statusSent, 409);
    assert.strictEqual(jsonSent.success, false);
    assert.strictEqual(jsonSent.error.code, ErrorCode.CONFLICT);
    assert(jsonSent.error.message.includes('email'));
  });

  // Storage Pipeline Tests (Cloudinary & Local Fallback)
  await asyncTest('StorageService uploads file buffer in fallback/local mode and allows deletion', async () => {
    const sampleBuffer = Buffer.from('mock-payment-proof-content-2026', 'utf-8');
    const uploadResult = await storageService.uploadFile({
      buffer: sampleBuffer,
      originalname: 'upi_screenshot.png',
      mimetype: 'image/png',
      folder: 'temple/contributions/proofs'
    });

    assert(uploadResult.secure_url, 'Must return a secure_url');
    assert(uploadResult.public_id, 'Must return a public_id');
    assert(['local', 'cloudinary'].includes(uploadResult.provider));

    // Cleanup
    await storageService.deleteFile(uploadResult.public_id);
  });

  await asyncTest('StorageService throws error when invalid or empty buffer is provided', async () => {
    let threw = false;
    try {
      await storageService.uploadFile({ buffer: null, originalname: 'test.jpg' });
    } catch {
      threw = true;
    }
    assert.strictEqual(threw, true, 'Should throw error for null buffer');
  });

  // 3. HTTP Endpoints Direct In-Memory Tests
  await asyncTest('GET /health returns 200 with temple service information and Helmet headers', async () => {
    const res = await dispatchRequest(app, { method: 'GET', url: '/health' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.service, 'client-server');
    assert.strictEqual(res.body.data.temple, 'Sree Bathira Kaali Amman Kovil');
    assert.strictEqual(res.headers['x-content-type-options'], 'nosniff');
  });

  await asyncTest('OPTIONS preflight returns CORS allow headers for configured CLIENT_URL', async () => {
    const allowedOrigin = (env.CLIENT_URL || 'http://localhost:3000').split(',')[0].trim().replace(/\/+$/, '');
    const res = await dispatchRequest(app, {
      method: 'OPTIONS',
      url: '/api/v1/auth/login',
      headers: {
        origin: allowedOrigin,
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'content-type,authorization'
      }
    });
    assert.strictEqual(res.status, 204);
    assert.strictEqual(res.headers['access-control-allow-origin'], allowedOrigin);
  });

  await asyncTest('GET /unknown-route returns 404 with standardized ErrorCode.NOT_FOUND', async () => {
    const res = await dispatchRequest(app, { method: 'GET', url: '/non-existent-endpoint' });
    assert.strictEqual(res.status, 404);
    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, ErrorCode.NOT_FOUND);
  });

  await asyncTest('POST /api/v1/auth/register fails validation with 400 for empty body', async () => {
    const res = await dispatchRequest(app, {
      method: 'POST',
      url: '/api/v1/auth/register',
      body: {}
    });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, ErrorCode.VALIDATION_ERROR);
  });

  await asyncTest('GET /api/v1/members/me fails with 401 UNAUTHORIZED when no token is passed', async () => {
    const res = await dispatchRequest(app, { method: 'GET', url: '/api/v1/members/me' });
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, ErrorCode.UNAUTHORIZED);
  });

  await asyncTest('GET /api/v1/contributions/my-history fails with 401 when no token is passed', async () => {
    const res = await dispatchRequest(app, { method: 'GET', url: '/api/v1/contributions/my-history' });
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, ErrorCode.UNAUTHORIZED);
  });

  await asyncTest('GET /api/v1/notifications fails with 401 when no token is passed', async () => {
    const res = await dispatchRequest(app, { method: 'GET', url: '/api/v1/notifications' });
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, ErrorCode.UNAUTHORIZED);
  });

  await asyncTest('GET /api/v1/members/me with invalid token returns 401 UNAUTHORIZED', async () => {
    const res = await dispatchRequest(app, {
      method: 'GET',
      url: '/api/v1/members/me',
      headers: { authorization: 'Bearer invalid.jwt.token' }
    });
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.success, false);
    assert.strictEqual(res.body.error.code, ErrorCode.UNAUTHORIZED);
  });

  await asyncTest('GET /api/v1/gallery returns cached response header on repeated requests', async () => {
    // 1st request
    const res1 = await dispatchRequest(app, { method: 'GET', url: '/api/v1/gallery' });
    assert.strictEqual(res1.status, 200);
    assert.strictEqual(res1.headers['x-cache-status'], 'MISS');
    assert.strictEqual(res1.body.success, true);
    assert(Array.isArray(res1.body.data));

    // 2nd request -> HIT
    const res2 = await dispatchRequest(app, { method: 'GET', url: '/api/v1/gallery' });
    assert.strictEqual(res2.status, 200);
    assert.strictEqual(res2.headers['x-cache-status'], 'HIT');
    assert.deepStrictEqual(res2.body, res1.body);
  });

  await asyncTest('GET /api/v1/darshan/feed returns landing feed with templeInfo and karyakrams', async () => {
    const res = await dispatchRequest(app, { method: 'GET', url: '/api/v1/darshan/feed' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert.strictEqual(res.body.data.templeInfo.name, 'Sree Bathira Kaali Amman Kovil');
    assert(Array.isArray(res.body.data.karyakrams));
    assert(res.body.data.karyakrams.length > 0);
  });

  await asyncTest('GET /api/v1/events returns upcoming events list', async () => {
    const res = await dispatchRequest(app, { method: 'GET', url: '/api/v1/events?type=upcoming' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);
    assert(Array.isArray(res.body.data));
  });

  console.log('\n====================================================');
  console.log(`Test Results: ${passed} passed, ${failed} failed`);
  console.log('====================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Test suite failed unexpectedly:', err);
  process.exit(1);
});
