/**
 * Native IndexedDB helper for offline storage of report photo files (Blobs).
 * This allows storing photo files locally when offline, and uploading them later.
 */

const DB_NAME = 'minutas_offline_photos';
const STORE_NAME = 'photos';
const DB_VERSION = 1;

function getDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB is not supported in this environment.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function sanitizePhotoFilename(name: string): string {
  return (name || 'photo.jpg')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9.\-_]/g, '_')
    .replace(/__+/g, '_')
    .replace(/^_+|_+$/g, '') || 'photo.jpg';
}

/**
 * Builds a collision-free Storage object path under `activity-images`:
 * `<workspace>/<reportId>/<photoId>-<sanitizedFilename>`.
 */
export function buildPhotoStoragePath(
  workspaceId: string | undefined,
  reportId: string | undefined,
  photoId: string,
  originalName?: string
): string {
  const safeWs = sanitizePhotoFilename(workspaceId || 'local');
  const safeReport = sanitizePhotoFilename(reportId || 'report');
  const safePhotoId = sanitizePhotoFilename(photoId || String(Date.now()));
  const safeName = sanitizePhotoFilename(originalName || `${safePhotoId}.jpg`);
  return `${safeWs}/${safeReport}/${safePhotoId}-${safeName}`;
}

export const OfflinePhotosDB = {
  /**
   * Save a photo Blob locally under a specific ID.
   */
  async save(id: string, blob: Blob): Promise<void> {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.put(blob, id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  },

  /**
   * Retrieve a photo Blob by ID. Returns null if not found.
   */
  async get(id: string): Promise<Blob | null> {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  },

  /**
   * Delete a photo Blob by ID.
   */
  async delete(id: string): Promise<void> {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  },

  /**
   * List all stored keys (IDs).
   */
  async listKeys(): Promise<string[]> {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.getAllKeys();
      request.onsuccess = () => resolve((request.result as string[]) || []);
      request.onerror = () => reject(request.error);
    });
  },

  /**
   * Clear all locally cached offline photo blobs (used on cloud sign-out).
   */
  async clearAll(): Promise<void> {
    try {
      const db = await getDB();
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.clear();
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      });
      db.close();
    } catch {
      // Ignore if IndexedDB is unavailable
    }
  },
};
