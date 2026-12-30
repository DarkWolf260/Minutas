import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Camera, Trash2, Plus, Eye, FileImage, Pencil, UploadCloud, Download, ZoomIn, ZoomOut, RotateCcw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { ReportPhoto } from '@/lib/types';
import { toast } from 'sonner';
import { PhotoEditor } from './photo-editor';
import { OfflinePhotosDB, buildPhotoStoragePath } from '@/lib/offline-photos';
import {
  uploadActivityImage,
  resolveActivityImageUrl,
  useResolvedPhotoUrl,
  isSafeBrowserUrl,
  extractActivityImagePath,
} from '@/lib/storage-photos';
import { useWorkspaceManager } from '@/lib/db/db-context';

interface ReportPhotosProps {
  photos: ReportPhoto[];
  onChange: (newPhotos: ReportPhoto[]) => void;
  disabled?: boolean;
  reportTitle?: string | (() => string);
}

// Helper function to compress images using Canvas with high quality preservation
const compressImage = (file: File, maxWidth = 2048, maxHeight = 2048, quality = 0.9): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not get canvas context'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
};

const base64ToBlob = (base64DataUrl: string): Blob => {
  const parts = base64DataUrl.split(';base64,');
  const contentType = parts[0]?.split(':')[1] || 'image/jpeg';
  const rawBase64 = parts[1] || '';
  const raw = window.atob(rawBase64);
  const rawLength = raw.length;
  const uInt8Array = new Uint8Array(rawLength);
  for (let i = 0; i < rawLength; ++i) {
    uInt8Array[i] = raw.charCodeAt(i);
  }
  return new Blob([uInt8Array], { type: contentType });
};

const uploadToSupabase = async (filePath: string, blob: Blob): Promise<string> => {
  return uploadActivityImage(filePath, blob);
};

const generateReportPhotoName = (reportTitle: string, index: number, originalName: string): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');

  const dateStr = `${year}.${month}.${day}`;
  const timeStr = `${hours}.${minutes}`;

  const cleanTitle = (reportTitle || 'Reporte')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remove diacritics/accents
    .replace(/[^a-zA-Z0-9]/g, '_') // Replace non-alphanumeric with underscore
    .replace(/__+/g, '_') // Collapse multiple underscores
    .replace(/^_+|_+$/g, ''); // Trim leading/trailing underscores

  const fileExt = (originalName.split('.').pop() || 'jpg')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

  // Unique suffix to avoid duplicate filenames on multiple uploads in same minute
  const uniqueSuffix = Math.random().toString(36).substring(2, 6);
  return `${dateStr}_-_${timeStr}_-_${cleanTitle}_${index + 1}_${uniqueSuffix}.${fileExt}`;
};

const downloadImage = async (url: string, filename: string) => {
  const resolvedUrl = await resolveActivityImageUrl(url);
  const targetUrl = resolvedUrl || url;
  try {
    const response = await fetch(targetUrl);
    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(blobUrl);
  } catch (err) {
    console.error('Failed to download image:', err);
    // Fallback: open in new tab safely
    if (isSafeBrowserUrl(targetUrl)) {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    }
  }
};

interface ReportImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  photoId: string;
  localBlobId?: string;
}

