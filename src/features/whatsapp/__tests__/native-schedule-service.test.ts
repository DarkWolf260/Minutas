import { describe, it, expect, afterEach } from 'vitest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const {
  normalizeChatId,
  isSafeRemoteMediaUrl,
  scheduleNativeMessage,
} = require('../../../../whatsapp-bot/src/services/native-schedule-service.js');
const state = require('../../../../whatsapp-bot/src/state.js');

describe('native-schedule-service hardening', () => {
  afterEach(() => {
    state.isReady = false;
    state.client = null;
    state.activeWorkspace = null;
  });

  it('normalizeChatId rejects empty/non-numeric strings and formats valid numbers/JIDs', () => {
    expect(normalizeChatId('')).toBe('');
    expect(normalizeChatId('   ')).toBe('');
    expect(normalizeChatId('abc')).toBe('');
    expect(normalizeChatId('+58 412-5551234')).toBe('584125551234@c.us');
    expect(normalizeChatId('120363012345@g.us')).toBe('120363012345@g.us');
  });

  it('isSafeRemoteMediaUrl blocks SSRF targets and non-HTTPS URLs', () => {
    expect(isSafeRemoteMediaUrl('https://rnjgvxywxltwfeacteih.supabase.co/storage/v1/object/public/activity-images/ws/r1/p1.jpg')).toBe(true);

    expect(isSafeRemoteMediaUrl('http://rnjgvxywxltwfeacteih.supabase.co/file.jpg')).toBe(false);
    expect(isSafeRemoteMediaUrl('file:///etc/passwd')).toBe(false);
    expect(isSafeRemoteMediaUrl('https://localhost:3001/api/whatsapp/status')).toBe(false);
    expect(isSafeRemoteMediaUrl('https://127.0.0.1/secret')).toBe(false);
    expect(isSafeRemoteMediaUrl('https://169.254.169.254/latest/meta-data/')).toBe(false);
    expect(isSafeRemoteMediaUrl('https://192.168.1.10/photo.jpg')).toBe(false);
    expect(isSafeRemoteMediaUrl('https://10.0.0.5/photo.jpg')).toBe(false);
    expect(isSafeRemoteMediaUrl('https://172.16.0.1/photo.jpg')).toBe(false);
    expect(isSafeRemoteMediaUrl('https://[::1]/secret')).toBe(false);
    expect(isSafeRemoteMediaUrl('https://[::ffff:127.0.0.1]/secret')).toBe(false);
    expect(isSafeRemoteMediaUrl('https://[::ffff:7f00:1]/secret')).toBe(false);
    expect(isSafeRemoteMediaUrl('https://user:pass@example.com/photo.jpg')).toBe(false);
    expect(isSafeRemoteMediaUrl('https://100.64.0.1/cgnat')).toBe(false);
  });

  it('scheduleNativeMessage rejects media-only payloads when all URLs fail security validation', async () => {
    state.isReady = true;
    state.client = {
      pupPage: {
        evaluate: async () => ({ ok: true }),
      },
    };

    const futureIso = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    await expect(
      scheduleNativeMessage({
        chatId: '584125551234',
        message: '',
        media: [{ url: 'http://127.0.0.1:3001/secret.jpg', name: 'evil.jpg' }],
        scheduledTime: futureIso,
      })
    ).rejects.toMatchObject({ status: 400 });
  });
});
