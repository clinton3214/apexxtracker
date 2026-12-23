const crypto = require('crypto');

const COOKIE_NAME = 'apexx_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 10 * 60 * 1000; // 10 minutes

const loginAttempts = new Map();
const fallbackSecret = crypto.randomBytes(32).toString('hex');

function getSessionSecret() {
  return process.env.SESSION_SECRET || process.env.APP_PASSCODE || fallbackSecret;
}

function isPasscodeConfigured() {
  return Boolean(process.env.APP_PASSCODE && process.env.APP_PASSCODE.trim().length > 0);
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;
  cookieHeader.split(';').forEach(part => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  });
  return cookies;
}

function sha256(str) {
  return crypto.createHash('sha256').update(String(str)).digest();
}

function verifyPasscode(input) {
  if (!isPasscodeConfigured() || typeof input !== 'string') return false;
  const expectedHash = sha256(process.env.APP_PASSCODE.trim());
  const actualHash = sha256(input.trim());
  return crypto.timingSafeEqual(expectedHash, actualHash);
}

function signPayload(payloadB64) {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url');
}

function createSessionToken() {
  const payload = {
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
    nonce: crypto.randomBytes(12).toString('hex')
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, providedSig] = parts;
  const expectedSig = signPayload(payloadB64);

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!payload.exp || Date.now() > payload.exp) return false;
    return true;
  } catch {
    return false;
  }
}

function isRequestAuthenticated(req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[COOKIE_NAME];
  return verifySessionToken(token);
}

function setSessionCookie(req, res, token) {
  const isProdHttps =
    process.env.NODE_ENV === 'production' &&
    (req.secure || req.headers['x-forwarded-proto'] === 'https');
  const attrs = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
  ];
  if (isProdHttps) attrs.push('Secure');
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function checkLoginRateLimit(req) {
  const ip = getClientIp(req);
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now - entry.firstAt > WINDOW_MS) {
    return { blocked: false, remaining: MAX_ATTEMPTS };
  }
  if (entry.count >= MAX_ATTEMPTS) {
    const retryAfterSec = Math.ceil((WINDOW_MS - (now - entry.firstAt)) / 1000);
    return { blocked: true, retryAfterSec };
  }
  return { blocked: false, remaining: MAX_ATTEMPTS - entry.count };
}

function recordFailedLogin(req) {
  const ip = getClientIp(req);
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now - entry.firstAt > WINDOW_MS) {
    loginAttempts.set(ip, { count: 1, firstAt: now });
  } else {
    entry.count += 1;
    loginAttempts.set(ip, entry);
  }
}

function clearFailedLogins(req) {
  loginAttempts.delete(getClientIp(req));
}

function requireAuth(req, res, next) {
  if (!isPasscodeConfigured()) {
    return res.status(503).json({
      error: 'APP_PASSCODE is not set on the server. Add APP_PASSCODE to your environment variables.'
    });
  }
  if (!isRequestAuthenticated(req)) {
    return res.status(401).json({ error: 'Unauthorized. Please enter your passcode.' });
  }
  next();
}

module.exports = {
  COOKIE_NAME,
  isPasscodeConfigured,
  verifyPasscode,
  createSessionToken,
  isRequestAuthenticated,
  setSessionCookie,
  clearSessionCookie,
  checkLoginRateLimit,
  recordFailedLogin,
  clearFailedLogins,
  requireAuth
};
