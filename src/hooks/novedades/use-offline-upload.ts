'use client';

import { useEffect, useRef } from 'react';
import { useDatabase, useWorkspaceManager } from '@/lib/db/db-context';
import { OfflinePhotosDB, buildPhotoStoragePath } from '@/lib/offline-photos';
import { supabase } from '@/lib/supabase';
import { logger } from '@/lib/logger';
import { toast } from 'sonner';

/**
 * Background hook that monitors local RxDB reports for the active workspace.
 * When online, it uploads any photos marked as `pending_upload` to Supabase Storage,
 * updates the report url in the database, and clears the local offline IndexedDB cache.
 */
export function useOfflineUpload() {
  const db = useDatabase();
  const { currentWorkspace } = useWorkspaceManager();
  const uploadingRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!db || !currentWorkspace) return;

    let active = true;

    // Monitor only reports for the current workspace
    const sub = db.reports.find({ selector: { workspace_id: currentWorkspace } }).$.subscribe(async (reports) => {
      if (!navigator.onLine) return;

      for (const reportDoc of reports) {
        if (!active) break;
        const report = reportDoc.toJSON();
        const photos = report.photos || [];
        
        // Find photos that need to be uploaded
        // Either they have pending_upload = true, or their URL is still a blob URL (self-healing)
        const pendingPhotos = photos.filter(p => 
          (p.pending_upload && p.local_blob_id) || 
          (p.url && p.url.startsWith('blob:'))
        );
        if (pendingPhotos.length === 0) continue;

        let updatedPhotos = [...photos];
        let hasChanges = false;

        for (const photo of pendingPhotos) {
          const photoId = photo.id;
          
          // Prevent duplicate concurrent uploads for the same photo
          if (uploadingRef.current.has(photoId)) continue;
          uploadingRef.current.add(photoId);

          try {
            let blob: Blob | null = null;

            // 1. Try to load from OfflinePhotosDB
            if (photo.local_blob_id) {
              blob = await OfflinePhotosDB.get(photo.local_blob_id);
            }
            if (!blob) {
              blob = await OfflinePhotosDB.get(photoId);
            }



            if (!blob) {
              // We don't have the binary data on this device.
              // Just skip and let the original device handle it when it logs in.
              uploadingRef.current.delete(photoId);
              continue;
            }

            logger.info(`Uploading photo to Supabase Storage (Self-healing/Sync): ${photoId}`);
            
            // Upload to Supabase Storage under collision-free workspace/report/photoId namespace
            const filePath = buildPhotoStoragePath(
              report.workspace_id || currentWorkspace,
              report.id,
              photoId,
              photo.name
            );
            
            const { error } = await supabase.storage
              .from('activity-images')
              .upload(filePath, blob, {
                cacheControl: '3600',
                upsert: false
              });

            if (error) throw error;

            // Get public URL
            const { data: { publicUrl } } = supabase.storage
              .from('activity-images')
              .getPublicUrl(filePath);

            // Update photo URL and clean offline flags
            updatedPhotos = updatedPhotos.map(p => 
              p.id === photoId 
                ? { ...p, url: publicUrl, pending_upload: false, local_blob_id: undefined } 
                : p
            );
            hasChanges = true;

            // Delete the file from local IndexedDB if it was there
            if (photo.local_blob_id) {
              await OfflinePhotosDB.delete(photo.local_blob_id);
            }
            await OfflinePhotosDB.delete(photoId);
            
            logger.info(`Photo uploaded and cleaned up: ${photoId}`);
            toast.success(`Imagen "${photo.name || 'Evidencia'}" sincronizada en la nube.`);
          } catch (err) {
            logger.error(`Failed to upload photo: ${photoId}`, err);
          } finally {
            uploadingRef.current.delete(photoId);
          }
        }

        if (hasChanges && active) {
          try {
            // Update the report doc in RxDB (this will trigger replication push to Supabase)
            await db.reports.upsert({
              ...(report as any),
              photos: updatedPhotos,
              modified: new Date().toISOString()
            });
          } catch (dbErr) {
            logger.error('Failed to update report with synced photos:', dbErr);
          }
        }
      }
    });

    const handleOnline = () => {
      logger.info('Network is back online, triggering background upload sync...');
    };

    window.addEventListener('online', handleOnline);

    return () => {
      active = false;
      sub.unsubscribe();
      window.removeEventListener('online', handleOnline);
    };
  }, [db, currentWorkspace]);
}