const ReportImage: React.FC<ReportImageProps> = ({ photoId, localBlobId, src, alt, className, ...props }) => {
  const [resolvedSrc, setResolvedSrc] = useState<string | undefined>(undefined);
  const [isPendingUpload, setIsPendingUpload] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    let objectUrlToCleanup: string | null = null;

    if (src && (src.startsWith('http') || extractActivityImagePath(src))) {
      resolveActivityImageUrl(src).then((signed) => {
        if (active) {
          setResolvedSrc(signed || undefined);
          setIsPendingUpload(false);
        }
      });
      return () => {
        active = false;
      };
    }

    async function loadOffline() {
      try {
        let blob: Blob | null = null;
        if (localBlobId) {
          blob = await OfflinePhotosDB.get(localBlobId);
        }
        if (!blob) {
          blob = await OfflinePhotosDB.get(photoId);
        }

        if (blob && active) {
          const freshBlobUrl = URL.createObjectURL(blob);
          objectUrlToCleanup = freshBlobUrl;
          setResolvedSrc(freshBlobUrl);
          setIsPendingUpload(false);
        } else if (active) {
          setIsPendingUpload(true);
        }
      } catch (err) {
        console.warn('Failed to load offline image for ID:', photoId, err);
        if (active) setIsPendingUpload(true);
      }
    }

    if (src && src.startsWith('blob:')) {
      let isSameOrigin = false;
      try {
        const urlObj = new URL(src.replace('blob:', ''));
        isSameOrigin = urlObj.origin === window.location.origin;
      } catch (e) { }

      if (!isSameOrigin) {
        loadOffline();
      } else {
        fetch(src)
          .then((res) => {
            if (!res.ok) throw new Error();
            if (active) {
              setResolvedSrc(src);
              setIsPendingUpload(false);
            }
          })
          .catch(() => {
            loadOffline();
          });
      }
    } else if (!src) {
      loadOffline();
    } else {
      if (active) {
        setResolvedSrc(src);
        setIsPendingUpload(false);
      }
    }

    return () => {
      active = false;
      if (objectUrlToCleanup) {
        URL.revokeObjectURL(objectUrlToCleanup);
      }
    };
  }, [src, photoId, localBlobId]);

  const fallbackSrc = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      <img
        src={resolvedSrc || fallbackSrc}
        alt={alt}
        className={className}
        {...props}
      />
      {isPendingUpload && (
        <div className="absolute inset-0 bg-black/75 backdrop-blur-[1px] flex flex-col items-center justify-center text-white p-3 text-center">
          <UploadCloud className="h-5 w-5 mb-1.5 text-primary animate-pulse" />
          <span className="text-[11px] font-semibold">Esperando sincronización</span>
          <span className="text-[9px] text-zinc-400 mt-0.5 max-w-[150px]">
            La imagen original aún no se ha subido a la nube.
          </span>
        </div>
      )}
    </div>
  );
};

