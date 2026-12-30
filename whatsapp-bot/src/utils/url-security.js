const dns = require('dns').promises;
const net = require('net');
const path = require('path');

const MAX_REMOTE_MEDIA_BYTES = 18 * 1024 * 1024; // 18 MiB ceiling
const DEFAULT_FETCH_TIMEOUT_MS = 15000;

const ALLOWED_MEDIA_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/3gpp',
  'video/quicktime',
  'video/webm',
  'audio/mpeg',
  'audio/ogg',
  'audio/mp4',
  'audio/wav',
  'audio/webm',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

function isPrivateOrReservedIpv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  return (
    a === 0 || // 0.0.0.0/8
    a === 10 || // 10.0.0.0/8 (RFC1918)
    (a === 100 && b >= 64 && b <= 127) || // 100.64.0.0/10 (CGNAT)
    a === 127 || // 127.0.0.0/8 (Loopback)
    (a === 169 && b === 254) || // 169.254.0.0/16 (Link-local / Cloud metadata)
    (a === 172 && b >= 16 && b <= 31) || // 172.16.0.0/12 (RFC1918)
    (a === 192 && b === 0 && parts[2] === 0) || // 192.0.0.0/24
    (a === 192 && b === 0 && parts[2] === 2) || // TEST-NET-1
    (a === 192 && b === 168) || // 192.168.0.0/16 (RFC1918)
    (a === 198 && (b === 18 || b === 19)) || // Benchmark
    a >= 224 // Multicast & Reserved
  );
}

function extractMappedIpv4FromIpv6(ip) {
  const lower = ip.toLowerCase();
  // Dotted form ::ffff:127.0.0.1
  const dottedMatch = lower.match(/^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/);
  if (dottedMatch) return dottedMatch[1];

  // Hex form ::ffff:7f00:1 or 0:0:0:0:0:ffff:7f00:0001
  const hexMatch = lower.match(/^(?:(?:0*:){1,5}|::)ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (hexMatch) {
    const hi = parseInt(hexMatch[1], 16);
    const lo = parseInt(hexMatch[2], 16);
    return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
  }

  return null;
}

function isPrivateOrReservedIp(rawIp) {
  if (!rawIp || typeof rawIp !== 'string') return true;
  const ip = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, '');
  const version = net.isIP(ip);

  if (version === 4) {
    return isPrivateOrReservedIpv4(ip);
  }

  if (version === 6) {
    if (ip === '::' || ip === '::1') return true;
    const mappedV4 = extractMappedIpv4FromIpv6(ip);
    if (mappedV4) return isPrivateOrReservedIpv4(mappedV4);
    if (
      ip.startsWith('fc') ||
      ip.startsWith('fd') ||
      ip.startsWith('fe8') ||
      ip.startsWith('fe9') ||
      ip.startsWith('fea') ||
      ip.startsWith('feb') ||
      ip.startsWith('ff') ||
      ip.startsWith('::ffff:')
    ) {
      return true;
    }
    return false;
  }

  return true;
}

function getAllowedMediaHosts() {
  const raw = (process.env.BOT_ALLOWED_MEDIA_HOSTS || '').trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Synchronous syntactic validation of remote media URLs to prevent SSRF.
 */
function isSafeRemoteMediaUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localdomain')
  ) {
    return false;
  }

  if (net.isIP(host) !== 0) {
    if (isPrivateOrReservedIp(host)) return false;
  }

  const allowlist = getAllowedMediaHosts();
  if (allowlist.length > 0) {
    const matched = allowlist.some((allowed) =>
      allowed.startsWith('*.')
        ? host.endsWith(allowed.slice(1)) && host.length > allowed.length - 1
        : host === allowed
    );
    if (!matched) return false;
  }

  return true;
}

/**
 * Full async validation including DNS resolution check to prevent DNS rebinding
 * or hostnames pointing to loopback/RFC1918/metadata IPs.
 */
async function validateRemoteMediaUrlWithDns(rawUrl) {
  if (!isSafeRemoteMediaUrl(rawUrl)) {
    return false;
  }

  const parsed = new URL(rawUrl);
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');

  if (net.isIP(host) !== 0) {
    return !isPrivateOrReservedIp(host);
  }

  try {
    const records = await dns.lookup(host, { all: true });
    if (!Array.isArray(records) || records.length === 0) {
      return false;
    }
    return records.every((rec) => rec && rec.address && !isPrivateOrReservedIp(rec.address));
  } catch {
    return false;
  }
}

/**
 * Safely fetches remote media after DNS + IP validation, blocking redirects,
 * enforcing an explicit MIME allowlist and a strict byte ceiling.
 */
async function fetchSafeRemoteMedia(
  rawUrl,
  { maxBytes = MAX_REMOTE_MEDIA_BYTES, timeoutMs = DEFAULT_FETCH_TIMEOUT_MS } = {}
) {
  const isSafe = await validateRemoteMediaUrlWithDns(rawUrl);
  if (!isSafe) {
    const error = new Error('URL de adjunto bloqueada por política de seguridad (SSRF).');
    error.status = 400;
    throw error;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(rawUrl, {
      method: 'GET',
      redirect: 'error',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    throw new Error(`Error descargando adjunto remoto (HTTP ${response.status})`);
  }

  const rawContentType = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!ALLOWED_MEDIA_MIME_TYPES.has(rawContentType)) {
    throw new Error(`Tipo MIME de adjunto no permitido: "${rawContentType || 'desconocido'}"`);
  }

  const declaredLength = Number(response.headers.get('content-length') || 0);
  if (declaredLength > maxBytes) {
    throw new Error('El adjunto remoto excede el tamaño máximo permitido.');
  }

  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  if (buffer.length === 0 || buffer.length > maxBytes) {
    throw new Error('El adjunto remoto está vacío o excede el tamaño máximo permitido.');
  }

  let filename = 'adjunto';
  try {
    const parsed = new URL(rawUrl);
    const base = path.basename(parsed.pathname);
    if (base && base !== '/' && base.length <= 120) {
      filename = base.replace(/[^a-zA-Z0-9._-]/g, '_');
    }
  } catch {
    // fallback filename
  }

  return {
    mimetype: rawContentType,
    data: buffer.toString('base64'),
    filename,
  };
}

module.exports = {
  MAX_REMOTE_MEDIA_BYTES,
  ALLOWED_MEDIA_MIME_TYPES,
  isPrivateOrReservedIp,
  isSafeRemoteMediaUrl,
  validateRemoteMediaUrlWithDns,
  fetchSafeRemoteMedia,
};
