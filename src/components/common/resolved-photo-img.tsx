import React from 'react';
import { useResolvedPhotoUrl } from '@/lib/storage-photos';

interface ResolvedPhotoImgProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  photoUrl?: string | null;
}

/**
 * Renders a report/activity photo, transparently resolving private `storage://activity-images/...`
 * URIs (and legacy Supabase public URLs) into authenticated short-lived signed URLs.
 */
export function ResolvedPhotoImg({ photoUrl, src, alt, ...props }: ResolvedPhotoImgProps) {
  const resolved = useResolvedPhotoUrl(photoUrl ?? src);
  if (!resolved) {
    return null;
  }
  return <img src={resolved} alt={alt || ''} {...props} />;
}
