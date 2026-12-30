const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Detecta si corre como ejecutable (.exe empaquetado con Node SEA o pkg)
const isExe = Boolean(process.pkg) || (process.execPath && !path.basename(process.execPath).toLowerCase().startsWith('node'));

let baseDir;
if (isExe) {
  const exeDir = path.dirname(process.execPath);
  // Si el .exe está en la subcarpeta 'dist', guarda los datos en el directorio del proyecto
  if (path.basename(exeDir).toLowerCase() === 'dist') {
    baseDir = path.resolve(exeDir, '..');
  } else {
    baseDir = exeDir;
  }
} else {
  baseDir = path.join(__dirname, '..');
}

const rawPort = Number(process.env.PORT || 3001);
const PORT = Number.isInteger(rawPort) && rawPort > 0 && rawPort <= 65535 ? rawPort : 3001;
const SESSION_DATA_PATH = path.join(baseDir, 'session');
const BOT_TOKEN_PATH = path.join(baseDir, '.bot-token');

const MAX_AVATAR_IMAGE_CACHE = 250;
const MAX_RECENT_MESSAGES = 250;

let runtimeAuthToken = null;

/**
 * Ensures a strong authentication token exists for the local WhatsApp Bot API.
 * Precedence: BOT_AUTH_TOKEN env var > persisted `.bot-token` file > freshly generated 256-bit token.
 */
function ensureBotAuthToken() {
  const envToken = (process.env.BOT_AUTH_TOKEN || '').trim();
  if (envToken) {
    runtimeAuthToken = envToken;
    return runtimeAuthToken;
  }

  if (runtimeAuthToken) return runtimeAuthToken;

  try {
    if (fs.existsSync(BOT_TOKEN_PATH)) {
      const existing = fs.readFileSync(BOT_TOKEN_PATH, 'utf8').trim();
      if (existing.length >= 16) {
        runtimeAuthToken = existing;
        return runtimeAuthToken;
      }
    }
  } catch {
    // Regenerate below if unreadable
  }

  const generated = crypto.randomBytes(24).toString('hex');
  try {
    fs.writeFileSync(BOT_TOKEN_PATH, `${generated}\n`, { encoding: 'utf8', mode: 0o600 });
  } catch {
    // Continue with in-memory token if filesystem is read-only
  }
  runtimeAuthToken = generated;
  return runtimeAuthToken;
}

function getBotAuthToken() {
  const envToken = (process.env.BOT_AUTH_TOKEN || '').trim();
  if (envToken) return envToken;
  return runtimeAuthToken || '';
}

function resetRuntimeBotAuthToken() {
  runtimeAuthToken = null;
}

function getExtraAllowedOrigins() {
  const raw = (process.env.BOT_ALLOWED_ORIGINS || '').trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, '').toLowerCase())
    .filter(Boolean);
}

const PRODUCTION_ALLOWED_ORIGINS = new Set([
  'https://minutas.vercel.app',
  'https://minutas-phi.vercel.app',
]);

// Validación estricta de orígenes permitidos:
// solo localhost/127.0.0.1, producción oficial exacta y orígenes explícitos en BOT_ALLOWED_ORIGINS.
function isAllowedOrigin(origin) {
  if (!origin) return true; // Peticiones locales/proxy sin Origin (protegidas por x-bot-token)

  const normalized = String(origin).trim().replace(/\/+$/, '').toLowerCase();

  // localhost o 127.0.0.1 con cualquier puerto y protocolo (http o https)
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized)) return true;

  // Dominios oficiales exactos de producción (nunca comodín *.vercel.app)
  if (PRODUCTION_ALLOWED_ORIGINS.has(normalized)) return true;

  // Orígenes adicionales explícitamente autorizados por el operador (ej. LAN o dominio propio)
  const extraOrigins = getExtraAllowedOrigins();
  if (extraOrigins.includes(normalized)) return true;

  return false;
}

module.exports = {
  PORT,
  SESSION_DATA_PATH,
  BOT_TOKEN_PATH,
  MAX_AVATAR_IMAGE_CACHE,
  MAX_RECENT_MESSAGES,
  ensureBotAuthToken,
  getBotAuthToken,
  resetRuntimeBotAuthToken,
  isAllowedOrigin
};
