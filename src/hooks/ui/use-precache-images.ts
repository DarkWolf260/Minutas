'use client';

import { useEffect } from 'react';
import { useReports } from '@/hooks/novedades';
import { resolveActivityImageUrl, extractActivityImagePath } from '@/lib/storage-photos';

const MAX_CACHED_IMAGES = 100;

export function usePrecacheImages() {
  const { activeReports: reports, isLoaded } = useReports();

  useEffect(() => {
    if (!isLoaded || typeof window === 'undefined' || !('caches' in window)) return;

    let active = true;

    async function precache() {
      try {
        const cache = await caches.open('supabase-storage-cache');
        
        for (const report of reports) {
          if (!active) break;
          const photos = report.photos || [];
          for (const photo of photos) {
            if (!active) break;
            const rawUrl = photo.url;
            if (!rawUrl) continue;
            const url = extractActivityImagePath(rawUrl)
              ? await resolveActivityImageUrl(rawUrl)
              : rawUrl;
            if (url && url.startsWith('http')) {
              try {
                const alreadyCached = await cache.match(url);
                if (!alreadyCached) {
                  await cache.add(url);
                }
              } catch {
                // Ignore download errors for individual images to avoid crashing the loop
              }
            }
          }
        }

        // Enforce entry cap (oldest-first eviction) to prevent QuotaExceededError on mobile/tablets
        const keys = await cache.keys();
        if (keys.length > MAX_CACHED_IMAGES) {
          const overflow = keys.slice(0, keys.length - MAX_CACHED_IMAGES);
          await Promise.all(overflow.map((req) => cache.delete(req)));
        }
      } catch (err) {
        console.warn('Failed to precache report images:', err);
      }
    }

    precache();

    return () => {
      active = false;
    };
  }, [reports, isLoaded]);
}
