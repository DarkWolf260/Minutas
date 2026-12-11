import React, { useMemo, useState, useEffect } from 'react';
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
  ClipboardCheck,
  History,
  Save,
  FileDown,
  Calendar,
  Image as ImageIcon,
  BarChart3,
  ListChecks,
} from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ConfirmDialog } from '@/components/ui/custom/confirm-dialog';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import type { UseReporteFinalReturn } from '@/hooks/reporte-final';
import type { Report } from '@/lib/types';
import { getReportArchiveMeta, getReportStatisticsOverride } from '@/lib/reports/archive';
import { getReportDateTime } from '@/lib/report-sorter';
import { cn } from '@/lib/utils';
import { ArchivedReportModal } from './archived-report-modal';

export interface ReporteModalsProps {
  hook: Pick<
    UseReporteFinalReturn,
    | 'esDialogOpenResultado'
    | 'setEsDialogOpenResultado'
    | 'reporteGenerado'
    | 'textoBotonCopiar'
    | 'manejarCopiarAlPortapapeles'
    | 'setEsDialogOpenConfirmarGuardar'
    | 'esDialogOpenVista'
    | 'setEsDialogOpenVista'
    | 'reporteGuardadoSeleccionado'
    | 'manejarCopiarReporte'
    | 'esDialogOpenConfirmarGuardar'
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
    textoBotonCopiar,
    manejarCopiarAlPortapapeles,
    setEsDialogOpenConfirmarGuardar,
    esDialogOpenVista,
    setEsDialogOpenVista,
    reporteGuardadoSeleccionado,
    manejarCopiarReporte,
    esDialogOpenConfirmarGuardar,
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

