import { useMemo, useState, useEffect } from 'react';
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
import {
  FileText,
  History,
  Save,
  FileDown,
  Calendar,
  Image as ImageIcon,
  BarChart3,
  ListChecks,
  Loader2,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/custom/confirm-dialog';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import type { UseReporteFinalReturn } from '@/hooks/reporte-final';
import type { Report } from '@/lib/types';
import { getReportArchiveMeta, getReportStatisticsOverride } from '@/lib/reports/archive';
import { getReportDateTime } from '@/lib/report-sorter';
import { cn } from '@/lib/utils';
import { FormattedReportContent } from '@/components/report/formatted-report-content';
import { ArchivedReportModal } from './archived-report-modal';

function formatSafeDate(dateValue?: string): string {
  if (!dateValue) return '';
  const parsed = new Date(dateValue);
  if (isNaN(parsed.getTime())) return '';
  return format(parsed, 'dd/MM/yyyy', { locale: es });
}

export interface ReporteModalsProps {
  hook: Pick<
    UseReporteFinalReturn,
    | 'esDialogOpenResultado'
    | 'setEsDialogOpenResultado'
    | 'reporteGenerado'
    | 'setEsDialogOpenConfirmarGuardar'
    | 'esDialogOpenVista'
    | 'setEsDialogOpenVista'
    | 'reporteGuardadoSeleccionado'
    | 'esDialogOpenConfirmarGuardar'
    | 'isFinalizing'
    | 'manejarFinalizarYGuardar'
    | 'esDialogOpenConfirmarEliminar'
    | 'setEsDialogOpenConfirmarEliminar'
    | 'manejarConfirmarEliminacionHistorial'
    | 'manejarExportarWord'
    | 'manejarExportarWordHistorial'
    | 'idNovedadHistorialSeleccionada'
    | 'setIdNovedadHistorialSeleccionada'
    | 'manejarVerNovedadHistorial'
    | 'allReports'
    | 'templates'
    | 'configs'
    | 'configuracionesGlobales'
    | 'addresses'
    | 'updateReportStatisticsOverride'
  >;
  isMobile: boolean;
}

export function ReporteModals({ hook, isMobile }: ReporteModalsProps) {
  const {
    esDialogOpenResultado,
    setEsDialogOpenResultado,
    reporteGenerado,
    setEsDialogOpenConfirmarGuardar,
    esDialogOpenVista,
    setEsDialogOpenVista,
    reporteGuardadoSeleccionado,
    esDialogOpenConfirmarGuardar,
    isFinalizing,
    manejarFinalizarYGuardar,
    esDialogOpenConfirmarEliminar,
    setEsDialogOpenConfirmarEliminar,
    manejarConfirmarEliminacionHistorial,
    manejarExportarWord,
    manejarExportarWordHistorial,
    idNovedadHistorialSeleccionada,
    setIdNovedadHistorialSeleccionada,
    manejarVerNovedadHistorial,
    allReports,
    templates,
    configs,
    configuracionesGlobales,
    addresses,
    updateReportStatisticsOverride,
  } = hook;

  const [guardModalTab, setGuardModalTab] = useState<'summary' | 'reports'>('summary');

  useEffect(() => {
    if (!esDialogOpenVista) {
      setGuardModalTab('summary');
    }
  }, [esDialogOpenVista, reporteGuardadoSeleccionado?.id]);

  // Novedades individuales respaldadas vinculadas al cierre de guardia seleccionado
  const linkedGuardReports = useMemo<Report[]>(() => {
    if (!reporteGuardadoSeleccionado) return [];
    const linkedIdSet = new Set(reporteGuardadoSeleccionado.report_ids || []);

    return allReports
      .filter((r) => {
        const meta = getReportArchiveMeta(r);
        if (meta?.guard_report_id === reporteGuardadoSeleccionado.id) return true;
        if (linkedIdSet.has(r.id)) return true;
        return false;
      })
      .sort((a, b) => {
        const timeA = getReportDateTime(a)?.getTime() || new Date(a.timestamp).getTime() || 0;
        const timeB = getReportDateTime(b)?.getTime() || new Date(b.timestamp).getTime() || 0;
        return timeA - timeB;
      });
  }, [reporteGuardadoSeleccionado, allReports]);

  const selectedArchivedReport = useMemo<Report | null>(() => {
    if (!idNovedadHistorialSeleccionada) return null;
    return allReports.find((r) => r.id === idNovedadHistorialSeleccionada) ?? null;
  }, [allReports, idNovedadHistorialSeleccionada]);

  const guardGroupLabel =
    reporteGuardadoSeleccionado?.guard_group ||
    (reporteGuardadoSeleccionado as any)?.guardGroup ||
    '';

  const savedGuardDateLabel = formatSafeDate(reporteGuardadoSeleccionado?.date);

  const renderGuardModalBody = () => (
    <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
      {linkedGuardReports.length > 0 && (
        <div className="flex items-center p-1 bg-muted/60 rounded-lg border border-border/50 shrink-0">
          <button
            type="button"
            onClick={() => setGuardModalTab('summary')}
            className={cn(
              'flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-md text-xs font-medium transition-colors',
              guardModalTab === 'summary'
                ? 'bg-background text-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Reporte de cierre</span>
          </button>
          <button
            type="button"
            onClick={() => setGuardModalTab('reports')}
            className={cn(
              'flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-md text-xs font-medium transition-colors',
              guardModalTab === 'reports'
                ? 'bg-background text-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <ListChecks className="h-3.5 w-3.5" />
            <span className="tabular-nums">Novedades ({linkedGuardReports.length})</span>
          </button>
        </div>
      )}

      {guardModalTab === 'summary' ? (
        <FormattedReportContent
          content={reporteGuardadoSeleccionado?.content}
          label="Reporte de cierre"
          scrollable
          className="flex-1 min-h-0"
        />
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain border rounded-lg bg-muted/20 p-3 space-y-2">
          {linkedGuardReports.map((rep) => {
            const d = getReportDateTime(rep) || (rep.timestamp ? new Date(rep.timestamp) : null);
            const hasOverride = getReportStatisticsOverride(rep) !== null;
            const photoCount = rep.photos?.length || 0;

            return (
              <button
                key={rep.id}
                type="button"
                onClick={() => manejarVerNovedadHistorial(rep.id)}
                className="w-full text-left group rounded-lg border border-border/70 bg-background hover:border-primary/40 hover:bg-muted/20 p-3 transition-colors flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-xs sm:text-sm text-foreground group-hover:text-primary truncate">
                      {rep.title}
                    </span>
                    {hasOverride && (
                      <Badge
                        variant="outline"
                        className="text-[11px] gap-1 text-amber-700 dark:text-amber-400 border-amber-500/30 bg-amber-500/10"
                      >
                        <BarChart3 className="h-3 w-3" />
                        Est. editada
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    {d && !isNaN(d.getTime()) && (
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Calendar className="h-3 w-3" />
                        {format(d, "dd/MM/yyyy '·' HH:mm", { locale: es })}
                      </span>
                    )}
                    {photoCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-primary/80 font-mono font-medium tabular-nums">
                        <ImageIcon className="h-3 w-3" />
                        {photoCount}
                      </span>
                    )}
                  </div>
                </div>
                <span className="text-xs font-medium text-primary shrink-0">Ver detalle</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  const renderGeneratedActions = (CloseWrapper: typeof SheetClose | typeof DialogClose) => (
    <>
      <Button
        onClick={() => setEsDialogOpenConfirmarGuardar(true)}
        disabled={isFinalizing}
        className={cn(
          'font-medium rounded-lg',
          isMobile ? 'w-full h-10' : 'flex-1 sm:flex-none h-10 px-5'
        )}
      >
        {isFinalizing ? (
          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
        ) : (
          <Save className="h-4 w-4 mr-2" />
        )}
        {isFinalizing ? 'Archivando...' : 'Finalizar y archivar'}
      </Button>
      <Button
        variant="outline"
        onClick={manejarExportarWord}
        disabled={isFinalizing}
        className={cn(
          'font-medium rounded-lg',
          isMobile ? 'w-full h-10' : 'flex-1 sm:flex-none h-10 px-5'
        )}
      >
        <FileDown className="h-4 w-4 mr-2" />
        Exportar a Word
      </Button>
      <CloseWrapper asChild>
        <Button
          type="button"
          variant="secondary"
          disabled={isFinalizing}
          className={cn('font-medium rounded-lg', isMobile ? 'w-full h-10' : 'h-10 px-5')}
        >
          Cerrar
        </Button>
      </CloseWrapper>
    </>
  );

  const renderSavedGuardActions = (CloseWrapper: typeof SheetClose | typeof DialogClose) => (
    <>
      <Button
        variant="outline"
        onClick={manejarExportarWordHistorial}
        className={cn('h-10 font-medium rounded-lg', isMobile ? 'flex-1' : 'px-5')}
      >
        <FileDown className="h-4 w-4 mr-2" />
        Exportar a Word
      </Button>
      <CloseWrapper asChild>
        <Button type="button" variant="secondary" className="h-10 px-5 font-medium rounded-lg">
          Cerrar
        </Button>
      </CloseWrapper>
    </>
  );

  const savedGuardMeta = (
    <span className="flex items-center gap-2 mt-0.5">
      {guardGroupLabel && (
        <Badge variant="outline" className="font-medium border-primary/25 text-primary bg-primary/5">
          Grupo {guardGroupLabel}
        </Badge>
      )}
      {savedGuardDateLabel && (
        <span className="text-xs font-mono tabular-nums text-muted-foreground">
          {savedGuardDateLabel}
        </span>
      )}
    </span>
  );

  return (
    <>
      {isMobile ? (
        <Sheet open={esDialogOpenResultado} onOpenChange={setEsDialogOpenResultado}>
          <SheetContent side="bottom" className="h-[95vh] rounded-t-2xl p-5 flex flex-col gap-0 overflow-hidden">
            <SheetHeader className="pb-3 border-b shrink-0">
              <SheetTitle className="text-lg font-semibold">Reporte de cierre generado</SheetTitle>
              <SheetDescription>Previsualización del reporte consolidado de la guardia</SheetDescription>
            </SheetHeader>

            <FormattedReportContent
              content={reporteGenerado}
              label="Vista previa"
              scrollable
              className="flex-1 min-h-0 my-3"
            />

            <SheetFooter className="pt-3 border-t flex flex-col gap-2 shrink-0">
              {renderGeneratedActions(SheetClose)}
            </SheetFooter>
          </SheetContent>
        </Sheet>
      ) : (
        <Dialog open={esDialogOpenResultado} onOpenChange={setEsDialogOpenResultado}>
          <DialogContent className="max-w-4xl h-[88vh] max-h-[90vh] flex flex-col gap-0 overflow-hidden p-0 border rounded-xl shadow-lg">
            <DialogHeader className="p-5 pb-4 bg-muted/20 border-b shrink-0">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <DialogTitle className="text-lg font-semibold">Reporte de cierre generado</DialogTitle>
                  <DialogDescription>Previsualización del reporte consolidado de la guardia</DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="flex-1 min-h-0 p-5 flex flex-col overflow-hidden">
              <FormattedReportContent
                content={reporteGenerado}
                label="Vista previa"
                scrollable
                className="flex-1 min-h-0"
              />
            </div>

            <DialogFooter className="p-4 px-5 bg-muted/20 border-t flex items-center justify-end gap-2 shrink-0">
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                {renderGeneratedActions(DialogClose)}
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Modal Vista Reporte de Guardia Guardado */}
      {isMobile ? (
        <Sheet open={esDialogOpenVista} onOpenChange={setEsDialogOpenVista}>
          <SheetContent side="bottom" className="h-[95vh] rounded-t-2xl p-5 flex flex-col gap-0 overflow-hidden">
            <SheetHeader className="pb-3 border-b shrink-0 text-left">
              <SheetTitle className="text-lg font-semibold line-clamp-1">
                {reporteGuardadoSeleccionado?.summary}
              </SheetTitle>
              <SheetDescription asChild>{savedGuardMeta}</SheetDescription>
            </SheetHeader>

            <div className="flex-1 min-h-0 py-3 flex flex-col overflow-hidden">
              {renderGuardModalBody()}
            </div>

            <SheetFooter className="pt-3 border-t flex flex-row gap-2 shrink-0">
              {renderSavedGuardActions(SheetClose)}
            </SheetFooter>
          </SheetContent>
        </Sheet>
      ) : (
        <Dialog open={esDialogOpenVista} onOpenChange={setEsDialogOpenVista}>
          <DialogContent className="max-w-4xl h-[88vh] max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden rounded-xl">
            <DialogHeader className="p-5 pb-4 bg-muted/20 border-b shrink-0">
              <div className="flex items-center gap-3 pr-8">
                <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <History className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <DialogTitle className="text-lg font-semibold truncate">
                    {reporteGuardadoSeleccionado?.summary}
                  </DialogTitle>
                  <DialogDescription asChild>{savedGuardMeta}</DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="flex-1 min-h-0 px-5 py-4 flex flex-col overflow-hidden">
              {renderGuardModalBody()}
            </div>

            <DialogFooter className="p-4 px-5 bg-muted/20 border-t flex items-center justify-end gap-2 shrink-0">
              {renderSavedGuardActions(DialogClose)}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Modal Vista Novedad Individual Archivada (Solo lectura + Edición de Estadísticas) */}
      <ArchivedReportModal
        report={selectedArchivedReport}
        open={!!selectedArchivedReport}
        onOpenChange={(open) => {
          if (!open) setIdNovedadHistorialSeleccionada(null);
        }}
        isMobile={isMobile}
        templates={templates}
        configs={configs}
        configuracionesGlobales={configuracionesGlobales}
        addresses={addresses}
        onSaveStatisticsOverride={updateReportStatisticsOverride}
      />

      <ConfirmDialog
        open={esDialogOpenConfirmarGuardar}
        onOpenChange={setEsDialogOpenConfirmarGuardar}
        onConfirm={() => void manejarFinalizarYGuardar()}
        title="¿Finalizar y archivar guardia?"
        message="Al cerrar la guardia, el reporte de cierre y todas las novedades finalizadas quedarán respaldadas en el historial en la nube. La lista activa de novedades quedará limpia para la siguiente guardia."
        confirmText="Sí, finalizar y archivar"
        variant="default"
      />

      <ConfirmDialog
        open={esDialogOpenConfirmarEliminar}
        onOpenChange={setEsDialogOpenConfirmarEliminar}
        onConfirm={() => void manejarConfirmarEliminacionHistorial()}
        title="¿Eliminar cierre de guardia?"
        message="Se eliminará el resumen de cierre de guardia del historial. Las novedades individuales respaldadas y sus estadísticas se conservarán intactas."
        confirmText="Sí, eliminar cierre"
        variant="destructive"
      />
    </>
  );
}
