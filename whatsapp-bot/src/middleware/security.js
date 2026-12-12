const { isAllowedOrigin } = require('../config');
const state = require('../state');

const DEFAULT_ALLOWED_HEADERS =
  'Content-Type, Authorization, x-requested-with, x-workspace-id, x-bot-token, cache-control, pragma, access-control-request-private-network';

/**
 * Strict CORS & Private Network Access middleware:
 * only echoes CORS/PNA headers for allowlisted origins; blocks disallowed browser origins.
 */
function corsMiddleware(req, res, next) {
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
  const requestedHeaders = req.headers['access-control-request-headers'];
  res.setHeader('Access-Control-Allow-Headers', requestedHeaders || DEFAULT_ALLOWED_HEADERS);
  res.setHeader('Access-Control-Max-Age', '86400');

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  return next();
}

/**
 * Optional shared-secret middleware: when BOT_AUTH_TOKEN is configured in env,
 * every API request must provide a matching `x-bot-token` header or `Authorization: Bearer <token>`.
 */
function authTokenMiddleware(req, res, next) {
  const expectedToken = (process.env.BOT_AUTH_TOKEN || '').trim();
  if (!expectedToken) return next();

  const headerToken = req.headers['x-bot-token'];
  const authHeader = req.headers.authorization;
  const bearerToken =
    typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : '';
  const provided = (typeof headerToken === 'string' ? headerToken.trim() : '') || bearerToken;

  if (!provided || provided !== expectedToken) {
    return res.status(401).json({ error: 'Token de autenticación del bot inválido o ausente.' });
  }
  return next();
}

/**
 * Enforces workspace isolation on read/write endpoints when the bot is bound to an activeWorkspace.
 * Allows `/status` and `/workspace` through so the UI can detect or explicitly rebind workspaces.
 */
function workspaceGuardMiddleware(req, res, next) {
  const path = req.path || '';
  if (path === '/status' || path === '/workspace') return next();

  if (!state.activeWorkspace) return next();

  const requested =
    req.query?.workspace ||
    req.headers['x-workspace-id'] ||
    (req.body && (req.body.workspaceId || req.body.workspace));

  if (requested && String(requested).trim() !== state.activeWorkspace) {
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