  const renderGuardModalBody = (scrollHeightClass: string) => (
    <>
      {linkedGuardReports.length > 0 && (
        <div className="flex items-center p-1 bg-muted/60 rounded-xl border border-border/50 mt-2 shrink-0">
          <button
            type="button"
            onClick={() => setGuardModalTab('summary')}
            className={cn(
              'flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all',
              guardModalTab === 'summary'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Reporte de Cierre</span>
          </button>
          <button
            type="button"
            onClick={() => setGuardModalTab('reports')}
            className={cn(
              'flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all',
              guardModalTab === 'reports'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <ListChecks className="h-3.5 w-3.5" />
            <span>Novedades ({linkedGuardReports.length})</span>
          </button>
        </div>
      )}

      {guardModalTab === 'summary' ? (
        <div className="flex-1 min-h-0 mt-2 border rounded-md bg-muted/50 overflow-hidden">
          <ScrollArea className={`${scrollHeightClass} w-full`} type="always">
            <pre className="p-6 font-mono text-xs leading-relaxed whitespace-pre-wrap select-text break-words">
              {reporteGuardadoSeleccionado?.content}
            </pre>
          </ScrollArea>
        </div>
      ) : (
        <div className="flex-1 min-h-0 mt-2 border rounded-md bg-muted/20 overflow-hidden">
          <ScrollArea className={`${scrollHeightClass} w-full`} type="always">
            <div className="p-3 space-y-2">
              {linkedGuardReports.map((rep) => {
                const d = getReportDateTime(rep) || (rep.timestamp ? new Date(rep.timestamp) : null);
                const hasOverride = getReportStatisticsOverride(rep) !== null;
                const photoCount = rep.photos?.length || 0;

                return (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => manejarVerNovedadHistorial(rep.id)}
                    className="w-full text-left group rounded-xl border border-border/60 bg-background hover:border-primary/40 hover:bg-muted/20 p-3 transition-all flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-xs sm:text-sm text-foreground group-hover:text-primary truncate">
                          {rep.title}
                        </span>
                        {hasOverride && (
                          <Badge
                            variant="outline"
                            className="text-[10px] gap-1 text-amber-700 dark:text-amber-400 border-amber-500/30 bg-amber-500/10"
                          >
                            <BarChart3 className="h-3 w-3" />
                            Est. corregida
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                        {d && !isNaN(d.getTime()) && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {format(d, "dd/MM/yyyy '·' HH:mm", { locale: es })}
                          </span>
                        )}
                        {photoCount > 0 && (
                          <span className="inline-flex items-center gap-1 text-primary/80 font-medium">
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
          </ScrollArea>
        </div>
      )}
    </>
  );

  return (
    <>
      {isMobile ? (
        <Sheet open={esDialogOpenResultado} onOpenChange={setEsDialogOpenResultado}>
          <SheetContent side="bottom" className="h-[95vh] rounded-t-[2.5rem] p-6 flex flex-col">
            <SheetHeader className="pb-4 border-b">
              <SheetTitle className="text-xl font-bold">Reporte de Cierre Generado</SheetTitle>
              <SheetDescription>Previsualización del reporte consolidado de la guardia</SheetDescription>
            </SheetHeader>

            <div className="flex-1 min-h-0 mt-2 border rounded-md bg-muted/50 overflow-hidden">
              <ScrollArea className="h-[60vh] w-full" type="always">
                <pre className="p-6 font-mono text-xs leading-relaxed whitespace-pre-wrap select-text break-words">
                  {reporteGenerado}
                </pre>
              </ScrollArea>
            </div>

            <SheetFooter className="pt-4 border-t flex flex-col gap-3">
              <Button
                variant="outline"
                onClick={manejarCopiarAlPortapapeles}
                className="w-full h-12 font-bold rounded-xl border-2"
              >
                <ClipboardCheck className="h-4 w-4 mr-2" />
                {textoBotonCopiar}
              </Button>
              <Button
                onClick={() => setEsDialogOpenConfirmarGuardar(true)}
                className="w-full h-12 font-bold shadow-2xs rounded-xl"
              >
                <Save className="h-4 w-4 mr-2" />
                Finalizar y Archivar
              </Button>
              <Button
                variant="outline"
                onClick={manejarExportarWord}
                className="w-full h-12 font-bold rounded-xl border-2"
              >
                <FileDown className="h-4 w-4 mr-2" />
                Exportar a Word
              </Button>
              <SheetClose asChild>
                <Button type="button" variant="secondary" className="w-full h-11 font-bold">
                  Cerrar
                </Button>
              </SheetClose>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      ) : (
        <Dialog open={esDialogOpenResultado} onOpenChange={setEsDialogOpenResultado}>
          <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col overflow-hidden p-0 border rounded-xl shadow-lg">
            <DialogHeader className="p-6 pb-4 bg-muted/30 border-b">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-primary text-primary-foreground shadow-2xs">
                    <FileText className="h-6 w-6" />
                  </div>
                  <div>
                    <DialogTitle className="text-2xl font-bold">Reporte de Cierre Generado</DialogTitle>
                    <DialogDescription>Previsualización del reporte consolidado de la guardia</DialogDescription>
                  </div>
                </div>
              </div>
            </DialogHeader>

            <div className="flex-1 min-h-0 mt-2 border rounded-md bg-muted/50 overflow-hidden">
              <ScrollArea className="h-[50vh] w-full" type="always">
                <pre className="p-6 font-mono text-sm leading-relaxed whitespace-pre-wrap select-text break-words">
                  {reporteGenerado}
                </pre>
              </ScrollArea>
            </div>

            <DialogFooter className="p-6 bg-muted/30 border-t flex items-center justify-end gap-3">
              <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto justify-end">
                <Button
                  onClick={() => setEsDialogOpenConfirmarGuardar(true)}
                  className="flex-1 sm:flex-none h-11 px-6 font-bold shadow-2xs rounded-xl"
                >
                  <Save className="h-4 w-4 mr-2" />
                  Finalizar y Archivar
                </Button>
                <Button
                  variant="outline"
                  onClick={manejarExportarWord}
                  className="flex-1 sm:flex-none h-11 px-6 font-bold border-2 rounded-xl"
                >
                  <FileDown className="h-4 w-4 mr-2" />
                  Exportar a Word
                </Button>
                <Button
                  variant="outline"
                  onClick={manejarCopiarAlPortapapeles}
                  className="flex-1 sm:flex-none h-11 px-6 font-bold border-2 rounded-xl"
                >
                  <ClipboardCheck className="h-4 w-4 mr-2" />
                  {textoBotonCopiar}
                </Button>
                <DialogClose asChild>
                  <Button type="button" variant="secondary" className="h-11 px-6 font-bold rounded-xl">
                    Cerrar
                  </Button>
                </DialogClose>
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Modal Vista Reporte de Guardia Guardado */}
      {isMobile ? (
        <Sheet open={esDialogOpenVista} onOpenChange={setEsDialogOpenVista}>
          <SheetContent side="bottom" className="h-[95vh] rounded-t-[2.5rem] p-6 flex flex-col">
            <SheetHeader className="pb-4 border-b">
              <SheetTitle className="text-xl font-bold line-clamp-1">{reporteGuardadoSeleccionado?.summary}</SheetTitle>
              <SheetDescription className="flex items-center gap-2">
                {guardGroupLabel && (
                  <Badge variant="outline" className="font-bold">Grupo {guardGroupLabel}</Badge>
                )}
                <span className="text-[10px] uppercase font-bold text-muted-foreground">
                  {reporteGuardadoSeleccionado && format(new Date(reporteGuardadoSeleccionado.date), 'dd/MM/yyyy', { locale: es })}
                </span>
              </SheetDescription>
            </SheetHeader>

            {renderGuardModalBody('h-[55vh]')}

            <SheetFooter className="pt-4 border-t flex flex-col gap-3">
              <Button
                onClick={manejarCopiarReporte}
                className="w-full h-12 font-bold rounded-xl"
              >
                <ClipboardCheck className="h-4 w-4 mr-2" />
                {textoBotonCopiar}
              </Button>
              <Button
                variant="outline"
                onClick={manejarExportarWordHistorial}
                className="w-full h-12 font-bold rounded-xl border-2"
              >
                <FileDown className="h-4 w-4 mr-2" />
                Exportar a Word
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      ) : (
        <Dialog open={esDialogOpenVista} onOpenChange={setEsDialogOpenVista}>
          <DialogContent className="max-w-4xl h-[85vh] flex flex-col p-8 rounded-[2rem]">
            <DialogHeader className="pb-4 border-b">
              <div className="flex items-center justify-between pr-8">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-primary/10 text-primary">
                    <History className="h-6 w-6" />
                  </div>
                  <div>
                    <DialogTitle className="text-xl font-bold">{reporteGuardadoSeleccionado?.summary}</DialogTitle>
                    <DialogDescription className="flex items-center gap-3 mt-0.5">
                      {guardGroupLabel && (
                        <Badge variant="outline" className="font-bold border-primary/20 text-primary bg-primary/5">
                          Grupo {guardGroupLabel}
                        </Badge>
                      )}
                      <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                        {reporteGuardadoSeleccionado && format(new Date(reporteGuardadoSeleccionado.date), 'dd/MM/yyyy', { locale: es })}
                      </span>
                    </DialogDescription>
                  </div>
                </div>
              </div>
            </DialogHeader>

            {renderGuardModalBody('h-[55vh]')}

            <DialogFooter className="pt-4 border-t flex items-center gap-3">
              <Button
                onClick={manejarCopiarReporte}
                className="h-11 px-8 font-bold rounded-xl shadow-2xs"
              >
                <ClipboardCheck className="h-4 w-4 mr-2" />
                {textoBotonCopiar}
              </Button>
              <Button
                variant="outline"
                onClick={manejarExportarWordHistorial}
                className="h-11 px-8 font-bold border-2 rounded-xl"
              >
                <FileDown className="h-4 w-4 mr-2" />
                Exportar a Word
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Modal Vista Novedad Individual Archivada (Solo lectura + Corrección de Estadísticas) */}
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
        onConfirm={manejarFinalizarYGuardar}
        title="¿Finalizar y Archivar Guardia?"
        message="Al cerrar la guardia, el reporte de cierre y todas las novedades finalizadas quedarán respaldadas en el historial en la nube. La lista activa de novedades quedará limpia para la siguiente guardia."
        confirmText="Sí, finalizar y archivar"
        variant="default"
      />

      <ConfirmDialog
        open={esDialogOpenConfirmarEliminar}
        onOpenChange={setEsDialogOpenConfirmarEliminar}
        onConfirm={manejarConfirmarEliminacionHistorial}
        title="¿Eliminar Cierre de Guardia?"
        message="Se eliminará el resumen de cierre de guardia del historial. Las novedades individuales respaldadas y sus estadísticas se conservarán intactas."
        confirmText="Sí, eliminar cierre"
        variant="destructive"
      />
    </>
  );
}
