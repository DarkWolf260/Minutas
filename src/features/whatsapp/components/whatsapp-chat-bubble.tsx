import React, { memo, useState, useRef, useEffect, useMemo } from 'react';
import {
  Check,
  CheckCheck,
  Send,
  Copy,
  Image as ImageIcon,
  ZoomIn,
  Download,
  X,
  Mic,
  FileText,
  Loader2,
  Play,
  Pause,
  Ban,
  MapPin,
  ExternalLink,
  Video as VideoIcon,
  Maximize2,
  Layers,
  Grid
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Report } from '@/lib/types';
import { ResolvedPhotoImg } from '@/components/common/resolved-photo-img';
import { resolveActivityImageUrl } from '@/lib/storage-photos';
import type { WhatsAppMessage } from '../types';
import {
  useSafeMediaSrc,
  downloadMediaSafe,
  resolveSafeMediaUrl,
  getCleanAvatarUrl
} from '../hooks';
import { WhatsAppMarkdown } from './whatsapp-markdown';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { toast } from 'sonner';

interface WhatsAppChatBubbleProps {
  report?: Report;
  message?: WhatsAppMessage;
  isSelected?: boolean;
  onSelectReport?: (id: string) => void;
  onSendReportToChat?: (report: Report) => void;
  isBotReady?: boolean;
  isGroup?: boolean;
  contactNameMap?: Map<string, string>;
  contactAvatarMap?: Map<string, string>;
  realMessages?: WhatsAppMessage[];
}

function formatDisplayName(name?: string | null): string {
  if (!name) return '';
  let clean = name.trim();

  // Si contiene identificador @lid, nunca debe mostrarse directamente
  if (clean.includes('@lid')) {
    return 'Contacto';
  }
  // Si contiene sufijo @c.us, eliminarlo
  if (clean.endsWith('@c.us')) {
    clean = clean.replace('@c.us', '');
  }

  // Formatear números telefónicos venezolanos (+58 4xx-xxx-xxxx)
  const phoneMatch = clean.match(/^(\+?58)?(4\d{2})(\d{3})(\d{4})$/);
  if (phoneMatch) {
    return `+58 ${phoneMatch[2]}-${phoneMatch[3]}-${phoneMatch[4]}`;
  }
  // Si es un número numérico largo genérico sin formato
  if (/^\d{9,15}$/.test(clean)) {
    return `+${clean}`;
  }
  return clean;
}

function formatTime(timestamp?: string | number): string {
  if (!timestamp) return '';
  const date = typeof timestamp === 'number' ? new Date(timestamp) : new Date(timestamp);
  if (isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

async function downloadMedia(url: string, filename = 'whatsapp-media') {
  return downloadMediaSafe(url, filename);
}
const downloadImage = downloadMedia;

function LightboxPhotoPreview({ src, title }: { src: string; title?: string }) {
  const { src: safeSrc, isLoading } = useSafeMediaSrc(src);
  return (
    <div className="relative flex items-center justify-center max-w-full max-h-[75vh]">
      {isLoading && !safeSrc && (
        <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
      )}
      {safeSrc && (
        <img
          src={safeSrc}
          alt={title || 'Imagen ampliada'}
          className="max-w-full max-h-[75vh] object-contain rounded-lg shadow-xl"
        />
      )}
    </div>
  );
}

function LightboxVideoPreview({ src }: { src: string }) {
  const { src: safeSrc, isLoading } = useSafeMediaSrc(src);
  if (isLoading && !safeSrc) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
      </div>
    );
  }
  if (!safeSrc) return null;
  return (
    <video
      src={safeSrc}
      controls
      autoPlay
      className="max-w-full max-h-[75vh] rounded-lg shadow-xl"
    />
  );
}

interface SenderColorPalette {
  text: string;
  border: string;
  bg: string;
}

const DEFAULT_SENDER_COLOR: SenderColorPalette = {
  text: 'text-amber-700 dark:text-amber-400',
  border: 'border-amber-600 dark:border-amber-500',
  bg: 'bg-amber-600'
};

const SENDER_COLOR_PALETTES: readonly SenderColorPalette[] = [
  DEFAULT_SENDER_COLOR,
  { text: 'text-emerald-700 dark:text-emerald-400', border: 'border-emerald-600 dark:border-emerald-500', bg: 'bg-emerald-600' },
  { text: 'text-blue-700 dark:text-blue-400', border: 'border-blue-600 dark:border-blue-500', bg: 'bg-blue-600' },
  { text: 'text-purple-700 dark:text-purple-400', border: 'border-purple-600 dark:border-purple-500', bg: 'bg-purple-600' },
  { text: 'text-rose-700 dark:text-rose-400', border: 'border-rose-600 dark:border-rose-500', bg: 'bg-rose-600' },
  { text: 'text-teal-700 dark:text-teal-400', border: 'border-teal-600 dark:border-teal-500', bg: 'bg-teal-600' },
  { text: 'text-orange-700 dark:text-orange-400', border: 'border-orange-600 dark:border-orange-500', bg: 'bg-orange-600' },
  { text: 'text-indigo-700 dark:text-indigo-400', border: 'border-indigo-600 dark:border-indigo-500', bg: 'bg-indigo-600' },
];

function getSenderColor(key?: string | null): SenderColorPalette {
  if (!key) return DEFAULT_SENDER_COLOR;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash << 5) - hash + key.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % SENDER_COLOR_PALETTES.length;
  return SENDER_COLOR_PALETTES[index] ?? DEFAULT_SENDER_COLOR;
}

function MessageAuthorAvatar({
  avatarUrl,
  authorName,
  authorKey
}: {
  avatarUrl?: string | null;
  authorName?: string | null;
  authorKey?: string | null;
}) {
  const [imgError, setImgError] = useState(false);
  const cleanUrl = getCleanAvatarUrl(avatarUrl);
  const { src: safeUrl, hasError } = useSafeMediaSrc(cleanUrl);

  const initials = useMemo(() => {
    if (!authorName) return '?';
    const clean = formatDisplayName(authorName).replace(/[^a-zA-Z0-9\s]/g, '').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    const p0 = parts[0];
    const p1 = parts[1];
    if (p0 && p1) {
      const c0 = p0[0] || '';
      const c1 = p1[0] || '';
      return (c0 + c1).toUpperCase() || '?';
    }
    if (p0 && p0.length >= 2) {
      return p0.slice(0, 2).toUpperCase();
    }
    if (p0 && p0.length === 1) {
      return p0.toUpperCase();
    }
    return (authorName[0] || '?').toUpperCase();
  }, [authorName]);

  const senderStyle = useMemo(() => getSenderColor(authorKey || authorName), [authorKey, authorName]);

  if (cleanUrl && safeUrl && !hasError && !imgError) {
    return (
      <img
        src={safeUrl}
        alt={authorName || 'Avatar'}
        className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover shrink-0 select-none shadow-xs border border-border/20"
        onError={() => setImgError(true)}
        onLoad={(e) => {
          const img = e.currentTarget;
          if (img.naturalWidth <= 1 && img.naturalHeight <= 1) {
            setImgError(true);
          }
        }}
      />
    );
  }

  return (
    <div
      className={cn(
        'w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shrink-0 select-none text-[10px] sm:text-[11px] font-semibold text-white shadow-xs',
        senderStyle.bg
      )}
      title={authorName || 'Usuario'}
    >
      {initials}
    </div>
  );
}

function isBase64ImageString(str?: string | null): boolean {
  if (!str || typeof str !== 'string') return false;
  const s = str.trim();
  if (s.startsWith('data:image/')) return true;
  if (s.length > 20) {
    if (s.startsWith('/9j/') || s.startsWith('UklGR') || s.startsWith('iVBORw0KGgo') || s.startsWith('R0lGOD')) {
      return true;
    }
  }
  return false;
}

