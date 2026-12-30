import { describe, it, expect, vi, afterEach } from 'vitest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const {
  corsMiddleware,
  authTokenMiddleware,
  workspaceGuardMiddleware,
} = require('../../../../whatsapp-bot/src/middleware/security.js');
const { resetRuntimeBotAuthToken } = require('../../../../whatsapp-bot/src/config.js');
const state = require('../../../../whatsapp-bot/src/state.js');

function createMockRes() {
  const headers: Record<string, string> = {};
  const res: any = {
    statusCode: 200,
    body: null,
    setHeader(k: string, v: string) {
      headers[k.toLowerCase()] = v;
    },
    getHeader(k: string) {
      return headers[k.toLowerCase()];
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    },
    sendStatus(code: number) {
      this.statusCode = code;
      return this;
    },
  };
  return res;
}

describe('whatsapp-bot security middleware', () => {
  afterEach(() => {
    delete process.env.BOT_AUTH_TOKEN;
    delete process.env.BOT_ALLOWED_ORIGINS;
    resetRuntimeBotAuthToken();
    state.activeWorkspace = null;
  });

  it('corsMiddleware blocks untrusted origins including arbitrary *.vercel.app and LAN IPs with 403', () => {
    for (const badOrigin of [
      'https://evil.example.com',
      'https://attacker-phishing.vercel.app',
      'http://192.168.1.50:3000',
    ]) {
      const req = { method: 'POST', headers: { origin: badOrigin } };
      const res = createMockRes();
      const next = vi.fn();

      corsMiddleware(req, res, next);

      expect(res.statusCode).toBe(403);
      expect(res.getHeader('access-control-allow-origin')).toBeUndefined();
      expect(next).not.toHaveBeenCalled();
    }
  });

  it('corsMiddleware allows localhost, official minutas.vercel.app, and explicit BOT_ALLOWED_ORIGINS', () => {
    const req = { method: 'OPTIONS', headers: { origin: 'http://localhost:3000' } };
    const res = createMockRes();
    const next = vi.fn();

    corsMiddleware(req, res, next);

    expect(res.statusCode).toBe(204);
    expect(res.getHeader('access-control-allow-origin')).toBe('http://localhost:3000');
    expect(res.getHeader('access-control-allow-private-network')).toBe('true');
    expect(res.getHeader('x-content-type-options')).toBe('nosniff');
    expect(next).not.toHaveBeenCalled();

    const prodRes = createMockRes();
    corsMiddleware({ method: 'GET', headers: { origin: 'https://minutas.vercel.app' } }, prodRes, next);
    expect(prodRes.getHeader('access-control-allow-origin')).toBe('https://minutas.vercel.app');
    expect(next).toHaveBeenCalledTimes(1);

    const prodPhiRes = createMockRes();
    corsMiddleware({ method: 'GET', headers: { origin: 'https://minutas-phi.vercel.app' } }, prodPhiRes, next);
    expect(prodPhiRes.getHeader('access-control-allow-origin')).toBe('https://minutas-phi.vercel.app');
    expect(next).toHaveBeenCalledTimes(2);

    process.env.BOT_ALLOWED_ORIGINS = 'http://192.168.1.50:3000';
    const lanRes = createMockRes();
    corsMiddleware({ method: 'GET', headers: { origin: 'http://192.168.1.50:3000' } }, lanRes, next);
    expect(lanRes.getHeader('access-control-allow-origin')).toBe('http://192.168.1.50:3000');
    expect(next).toHaveBeenCalledTimes(3);
  });

  it('authTokenMiddleware fails closed when unconfigured and enforces constant-time token match', () => {
    const next = vi.fn();

    // Fail-closed when no token is initialized
    const noTokenRes = createMockRes();
    authTokenMiddleware({ headers: {} }, noTokenRes, next);
    expect(noTokenRes.statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();

    process.env.BOT_AUTH_TOKEN = 'secret-bot-key-123456';

    const deniedRes = createMockRes();
    authTokenMiddleware({ headers: {} }, deniedRes, next);
    expect(deniedRes.statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();

    const wrongRes = createMockRes();
    authTokenMiddleware({ headers: { 'x-bot-token': 'wrong-bot-key-123456' } }, wrongRes, next);
    expect(wrongRes.statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();

    const allowedRes = createMockRes();
    authTokenMiddleware({ headers: { 'x-bot-token': 'secret-bot-key-123456' } }, allowedRes, next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('workspaceGuardMiddleware fails closed on missing or mismatched workspace while allowing /status', () => {
    state.activeWorkspace = 'urbaneja';
    const next = vi.fn();

    const missingRes = createMockRes();
    workspaceGuardMiddleware(
      { path: '/chats', query: {}, headers: {}, body: {} },
      missingRes,
      next
    );
    expect(missingRes.statusCode).toBe(403);
    expect(next).not.toHaveBeenCalled();

    const blockedRes = createMockRes();
    workspaceGuardMiddleware(
      { path: '/chats', query: { workspace: 'otro-municipio' }, headers: {}, body: {} },
      blockedRes,
      next
    );
    expect(blockedRes.statusCode).toBe(403);
    expect(next).not.toHaveBeenCalled();

    const matchedRes = createMockRes();
    workspaceGuardMiddleware(
      { path: '/chats', query: {}, headers: { 'x-workspace-id': 'urbaneja' }, body: {} },
      matchedRes,
      next
    );
    expect(next).toHaveBeenCalledTimes(1);

    const statusRes = createMockRes();
    workspaceGuardMiddleware(
      { path: '/status', query: { workspace: 'otro-municipio' }, headers: {}, body: {} },
      statusRes,
      next
    );
    expect(next).toHaveBeenCalledTimes(2);
  });
});
