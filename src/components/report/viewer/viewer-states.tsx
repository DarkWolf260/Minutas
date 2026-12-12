import React, { useMemo, useState } from 'react';
import {
  FileText,
  Trash2,
  ClipboardCheck,
  FileDown,
  Lock,
  MoreVertical,
  X,
  Image as ImageIcon,
  Info,
  Send,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { getReportDateTime } from '@/lib/report-sorter';
import type { Report } from '@/lib/types';

export const ViewerEmpty = () => (
  <div className="empty-state-container bg-card">
    <div className="empty-state-icon-box">
      <FileText className="h-6 w-6 text-muted-foreground" />
    </div>
    <h3 className="empty-state-title">No hay reporte seleccionado</h3>
    <p className="empty-state-desc">Selecciona un reporte de la lista para ver su detalle.</p>
  </div>
);

export const ViewerLoading = () => (
  <div className="flex h-full flex-col items-center justify-center p-8 bg-muted/5">
    <div className="h-full w-full max-w-[1000px] bg-muted/20 rounded-xl animate-pulse aspect-video mb-4"></div>
    <p className="text-muted-foreground animate-pulse text-sm">Cargando plantilla...</p>
  </div>
);

interface ViewerErrorProps {
  report: Report;
  onDelete: (id: string) => void;
  onClose?: () => void;
  status?: 'En proceso' | 'Finalizado';
  onStatusChange?: (status: 'En proceso' | 'Finalizado') => void;
  liveHasSyntaxError?: boolean;
  onWhatsAppSend?: () => void;
  isWhatsAppAvailable?: boolean;
  isSendingWhatsApp?: boolean;
}

function formatFieldDisplayValue(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return String(val);
  }
  if (Array.isArray(val)) {
    return val
      .map((item) => {
        if (typeof item === 'object' && item !== null) {
          const obj = item as Record<string, unknown>;
          if (typeof obj.name === 'string') {
            return [obj.rank, obj.titulo, obj.name].filter(Boolean).join(' ');
          }
          if (typeof obj.label === 'string') return obj.label;
          return Object.entries(obj)
            .filter(([k, v]) => !k.startsWith('_') && v !== undefined && v !== null && v !== '')
            .map(([k, v]) => `${k}: ${formatFieldDisplayValue(v)}`)
            .join(' · ');
        }
        return String(item);
      })
      .filter(Boolean)
      .join(', ');
  }
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if (typeof obj.name === 'string') {
      return [obj.rank, obj.titulo, obj.name].filter(Boolean).join(' ');
    }
    return Object.entries(obj)
      .filter(([k, v]) => !k.startsWith('_') && v !== undefined && v !== null && v !== '')
      .map(([k, v]) => `${k}: ${formatFieldDisplayValue(v)}`)
      .join(' · ');
  }
  return '';
}