function MessageStatusTicks({ ack }: { ack?: number }) {
  const currentAck = typeof ack === 'number' ? ack : 1;

  // ACK_READ (3) o ACK_PLAYED (4) => Doble check azul WhatsApp (#53bdeb)
  if (currentAck >= 3) {
    return (
      <span title="Visto" className="inline-flex items-center">
        <CheckCheck className="h-3.5 w-3.5 text-[#53bdeb] dark:text-[#53bdeb] shrink-0" />
      </span>
    );
  }

  // ACK_DEVICE (2) => Doble check gris (entregado al dispositivo)
  if (currentAck === 2) {
    return (
      <span title="Entregado" className="inline-flex items-center">
        <CheckCheck className="h-3.5 w-3.5 text-muted-foreground/75 dark:text-white/70 shrink-0" />
      </span>
    );
  }

  // ACK_SERVER (1) o ACK_PENDING (0) => Un check gris (enviado)
  return (
    <span title={currentAck === 1 ? 'Enviado' : 'Pendiente'} className="inline-flex items-center">
      <Check className="h-3.5 w-3.5 text-muted-foreground/75 dark:text-white/70 shrink-0" />
    </span>
  );
}

function QuotedMessageThumbnail({
  quotedMsg,
  onClick
}: {
  quotedMsg: NonNullable<WhatsAppMessage['quotedMsg']>;
  onClick: (e: React.MouseEvent, resolvedSrc?: string) => void;
}) {
  const [imgError, setImgError] = useState(false);
  let initialThumb = quotedMsg.thumbnail || null;
  if (!initialThumb && quotedMsg.body && isBase64ImageString(quotedMsg.body)) {
    initialThumb = quotedMsg.body.startsWith('data:') ? quotedMsg.body : `data:image/jpeg;base64,${quotedMsg.body.trim()}`;
  }

  const { src, hasError } = useSafeMediaSrc(quotedMsg.mediaUrl, initialThumb);

  if (hasError || !src || imgError) {
    return null;
  }

  const isQuotedVideo = quotedMsg.type === 'video';

  return (
    <div
      onClick={(e) => onClick(e, src)}
      className="h-10 w-10 sm:h-11 sm:w-11 rounded-lg bg-black/10 dark:bg-white/10 shrink-0 overflow-hidden cursor-pointer group/qthumb relative border border-black/5"
      title={isQuotedVideo ? 'Ver video citado' : 'Ver foto citada'}
    >
      <img
        src={src}
        alt={isQuotedVideo ? 'Video respondido' : 'Foto respondida'}
        className="w-full h-full object-cover transition-transform group-hover/qthumb:scale-105"
        onError={() => setImgError(true)}
      />
      {isQuotedVideo && (
        <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
          <Play className="h-3.5 w-3.5 fill-white text-white drop-shadow-sm" />
        </div>
      )}
    </div>
  );
}

function handlePhotoDragStart(e: React.DragEvent, url: string, name?: string) {
  if (!url) return;
  e.dataTransfer.setData('text/uri-list', url);
  e.dataTransfer.setData('text/plain', url);
  e.dataTransfer.setData('application/json', JSON.stringify({
    type: 'whatsapp-photo',
    url,
    name: name || `whatsapp-${Date.now()}.jpg`
  }));
  e.dataTransfer.effectAllowed = 'copy';
}

function AlbumGridSlot({
  message,
  className,
  onDragStart
}: {
  message?: WhatsAppMessage;
  className?: string;
  onDragStart: (e: React.DragEvent, src: string) => void;
}) {
  if (!message) return null;
  const { src, isLoading } = useSafeMediaSrc(message.mediaUrl, message.thumbnail);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src, message.mediaUrl, message.thumbnail]);

  const displaySrc = (!imgError && (src || message.thumbnail)) ? (src || message.thumbnail) : (message.thumbnail || '');
  const resolvedSrc = displaySrc || message.mediaUrl || '';

  return (
    <div className={cn('relative overflow-hidden bg-black/10 dark:bg-black/30 group/slot select-none', className)}>
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/10 dark:bg-white/5 backdrop-blur-xs z-10">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
        </div>
      )}
      {resolvedSrc && !imgError ? (
        <img
          src={resolvedSrc}
          alt={message.body || 'Foto de WhatsApp'}
          draggable={true}
          onDragStart={(e) => onDragStart(e, resolvedSrc)}
          onError={() => setImgError(true)}
          loading="lazy"
          className={cn(
            'w-full h-full object-cover transition-transform duration-300 group-hover/slot:scale-105 cursor-grab active:cursor-grabbing',
            isLoading ? 'opacity-60 blur-xs' : 'opacity-100 blur-none'
          )}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-muted text-muted-foreground p-3">
          <ImageIcon className="h-6 w-6 text-muted-foreground/50" />
        </div>
      )}
    </div>
  );
}

function WhatsAppAlbumGrid({
  messages,
  onToggleStack
}: {
  messages: WhatsAppMessage[];
  onToggleStack: () => void;
}) {
  const count = messages.length;
  const m0 = messages[0];
  const m1 = messages[1];
  const m2 = messages[2];
  const m3 = messages[3];

  const handleDrag = (e: React.DragEvent, src: string) => {
    handlePhotoDragStart(e, src, `whatsapp-album-${Date.now()}.jpg`);
  };

  return (
    <div
      onClick={onToggleStack}
      className="relative rounded-xl overflow-hidden cursor-pointer select-none group/album"
      title="Toca para apilar fotos y arrastrarlas al reporte"
    >
      {/* Floating Badge in Top-Left */}
      <div className="absolute top-2 left-2 z-20 flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-black/60 hover:bg-black/80 text-white backdrop-blur-md shadow-md transition-colors">
        <Layers className="h-3 w-3 text-emerald-400" />
        <span>{count} fotos</span>
        <span className="text-[9px] opacity-80 hidden sm:inline">• Clic para apilar</span>
      </div>

      {count === 2 && m0 && m1 && (
        <div className="grid grid-cols-2 gap-1 w-full aspect-[16/10] sm:aspect-[16/9]">
          <AlbumGridSlot message={m0} onDragStart={handleDrag} className="h-full" />
          <AlbumGridSlot message={m1} onDragStart={handleDrag} className="h-full" />
        </div>
      )}

      {count === 3 && m0 && m1 && m2 && (
        <div className="grid grid-cols-2 gap-1 w-full max-h-96">
          <AlbumGridSlot
            message={m0}
            onDragStart={handleDrag}
            className="col-span-2 aspect-[16/10]"
          />
          <AlbumGridSlot
            message={m1}
            onDragStart={handleDrag}
            className="aspect-square"
          />
          <AlbumGridSlot
            message={m2}
            onDragStart={handleDrag}
            className="aspect-square"
          />
        </div>
      )}

      {count === 4 && (
        <div className="grid grid-cols-2 gap-1 w-full aspect-square max-h-96">
          {messages.slice(0, 4).map((m, i) => (
            <AlbumGridSlot
              key={m.id || i}
              message={m}
              onDragStart={handleDrag}
              className="aspect-square"
            />
          ))}
        </div>
      )}

      {count >= 5 && m3 && (
        <div className="grid grid-cols-2 gap-1 w-full aspect-square max-h-96">
          {messages.slice(0, 3).map((m, i) => (
            <AlbumGridSlot
              key={m.id || i}
              message={m}
              onDragStart={handleDrag}
              className="aspect-square"
            />
          ))}
          <div className="relative aspect-square overflow-hidden">
            <AlbumGridSlot
              message={m3}
              onDragStart={handleDrag}
              className="w-full h-full"
            />
            <div className="absolute inset-0 bg-black/60 backdrop-blur-[1px] flex items-center justify-center text-white font-bold text-base sm:text-lg select-none pointer-events-none">
              +{count - 3}
            </div>
          </div>
        </div>
      )}

      {/* Hover action overlay indicator */}
      <div className="absolute inset-0 bg-black/15 opacity-0 group-hover/album:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
        <div className="px-3 py-1.5 rounded-full bg-black/75 text-white text-xs font-medium flex items-center gap-1.5 shadow-lg backdrop-blur-xs">
          <Layers className="h-3.5 w-3.5 text-emerald-400" />
          <span>Ver {count} fotos apiladas</span>
        </div>
      </div>
    </div>
  );
}

