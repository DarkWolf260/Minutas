import { useEffect, useState } from 'react';
import { supabase } from './supabase';

export const ACTIVITY_IMAGES_BUCKET = 'activity-images';
export const STORAGE_URI_PREFIX = `storage://${ACTIVITY_IMAGES_BUCKET}/`;

interface SignedUrlCacheEntry {
  signedUrl: string;
  expiresAt: number;
}

const signedUrlCache = new Map<string, SignedUrlCacheEntry>();
const inFlightSignRequests = new Map<string, Promise<string>>();

/**
 * Extracts the Storage object path inside `activity-images` from either:
 * - canonical private URI: `storage://activity-images/<path>`
 * - legacy public URL: `https://<proj>.supabase.co/storage/v1/object/public/activity-images/<path>`
 * - signed URL: `https://<proj>.supabase.co/storage/v1/object/sign/activity-images/<path>?token=...`
 */
export function extractActivityImagePath(urlOrPath?: string | null): string | null {
  if (!urlOrPath || typeof urlOrPath !== 'string') return null;
  const trimmed = urlOrPath.trim();
  if (!trimmed || trimmed.startsWith('blob:') || trimmed.startsWith('data:')) return null;

  if (trimmed.startsWith(STORAGE_URI_PREFIX)) {
    const rel = trimmed.slice(STORAGE_URI_PREFIX.length).replace(/^\/+/, '');
    return rel || null;
  }

  const markerRegex = /\/storage\/v1\/object\/(?:public|sign|authenticated)\/activity-images\/([^?#]+)/i;
  const match = trimmed.match(markerRegex);
  if (match && match[1]) {
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }

  return null;
}

/**
 * Uploads an image blob to the private `activity-images` bucket and returns a canonical
 * `storage://activity-images/<path>` URI (never exposing unauthenticated public URLs).
 */
export async function uploadActivityImage(filePath: string, blob: Blob): Promise<string> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  const contentType = allowedTypes.includes(blob.type) ? blob.type : 'image/jpeg';

  const { error } = await supabase.storage
    .from(ACTIVITY_IMAGES_BUCKET)
    .upload(filePath, blob, {
      cacheControl: '3600',
      upsert: false,
      contentType,
    });

  if (error) throw error;

  return `${STORAGE_URI_PREFIX}${filePath}`;
}

/**
 * Resolves a stored `activity-images` reference (canonical `storage://` URI or legacy URL)
 * into a short-lived authenticated signed HTTPS URL. Caches signed URLs until 60s before expiry.
 */
export async function resolveActivityImageUrl(
  urlOrPath?: string | null,
  expiresInSeconds = 3600
): Promise<string> {
  if (!urlOrPath || typeof urlOrPath !== 'string') return '';
  const trimmed = urlOrPath.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:')) {
    return trimmed;
  }

  const storagePath = extractActivityImagePath(trimmed);
  if (!storagePath) {
    return trimmed;
  }

  const now = Date.now();
  const cached = signedUrlCache.get(storagePath);
  if (cached && cached.expiresAt > now + 60_000) {
    return cached.signedUrl;
  }

  const existingPromise = inFlightSignRequests.get(storagePath);
  if (existingPromise) return existingPromise;

  const promise = (async () => {
    try {
      const { data, error } = await supabase.storage
        .from(ACTIVITY_IMAGES_BUCKET)
        .createSignedUrl(storagePath, expiresInSeconds);

      if (!error && data?.signedUrl) {
        signedUrlCache.set(storagePath, {
          signedUrl: data.signedUrl,
          expiresAt: Date.now() + expiresInSeconds * 1000,
        });
        return data.signedUrl;
      }
    } catch {
      // Fallback below if offline or before private-bucket migration is applied
    } finally {
      inFlightSignRequests.delete(storagePath);
    }

    if (trimmed.startsWith('http')) {
      return trimmed;
    }

    // Graceful fallback while `activity-images` is still public (prior to running the SQL migration):
    // once the bucket is switched to `public = false`, this URL is rejected by Supabase Storage.
    try {
      const { data } = supabase.storage.from(ACTIVITY_IMAGES_BUCKET).getPublicUrl(storagePath);
      return data?.publicUrl || '';
    } catch {
      return '';
    }
  })();

  inFlightSignRequests.set(storagePath, promise);
  return promise;
}

/**
 * Clears cached signed URLs (e.g., on sign-out).
 */
export function clearActivityImageUrlCache(): void {
  signedUrlCache.clear();
  inFlightSignRequests.clear();
}

/**
 * React hook that resolves private `activity-images` URIs/URLs into signed HTTPS URLs.
 */
export function useResolvedPhotoUrl(urlOrPath?: string | null): string | undefined {
  const needsSigning = Boolean(extractActivityImagePath(urlOrPath));
  const [resolved, setResolved] = useState<string | undefined>(() => {
    if (!urlOrPath) return undefined;
    if (!needsSigning) return urlOrPath;
    const storagePath = extractActivityImagePath(urlOrPath);
    if (storagePath) {
      const cached = signedUrlCache.get(storagePath);
      if (cached && cached.expiresAt > Date.now() + 60_000) {
        return cached.signedUrl;
      }
    }
    return undefined;
  });

  useEffect(() => {
    if (!urlOrPath) {
      setResolved(undefined);
      return;
    }

    if (!extractActivityImagePath(urlOrPath)) {
      setResolved(urlOrPath);
      return;
    }

    let active = true;
    resolveActivityImageUrl(urlOrPath).then((signed) => {
      if (active) {
        setResolved(signed || undefined);
      }
    });

    return () => {
      active = false;
    };
  }, [urlOrPath]);

  return resolved;
}

/**
 * Validates that a URL uses an explicit safe browser protocol before calling window.open.
 */
export function isSafeBrowserUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'blob:';
  } catch {
    return false;
  }
}
