import { useState, useMemo, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
} from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ResolvedPhotoImg } from '@/components/common/resolved-photo-img';
import {
  FileDown,
  Lock,
  BarChart3,
  Plus,
  Minus,
  Trash2,
  RotateCcw,
  Save,
  Search,
  Image as ImageIcon,
  Calendar,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import type { Report, Template, TemplateConfig, Address } from '@/lib/types';
import { useUser } from '@/components/providers/user-provider';
import {
  getReportArchiveMeta,
  getReportStatisticsOverride,
  isReportArchived,
} from '@/lib/reports/archive';
import { resolveTemplateForStats } from '@/lib/reports/template-snapshot';
import { obtenerCategoriasReporte } from '@/lib/estadisticas/categories';
import { STATISTICS_SECTIONS } from '@/lib/constants/statistics';
import { getReportDateTime } from '@/lib/report-sorter';
import { FormattedReportContent } from '@/components/report/formatted-report-content';
import { normalizeString } from '@/lib/utils';

export interface ArchivedReportModalProps {
  report: Report | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isMobile: boolean;
  templates: Template[];
  configs: Record<string, TemplateConfig>;
  configuracionesGlobales: Record<string, string>;
  addresses: Address[];
  onSaveStatisticsOverride: (reportId: string, categories: string[] | null) => Promise<void>;
}

/** Converts flat category array (with possible duplicates) into counted entries. */
function categoriesToCounts(categories: string[]): { category: string; count: number }[] {
  const map = new Map<string, number>();
  categories.forEach((cat) => {
    const key = cat.trim().toUpperCase();
    if (!key) return;
    map.set(key, (map.get(key) || 0) + 1);
  });
  return Array.from(map.entries()).map(([category, count]) => ({ category, count }));
}

/** Expands counted entries back into flat string array for storage. */
function countsToCategories(entries: { category: string; count: number }[]): string[] {
  const result: string[] = [];
  entries.forEach(({ category, count }) => {
    for (let i = 0; i < count; i++) {
      result.push(category);
    }
  });
  return result;
}

export function ArchivedReportModal({
  report,
  open,
  onOpenChange,
  isMobile,
  templates,
  configs,
  configuracionesGlobales,
  addresses,
  onSaveStatisticsOverride,
}: ArchivedReportModalProps) {
  const { isAdmin } = useUser();
  const [isEditingStats, setIsEditingStats] = useState(false);
  const [draftCounts, setDraftCounts] = useState<{ category: string; count: number }[]>([]);
  const [categorySearch, setCategorySearch] = useState('');
  const [isSavingStats, setIsSavingStats] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const { template, config } = useMemo(
    () =>
      report
        ? resolveTemplateForStats(report, templates, configs)
        : { template: undefined, config: undefined },
    [report, templates, configs]
  );

  const archiveMeta = useMemo(() => getReportArchiveMeta(report), [report]);
  const manualOverride = useMemo(() => getReportStatisticsOverride(report), [report]);
  const hasManualOverride = manualOverride !== null;
  const archived = useMemo(() => isReportArchived(report), [report]);

  const currentCategories = useMemo(() => {
    if (!report) return [];
    return obtenerCategoriasReporte(report, template, config, configuracionesGlobales, addresses);
  }, [report, template, config, configuracionesGlobales, addresses]);

  const automaticCategories = useMemo(() => {
    if (!report) return [];
    return obtenerCategoriasReporte(report, template, config, configuracionesGlobales, addresses, {
      ignoreOverride: true,
    });
  }, [report, template, config, configuracionesGlobales, addresses]);

  const currentCounts = useMemo(() => categoriesToCounts(currentCategories), [currentCategories]);

  useEffect(() => {
    if (!open || !report) {
      setIsEditingStats(false);
      setCategorySearch('');
      setLightboxUrl(null);
      return;
    }
    setDraftCounts(categoriesToCounts(currentCategories));
  }, [open, report?.id]);

  const reportDateLabel = useMemo(() => {
    if (!report) return '';
    const d = getReportDateTime(report) || (report.timestamp ? new Date(report.timestamp) : null);
    if (!d || isNaN(d.getTime())) return '';
    return format(d, "dd/MM/yyyy 'a las' HH:mm", { locale: es });
  }, [report]);

  const filteredSections = useMemo(() => {
    const q = normalizeString(categorySearch);
    return STATISTICS_SECTIONS.map((section) => {
      const matchingItems = section.items.filter((item) => {
        if (!q) return true;
        const full = `${item.code} ${item.label}`;
        return normalizeString(full).includes(q) || normalizeString(section.title).includes(q);
      });
      return { ...section, items: matchingItems };
    }).filter((s) => s.items.length > 0);
  }, [categorySearch]);

  const handleStartEditStats = () => {
    setDraftCounts(categoriesToCounts(currentCategories));
    setCategorySearch('');
    setIsEditingStats(true);
  };

  const handleAddCategory = (fullCat: string) => {
    const key = fullCat.trim().toUpperCase();
    setDraftCounts((prev) => {
      const existing = prev.find((item) => item.category === key);
      if (existing) {
        return prev.map((item) =>
          item.category === key ? { ...item, count: item.count + 1 } : item
        );
      }
      return [...prev, { category: key, count: 1 }];
    });
  };

  const handleAdjustCount = (category: string, delta: number) => {
    setDraftCounts((prev) =>
      prev
        .map((item) =>
          item.category === category ? { ...item, count: item.count + delta } : item
        )
        .filter((item) => item.count > 0)
    );
  };

  const handleRemoveCategory = (category: string) => {
    setDraftCounts((prev) => prev.filter((item) => item.category !== category));
  };

  const handleSaveStats = async () => {
    if (!isAdmin || !report) return;
    setIsSavingStats(true);
    try {
      await onSaveStatisticsOverride(report.id, countsToCategories(draftCounts));
      setIsEditingStats(false);
    } catch (error) {
      console.error('Error guardando categorías estadísticas:', error);
      toast.error('No se pudieron guardar las categorías estadísticas.');
    } finally {
      setIsSavingStats(false);
    }
  };

  const handleRestoreAutomatic = async () => {
    if (!isAdmin || !report) return;
    setIsSavingStats(true);
    try {
      await onSaveStatisticsOverride(report.id, null);
      setDraftCounts(categoriesToCounts(automaticCategories));
      setIsEditingStats(false);
    } catch (error) {
      console.error('Error restaurando categorías automáticas:', error);
      toast.error('No se pudieron restaurar las categorías automáticas.');
    } finally {
      setIsSavingStats(false);
    }
  };

  const handleExportWord = async () => {
    if (!report?.content) return;
    try {
      const { exportReportToWord } = await import('@/lib/export-word');
      const d = getReportDateTime(report) || (report.timestamp ? new Date(report.timestamp) : new Date());
      const dateStr = isNaN(d.getTime()) ? '' : ` - ${format(d, 'dd.MM.yyyy')}`;
      const safeTitle = (report.title || 'Novedad').replace(/[\\/:*?"<>|]/g, '').trim();
      await exportReportToWord(report.content, `${safeTitle}${dateStr}`);
      toast.success('Novedad exportada a Word');
    } catch (error) {
      console.error('Error exportando novedad a Word:', error);
      toast.error('No se pudo exportar la novedad a Word.');
    }
  };

  if (!report) return null;

  const photos = report.photos || [];

  const bodyContent = (
    <div className="space-y-4">
      {/* Estadísticas del reporte (solo administradores) */}
      {isAdmin && (
      <div className="rounded-lg border border-border/70 bg-muted/20 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary" />
            <span className="text-xs font-semibold text-foreground">
              Categorías en estadísticas
            </span>
            {hasManualOverride ? (
              <Badge variant="secondary" className="text-[11px] font-medium bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30">
                Editado manualmente
              </Badge>
            ) : (
              <Badge variant="outline" className="text-[11px] font-medium text-muted-foreground">
                Automático
              </Badge>
            )}
          </div>

          {!isEditingStats ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleStartEditStats}
              className="h-7 px-2.5 text-xs font-medium rounded-lg"
            >
              Editar estadísticas
            </Button>
          ) : (
            <div className="flex items-center gap-1.5">
              {hasManualOverride && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isSavingStats}
                  onClick={handleRestoreAutomatic}
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="h-3.5 w-3.5 mr-1" />
                  Restaurar automático
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isSavingStats}
                onClick={() => setIsEditingStats(false)}
                className="h-7 px-2 text-xs"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isSavingStats}
                onClick={handleSaveStats}
                className="h-7 px-3 text-xs font-medium rounded-lg"
              >
                <Save className="h-3.5 w-3.5 mr-1" />
                Guardar
              </Button>
            </div>
          )}
        </div>

        {!isEditingStats ? (
          currentCounts.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {currentCounts.map(({ category, count }) => (
                <Badge
                  key={category}
                  variant="secondary"
                  className="text-xs font-medium py-1 px-2.5 bg-background border border-border/60"
                >
                  {category}
                  {count > 1 && (
                    <span className="ml-1.5 font-mono font-semibold tabular-nums text-primary">×{count}</span>
                  )}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Este reporte no suma categorías en las estadísticas mensuales.
            </p>
          )
        ) : (
          <div className="space-y-3 pt-1">
            <p className="text-xs text-muted-foreground">
              Ajusta únicamente las categorías estadísticas de este reporte. El texto y los datos originales permanecen protegidos.
            </p>

            {/* Categorías seleccionadas */}
            <div className="space-y-1.5">
              {draftCounts.length > 0 ? (
                draftCounts.map(({ category, count }) => (
                  <div
                    key={category}
                    className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-1.5 text-xs"
                  >
                    <span className="font-medium truncate">{category}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => handleAdjustCount(category, -1)}
                        aria-label="Restar"
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="w-6 text-center font-mono font-semibold tabular-nums">{count}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => handleAdjustCount(category, 1)}
                        aria-label="Sumar"
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-muted-foreground hover:text-destructive"
                        onClick={() => handleRemoveCategory(category)}
                        aria-label="Quitar categoría"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground text-center">
                  Sin categorías asignadas (no sumará en Estadísticas).
                </div>
              )}
            </div>

            {/* Buscador para añadir categorías */}
            <div className="space-y-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Buscar categoría por código o nombre (ej: 2.1, traslado, incendio)..."
                  value={categorySearch}
                  onChange={(e) => setCategorySearch(e.target.value)}
                  className="pl-8 h-8 text-xs rounded-lg bg-background"
                />
              </div>

              <div className="max-h-48 overflow-y-auto rounded-lg border bg-background divide-y">
                {filteredSections.length > 0 ? (
                  filteredSections.map((section) => (
                    <div key={section.title} className="p-2 space-y-1">
                      <div className="text-[11px] font-medium text-muted-foreground px-1">
                        {section.title}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                        {section.items.map((item) => {
                          const full = `${item.code} ${item.label}`;
                          return (
                            <button
                              key={full}
                              type="button"
                              onClick={() => handleAddCategory(full)}
                              className="flex items-center justify-between gap-2 text-left px-2 py-1.5 rounded-md text-xs hover:bg-primary/10 hover:text-primary transition-colors"
                            >
                              <span className="truncate">
                                <span className="font-mono font-semibold mr-1.5">{item.code}</span>
                                {item.label}
                              </span>
                              <Plus className="h-3 w-3 shrink-0 opacity-60" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="p-3 text-xs text-muted-foreground text-center">
                    No se encontraron categorías para "{categorySearch}".
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Contenido original formateado (Solo lectura) */}
      <FormattedReportContent
        content={report.content}
        emptyMessage="Sin contenido de texto."
        label="Contenido de la novedad"
        extraMeta={
          <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
            <Lock className="h-3 w-3" />
            Solo lectura
          </span>
        }
      />

      {/* Evidencia fotográfica (si existe) */}
      {photos.length > 0 && (
        <div className="rounded-lg border border-border/70 bg-background p-4 space-y-3">
          <div className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-primary" />
            <span className="text-xs font-semibold text-foreground tabular-nums">
              Evidencia fotográfica ({photos.length})
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
            {photos.map((photo) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => setLightboxUrl(photo.url)}
                className="group relative aspect-square rounded-lg overflow-hidden border bg-muted hover:border-primary/50 transition-colors"
              >
                <ResolvedPhotoImg
                  photoUrl={photo.url}
                  alt={photo.description || photo.name || 'Foto del reporte'}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-200"
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const headerMeta = (
    <div className="flex flex-wrap items-center gap-2 mt-1">
      {archived ? (
        <Badge variant="secondary" className="text-[11px] font-medium gap-1">
          <Lock className="h-3 w-3" />
          Archivado
        </Badge>
      ) : (
        <Badge variant="outline" className="text-[11px] font-medium text-emerald-600 border-emerald-500/30 bg-emerald-500/5">
          Guardia actual
        </Badge>
      )}
      {archiveMeta?.guard_group && (
        <Badge variant="outline" className="text-[11px] font-medium border-primary/25 text-primary bg-primary/5 gap-1">
          <Users className="h-3 w-3" />
          {archiveMeta.guard_group}
        </Badge>
      )}
      {reportDateLabel && (
        <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-muted-foreground">
          <Calendar className="h-3 w-3" />
          {reportDateLabel}
        </span>
      )}
    </div>
  );

  const renderFooterActions = (CloseWrapper: typeof SheetClose | typeof DialogClose) => (
    <>
      <Button
        variant="outline"
        onClick={() => void handleExportWord()}
        className={isMobile ? 'flex-1 h-10 font-medium rounded-lg' : 'h-10 px-5 font-medium rounded-lg'}
      >
        <FileDown className="h-4 w-4 mr-2" />
        Exportar a Word
      </Button>
      <CloseWrapper asChild>
        <Button variant="secondary" className="h-10 px-5 font-medium rounded-lg">
          Cerrar
        </Button>
      </CloseWrapper>
    </>
  );

  return (
    <>
      {isMobile ? (
        <Sheet open={open} onOpenChange={onOpenChange}>
          <SheetContent side="bottom" className="h-[94vh] rounded-t-2xl p-5 flex flex-col gap-0 overflow-hidden">
            <SheetHeader className="pb-3 border-b text-left shrink-0">
              <SheetTitle className="text-lg font-semibold line-clamp-2 pr-6">
                {report.title}
              </SheetTitle>
              <SheetDescription asChild>{headerMeta}</SheetDescription>
            </SheetHeader>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain py-4 pr-1">{bodyContent}</div>

            <SheetFooter className="pt-3 border-t flex flex-row gap-2 shrink-0">
              {renderFooterActions(SheetClose)}
            </SheetFooter>
          </SheetContent>
        </Sheet>
      ) : (
        <Dialog open={open} onOpenChange={onOpenChange}>
          <DialogContent className="max-w-4xl h-[90vh] max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden rounded-xl">
            <DialogHeader className="p-5 pb-4 bg-muted/20 border-b shrink-0">
              <DialogTitle className="text-lg font-semibold pr-8">{report.title}</DialogTitle>
              <DialogDescription asChild>{headerMeta}</DialogDescription>
            </DialogHeader>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5">
              {bodyContent}
            </div>

            <DialogFooter className="p-4 px-5 bg-muted/20 border-t flex items-center justify-end gap-2 shrink-0">
              {renderFooterActions(DialogClose)}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Lightbox simple para ver foto en tamaño completo */}
      {lightboxUrl && (
        <Dialog open={!!lightboxUrl} onOpenChange={(o) => !o && setLightboxUrl(null)}>
          <DialogContent className="max-w-4xl p-2 bg-black/95 border-none">
            <DialogHeader className="sr-only">
              <DialogTitle>Vista ampliada de evidencia fotográfica</DialogTitle>
              <DialogDescription>Imagen adjunta a la novedad archivada</DialogDescription>
            </DialogHeader>
            <div className="relative flex items-center justify-center max-h-[85vh]">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setLightboxUrl(null)}
                aria-label="Cerrar vista ampliada"
                className="absolute top-2 right-2 text-white hover:bg-white/20 z-10"
              >
                <X className="h-5 w-5" />
              </Button>
              <ResolvedPhotoImg
                photoUrl={lightboxUrl}
                alt="Vista ampliada"
                className="max-h-[82vh] max-w-full object-contain rounded-lg"
              />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
