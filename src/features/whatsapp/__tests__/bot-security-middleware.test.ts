import { describe, it, expect, vi, afterEach } from 'vitest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const {
  corsMiddleware,
  authTokenMiddleware,
  workspaceGuardMiddleware,
} = require('../../../../whatsapp-bot/src/middleware/security.js');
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
    state.activeWorkspace = null;
  });

  it('corsMiddleware blocks untrusted browser origins with 403 and does not echo ACAO', () => {
    const req = { method: 'POST', headers: { origin: 'https://evil.example.com' } };
    const res = createMockRes();
    const next = vi.fn();

    corsMiddleware(req, res, next);

    expect(res.statusCode).toBe(403);
    expect(res.getHeader('access-control-allow-origin')).toBeUndefined();
    expect(next).not.toHaveBeenCalled();
  });

  it('corsMiddleware allows localhost origin and responds 204 to preflight OPTIONS', () => {
    const req = { method: 'OPTIONS', headers: { origin: 'http://localhost:3000' } };
    const res = createMockRes();
    const next = vi.fn();

    corsMiddleware(req, res, next);

    expect(res.statusCode).toBe(204);
    expect(res.getHeader('access-control-allow-origin')).toBe('http://localhost:3000');
    expect(res.getHeader('access-control-allow-private-network')).toBe('true');
    expect(next).not.toHaveBeenCalled();
  });

  it('authTokenMiddleware enforces BOT_AUTH_TOKEN when configured', () => {
    process.env.BOT_AUTH_TOKEN = 'secret-bot-key';
    const next = vi.fn();

    const deniedRes = createMockRes();
    authTokenMiddleware({ headers: {} }, deniedRes, next);
    expect(deniedRes.statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();

    const allowedRes = createMockRes();
    authTokenMiddleware({ headers: { 'x-bot-token': 'secret-bot-key' } }, allowedRes, next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('workspaceGuardMiddleware rejects mismatched workspace on /chats while allowing /status', () => {
    state.activeWorkspace = 'urbaneja';
    const next = vi.fn();

    const blockedRes = createMockRes();
    workspaceGuardMiddleware(
      { path: '/chats', query: { workspace: 'otro-municipio' }, headers: {}, body: {} },
      blockedRes,
      next
    );
    expect(blockedRes.statusCode).toBe(403);
    expect(next).not.toHaveBeenCalled();

    const statusRes = createMockRes();
    workspaceGuardMiddleware(
      { path: '/status', query: { workspace: 'otro-municipio' }, headers: {}, body: {} },
      statusRes,
      next
    );
    expect(next).toHaveBeenCalledTimes(1);
  });
});