function AlbumStackedCard({
  message,
  index,
  total,
  onEnlarge,
  onDragStart
}: {
  message: WhatsAppMessage;
  index: number;
  total: number;
  onEnlarge: (src: string, title?: string) => void;
  onDragStart: (e: React.DragEvent, src: string) => void;
}) {
  const { src, isLoading } = useSafeMediaSrc(message.mediaUrl, message.thumbnail);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src, message.mediaUrl, message.thumbnail]);

  const displaySrc = (!imgError && (src || message.thumbnail)) ? (src || message.thumbnail) : (message.thumbnail || '');
  const resolvedSrc = displaySrc || message.mediaUrl || '';

  return (
    <div className="relative rounded-xl overflow-hidden bg-black/5 dark:bg-black/30 border border-black/5 dark:border-white/5 group/stackCard">
      <div
        onClick={() => onEnlarge(resolvedSrc, message.body || `Foto ${index + 1} de ${total}`)}
        className="relative max-h-72 sm:max-h-80 w-full overflow-hidden flex items-center justify-center cursor-pointer"
        title="Clic para ampliar • Arrastra para añadir al reporte"
      >
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/10 dark:bg-white/5 backdrop-blur-xs z-10">
            <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
          </div>
        )}
        {resolvedSrc && !imgError ? (
          <img
            src={resolvedSrc}
            alt={message.body || `Foto ${index + 1}`}
            draggable={true}
            onDragStart={(e) => onDragStart(e, resolvedSrc)}
            onError={() => setImgError(true)}
            loading="lazy"
            className={cn(
              'w-full max-h-72 sm:max-h-80 object-cover transition-transform duration-200 group-hover/stackCard:scale-[1.01] cursor-grab active:cursor-grabbing',
              isLoading ? 'opacity-60 blur-xs' : 'opacity-100 blur-none'
            )}
          />
        ) : (
          <div className="py-12 flex flex-col items-center justify-center text-muted-foreground gap-1.5">
            <ImageIcon className="h-6 w-6 text-emerald-600" />
            <span className="text-xs italic">Imagen multimedia</span>
          </div>
        )}

        {/* Action buttons on hover */}
        <div className="absolute top-2 right-2 z-20 flex items-center gap-1.5 opacity-90 sm:opacity-0 group-hover/stackCard:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEnlarge(resolvedSrc, message.body || `Foto ${index + 1} de ${total}`);
            }}
            className="p-1.5 rounded-full bg-black/60 hover:bg-black/85 text-white backdrop-blur-md shadow-md transition-colors active:scale-95"
            title="Ampliar foto"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (resolvedSrc) {
                downloadMedia(resolvedSrc, `whatsapp-foto-${index + 1}-${Date.now()}.jpg`);
              }
            }}
            className="p-1.5 rounded-full bg-black/60 hover:bg-black/85 text-white backdrop-blur-md shadow-md transition-colors active:scale-95"
            title="Descargar foto"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Floating badge */}
        <div className="absolute bottom-2 left-2 z-10 pointer-events-none">
          <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-black/60 text-white/90 backdrop-blur-xs flex items-center gap-1 shadow-xs">
            <span>Foto {index + 1}/{total}</span>
          </span>
        </div>
      </div>

      {/* Caption if this sub-image has specific text */}
      {message.body && (
        <div className="p-2 text-xs text-foreground/90 border-t border-black/5 dark:border-white/5">
          <WhatsAppMarkdown text={message.body} />
        </div>
      )}
    </div>
  );
}

function WhatsAppAlbumStack({
  messages,
  senderName,
  onCollapse,
  onEnlarge
}: {
  messages: WhatsAppMessage[];
  senderName?: string | null;
  onCollapse: () => void;
  onEnlarge: (src: string, title?: string) => void;
}) {
  const handleDrag = (e: React.DragEvent, src: string, idx: number) => {
    handlePhotoDragStart(e, src, `whatsapp-foto-${idx + 1}-${Date.now()}.jpg`);
  };

  return (
    <div className="flex flex-col w-full select-none">
      {/* Top Header of Stacked View */}
      <div className="flex items-center justify-between gap-2 px-1 py-1 mb-2 border-b border-black/10 dark:border-white/10 text-xs">
        <div className="flex items-center gap-1.5 font-semibold text-foreground/90">
          <Layers className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>{messages.length} fotos apiladas</span>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCollapse();
          }}
          className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 dark:hover:text-emerald-200 flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 transition-colors"
          title="Volver a vista de mosaico"
        >
          <Grid className="h-3 w-3" />
          <span>Mosaico</span>
        </button>
      </div>

      {/* Column of Stacked Cards */}
      <div className="flex flex-col gap-2.5">
        {messages.map((subMsg, idx) => (
          <AlbumStackedCard
            key={subMsg.id || idx}
            message={subMsg}
            index={idx}
            total={messages.length}
            onEnlarge={onEnlarge}
            onDragStart={(e, src) => handleDrag(e, src, idx)}
          />
        ))}
      </div>
    </div>
  );
}