export const ReportPhotos: React.FC<ReportPhotosProps> = ({
  photos = [],
  onChange,
  disabled = false,
  reportTitle,
}) => {
  const { currentWorkspace } = useWorkspaceManager();
  const [selectedPhoto, setSelectedPhoto] = useState<ReportPhoto | null>(null);
  const [editingPhoto, setEditingPhoto] = useState<ReportPhoto | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Use a counter to handle nested drag enter/leave events correctly
  const dragCounterRef = useRef(0);

  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const viewerRef = useRef<HTMLDivElement>(null);

  // Reset zoom and panning when selectedPhoto changes, and set up wheel listener
  useEffect(() => {
    setScale(1);
    setPosition({ x: 0, y: 0 });

    const viewer = viewerRef.current;
    if (!viewer) return;

    const handleWheelEvent = (e: WheelEvent) => {
      e.preventDefault();
      const zoomFactor = 0.2;
      const direction = e.deltaY < 0 ? 1 : -1;

      setScale(s => {
        const newScale = Math.min(4, Math.max(1, s + direction * zoomFactor));
        if (newScale === 1) {
          setPosition({ x: 0, y: 0 });
        }
        return newScale;
      });
    };

    viewer.addEventListener('wheel', handleWheelEvent, { passive: false });
    return () => {
      viewer.removeEventListener('wheel', handleWheelEvent);
    };
  }, [selectedPhoto]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (scale <= 1) return; // Only pan when zoomed in
    setIsDraggingImage(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingImage) return;
    const newX = e.clientX - dragStart.x;
    const newY = e.clientY - dragStart.y;
    setPosition({ x: newX, y: newY });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (isDraggingImage) {
      setIsDraggingImage(false);
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const processFiles = useCallback(async (files: File[]) => {
    if (files.length === 0) return;

    setIsUploading(true);
    const loadingToast = toast.loading('Procesando y comprimiendo imágenes...');
    const newPhotos: ReportPhoto[] = [...photos];
    let added = 0;

    const resolvedTitle = typeof reportTitle === 'function' ? reportTitle() : (reportTitle || 'Reporte');

    try {
      for (const file of files) {
        if (!file.type.startsWith('image/')) {
          toast.error(`El archivo "${file.name}" no es una imagen válida.`);
          continue;
        }

        const MAX_FILE_SIZE_MB = 10;
        if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
          toast.error(`El archivo "${file.name}" excede el tamaño máximo de ${MAX_FILE_SIZE_MB}MB.`);
          continue;
        }

        const photoId = `photo-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
        const compressedBase64 = await compressImage(file);
        const blob = base64ToBlob(compressedBase64);

        // Generate the custom filename
        const customName = generateReportPhotoName(resolvedTitle, newPhotos.length, file.name);

        let url = '';
        let pendingUpload = false;
        let localBlobId = '';

        if (navigator.onLine) {
          try {
            const storagePath = buildPhotoStoragePath(currentWorkspace, 'novedad', photoId, customName);
            url = await uploadToSupabase(storagePath, blob);
          } catch (uploadErr) {
            console.warn('Online upload failed, falling back to offline storage:', uploadErr);
            await OfflinePhotosDB.save(photoId, blob);
            url = URL.createObjectURL(blob);
            pendingUpload = true;
            localBlobId = photoId;
          }
        } else {
          await OfflinePhotosDB.save(photoId, blob);
          url = URL.createObjectURL(blob);
          pendingUpload = true;
          localBlobId = photoId;
        }

        newPhotos.push({
          id: photoId,
          url,
          name: customName,
          description: '',
          pending_upload: pendingUpload,
          local_blob_id: localBlobId,
        });
        added++;
      }

      if (added > 0) {
        onChange(newPhotos);
        toast.success(
          added === 1 ? 'Imagen añadida al reporte.' : `${added} imágenes añadidas al reporte.`,
          { id: loadingToast }
        );
      } else {
        toast.dismiss(loadingToast);
      }
    } catch (err) {
      console.error(err);
      toast.error('Error al procesar las imágenes.', { id: loadingToast });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [photos, onChange, reportTitle]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    await processFiles(Array.from(e.target.files || []));
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current += 1;
    if (dragCounterRef.current === 1) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current -= 1;
    if (dragCounterRef.current === 0) setIsDragging(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setIsDragging(false);
    if (disabled) return;
    await processFiles(Array.from(e.dataTransfer.files));
  };

  const handleDescriptionChange = (photoId: string, description: string) => {
    onChange(photos.map((p) => (p.id === photoId ? { ...p, description } : p)));
  };

  const handleRemovePhoto = (photoId: string) => {
    onChange(photos.filter((p) => p.id !== photoId));
    toast.success('Foto eliminada del reporte.');
  };

  // Drag event props shared between zones
  const dropZoneProps = disabled
    ? {}
    : {
      onDragEnter: handleDragEnter,
      onDragLeave: handleDragLeave,
      onDragOver: handleDragOver,
      onDrop: handleDrop,
    };

  return (
    <div className="space-y-6 pt-4 border-t border-muted/20" id="report-photos-section">
      {/* ── Header ───────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold tracking-tight flex items-center gap-2">
            <Camera className="h-5 w-5 text-primary animate-pulse" />
            Evidencias Fotográficas
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Añade imágenes de soporte al reporte. Puedes arrastrarlas directamente aquí.
          </p>
        </div>

        {!disabled && (
          <div>
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              ref={fileInputRef}
              onChange={handleFileChange}
              disabled={isUploading}
              id="report-photo-upload"
              name="report-photo-upload"
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="w-full sm:w-auto relative overflow-hidden group shadow-sm border-primary/20 hover:border-primary/50 hover:bg-primary/5 transition-colors duration-300 rounded-xl px-4 py-2 flex items-center justify-center gap-2"
            >
              <Plus className="h-4 w-4 text-primary transition-transform group-hover:rotate-90 duration-300" />
              <span>Añadir Fotos</span>
            </Button>
          </div>
        )}
      </div>

      {/* ── Empty state / full drop zone ─────────────────────────────────────── */}
      {photos.length === 0 ? (
        <div {...dropZoneProps}>
          <Card
            className={`border-2 border-dashed rounded-2xl transition-colors duration-200 ${!disabled ? 'cursor-pointer' : ''}
              ${isDragging
                ? 'border-primary bg-primary/5 shadow-[0_0_0_4px_hsl(var(--primary)/0.12)]'
                : 'border-muted/40 bg-muted/5 hover:bg-muted/10 hover:border-muted/60'
              }`}
            onClick={() => !disabled && fileInputRef.current?.click()}
          >
            <CardContent className="flex flex-col items-center justify-center py-12 text-center select-none">
              {isDragging ? (
                <>
                  <div className="h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-4 text-primary ">
                    <UploadCloud className="h-7 w-7" />
                  </div>
                  <p className="text-sm font-semibold text-primary">Suelta las imágenes aquí</p>
                  <p className="text-xs text-primary/70 mt-1">Se añadirán automáticamente al reporte</p>
                </>
              ) : (
                <>
                  <div className="h-12 w-12 rounded-2xl bg-muted/20 flex items-center justify-center mb-4 text-muted-foreground/60">
                    <FileImage className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-medium text-muted-foreground">No hay fotos en este reporte</p>
                  {!disabled && (
                    <p className="text-xs text-muted-foreground/70 mt-1.5 max-w-[260px]">
                      Haz clic o{' '}
                      <span className="font-semibold text-primary/80">arrastra imágenes</span>{' '}
                      aquí para añadirlas
                    </p>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        /* ── Grid + bottom drop strip ────────────────────────────────────────── */
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {photos.map((photo) => (
              <Card
                key={photo.id}
                className="group overflow-hidden border border-muted/20 bg-card rounded-2xl shadow-sm hover:shadow-md transition-colors duration-300 flex flex-col relative"
              >
                {/* Image Preview */}
                <div className="relative aspect-video min-h-[160px] w-full bg-muted/30 overflow-hidden flex items-center justify-center">
                  <ReportImage
                    photoId={photo.id}
                    localBlobId={photo.local_blob_id}
                    src={photo.url}
                    alt={photo.name || 'Evidencia'}
                    className="object-cover w-full h-full transition-transform duration-500 ease-out"
                  />

                  {/* Actions overlay */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center gap-3">
                    <Button
                      type="button"
                      variant="secondary"
                      size="icon"
                      className="h-9 w-9 rounded-xl shadow-lg bg-background/90 text-foreground hover:bg-background"
                      onClick={() => setSelectedPhoto(photo)}
                      title="Ver Imagen"
                    >
                      <Eye className="h-4 w-4" />
                    </Button>

                    <Button
                      type="button"
                      variant="secondary"
                      size="icon"
                      className="h-9 w-9 rounded-xl shadow-lg bg-background/90 text-foreground hover:bg-background"
                      onClick={() => downloadImage(photo.url, photo.name || `${photo.id}.jpg`)}
                      title="Descargar Imagen"
                    >
                      <Download className="h-4 w-4" />
                    </Button>

                    {!disabled && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="icon"
                        className="h-9 w-9 rounded-xl shadow-lg bg-background/90 text-foreground hover:bg-background"
                        onClick={() => setEditingPhoto(photo)}
                        title="Editar Imagen (Pixelear / Dibujar)"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    )}

                    {!disabled && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        className="h-9 w-9 rounded-xl shadow-lg bg-destructive/90 text-destructive-foreground hover:bg-destructive"
                        onClick={() => handleRemovePhoto(photo.id)}
                        title="Eliminar Imagen"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>

                {/* Caption */}
                <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                  <Input
                    type="text"
                    placeholder="Añadir pie de foto / descripción..."
                    value={photo.description || ''}
                    onChange={(e) => handleDescriptionChange(photo.id, e.target.value)}
                    disabled={disabled}
                    className="h-8 text-xs border-muted/30 focus-visible:ring-primary/40 rounded-lg px-2 bg-muted/10 focus:bg-background"
                    id={`photo-desc-${photo.id}`}
                    name={`photo-desc-${photo.id}`}
                  />
                  {photo.name && (
                    <span className="text-[10px] text-muted-foreground/60 truncate" title={photo.name}>
                      {photo.name}
                    </span>
                  )}
                </div>
              </Card>
            ))}
          </div>

          {/* Drop strip */}
          {!disabled && (
            <div
              {...dropZoneProps}
              onClick={() => fileInputRef.current?.click()}
              className={`w-full rounded-2xl border-2 border-dashed transition-colors duration-200 cursor-pointer
                flex items-center justify-center gap-3 py-4 px-6 select-none
                ${isDragging
                  ? 'border-primary bg-primary/5 shadow-[0_0_0_4px_hsl(var(--primary)/0.12)] text-primary'
                  : 'border-muted/30 text-muted-foreground/60 hover:border-primary/40 hover:text-primary/70 hover:bg-primary/[0.03]'
                }`}
            >
              {isDragging ? (
                <UploadCloud className="h-5 w-5 shrink-0" />
              ) : (
                <Plus className="h-4 w-4 shrink-0" />
              )}
              <span className="text-xs font-medium">
                {isDragging
                  ? 'Suelta aquí para añadir más imágenes'
                  : 'Arrastrar o hacer clic para añadir más fotos'}
              </span>
            </div>
          )}
        </div>
      )}

      {/* ── Lightbox ─────────────────────────────────────────────────────────── */}
      <Dialog open={!!selectedPhoto} onOpenChange={(open) => !open && setSelectedPhoto(null)}>
        <DialogContent hideCloseButton className="max-w-[90vw] md:max-w-4xl p-0 border border-muted/20 bg-background/95 backdrop-blur-md rounded-2xl overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
          <DialogHeader className="p-4 border-b border-muted/10 absolute top-0 left-0 right-0 bg-background/80 backdrop-blur-md z-10 flex flex-row items-center justify-between">
            <DialogTitle className="text-sm font-semibold truncate pr-8">
              {selectedPhoto?.description || selectedPhoto?.name || 'Vista previa de evidencia'}
            </DialogTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-full hover:bg-muted absolute right-4 top-3 z-20"
              onClick={() => setSelectedPhoto(null)}
              title="Cerrar"
            >
              <X className="h-4 w-4" />
            </Button>
          </DialogHeader>
          <div className="relative pt-14 pb-4 px-4 flex flex-col items-center justify-center bg-black/5 min-h-[55vh] max-h-[80vh] overflow-y-auto">
            {selectedPhoto && (
              <div
                ref={viewerRef}
                className="relative overflow-hidden w-full flex-1 flex items-center justify-center min-h-[45vh] max-h-[60vh] cursor-grab active:cursor-grabbing select-none"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
              >
                <ReportImage
                  photoId={selectedPhoto.id}
                  localBlobId={selectedPhoto.local_blob_id}
                  src={selectedPhoto.url}
                  alt={selectedPhoto.description || 'Evidencia'}
                  style={{
                    transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
                    transition: isDraggingImage ? 'none' : 'transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1)',
                  }}
                  className="max-w-full max-h-[50vh] object-contain rounded-lg shadow-md border border-muted/15 pointer-events-none"
                />
              </div>
            )}

            {/* Floating Zoom Controls */}
            <div className="mt-4 flex items-center gap-2 bg-background/90 backdrop-blur-md px-3 py-1.5 rounded-full border border-muted/20 shadow-md">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-full hover:bg-muted"
                onClick={() => {
                  setScale(s => {
                    const newScale = Math.max(1, s - 0.5);
                    if (newScale === 1) setPosition({ x: 0, y: 0 });
                    return newScale;
                  });
                }}
                disabled={scale <= 1}
                title="Alejar Zoom"
              >
                <ZoomOut className="h-4 w-4" />
              </Button>
              <span className="text-[10px] font-bold min-w-[32px] text-center select-none text-muted-foreground">
                {Math.round(scale * 100)}%
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-full hover:bg-muted"
                onClick={() => setScale(s => Math.min(4, s + 0.5))}
                disabled={scale >= 4}
                title="Acercar Zoom"
              >
                <ZoomIn className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={`h-8 w-8 rounded-full hover:bg-muted text-primary transition-colors duration-200 ${scale > 1 || position.x !== 0 || position.y !== 0
                    ? 'opacity-100 scale-100 pointer-events-auto'
                    : 'opacity-0 scale-75 pointer-events-none'
                  }`}
                onClick={() => {
                  setScale(1);
                  setPosition({ x: 0, y: 0 });
                }}
                title="Restablecer vista"
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
            </div>

            {selectedPhoto?.description && (
              <p className="mt-4 text-xs font-medium text-center text-foreground/90 max-w-xl bg-card border border-muted/20 rounded-xl px-4 py-2 shadow-sm">
                {selectedPhoto.description}
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Photo Editor ─────────────────────────────────────────────────────── */}
      {editingPhoto && (
        <PhotoEditorWrapper
          editingPhoto={editingPhoto}
          onClose={() => setEditingPhoto(null)}
          onSave={async (updatedUrl) => {
            const photoId = editingPhoto.id;
            const blob = base64ToBlob(updatedUrl);

            let url = updatedUrl;
            let pendingUpload = false;
            let localBlobId = '';

            const loadingToast = toast.loading('Guardando imagen editada...');

            try {
              if (navigator.onLine) {
                try {
                  const storagePath = buildPhotoStoragePath(
                    currentWorkspace,
                    'edited',
                    `${photoId}-${Date.now()}`,
                    editingPhoto.name
                  );
                  url = await uploadToSupabase(storagePath, blob);
                } catch (uploadErr) {
                  console.warn('Failed to upload edited photo, storing locally:', uploadErr);
                  await OfflinePhotosDB.save(photoId, blob);
                  url = URL.createObjectURL(blob);
                  pendingUpload = true;
                  localBlobId = photoId;
                }
              } else {
                await OfflinePhotosDB.save(photoId, blob);
                url = URL.createObjectURL(blob);
                pendingUpload = true;
                localBlobId = photoId;
              }

              onChange(photos.map((p) =>
                p.id === photoId
                  ? { ...p, url, pending_upload: pendingUpload, local_blob_id: localBlobId }
                  : p
              ));
              toast.success('Imagen editada guardada.', { id: loadingToast });
            } catch (err) {
              console.error(err);
              toast.error('Error al guardar la imagen editada.', { id: loadingToast });
            } finally {
              setEditingPhoto(null);
            }
          }}
        />
      )}
    </div>
  );
};

interface PhotoEditorWrapperProps {
  editingPhoto: ReportPhoto;
  onClose: () => void;
  onSave: (updatedUrl: string) => Promise<void>;
}

const PhotoEditorWrapper: React.FC<PhotoEditorWrapperProps> = ({ editingPhoto, onClose, onSave }) => {
  const resolvedUrl = useResolvedPhotoUrl(editingPhoto.url);
  if (!resolvedUrl) return null;
  return (
    <PhotoEditor
      isOpen
      onClose={onClose}
      photoUrl={resolvedUrl}
      photoName={editingPhoto.name}
      onSave={onSave}
    />
  );
};