export const ViewerError = ({
  report,
  onDelete,
  onClose,
  status,
  onStatusChange,
  liveHasSyntaxError = false,
  onWhatsAppSend,
  isWhatsAppAvailable = false,
  isSendingWhatsApp = false,
}: ViewerErrorProps) => {
  const [copied, setCopied] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const effectiveStatus = status || report.status || 'En proceso';
  const photos = report.photos || [];

  const dateLabel = useMemo(() => {
    const d = getReportDateTime(report) || (report.timestamp ? new Date(report.timestamp) : null);
    if (!d || isNaN(d.getTime())) return '';
    return format(d, "dd/MM/yyyy '·' HH:mm", { locale: es });
  }, [report]);

  const savedFields = useMemo(() => {
    const fd = report.form_data as Record<string, unknown> | undefined;
    if (!fd || typeof fd !== 'object') return [];
    return Object.entries(fd)
      .filter(([key]) => !key.startsWith('_') && key !== 'Estatus')
      .map(([key, val]) => ({ key, value: formatFieldDisplayValue(val) }))
      .filter((entry) => entry.value.trim().length > 0);
  }, [report.form_data]);

  const handleCopy = () => {
    const text =
      report.content?.trim() ||
      savedFields.map((f) => `${f.key}: ${f.value}`).join('\n');
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Contenido copiado al portapapeles');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExportWord = async () => {
    const text =
      report.content?.trim() ||
      savedFields.map((f) => `${f.key}: ${f.value}`).join('\n');
    if (!text) return;
    const { exportReportToWord } = await import('@/lib/export-word');
    const safeTitle = (report.title || 'Reporte').replace(/[\\/:*?"<>|]/g, '').trim();
    await exportReportToWord(text, safeTitle);
    toast.success('Reporte exportado a Word');
  };

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background">
      {/* Cabecera limpia de respaldo */}
      <div className="shrink-0 border-b bg-card px-4 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {onClose && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="h-8 w-8 shrink-0"
              aria-label="Cerrar reporte"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
          {onStatusChange ? (
            <Select
              value={effectiveStatus}
              onValueChange={(v) => onStatusChange(v as 'En proceso' | 'Finalizado')}
            >
              <SelectTrigger className="h-8 w-[135px] text-xs font-semibold rounded-[8px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="En proceso">En proceso</SelectItem>
                <SelectItem value="Finalizado">Finalizado</SelectItem>
              </SelectContent>
            </Select>
          ) : (
            <Badge variant="outline" className="text-xs font-semibold">
              {effectiveStatus}
            </Badge>
          )}
          <Badge variant="secondary" className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium">
            <Lock className="h-3 w-3" />
            Solo lectura
          </Badge>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopy}
            className="h-8 px-3 text-xs font-semibold rounded-lg"
          >
            <ClipboardCheck className="h-3.5 w-3.5 sm:mr-1.5" />
            <span className="hidden sm:inline">{copied ? 'Copiado' : 'Copiar'}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportWord}
            className="h-8 px-3 text-xs font-semibold rounded-lg"
          >
            <FileDown className="h-3.5 w-3.5 sm:mr-1.5" />
            <span className="hidden sm:inline">Word</span>
          </Button>
          {isWhatsAppAvailable && onWhatsAppSend && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSendingWhatsApp}
              onClick={onWhatsAppSend}
              className="h-8 px-3 text-xs font-semibold rounded-lg text-emerald-700 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10"
            >
              <Send className="h-3.5 w-3.5 sm:mr-1.5" />
              <span className="hidden sm:inline">WhatsApp</span>
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Más opciones">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => onDelete(report.id)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Eliminar Reporte
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Contenido respaldado */}
      <ScrollArea className="flex-1 w-full bg-background sm:bg-muted/30" type="always">
        <div className="w-full max-w-4xl mx-auto p-4 sm:p-6 pb-32 space-y-4">
          {/* Aviso informativo (sin alarma roja) */}
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
            <Info className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div className="space-y-0.5">
              <p className="font-semibold">
                {liveHasSyntaxError
                  ? 'La plantilla actual contiene errores de sintaxis'
                  : 'La plantilla original no está disponible'}
              </p>
              <p className="opacity-90">
                Se muestra la información respaldada en modo solo lectura. Puedes copiarla, exportarla o cambiar el estatus del reporte sin perder datos.
              </p>
            </div>
          </div>

          {/* Tarjeta principal del contenido */}
          <div className="rounded-2xl border bg-card shadow-xs overflow-hidden">
            <div className="border-b py-4 px-5 sm:px-8 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-bold text-foreground">
                {report.title || 'Reporte respaldado'}
              </h3>
              {dateLabel && (
                <span className="text-xs font-medium text-muted-foreground">{dateLabel}</span>
              )}
            </div>

            <div className="p-5 sm:p-8 space-y-6">
              <div>
                <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-2">
                  Contenido del Reporte
                </span>
                <pre className="p-4 sm:p-5 bg-muted/40 rounded-xl border font-mono text-xs sm:text-sm whitespace-pre-wrap leading-relaxed select-text break-words">
                  {report.content?.trim() || 'Este reporte aún no tenía texto renderizado al momento de guardarse.'}
                </pre>
              </div>

              {savedFields.length > 0 && (
                <div>
                  <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-2">
                    Datos Capturados
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {savedFields.map((field) => (
                      <div
                        key={field.key}
                        className="rounded-xl border border-border/60 bg-muted/20 px-3.5 py-2.5"
                      >
                        <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          {field.key}
                        </div>
                        <div className="text-xs sm:text-sm font-medium text-foreground mt-0.5 break-words whitespace-pre-wrap">
                          {field.value}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {photos.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <ImageIcon className="h-3.5 w-3.5 text-primary" />
                    <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                      Evidencia Fotográfica ({photos.length})
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                    {photos.map((photo) => (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() => setLightboxUrl(photo.url)}
                        className="aspect-square rounded-lg overflow-hidden border bg-muted hover:border-primary/50 transition-all"
                      >
                        <img
                          src={photo.url}
                          alt={photo.description || photo.name || 'Foto del reporte'}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </ScrollArea>

      {lightboxUrl && (
        <Dialog open={!!lightboxUrl} onOpenChange={(o) => !o && setLightboxUrl(null)}>
          <DialogContent className="max-w-4xl p-2 bg-black/95 border-none">
            <div className="relative flex items-center justify-center max-h-[85vh]">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setLightboxUrl(null)}
                className="absolute top-2 right-2 text-white hover:bg-white/20 z-10"
              >
                <X className="h-5 w-5" />
              </Button>
              <img
                src={lightboxUrl}
                alt="Vista ampliada"
                className="max-h-[82vh] max-w-full object-contain rounded-lg"
              />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
