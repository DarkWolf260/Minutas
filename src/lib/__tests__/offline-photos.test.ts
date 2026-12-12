import { describe, it, expect } from 'vitest';
import { buildPhotoStoragePath, sanitizePhotoFilename } from '../offline-photos';

describe('offline-photos storage path helpers', () => {
  it('sanitizes diacritics, spaces and special characters cleanly', () => {
    expect(sanitizePhotoFilename('Foto Acción #1 (Urbaneja).jpg')).toBe('Foto_Accion_1_Urbaneja_.jpg');
  });

  it('produces workspace- and report-scoped collision-free paths for identical filenames', () => {
    const pathA = buildPhotoStoragePath('urbaneja', 'rep-1', 'photo-a', 'IMG_0001.jpg');
    const pathB = buildPhotoStoragePath('urbaneja', 'rep-1', 'photo-b', 'IMG_0001.jpg');
    const pathOtherWs = buildPhotoStoragePath('bolivar', 'rep-1', 'photo-a', 'IMG_0001.jpg');

    expect(pathA).toBe('urbaneja/rep-1/photo-a-IMG_0001.jpg');
    expect(pathB).toBe('urbaneja/rep-1/photo-b-IMG_0001.jpg');
    expect(pathA).not.toBe(pathB);
    expect(pathA).not.toBe(pathOtherWs);
  });

  it('falls back safely when workspace, report or filename is omitted', () => {
    const path = buildPhotoStoragePath(undefined, undefined, 'p123');
    expect(path).toBe('local/report/p123-p123.jpg');
  });
});
