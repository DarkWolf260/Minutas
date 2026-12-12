import React, { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Trash2,
  Users,
  Calendar,
  Clock,
  History,
  FileText,
  Search,
  Image as ImageIcon,
  BarChart3,
  Archive,
  X,
} from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import type { UseReporteFinalReturn } from '@/hooks/reporte-final';
import type { GuardReport, Report } from '@/lib/types';
import {
  getReportArchiveMeta,
  getReportStatisticsOverride,
  isReportArchived,
} from '@/lib/reports/archive';
import { getReportTemplateSnapshot } from '@/lib/reports/template-snapshot';
import { getReportDateTime } from '@/lib/report-sorter';
import { normalizeString, cn } from '@/lib/utils';

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

export interface ReporteHistorialProps {
  hook: Pick<
    UseReporteFinalReturn,
    | 'estaCargado'
    | 'reportesGuardadosOrdenados'
    | 'manejarVerReporteGuardado'
    | 'manejarEliminarReporteGuardado'
    | 'manejarVerNovedadHistorial'
    | 'allReports'
    | 'templates'
  >;
}

function getEffectiveDate(report: Report): Date {
  const logical = getReportDateTime(report);
  if (logical && !isNaN(logical.getTime())) return logical;
  const fallback = report.timestamp ? new Date(report.timestamp) : new Date(0);
  return isNaN(fallback.getTime()) ? new Date(0) : fallback;
}

