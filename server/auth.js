const crypto = require('crypto');

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

const DEFAULT_USERNAME_HASH =
  '510ce879864a7bbaa9c002526a5a9bf538216406f604521007117181d6cdf2ce';
const DEFAULT_PASSWORD_HASH =
  '1dcd33a4e48343b3f527ddc27f34c2c041e3cdf1b3f5a55cb3ffe928133abf42';

function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value || '')).digest('hex');
}

function getAdminUsername() {
  return process.env.ADMIN_USERNAME || 'mubazbasheer';
}

function getExpectedUsernameHash() {
  return process.env.ADMIN_USERNAME ? sha256Hex(process.env.ADMIN_USERNAME) : DEFAULT_USERNAME_HASH;
}

function getExpectedPasswordHash() {
  return process.env.ADMIN_PASSWORD ? sha256Hex(process.env.ADMIN_PASSWORD) : DEFAULT_PASSWORD_HASH;
}

function getSecret() {
  return process.env.ADMIN_TOKEN_SECRET || 'quran-editorial-local-secret-change-in-prod';
}

function constantTimeEquals(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyCredentials(username, password) {
  const actualUserHash = sha256Hex(String(username || '').trim());
  const actualPassHash = sha256Hex(String(password || ''));
  const validUser = constantTimeEquals(actualUserHash, getExpectedUsernameHash());
  const validPass = constantTimeEquals(actualPassHash, getExpectedPasswordHash());
  return validUser && validPass;
}

function signToken(username) {
  const now = Date.now();
  const payload = {
    role: 'admin',
    username: username || getAdminUsername(),
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSecret())
    .update(encodedPayload)
    .digest('base64url');

  return {
    token: `${encodedPayload}.${signature}`,
    username: payload.username,
    expiresAt: new Date(payload.exp).toISOString(),
  };
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSecret())
    .update(encodedPayload)
    .digest('base64url');

  const bufA = Buffer.from(providedSig);
  const bufB = Buffer.from(expectedSig);
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    if (
      !payload ||
      payload.role !== 'admin' ||
      !payload.username ||
      !constantTimeEquals(payload.username, getAdminUsername()) ||
      typeof payload.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function requireAdmin(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Unauthorized. Please sign in to the Admin Dashboard.' });
  }
  req.admin = payload;
  return next();
}

module.exports = {
  getAdminUsername,
  verifyCredentials,
  signToken,
  verifyToken,
  requireAdmin,
};