function WhatsAppImagePreview({
  mediaUrl,
  thumbnail,
  alt,
  onClick
}: {
  mediaUrl?: string | null;
  thumbnail?: string | null;
  alt?: string;
  onClick: (resolvedSrc?: string) => void;
}) {
  const { src, isLoading, hasError } = useSafeMediaSrc(mediaUrl, thumbnail);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [mediaUrl, thumbnail, src]);

  // Si la imagen en resolución completa falla pero hay miniatura (o mientras carga), mostrar miniatura
  const displaySrc = (!imgError && src) ? src : (thumbnail || null);

  if (!displaySrc || (hasError && !thumbnail)) {
    return (
      <div
        onClick={() => onClick(src || thumbnail || undefined)}
        className="flex items-center gap-2 p-3 rounded-xl bg-black/5 dark:bg-black/20 text-xs text-muted-foreground hover:bg-black/10 transition-colors cursor-pointer"
      >
        <ImageIcon className="h-5 w-5 text-emerald-600 shrink-0" />
        <span className="truncate italic">Imagen multimedia (clic para abrir)</span>
      </div>
    );
  }

  return (
    <div
      onClick={() => onClick(displaySrc || undefined)}
      className="relative overflow-hidden rounded-xl max-h-80 sm:max-h-96 flex items-center justify-center bg-black/5 dark:bg-black/30 group cursor-pointer"
    >
      {/* Indicador de carga progresiva */}
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/10 dark:bg-white/5 backdrop-blur-xs z-10">
          <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
        </div>
      )}

      <img
        src={displaySrc}
        alt={alt || 'Imagen de WhatsApp'}
        draggable={true}
        onDragStart={(e) => handlePhotoDragStart(e, displaySrc, `whatsapp-${Date.now()}.jpg`)}
        onError={() => {
          if (displaySrc === src && thumbnail) {
            setImgError(true);
          }
        }}
        loading="lazy"
        className={cn(
          'w-full max-h-80 sm:max-h-96 object-cover rounded-xl transition-colors duration-300 cursor-grab active:cursor-grabbing',
          'group-hover:scale-[1.015]',
          isLoading ? 'opacity-60 blur-xs' : 'opacity-100 blur-none'
        )}
      />

      {/* Botones de acción en la parte superior derecha: Zoom y Descarga directa */}
      <div className="absolute top-2 right-2 z-20 flex items-center gap-1.5 opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClick(displaySrc || undefined);
          }}
          className="p-1.5 rounded-full bg-black/60 hover:bg-black/85 text-white backdrop-blur-md shadow-md transition-colors active:scale-95"
          title="Ampliar imagen"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (displaySrc) {
              downloadMedia(displaySrc, `whatsapp-${Date.now()}.jpg`);
            }
          }}
          className="p-1.5 rounded-full bg-black/60 hover:bg-black/85 text-white backdrop-blur-md shadow-md transition-colors active:scale-95"
          title="Descargar imagen"
        >
          <Download className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function WhatsAppVideoPlayer({
  mediaUrl,
  thumbnail,
  onExpand
}: {
  mediaUrl?: string | null;
  thumbnail?: string | null;
  onExpand: (resolvedSrc?: string) => void;
}) {
  const { src: safeVideoUrl, isLoading: isVideoLoading } = useSafeMediaSrc(mediaUrl);
  const { src: safePosterUrl } = useSafeMediaSrc(null, thumbnail);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [duration, setDuration] = useState<number | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
      setIsLoading(false);
    }
  };

  const handlePlayToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!videoRef.current) {
      onExpand(safeVideoUrl || safePosterUrl || undefined);
      return;
    }
    if (isPlaying) {
      videoRef.current.pause();
    } else {
      videoRef.current.play().catch(() => setHasError(true));
    }
  };

  const formatSeconds = (sec: number) => {
    if (isNaN(sec) || !isFinite(sec) || sec < 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  if (!safeVideoUrl && !safePosterUrl) {
    return (
      <div className="flex items-center gap-2 p-3 rounded-xl bg-black/5 dark:bg-black/20 text-xs text-muted-foreground">
        <VideoIcon className="h-5 w-5 text-emerald-600 shrink-0" />
        <span className="italic">{isVideoLoading ? 'Cargando video...' : 'Video no disponible'}</span>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-xl max-h-80 sm:max-h-96 w-full min-w-[240px] sm:min-w-[280px] bg-black/90 group flex items-center justify-center">
      {/* Video Element */}
      {safeVideoUrl ? (
        <video
          ref={videoRef}
          src={safeVideoUrl}
          poster={safePosterUrl || undefined}
          preload="metadata"
          controls={isPlaying}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
          onWaiting={() => setIsLoading(true)}
          onPlaying={() => setIsLoading(false)}
          onLoadedMetadata={handleLoadedMetadata}
          onError={() => setHasError(true)}
          className="w-full max-h-80 sm:max-h-96 object-contain rounded-xl"
        />
      ) : safePosterUrl ? (
        <img
          src={safePosterUrl}
          alt="Vista previa de video"
          className="w-full max-h-80 sm:max-h-96 object-cover rounded-xl opacity-80"
        />
      ) : null}

      {/* Overlay de Carga */}
      {(isLoading || isVideoLoading) && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-xs z-10 pointer-events-none">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
        </div>
      )}

      {/* Botón Central de Play */}
      {!isPlaying && (
        <div
          onClick={handlePlayToggle}
          className="absolute inset-0 flex items-center justify-center bg-black/30 group-hover:bg-black/40 transition-colors cursor-pointer z-10"
          title="Reproducir video"
        >
          <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-full bg-emerald-600/90 hover:bg-emerald-600 text-white flex items-center justify-center shadow-xl ring-2 ring-white/40 transition-transform ">
            <Play className="h-6 w-6 ml-1 fill-current" />
          </div>
        </div>
      )}

      {/* Badge de Video y Duración */}
      <div className="absolute top-2 left-2 z-20 flex items-center gap-1.5 pointer-events-none">
        <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-black/70 text-white shadow-sm backdrop-blur-xs">
          <VideoIcon className="h-3 w-3 text-emerald-400" />
          <span>{duration ? formatSeconds(duration) : 'Video'}</span>
        </span>
      </div>

      {/* Botones de acción en la parte superior derecha: Zoom y Descarga directa */}
      {(safeVideoUrl || safePosterUrl) && (
        <div className="absolute top-2 right-2 z-20 flex items-center gap-1.5 opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onExpand(safeVideoUrl || safePosterUrl || undefined);
            }}
            className="p-1.5 rounded-full bg-black/60 hover:bg-black/85 text-white backdrop-blur-md shadow-md transition-colors active:scale-95"
            title="Ampliar video"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const target = safeVideoUrl || safePosterUrl;
              if (target) {
                downloadMedia(target, `whatsapp-${Date.now()}.mp4`);
              }
            }}
            className="p-1.5 rounded-full bg-black/60 hover:bg-black/85 text-white backdrop-blur-md shadow-md transition-colors active:scale-95"
            title="Descargar video"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

function WhatsAppAudioPlayer({
  mediaUrl,
  isFromMe
}: {
  mediaUrl?: string | null;
  isFromMe: boolean;
}) {
  const { src: safeAudioUrl, isLoading: isMediaLoading, hasError: isMediaError } = useSafeMediaSrc(mediaUrl);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setHasError(false);
  }, [safeAudioUrl]);

  const togglePlay = () => {
    if (!audioRef.current || !safeAudioUrl) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      setIsLoading(true);
      audioRef.current.play().catch(err => {
        console.warn('Error reproduciendo audio:', err);
        setHasError(true);
        setIsLoading(false);
      });
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration);
      setIsLoading(false);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    setCurrentTime(time);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
    }
  };

  const cyclePlaybackRate = () => {
    const rates = [1, 1.5, 2];
    const nextRate = rates[(rates.indexOf(playbackRate) + 1) % rates.length]!;
    setPlaybackRate(nextRate);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    }
  };

  const formatSeconds = (sec: number) => {
    if (isNaN(sec) || !isFinite(sec) || sec < 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  if (!safeAudioUrl || hasError || isMediaError) {
    return (
      <div className="flex items-center gap-2 p-2 rounded-xl bg-black/5 dark:bg-black/20 text-xs text-muted-foreground">
        <Mic className="h-4 w-4 text-emerald-600 shrink-0" />
        <span className="italic">
          {isMediaLoading ? 'Cargando nota de voz...' : 'Audio no disponible para reproducir'}
        </span>
      </div>
    );
  }

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="flex flex-col gap-1 w-full max-w-full">
      <audio
        ref={audioRef}
        src={safeAudioUrl}
        preload="metadata"
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onCanPlay={() => setIsLoading(false)}
        onWaiting={() => setIsLoading(true)}
        onPlaying={() => {
          setIsPlaying(true);
          setIsLoading(false);
        }}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        onError={() => {
          setHasError(true);
          setIsLoading(false);
        }}
      />

      {/* Header con icono y selector de velocidad */}
      <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 px-0.5">
        <div className="flex items-center gap-1.5">
          <div className="h-5 w-5 rounded-full bg-emerald-500/15 flex items-center justify-center">
            <Mic className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
          </div>
          <span>Nota de voz</span>
        </div>

        <button
          type="button"
          onClick={cyclePlaybackRate}
          className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/20 text-emerald-800 dark:text-emerald-200 transition-colors"
          title="Cambiar velocidad de reproducción"
        >
          {playbackRate}x
        </button>
      </div>

      {/* Barra de Controles y Duración */}
      <div className="flex items-center gap-2.5 pt-1 pb-0.5">
        {/* Botón Circular Grande de Play / Pause */}
        <button
          type="button"
          onClick={togglePlay}
          className="h-10 w-10 rounded-full flex items-center justify-center shadow-xs shrink-0 transition-colors active:scale-95 bg-emerald-600 hover:bg-emerald-700 text-white"
          title={isPlaying ? 'Pausar' : 'Reproducir'}
        >
          {isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : isPlaying ? (
            <Pause className="h-5 w-5 fill-current" />
          ) : (
            <Play className="h-5 w-5 fill-current ml-0.5" />
          )}
        </button>

        {/* Barra de Progreso y Tiempo */}
        <div className="flex-1 flex flex-col justify-center gap-1.5 min-w-0">
          <div className="relative flex items-center">
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.1}
              value={currentTime}
              onChange={handleSeek}
              disabled={duration === 0}
              className="w-full h-2 rounded-lg appearance-none cursor-pointer accent-emerald-600 dark:accent-emerald-400 focus:outline-none"
              style={{
                background: `linear-gradient(to right, rgb(5 150 105) ${progressPercent}%, rgba(0, 0, 0, 0.15) ${progressPercent}%)`
              }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-muted-foreground font-mono leading-none px-0.5">
            <span className="font-medium text-foreground/85">
              {formatSeconds(currentTime)}
            </span>
            <span>
              {formatSeconds(duration || 0)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function WhatsAppLocationCard({
  location,
  thumbnail
}: {
  location: NonNullable<WhatsAppMessage['location']>;
  thumbnail?: string | null;
}) {
  const { src: safeThumbnail } = useSafeMediaSrc(null, thumbnail);
  const [mapImgError, setMapImgError] = useState(false);
  const mapsUrl = location.url || `https://www.google.com/maps?q=${location.latitude},${location.longitude}`;

  const handleOpenMap = (e: React.MouseEvent) => {
    e.stopPropagation();
    window.open(mapsUrl, '_blank', 'noopener,noreferrer');
  };

  const handleCopyCoords = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(`${location.latitude}, ${location.longitude}`);
    toast.success('Coordenadas copiadas al portapapeles');
  };

  const locationTitle =
    location.name ||
    location.description ||
    (location.isLive ? 'Ubicación en tiempo real' : 'Ubicación compartida');
  const formattedCoords = `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}`;

  return (
    <div className="flex flex-col w-full rounded-xl overflow-hidden bg-black/5 dark:bg-black/25 mb-1.5 transition-colors">
      {/* Visualización del Mapa */}
      <div
        onClick={handleOpenMap}
        className="relative h-28 sm:h-32 w-full bg-muted cursor-pointer overflow-hidden group select-none"
        title="Abrir en Google Maps"
      >
        {safeThumbnail && !mapImgError ? (
          <img
            src={safeThumbnail}
            alt="Mapa de ubicación"
            className="w-full h-full object-cover transition-transform duration-300 "
            onError={() => setMapImgError(true)}
          />
        ) : (
          /* Fondo de cuadrícula de mapa estilizado */
          <div className="w-full h-full relative flex items-center justify-center bg-gradient-to-br from-emerald-50 via-teal-100 to-sky-100 dark:from-slate-900 dark:via-[#162a2c] dark:to-slate-800">
            <svg
              className="absolute inset-0 w-full h-full opacity-40 dark:opacity-30 stroke-current text-emerald-800 dark:text-emerald-400"
              xmlns="http://www.w3.org/2000/svg"
              width="100%"
              height="100%"
            >
              <defs>
                <pattern id="map-pattern" width="32" height="32" patternUnits="userSpaceOnUse">
                  <path d="M 32 0 L 0 0 0 32" fill="none" strokeWidth="0.8" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#map-pattern)" />
              <path
                d="M -20 70 Q 80 40 180 80 T 360 40"
                fill="none"
                strokeWidth="4"
                className="stroke-amber-400/60 dark:stroke-amber-500/40"
              />
              <path
                d="M 60 -10 Q 90 90 120 180"
                fill="none"
                strokeWidth="3"
                className="stroke-sky-400/60 dark:stroke-sky-500/40"
              />
            </svg>
          </div>
        )}

        {/* Pin central del marcador */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="relative flex items-center justify-center -translate-y-2">
            {location.isLive && (
              <span className="absolute h-8 w-8 rounded-full bg-red-500/30 animate-ping" />
            )}
            <div className="h-9 w-9 rounded-full bg-red-500 text-white flex items-center justify-center shadow-md ring-2 ring-white dark:ring-black">
              <MapPin className="h-5 w-5 fill-current" />
            </div>
          </div>
        </div>

        {/* Distintivo de tipo (En vivo / Ubicación) */}
        <div className="absolute top-2 left-2 z-10 flex items-center gap-1.5">
          {location.isLive ? (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-600/90 text-white shadow-sm backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
              En vivo
            </span>
          ) : (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-black/60 text-white shadow-sm backdrop-blur-sm">
              <MapPin className="h-3 w-3 text-red-400" />
              Ubicación
            </span>
          )}
        </div>

        {/* Indicador flotante en hover */}
        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
          <div className="px-2.5 py-1 rounded-md bg-black/75 text-white text-[11px] font-medium flex items-center gap-1 shadow-md">
            <span>Ver en Google Maps</span>
            <ExternalLink className="h-3 w-3" />
          </div>
        </div>
      </div>

      {/* Título, coordenadas y acciones */}
      <div className="p-2.5 flex flex-col gap-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h4 className="font-semibold text-xs text-foreground truncate" title={locationTitle}>
              {locationTitle}
            </h4>
            <div className="text-[10px] text-muted-foreground font-mono mt-0.5 truncate">
              {formattedCoords}
            </div>
          </div>
        </div>

        {/* Botones de acción */}
        <div className="flex items-center gap-1.5 pt-1 border-t border-border/30">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleOpenMap}
            className="flex-1 h-7 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 px-2 justify-center gap-1"
          >
            <ExternalLink className="h-3 w-3" />
            <span>Abrir mapa</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleCopyCoords}
            className="h-7 text-[11px] text-muted-foreground hover:text-foreground px-2 gap-1"
            title="Copiar coordenadas"
          >
            <Copy className="h-3 w-3" />
            <span className="hidden sm:inline">Copiar</span>
          </Button>
        </div>
      </div>
    </div>
  );
}

export const WhatsAppChatBubble = memo(function WhatsAppChatBubble({
  report,
  message,
  isSelected,
  onSelectReport,
  onSendReportToChat,
  isBotReady,
  isGroup,
  contactNameMap,
  contactAvatarMap,
  realMessages
}: WhatsAppChatBubbleProps) {
  const [selectedPhotoUrl, setSelectedPhotoUrl] = useState<string | null>(null);
  const [selectedVideoUrl, setSelectedVideoUrl] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState<string>('');
  const [isStacked, setIsStacked] = useState<boolean>(false);

  // Scenario 1: Report / Novedad bubble
  if (report) {
    const isFinalizado = report.status?.toLowerCase() === 'finalizado';
    const photos = report.photos || [];
    const formattedTime = formatTime(report.timestamp);

    const handleCopy = (e: React.MouseEvent) => {
      e.stopPropagation();
      const textToCopy = `📋 *${report.title}*\n\n${report.content || ''}`.trim();
      navigator.clipboard.writeText(textToCopy);
      toast.success('Contenido copiado al portapapeles');
    };

    const handleSend = (e: React.MouseEvent) => {
      e.stopPropagation();
      onSendReportToChat?.(report);
    };

    return (
      <>
        <div className="flex justify-end my-1.5 px-2 group">
          <div
            onClick={() => onSelectReport?.(report.id)}
            className={cn(
              'relative max-w-[88%] sm:max-w-[82%] rounded-2xl p-3 shadow-sm cursor-pointer transition-colors border',
              'bg-[#d9fdd3] dark:bg-[#005c4b] text-[#111b21] dark:text-[#e9edef]',
              'rounded-tr-xs border-emerald-500/20 hover:border-emerald-500/50',
              isSelected && 'ring-2 ring-emerald-500 shadow-md scale-[1.01]'
            )}
          >
            {/* Header of Novedad: Title & Status */}
            <div className="flex items-center justify-between gap-2 mb-1.5 border-b border-black/5 dark:border-white/10 pb-1">
              <span className="font-bold text-xs sm:text-sm text-emerald-900 dark:text-emerald-200 line-clamp-1">
                {report.title}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <span
                  className={cn(
                    'text-[9px] font-semibold px-1.5 py-0.5 rounded-full uppercase ',
                    isFinalizado
                      ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                  )}
                >
                  {report.status || 'En proceso'}
                </span>
              </div>
            </div>

            {/* Photo Gallery preview (if report has photos) */}
            {photos.length > 0 && (
              <div className="mb-2">
                <div
                  className={cn(
                    'grid gap-1 rounded-xl overflow-hidden max-h-48 bg-black/5 dark:bg-black/20',
                    photos.length === 1 ? 'grid-cols-1' : photos.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
                  )}
                >
                  {photos.slice(0, 3).map((photo, i) => (
                    <div
                      key={photo.id || i}
                      onClick={(e) => {
                        e.stopPropagation();
                        void resolveActivityImageUrl(photo.url).then((resolved) => {
                          setSelectedPhotoUrl(resolved || photo.url);
                          setPreviewTitle(photo.name || report.title);
                        });
                      }}
                      className="relative aspect-video bg-muted overflow-hidden cursor-pointer group/img"
                    >
                      <ResolvedPhotoImg
                        photoUrl={photo.url}
                        alt={photo.name || 'Foto adjunta'}
                        className="w-full h-full object-cover transition-transform group-hover/img:scale-105"
                        loading="lazy"
                      />
                      {/* Botones de acción en la parte superior derecha */}
                      <div className="absolute top-1.5 right-1.5 z-20 flex items-center gap-1 opacity-90 sm:opacity-0 group-hover/img:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void resolveActivityImageUrl(photo.url).then((resolved) => {
                              setSelectedPhotoUrl(resolved || photo.url);
                              setPreviewTitle(photo.name || report.title);
                            });
                          }}
                          className="p-1 rounded-full bg-black/60 hover:bg-black/85 text-white backdrop-blur-md shadow-md transition-colors active:scale-95"
                          title="Ampliar foto"
                        >
                          <ZoomIn className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void resolveActivityImageUrl(photo.url).then((resolved) => {
                              downloadMedia(resolved || photo.url, photo.name || `novedad-${Date.now()}.jpg`);
                            });
                          }}
                          className="p-1 rounded-full bg-black/60 hover:bg-black/85 text-white backdrop-blur-md shadow-md transition-colors active:scale-95"
                          title="Descargar foto"
                        >
                          <Download className="h-3 w-3" />
                        </button>
                      </div>
                      {i === 2 && photos.length > 3 && (
                        <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white text-xs font-bold pointer-events-none">
                          +{photos.length - 3}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Text Content */}
            <div className="text-xs sm:text-sm leading-relaxed pr-2">
              {report.content ? (
                report.content.length > 300 ? (
                  <>
                    <WhatsAppMarkdown text={report.content.substring(0, 300) + '...'} />
                    <span className="text-emerald-700 dark:text-emerald-300 font-semibold ml-1 inline-block">
                      [Ver más]
                    </span>
                  </>
                ) : (
                  <WhatsAppMarkdown text={report.content} />
                )
              ) : (
                <span className="italic text-muted-foreground">Sin descripción</span>
              )}
            </div>

            {/* Bottom row: Time, Ticks, Quick Actions */}
            <div className="flex items-center justify-between mt-2 pt-1 border-t border-black/5 dark:border-white/5 text-[10px]">
              {/* Quick Actions on Hover */}
              <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={handleCopy}
                  title="Copiar texto"
                  className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 text-muted-foreground hover:text-foreground"
                >
                  <Copy className="h-3 w-3" />
                </button>
                {isBotReady && (
                  <button
                    type="button"
                    onClick={handleSend}
                    title="Enviar por WhatsApp"
                    className="p-1 rounded hover:bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 font-medium flex items-center gap-0.5"
                  >
                    <Send className="h-2.5 w-2.5" />
                    <span className="text-[9px]">Enviar</span>
                  </button>
                )}
              </div>

              {/* Time & Delivery ticks */}
              <div className="flex items-center gap-1 text-muted-foreground dark:text-white/80 ml-auto">
                <span>{formattedTime}</span>
                {isFinalizado ? (
                  <span title="Finalizado / Visto" className="inline-flex items-center">
                    <CheckCheck className="h-3.5 w-3.5 text-[#53bdeb] dark:text-[#53bdeb] shrink-0" />
                  </span>
                ) : (
                  <span title="En proceso" className="inline-flex items-center">
                    <Check className="h-3.5 w-3.5 text-muted-foreground/75 dark:text-white/70 shrink-0" />
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Lightbox Dialog */}
        <Dialog open={!!selectedPhotoUrl} onOpenChange={(open) => !open && setSelectedPhotoUrl(null)}>
          <DialogContent hideCloseButton className="max-w-[95vw] md:max-w-4xl p-0 border border-muted/20 bg-background/95 backdrop-blur-md rounded-2xl overflow-hidden shadow-2xl">
            <DialogHeader className="p-3.5 border-b border-border/50 bg-background/80 backdrop-blur-md flex flex-row items-center justify-between">
              <DialogTitle className="text-xs sm:text-sm font-semibold truncate pr-4">
                {previewTitle || 'Vista previa de imagen'}
              </DialogTitle>
              <DialogDescription className="sr-only">
                {previewTitle || 'Vista previa ampliada de imagen adjunta a la novedad'}
              </DialogDescription>
              <div className="flex items-center gap-1">
                {selectedPhotoUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 rounded-full hover:bg-muted"
                    onClick={() => downloadImage(selectedPhotoUrl, `novedad-${Date.now()}.jpg`)}
                    title="Descargar imagen"
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-full hover:bg-muted"
                  onClick={() => setSelectedPhotoUrl(null)}
                  title="Cerrar"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </DialogHeader>
            <div className="p-4 flex items-center justify-center bg-black/40 min-h-[50vh] max-h-[80vh] overflow-hidden">
              {selectedPhotoUrl && (
                <LightboxPhotoPreview src={selectedPhotoUrl} title={previewTitle || 'Foto adjunta'} />
              )}
            </div>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  // Scenario 2: Real WhatsApp message bubble
  if (message) {
    const isSystemMessage = Boolean(
      message.type === 'system' ||
      message.type === 'gp2' ||
      message.type === 'notification' ||
      message.type === 'notification_template' ||
      message.type === 'group_notification' ||
      message.type === 'e2e_notification' ||
      message.type === 'broadcast_notification' ||
      message.type === 'protocol'
    );

    // Mensajes del sistema (ej: "X se unió al grupo", etc.) se renderizan como píldora centrada estilo WhatsApp
    if (isSystemMessage) {
      if (!message.body) return null;
      return (
        <div className="flex justify-center my-2 px-4 select-none">
          <div className="px-3.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-medium bg-background/85 dark:bg-[#182229] text-muted-foreground shadow-xs border border-border/40 text-center max-w-[85%] backdrop-blur-xs leading-relaxed">
            {message.body}
          </div>
        </div>
      );
    }

    // Omitir burbuja si el mensaje no tiene ningún contenido renderizable
    const hasAnyContent = Boolean(
      message.body ||
      message.hasMedia ||
      message.location ||
      message.isRevoked ||
      (message.type === 'album' && message.albumMessages && message.albumMessages.length > 0)
    );
    if (!hasAnyContent) {
      return null;
    }

    const isFromMe = message.fromMe;
    const formattedTime = formatTime(message.timestamp);

    const isRevoked = Boolean(
      message.isRevoked ||
      message.type === 'revoked' ||
      message.body === 'Este mensaje fue eliminado' ||
      message.body === 'Eliminaste este mensaje'
    );

    const isLocation =
      !isRevoked &&
      (message.type === 'location' ||
        message.type === 'live_location' ||
        Boolean(message.location));

    const isVideo = !isRevoked && message.type === 'video';

    const isAlbum = Boolean(
      !isRevoked &&
      message.type === 'album' &&
      message.albumMessages &&
      message.albumMessages.length > 1
    );

    const isImage =
      !isRevoked &&
      !isLocation &&
      !isVideo &&
      !isAlbum &&
      (message.type === 'image' ||
        message.type === 'sticker' ||
    (message.hasMedia && !['ptt', 'audio', 'document', 'video', 'call_log', 'revoked', 'location', 'live_location', 'album'].includes(message.type)));
const isAudio = !isRevoked && (message.type === 'ptt' || message.type === 'audio');
const isDocument = !isRevoked && message.type === 'document';

const hasMediaPreview = Boolean(message.mediaUrl || message.thumbnail || isAlbum);

// Resolver nombre del remitente dando prioridad a la libreta de contactos (contactNameMap)
const authorKey = message.author || message.from;
const authorNum = authorKey ? authorKey.split('@')[0] : '';
const resolvedFromMap =
  (authorKey && contactNameMap?.get(authorKey)) ||
  (authorNum && contactNameMap?.get(`${authorNum}@c.us`)) ||
  (authorNum && contactNameMap?.get(`${authorNum}@lid`)) ||
  (authorNum && contactNameMap?.get(authorNum));

const effectiveSenderName = resolvedFromMap || message.senderName;

const resolvedAvatarFromMap =
  (authorKey && contactAvatarMap?.get(authorKey)) ||
  (authorNum && contactAvatarMap?.get(`${authorNum}@c.us`)) ||
  (authorNum && contactAvatarMap?.get(`${authorNum}@lid`)) ||
  (authorNum && contactAvatarMap?.get(authorNum));

const effectiveSenderAvatar = message.authorAvatar || resolvedAvatarFromMap;
const senderStyle = getSenderColor(authorKey || effectiveSenderName);

// Resolver nombre del remitente del mensaje citado dando prioridad a la libreta de contactos
const quotedAuthorKey = message.quotedMsg?.author || message.quotedMsg?.from || '';
const quotedAuthorNum = quotedAuthorKey ? quotedAuthorKey.split('@')[0] : '';
const resolvedQuotedFromMap =
  (quotedAuthorKey && contactNameMap?.get(quotedAuthorKey)) ||
  (quotedAuthorNum && contactNameMap?.get(`${quotedAuthorNum}@c.us`)) ||
  (quotedAuthorNum && contactNameMap?.get(`${quotedAuthorNum}@lid`)) ||
  (quotedAuthorNum && contactNameMap?.get(quotedAuthorNum));

let candidateQuotedSender = resolvedQuotedFromMap || message.quotedMsg?.senderName;
if (candidateQuotedSender && candidateQuotedSender.includes('@lid')) {
  candidateQuotedSender = (quotedAuthorKey && contactNameMap?.get(quotedAuthorKey)) || 'Contacto';
}
const effectiveQuotedSenderName = formatDisplayName(candidateQuotedSender) || 'Contacto';
const quotedSenderStyle = getSenderColor(quotedAuthorKey || effectiveQuotedSenderName);

const isMediaCard = isAudio || isLocation;

const isQuotedAlbum = Boolean(
  message.quotedMsg &&
  (message.quotedMsg.type === 'album' ||
    (message.quotedMsg.albumCount && message.quotedMsg.albumCount > 1))
);

const quotedAlbumInfo = useMemo(() => {
  if (!message.quotedMsg || !isQuotedAlbum) return null;
  const qId = message.quotedMsg.id;

  let album = realMessages?.find(m => m.id === qId);
  if (!album && realMessages) {
    album = realMessages.find(m => m.albumMessages?.some(sm => sm.id === qId));
  }
  if (!album && realMessages) {
    const qAuthor = message.quotedMsg.author || message.quotedMsg.from;
    album = realMessages.find(m => {
      const mAuthor = m.author || m.from;
      return (m.type === 'album' || (m.albumMessages && m.albumMessages.length > 0)) &&
        mAuthor === qAuthor;
    });
  }

  const count = album?.albumMessages?.length || message.quotedMsg.albumCount || 3;
  const thumb = album?.albumMessages?.[0]?.thumbnail || album?.thumbnail || message.quotedMsg.thumbnail;
  const mediaUrl = album?.albumMessages?.[0]?.mediaUrl || album?.mediaUrl || message.quotedMsg.mediaUrl;
  const label = message.quotedMsg.body && !message.quotedMsg.body.includes(';') ? message.quotedMsg.body : `${count} fotos`;

  return { count, thumb, mediaUrl, label };
}, [message.quotedMsg, isQuotedAlbum, realMessages]);

return (
  <>
    <div
      className={cn(
        'flex my-1 px-2 group items-end',
        isFromMe ? 'justify-end' : 'justify-start gap-1.5'
      )}
    >
      {/* Avatar del remitente en grupos (solo mensajes recibidos) */}
      {!isFromMe && isGroup && (
        <div className="shrink-0 mb-0.5 select-none">
          <MessageAuthorAvatar
            avatarUrl={effectiveSenderAvatar}
            authorName={effectiveSenderName}
            authorKey={authorKey}
          />
        </div>
      )}

      <div
        className={cn(
          'relative rounded-2xl p-2.5 shadow-sm border text-xs sm:text-sm',
          isAlbum ? 'w-80 sm:w-96 max-w-[92%]' : isMediaCard ? 'w-72 sm:w-80 max-w-[88%]' : 'max-w-[85%] sm:max-w-[75%]',
          isRevoked && 'opacity-85 select-none',
          isFromMe
            ? 'bg-[#d9fdd3] dark:bg-[#005c4b] text-[#111b21] dark:text-[#e9edef] rounded-tr-xs border-emerald-500/20'
            : 'bg-white dark:bg-[#202c33] text-[#111b21] dark:text-[#e9edef] rounded-tl-xs border-border/40'
        )}
      >
        {/* Sender name for group chats only (incoming only, non-revoked) */}
        {!isFromMe && isGroup && effectiveSenderName && !isRevoked && (
          <div className={cn("text-[11px] font-bold mb-0.5", senderStyle?.text || 'text-emerald-600 dark:text-emerald-400')}>
            {formatDisplayName(effectiveSenderName)}
          </div>
        )}

        {/* Mensaje Eliminado (Revoked) */}
        {isRevoked ? (
          <div className="flex items-center gap-1.5 py-0.5 text-muted-foreground italic text-xs select-none">
            <Ban className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span>{isFromMe ? 'Eliminaste este mensaje' : 'Este mensaje fue eliminado'}</span>
          </div>
        ) : (
          <>
            {/* Mensaje Respondido / Citado (Quoted Message) */}
            {message.quotedMsg && (
              <div
                className={cn(
                  'mb-1.5 p-1.5 sm:p-2 rounded-xl border-l-[3.5px] text-xs flex items-center justify-between gap-2 overflow-hidden select-none transition-colors bg-black/5 dark:bg-black/25',
                  message.quotedMsg.fromMe ? 'border-emerald-600 dark:border-emerald-400' : (quotedSenderStyle?.border || 'border-amber-600 dark:border-amber-500')
                )}
              >
                <div className="flex-1 min-w-0 pr-1">
                  {/* Remitente del mensaje citado */}
                  <div className={cn(
                    "text-[11px] font-bold truncate",
                    message.quotedMsg.fromMe ? "text-emerald-700 dark:text-emerald-300" : (quotedSenderStyle?.text || "text-amber-700 dark:text-amber-400")
                  )}>
                    {message.quotedMsg.fromMe ? 'Tú' : effectiveQuotedSenderName}
                  </div>

                  {/* Contenido / extracto del mensaje citado */}
                  <div className="text-[11px] text-muted-foreground truncate flex items-center gap-1.5 mt-0.5">
                    {message.quotedMsg.isRevoked ? (
                      <span className="italic flex items-center gap-1 text-muted-foreground">
                        <Ban className="h-3 w-3 shrink-0" />
                        Este mensaje fue eliminado
                      </span>
                    ) : (
                      <>
                        {message.quotedMsg.location ? (
                          <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-medium truncate">
                            <MapPin className="h-3 w-3 shrink-0 text-red-500" />
                            <span className="truncate">
                              {message.quotedMsg.location.isLive
                                ? 'Ubicación en tiempo real'
                                : message.quotedMsg.location.name || message.quotedMsg.location.description || 'Ubicación'}
                            </span>
                          </span>
                        ) : isQuotedAlbum ? (
                          <span className="flex items-center gap-1.5 font-medium text-foreground/80 dark:text-foreground/90 truncate">
                            <ImageIcon className="h-3.5 w-3.5 shrink-0 opacity-80" />
                            <span>{quotedAlbumInfo?.label || `${quotedAlbumInfo?.count || 3} fotos`}</span>
                          </span>
                        ) : (message.quotedMsg.type === 'image' || message.quotedMsg.hasMedia) && message.quotedMsg.type !== 'video' && message.quotedMsg.type !== 'ptt' && message.quotedMsg.type !== 'audio' ? (
                          <span className="flex items-center gap-1.5 font-medium text-foreground/80 dark:text-foreground/90 truncate">
                            <ImageIcon className="h-3.5 w-3.5 shrink-0 opacity-80" />
                            <span>
                              {message.quotedMsg.body && !isBase64ImageString(message.quotedMsg.body)
                                ? message.quotedMsg.body
                                : 'Foto'}
                            </span>
                          </span>
                        ) : message.quotedMsg.type === 'video' ? (
                          <span className="flex items-center gap-1.5 font-medium text-foreground/80 dark:text-foreground/90 truncate">
                            <VideoIcon className="h-3.5 w-3.5 shrink-0 opacity-80" />
                            <span>
                              {message.quotedMsg.body && !isBase64ImageString(message.quotedMsg.body)
                                ? message.quotedMsg.body
                                : 'Video'}
                            </span>
                          </span>
                        ) : message.quotedMsg.type === 'ptt' || message.quotedMsg.type === 'audio' ? (
                          <span className="flex items-center gap-1.5 font-medium text-foreground/80 dark:text-foreground/90 truncate">
                            <Mic className="h-3.5 w-3.5 shrink-0 opacity-80" />
                            <span>{message.quotedMsg.type === 'ptt' ? 'Mensaje de voz' : 'Audio'}</span>
                          </span>
                        ) : message.quotedMsg.type === 'document' ? (
                          <span className="flex items-center gap-1.5 font-medium text-foreground/80 dark:text-foreground/90 truncate">
                            <FileText className="h-3.5 w-3.5 shrink-0 opacity-80" />
                            <span>
                              {message.quotedMsg.body && !isBase64ImageString(message.quotedMsg.body)
                                ? message.quotedMsg.body
                                : 'Documento'}
                            </span>
                          </span>
                        ) : (
                          message.quotedMsg.body && !isBase64ImageString(message.quotedMsg.body) && (
                            <WhatsAppMarkdown text={message.quotedMsg.body} inline className="truncate" />
                          )
                        )}
                      </>
                    )}
                  </div>
                </div>

                  {/* Miniatura si el mensaje respondido tenía foto o álbum */ }
                    {(message.quotedMsg.hasMedia || isQuotedAlbum) && (
                  <QuotedMessageThumbnail
                    quotedMsg={{
                      ...message.quotedMsg,
                      thumbnail: quotedAlbumInfo?.thumb || message.quotedMsg.thumbnail,
                      mediaUrl: quotedAlbumInfo?.mediaUrl || message.quotedMsg.mediaUrl
                    }}
                    onClick={(e, resolvedSrc) => {
                      e.stopPropagation();
                      const target = resolvedSrc || quotedAlbumInfo?.thumb || quotedAlbumInfo?.mediaUrl || message.quotedMsg?.thumbnail || message.quotedMsg?.mediaUrl;
                      if (target) {
                        setSelectedPhotoUrl(target);
                        setPreviewTitle(quotedAlbumInfo?.label || message.quotedMsg?.body || 'Foto del grupo respondido');
                      }
                    }}
                  />
                )}
              </div>
            )}

            {/* Render Álbum / Mosaico de fotos */}
            {isAlbum && message.albumMessages && (
              <div className="mb-1.5">
                {!isStacked ? (
                  <WhatsAppAlbumGrid
                    messages={message.albumMessages}
                    onToggleStack={() => setIsStacked(true)}
                  />
                ) : (
                  <WhatsAppAlbumStack
                    messages={message.albumMessages}
                    senderName={effectiveSenderName}
                    onCollapse={() => setIsStacked(false)}
                    onEnlarge={(src, title) => {
                      setSelectedPhotoUrl(src);
                      setPreviewTitle(title || `Foto de ${effectiveSenderName || 'WhatsApp'}`);
                    }}
                  />
                )}
              </div>
            )}

            {/* Render Imagen real */}
            {isImage && (
              <div className="mb-1.5">
                <WhatsAppImagePreview
                  mediaUrl={message.mediaUrl}
                  thumbnail={message.thumbnail}
                  alt={message.body || 'Imagen de WhatsApp'}
                  onClick={(resolvedSrc) => {
                    const target = resolvedSrc || message.thumbnail || message.mediaUrl;
                    if (target) {
                      setSelectedPhotoUrl(target);
                      setPreviewTitle(message.body || (effectiveSenderName ? `Foto de ${effectiveSenderName}` : 'Foto de WhatsApp'));
                    }
                  }}
                />
              </div>
            )}

            {/* Render Video real */}
            {isVideo && (
              <div className="mb-1.5">
                <WhatsAppVideoPlayer
                  mediaUrl={message.mediaUrl}
                  thumbnail={message.thumbnail}
                  onExpand={(resolvedSrc) => {
                    const target = resolvedSrc || message.thumbnail || message.mediaUrl;
                    if (target) {
                      setSelectedVideoUrl(target);
                      setPreviewTitle(message.body || (effectiveSenderName ? `Video de ${effectiveSenderName}` : 'Video de WhatsApp'));
                    }
                  }}
                />
              </div>
            )}

            {/* Ubicación compartida */}
            {isLocation && message.location && (
              <WhatsAppLocationCard
                location={message.location}
                thumbnail={
                  message.thumbnail ||
                  message.mediaUrl ||
                  (message.body && isBase64ImageString(message.body)
                    ? (message.body.startsWith('data:') ? message.body : `data:image/jpeg;base64,${message.body.trim()}`)
                    : null)
                }
              />
            )}

            {/* Audio / Nota de voz */}
            {isAudio && (
              <WhatsAppAudioPlayer
                mediaUrl={message.mediaUrl}
                isFromMe={isFromMe}
              />
            )}

            {/* Documento */}
            {isDocument && (
              <div className="flex items-center gap-2.5 p-2.5 mb-1.5 rounded-xl bg-black/5 dark:bg-black/20 text-xs">
                <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{message.body || 'Documento adjunto'}</div>
                  <span className="text-[10px] text-muted-foreground">Documento</span>
                </div>
                {message.mediaUrl && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-full shrink-0"
                    onClick={() => downloadImage(message.mediaUrl!, 'documento')}
                    title="Descargar documento"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            )}

            {/* Placeholder fallback para otros tipos no reconocidos */}
            {message.hasMedia && !isImage && !isVideo && !isAudio && !isDocument && !isLocation && (
              <div className="flex items-center gap-2 p-2 mb-1.5 rounded-lg bg-black/5 dark:bg-black/20 text-xs">
                <ImageIcon className="h-4 w-4 text-emerald-600" />
                <span className="italic text-muted-foreground">Archivo multimedia</span>
              </div>
            )}

            {/* Message text / caption */}
            {message.body &&
              !isBase64ImageString(message.body) &&
              (!isLocation ||
                (message.body !== message.location?.name &&
                  message.body !== message.location?.description &&
                  message.body?.trim() !== `${message.location?.latitude}, ${message.location?.longitude}` &&
                  message.body?.trim() !== `${message.location?.latitude},${message.location?.longitude}`)) && (
                <div className="pr-2">
                  <WhatsAppMarkdown text={message.body} />
                </div>
              )}
          </>
        )}

        {/* Timestamp and delivery ticks */}
        <div
          className={cn(
            'flex items-center justify-end gap-1 mt-1 text-[10px]',
                !message.body && !message.quotedMsg && (isImage || (isAlbum && !isStacked)) && hasMediaPreview
              ? 'absolute bottom-2 right-2 bg-black/60 text-white px-2 py-0.5 rounded-full backdrop-blur-xs shadow-sm z-10'
              : 'text-muted-foreground dark:text-white/80'
          )}
        >
          <span>{formattedTime}</span>
          {isFromMe && !isRevoked && (
            <MessageStatusTicks ack={message.ack} />
          )}
        </div>
      </div>
    </div>

    {/* Lightbox Dialog for Real WhatsApp Images */}
    <Dialog open={!!selectedPhotoUrl} onOpenChange={(open) => !open && setSelectedPhotoUrl(null)}>
      <DialogContent hideCloseButton className="max-w-[95vw] md:max-w-4xl p-0 border border-muted/20 bg-background/95 backdrop-blur-md rounded-2xl overflow-hidden shadow-2xl">
        <DialogHeader className="p-3.5 border-b border-border/50 bg-background/80 backdrop-blur-md flex flex-row items-center justify-between">
          <DialogTitle className="text-xs sm:text-sm font-semibold truncate pr-4">
            {previewTitle || 'Vista previa de imagen'}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {previewTitle || 'Vista previa ampliada de imagen de WhatsApp'}
          </DialogDescription>
          <div className="flex items-center gap-1">
            {selectedPhotoUrl && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-full hover:bg-muted"
                onClick={() => downloadImage(selectedPhotoUrl, `whatsapp-${Date.now()}.jpg`)}
                title="Descargar imagen"
              >
                <Download className="h-4 w-4" />
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-full hover:bg-muted"
              onClick={() => setSelectedPhotoUrl(null)}
              title="Cerrar"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>
        <div className="p-4 flex items-center justify-center bg-black/40 min-h-[50vh] max-h-[80vh] overflow-hidden">
          {selectedPhotoUrl && (
            <LightboxPhotoPreview src={selectedPhotoUrl} title={previewTitle || 'Imagen ampliada'} />
          )}
        </div>
      </DialogContent>
    </Dialog>

    {/* Lightbox Dialog for Real WhatsApp Videos */}
    <Dialog open={!!selectedVideoUrl} onOpenChange={(open) => !open && setSelectedVideoUrl(null)}>
      <DialogContent hideCloseButton className="max-w-[95vw] md:max-w-4xl p-0 border border-muted/20 bg-background/95 backdrop-blur-md rounded-2xl overflow-hidden shadow-2xl">
        <DialogHeader className="p-3.5 border-b border-border/50 bg-background/80 backdrop-blur-md flex flex-row items-center justify-between">
          <DialogTitle className="text-xs sm:text-sm font-semibold truncate pr-4">
            {previewTitle || 'Reproductor de video'}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {previewTitle || 'Reproductor de video de WhatsApp'}
          </DialogDescription>
          <div className="flex items-center gap-1">
            {selectedVideoUrl && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-full hover:bg-muted"
                onClick={() => downloadImage(selectedVideoUrl, `whatsapp-${Date.now()}.mp4`)}
                title="Descargar video"
              >
                <Download className="h-4 w-4" />
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-full hover:bg-muted"
              onClick={() => setSelectedVideoUrl(null)}
              title="Cerrar"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>
        <div className="p-4 flex items-center justify-center bg-black/70 min-h-[50vh] max-h-[80vh] overflow-hidden">
          {selectedVideoUrl && (
            <LightboxVideoPreview src={selectedVideoUrl} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  </>
);
  }

return null;
});