export function ReporteHistorial({ hook }: ReporteHistorialProps) {
  const {
    estaCargado,
    reportesGuardadosOrdenados,
    manejarVerReporteGuardado,
    manejarEliminarReporteGuardado,
    manejarVerNovedadHistorial,
    allReports,
    templates,
  } = hook;

  const [subTab, setSubTab] = useState<'guards' | 'reports'>('guards');
  const [busquedaGuardias, setBusquedaGuardias] = useState('');

  // Filtros de "Todas las Novedades"
  const [busquedaNovedades, setBusquedaNovedades] = useState('');
  const [filtroMes, setFiltroMes] = useState<string>('all');
  const [filtroAnio, setFiltroAnio] = useState<string>('all');
  const [filtroPlantilla, setFiltroPlantilla] = useState<string>('all');
  const [filtroEstadoArchivo, setFiltroEstadoArchivo] = useState<'all' | 'archived' | 'active'>('all');

  // Mapa rápido de guard_report_id -> cantidad de novedades respaldadas
  const linkedCountByGuardId = useMemo(() => {
    const counts = new Map<string, number>();
    const byId = new Set(allReports.map((r) => r.id));

    allReports.forEach((r) => {
      const meta = getReportArchiveMeta(r);
      if (meta?.guard_report_id) {
        counts.set(meta.guard_report_id, (counts.get(meta.guard_report_id) || 0) + 1);
      }
    });

    reportesGuardadosOrdenados.forEach((gr: GuardReport) => {
      if (!counts.has(gr.id) && Array.isArray(gr.report_ids) && gr.report_ids.length > 0) {
        const matched = gr.report_ids.filter((id) => byId.has(id)).length;
        if (matched > 0) counts.set(gr.id, matched);
      }
    });

    return counts;
  }, [allReports, reportesGuardadosOrdenados]);

  const guardiasFiltradas = useMemo(() => {
    const q = normalizeString(busquedaGuardias);
    if (!q) return reportesGuardadosOrdenados;
    return reportesGuardadosOrdenados.filter((gr: any) => {
      const group = gr.guard_group || gr.guardGroup || '';
      return (
        normalizeString(gr.summary || '').includes(q) ||
        normalizeString(group).includes(q) ||
        normalizeString(gr.content || '').includes(q)
      );
    });
  }, [reportesGuardadosOrdenados, busquedaGuardias]);

  const aniosDisponibles = useMemo(() => {
    const years = new Set<number>();
    allReports.forEach((r) => {
      const d = getEffectiveDate(r);
      if (d.getTime() > 0) years.add(d.getFullYear());
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [allReports]);

  const templateMap = useMemo(() => {
    const map = new Map<string, string>();
    templates.forEach((t) => map.set(t.id, t.name));
    return map;
  }, [templates]);

  const plantillasEnReportes = useMemo(() => {
    const map = new Map<string, string>();
    allReports.forEach((r) => {
      if (!r.template_id) return;
      if (!map.has(r.template_id)) {
        const name =
          templateMap.get(r.template_id) ||
          getReportTemplateSnapshot(r)?.name ||
          'Plantilla respaldada';
        map.set(r.template_id, name);
      }
    });
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [allReports, templateMap]);

  const novedadesFiltradas = useMemo(() => {
    const q = normalizeString(busquedaNovedades);

    return [...allReports]
      .filter((report) => {
        const archived = isReportArchived(report);
        if (filtroEstadoArchivo === 'archived' && !archived) return false;
        if (filtroEstadoArchivo === 'active' && archived) return false;

        if (filtroPlantilla !== 'all' && report.template_id !== filtroPlantilla) return false;

        const d = getEffectiveDate(report);
        if (filtroAnio !== 'all' && String(d.getFullYear()) !== filtroAnio) return false;
        if (filtroMes !== 'all' && String(d.getMonth()) !== filtroMes) return false;

        if (q) {
          const meta = getReportArchiveMeta(report);
          const tplName = templateMap.get(report.template_id) || '';
          const haystack = `${report.title || ''} ${report.content || ''} ${tplName} ${meta?.guard_group || ''} ${meta?.guard_period || ''}`;
          if (!normalizeString(haystack).includes(q)) return false;
        }

        return true;
      })
      .sort((a, b) => getEffectiveDate(b).getTime() - getEffectiveDate(a).getTime());
  }, [
    allReports,
    busquedaNovedades,
    filtroMes,
    filtroAnio,
    filtroPlantilla,
    filtroEstadoArchivo,
    templateMap,
  ]);

  const hayFiltrosNovedades =
    busquedaNovedades.trim() !== '' ||
    filtroMes !== 'all' ||
    filtroAnio !== 'all' ||
    filtroPlantilla !== 'all' ||
    filtroEstadoArchivo !== 'all';

  const limpiarFiltrosNovedades = () => {
    setBusquedaNovedades('');
    setFiltroMes('all');
    setFiltroAnio('all');
    setFiltroPlantilla('all');
    setFiltroEstadoArchivo('all');
  };

  if (!estaCargado) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        <Skeleton className="h-[180px] w-full rounded-2xl" />
        <Skeleton className="h-[180px] w-full rounded-2xl" />
        <Skeleton className="h-[180px] w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-4 flex-1 flex flex-col md:min-h-0">
      {/* Barra superior: Selector de sub-vista + buscador rápido */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div className="inline-flex items-center p-1 rounded-xl bg-muted/60 border border-border/50 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setSubTab('guards')}
            className={cn(
              'flex-1 sm:flex-none flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all',
              subTab === 'guards'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <History className="h-3.5 w-3.5" />
            <span>Cierres de Guardia</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-muted text-muted-foreground font-bold tabular-nums">
              {reportesGuardadosOrdenados.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('reports')}
            className={cn(
              'flex-1 sm:flex-none flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all',
              subTab === 'reports'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Archive className="h-3.5 w-3.5" />
            <span>Todas las Novedades</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-muted text-muted-foreground font-bold tabular-nums">
              {allReports.length}
            </span>
          </button>
        </div>

        {subTab === 'guards' && reportesGuardadosOrdenados.length > 0 && (
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Buscar cierre de guardia..."
              value={busquedaGuardias}
              onChange={(e) => setBusquedaGuardias(e.target.value)}
              className="pl-8 h-9 text-xs rounded-[8px] bg-background"
            />
          </div>
        )}
      </div>

      {/* Sub-vista 1: Cierres de Guardia */}
      {subTab === 'guards' ? (
        <ScrollArea className="flex-1 md:min-h-0" type="always">
          <div className="pr-1 pb-6">
            {guardiasFiltradas.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 animate-in fade-in slide-in-from-bottom-4 duration-300">
                {guardiasFiltradas.map((report: any) => {
                  const groupLabel = report.guard_group || report.guardGroup || '';
                  const linkedCount = linkedCountByGuardId.get(report.id) || 0;

                  return (
                    <Card
                      key={report.id}
                      className="group cursor-pointer hover:border-primary/40 hover:shadow-lg transition-all duration-200 rounded-2xl border border-muted/60 overflow-hidden bg-background relative"
                      onClick={() => manejarVerReporteGuardado(report.id)}
                    >
                      <div className="absolute top-0 right-0 p-2 z-10">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 opacity-0 group-hover:opacity-100 transition-all duration-200"
                          onClick={(e) => manejarEliminarReporteGuardado(report.id, e)}
                          title="Eliminar cierre de guardia"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                      <CardHeader className="pb-3 bg-muted/20">
                        <div className="flex items-center gap-2 mb-2">
                          <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
                            <Calendar className="h-4 w-4" />
                          </div>
                          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                            {format(new Date(report.date), 'dd MMM yyyy', { locale: es })}
                          </span>
                        </div>
                        <CardTitle className="text-base line-clamp-2 min-h-[3rem] group-hover:text-primary transition-colors">
                          {report.summary}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="pt-3.5 border-t bg-background space-y-2">
                        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                          <div className="flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5" />
                            <span>{groupLabel ? `Grupo ${groupLabel}` : 'Guardia'}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5" />
                            <span>
                              {(() => {
                                const dateVal = report.generated_at || report.generatedAt || report.date;
                                if (!dateVal) return '--:--';
                                const d = new Date(dateVal);
                                return isNaN(d.getTime()) ? '--:--' : format(d, 'HH:mm');
                              })()}
                            </span>
                          </div>
                        </div>
                        {linkedCount > 0 && (
                          <div className="pt-1 flex items-center gap-1.5 text-[11px] font-semibold text-primary">
                            <FileText className="h-3.5 w-3.5" />
                            <span>
                              {linkedCount} {linkedCount === 1 ? 'novedad respaldada' : 'novedades respaldadas'}
                            </span>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <div className="empty-state-container border rounded-xl bg-card max-w-2xl mx-auto">
                <div className="empty-state-icon-box">
                  <History className="h-7 w-7 text-primary" />
                </div>
                <h3 className="empty-state-title text-base sm:text-lg">
                  {busquedaGuardias ? 'Sin coincidencias' : 'No hay reportes archivados'}
                </h3>
                <p className="empty-state-desc max-w-sm mt-1">
                  {busquedaGuardias
                    ? 'No se encontraron cierres de guardia con esa búsqueda.'
                    : 'Los reportes finales que generes y guardes aparecerán en esta sección cronológicamente.'}
                </p>
              </div>
            )}
          </div>
        </ScrollArea>
      ) : (
        /* Sub-vista 2: Todas las Novedades (Historial Completo Respaldado) */
        <div className="flex-1 flex flex-col md:min-h-0 space-y-3">
          {/* Barra de filtros */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Buscar por título, contenido, guardia..."
                value={busquedaNovedades}
                onChange={(e) => setBusquedaNovedades(e.target.value)}
                className="pl-8 h-9 text-xs rounded-[8px] bg-background"
              />
            </div>

            <Select value={filtroMes} onValueChange={setFiltroMes}>
              <SelectTrigger className="w-[130px] h-9 text-xs rounded-[8px]">
                <SelectValue placeholder="Mes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los meses</SelectItem>
                {MESES.map((m, idx) => (
                  <SelectItem key={idx} value={String(idx)}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={filtroAnio} onValueChange={setFiltroAnio}>
              <SelectTrigger className="w-[105px] h-9 text-xs rounded-[8px]">
                <SelectValue placeholder="Año" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                {aniosDisponibles.map((y) => (
                  <SelectItem key={y} value={String(y)}>
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={filtroPlantilla} onValueChange={setFiltroPlantilla}>
              <SelectTrigger className="w-[165px] h-9 text-xs rounded-[8px]">
                <SelectValue placeholder="Plantilla" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las plantillas</SelectItem>
                {plantillasEnReportes.map((tpl) => (
                  <SelectItem key={tpl.id} value={tpl.id}>
                    {tpl.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filtroEstadoArchivo}
              onValueChange={(v) => setFiltroEstadoArchivo(v as 'all' | 'archived' | 'active')}
            >
              <SelectTrigger className="w-[135px] h-9 text-xs rounded-[8px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                <SelectItem value="archived">Archivadas</SelectItem>
                <SelectItem value="active">Guardia actual</SelectItem>
              </SelectContent>
            </Select>

            {hayFiltrosNovedades && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={limpiarFiltrosNovedades}
                className="h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5 mr-1" />
                Limpiar
              </Button>
            )}
          </div>

          <ScrollArea className="flex-1 md:min-h-0" type="always">
            <div className="pr-1 pb-6 space-y-2">
              {novedadesFiltradas.length > 0 ? (
                novedadesFiltradas.map((report) => {
                  const date = getEffectiveDate(report);
                  const archived = isReportArchived(report);
                  const archiveMeta = getReportArchiveMeta(report);
                  const hasStatsOverride = getReportStatisticsOverride(report) !== null;
                  const photoCount = report.photos?.length || 0;
                  const templateName =
                    templateMap.get(report.template_id) || getReportTemplateSnapshot(report)?.name;

                  return (
                    <button
                      key={report.id}
                      type="button"
                      onClick={() => manejarVerNovedadHistorial(report.id)}
                      className="w-full text-left group rounded-xl border border-border/60 bg-background hover:border-primary/40 hover:bg-muted/20 p-3.5 sm:p-4 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors truncate">
                            {report.title || templateName || 'Novedad sin título'}
                          </span>
                          {archived ? (
                            <Badge variant="secondary" className="text-[10px] font-semibold">
                              Archivada
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="text-[10px] font-semibold text-emerald-600 border-emerald-500/30 bg-emerald-500/5"
                            >
                              Guardia actual
                            </Badge>
                          )}
                          {report.status === 'En proceso' && (
                            <Badge
                              variant="outline"
                              className="text-[10px] font-semibold text-amber-600 border-amber-500/30 bg-amber-500/5"
                            >
                              En proceso
                            </Badge>
                          )}
                          {hasStatsOverride && (
                            <Badge
                              variant="outline"
                              className="text-[10px] font-semibold gap-1 text-amber-700 dark:text-amber-400 border-amber-500/30 bg-amber-500/10"
                            >
                              <BarChart3 className="h-3 w-3" />
                              Est. corregida
                            </Badge>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {date.getTime() > 0
                              ? format(date, "dd/MM/yyyy '·' HH:mm", { locale: es })
                              : 'Sin fecha'}
                          </span>
                          {archiveMeta?.guard_group && (
                            <span className="inline-flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              {archiveMeta.guard_group}
                            </span>
                          )}
                          {templateName && templateName !== report.title && (
                            <span className="truncate max-w-[200px]">{templateName}</span>
                          )}
                          {photoCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-primary/80 font-medium">
                              <ImageIcon className="h-3 w-3" />
                              {photoCount}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 text-xs font-medium text-primary opacity-80 group-hover:opacity-100">
                        <span>Ver respaldo</span>
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="empty-state-container border rounded-xl bg-card max-w-2xl mx-auto">
                  <div className="empty-state-icon-box">
                    <Archive className="h-7 w-7 text-primary" />
                  </div>
                  <h3 className="empty-state-title text-base sm:text-lg">
                    {hayFiltrosNovedades
                      ? 'Sin novedades que coincidan'
                      : 'No hay novedades respaldadas aún'}
                  </h3>
                  <p className="empty-state-desc max-w-sm mt-1">
                    {hayFiltrosNovedades
                      ? 'Prueba cambiando el mes, año, plantilla o término de búsqueda.'
                      : 'Cada novedad registrada y archivada al cerrar guardia quedará disponible aquí para consulta y corrección estadística.'}
                  </p>
                </div>
              )}
            </div>
          </ScrollArea>
        </div>
      )}
    </div>
  );
}
