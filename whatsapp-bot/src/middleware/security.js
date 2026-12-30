const crypto = require('crypto');
const { isAllowedOrigin, getBotAuthToken } = require('../config');
const state = require('../state');

const DEFAULT_ALLOWED_HEADERS =
  'Content-Type, Authorization, x-requested-with, x-workspace-id, x-bot-token, cache-control, pragma, access-control-request-private-network';

function constantTimeTokenMatch(provided, expected) {
  const a = Buffer.from(String(provided || ''), 'utf8');
  const b = Buffer.from(String(expected || ''), 'utf8');
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Strict CORS & Private Network Access middleware:
 * only echoes CORS/PNA headers for allowlisted origins; blocks disallowed browser origins.
 */
function corsMiddleware(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const origin = req.headers.origin;

  if (origin && !isAllowedOrigin(origin)) {
    if (req.method === 'OPTIONS') {
      return res.sendStatus(403);
    }
    return res.status(403).json({ error: 'Origen no autorizado' });
  }

  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', DEFAULT_ALLOWED_HEADERS);
  res.setHeader('Access-Control-Max-Age', '86400');

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  return next();
}

/**
 * Mandatory shared-secret middleware (fail-closed):
 * every API request must provide a matching `x-bot-token` header or `Authorization: Bearer <token>`.
 */
function authTokenMiddleware(req, res, next) {
  const expectedToken = getBotAuthToken();
  if (!expectedToken) {
    return res.status(401).json({
      error: 'Token de autenticación del bot no inicializado.',
      code: 'BOT_AUTH_REQUIRED',
    });
  }

  const headerToken = req.headers['x-bot-token'];
  const authHeader = req.headers.authorization;
  const bearerToken =
    typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : '';
  const provided = (typeof headerToken === 'string' ? headerToken.trim() : '') || bearerToken;

  if (!constantTimeTokenMatch(provided, expectedToken)) {
    return res.status(401).json({
      error: 'Token de autenticación del bot inválido o ausente.',
      code: 'BOT_AUTH_INVALID',
    });
  }
  return next();
}

/**
 * Enforces workspace isolation (fail-closed) on read/write endpoints when the bot is bound
 * to an activeWorkspace. Allows `/status` and `/workspace` through so authenticated UI can
 * inspect or explicitly rebind workspaces.
 */
function workspaceGuardMiddleware(req, res, next) {
  const path = req.path || '';
  if (path === '/status' || path === '/workspace') return next();

  if (!state.activeWorkspace) return next();

  const requested =
    req.query?.workspace ||
    req.headers['x-workspace-id'] ||
    (req.body && (req.body.workspaceId || req.body.workspace));

  if (!requested || String(requested).trim() !== state.activeWorkspace) {
    return res.status(403).json({
      error: `El bot está vinculado al área de trabajo "${state.activeWorkspace}".`,
      activeWorkspace: state.activeWorkspace,
    });
  }

  return next();
}

module.exports = {
  corsMiddleware,
  authTokenMiddleware,
  workspaceGuardMiddleware,
};
