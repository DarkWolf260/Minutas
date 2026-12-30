import { useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { getPeriodDurationHours } from '@/lib/formatters';
import { normalizeString, cn } from '@/lib/utils';

function parsePeriodDates(summary?: string, fallbackIso?: string): {
  start: Date | null;
  end: Date | null;
  durationHours: number | null;
} {
  if (summary) {
    const matches = Array.from(summary.matchAll(/(\d{1,2})\/(\d{1,2})\/(\d{4})/g));
    if (matches.length >= 1) {
      const toDate = (m: RegExpMatchArray) => {
        const d = new Date(parseInt(m[3]!, 10), parseInt(m[2]!, 10) - 1, parseInt(m[1]!, 10));
        return isNaN(d.getTime()) ? null : d;
      };
      const start = toDate(matches[0]!);
      const end = matches.length >= 2 ? toDate(matches[1]!) : null;
      const durationHours = start && end ? getPeriodDurationHours(summary) : null;
      if (start) return { start, end, durationHours };
    }
  }

  if (fallbackIso) {
    const d = new Date(fallbackIso);
    if (!isNaN(d.getTime())) return { start: d, end: null, durationHours: null };
  }
  return { start: null, end: null, durationHours: null };
}

function formatGroupTitle(rawGroup: string): string {
  const clean = rawGroup.trim();
  if (!clean) return 'Cierre de guardia';
  if (/^(grupo|guardia)\b/i.test(clean)) return clean;
  return `Grupo ${clean}`;
}

function capitalizeFirst(text: string): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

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
    <div className="space-y-4 flex-1 flex flex-col md:min-h-0 md:overflow-hidden">
      {/* Barra superior: Selector de sub-vista + buscador rápido */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div className="inline-flex items-center p-1 rounded-lg bg-muted/60 border border-border/50 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setSubTab('guards')}
            className={cn(
              'flex-1 sm:flex-none flex items-center justify-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium transition-colors',
              subTab === 'guards'
                ? 'bg-background text-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <History className="h-3.5 w-3.5" />
            <span>Cierres de guardia</span>
            <span className="px-1.5 py-0.5 rounded-full text-[11px] bg-muted text-muted-foreground font-mono font-medium tabular-nums">
              {reportesGuardadosOrdenados.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('reports')}
            className={cn(
              'flex-1 sm:flex-none flex items-center justify-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium transition-colors',
              subTab === 'reports'
                ? 'bg-background text-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Archive className="h-3.5 w-3.5" />
            <span>Todas las novedades</span>
            <span className="px-1.5 py-0.5 rounded-full text-[11px] bg-muted text-muted-foreground font-mono font-medium tabular-nums">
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
              className="pl-8 h-9 text-xs rounded-lg bg-background"
            />
          </div>
        )}
      </div>

      {/* Sub-vista 1: Cierres de Guardia */}
      {subTab === 'guards' ? (
        <div className="flex-1 md:min-h-0 md:overflow-y-auto overscroll-contain">
          <div className="pr-1 pb-6">
            {guardiasFiltradas.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 animate-in fade-in duration-200">
                {guardiasFiltradas.map((report: any) => {
                  const groupRaw = report.guard_group || report.guardGroup || '';
                  const groupTitle = formatGroupTitle(groupRaw);
                  const linkedCount = linkedCountByGuardId.get(report.id) || 0;
                  const { start, end, durationHours } = parsePeriodDates(report.summary, report.date);

                  const dayNumber = start ? format(start, 'dd') : '--';
                  const monthShort = start ? format(start, 'MMM', { locale: es }).replace('.', '') : '---';
                  const yearLabel = start ? format(start, 'yyyy') : '';

                  const rangeText = start && end
                    ? `${capitalizeFirst(format(start, 'EEE dd MMM', { locale: es }).replace('.', ''))} → ${capitalizeFirst(format(end, 'EEE dd MMM', { locale: es }).replace('.', ''))}`
                    : start
                      ? capitalizeFirst(format(start, "EEEE dd 'de' MMMM", { locale: es }))
                      : report.summary || 'Sin fecha';

                  const closedAtLabel = (() => {
                    const dateVal = report.generated_at || report.generatedAt || report.date;
                    if (!dateVal) return '--:--';
                    const d = new Date(dateVal);
                    return isNaN(d.getTime()) ? '--:--' : `${format(d, 'HH:mm')} HLV`;
                  })();

                  const statsTotal = report.statistics && typeof report.statistics === 'object'
                    ? Object.values(report.statistics as Record<string, unknown>).reduce<number>(
                        (sum, v) => sum + (typeof v === 'number' && Number.isFinite(v) ? v : 0),
                        0
                      )
                    : 0;

                  return (
                    <Card
                      key={report.id}
                      className="group cursor-pointer hover:border-primary/40 hover:shadow-sm transition-colors duration-150 rounded-xl border border-border/80 overflow-hidden bg-card flex flex-col justify-between relative"
                      onClick={() => manejarVerReporteGuardado(report.id)}
                    >
                      <div className="p-4 flex items-start gap-3.5">
                        {/* Calendario compacto */}
                        <div className="w-12 shrink-0 rounded-lg border border-border/80 bg-muted/30 flex flex-col items-center justify-center py-1.5 text-center">
                          <span className="text-[11px] font-medium text-primary leading-none">
                            {capitalizeFirst(monthShort)}
                          </span>
                          <span className="text-xl font-semibold font-mono text-foreground tabular-nums leading-tight mt-0.5">
                            {dayNumber}
                          </span>
                          {yearLabel && (
                            <span className="text-[10px] font-mono text-muted-foreground tabular-nums leading-none">
                              {yearLabel}
                            </span>
                          )}
                        </div>

                        {/* Encabezado: Guardia + duración + rango legible */}
                        <div className="min-w-0 flex-1 pr-7 space-y-1.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                              {groupTitle}
                            </h3>
                            {durationHours && (
                              <Badge
                                variant="secondary"
                                className="h-5 px-1.5 text-[11px] font-mono font-medium tabular-nums rounded-md"
                              >
                                {durationHours}h
                              </Badge>
                            )}
                          </div>

                          <p className="text-xs text-muted-foreground leading-snug line-clamp-2">
                            {rangeText}
                          </p>
                        </div>

                        <Button
                          variant="ghost"
                          size="icon"
                          className="absolute top-2.5 right-2.5 h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                          onClick={(e) => manejarEliminarReporteGuardado(report.id, e)}
                          title="Eliminar cierre de guardia"
                          aria-label="Eliminar cierre de guardia"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>

                      {/* Pie con métricas tabulares y hora de cierre */}
                      <div className="px-4 py-2.5 border-t border-border/60 bg-muted/20 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="inline-flex items-center gap-1 font-medium text-foreground/80 tabular-nums">
                            <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                            <span>
                              {linkedCount} {linkedCount === 1 ? 'novedad' : 'novedades'}
                            </span>
                          </span>
                          {statsTotal > 0 && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <BarChart3 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                              <span>{statsTotal} est.</span>
                            </span>
                          )}
                        </div>

                        <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums shrink-0">
                          <Clock className="h-3 w-3 shrink-0" />
                          {closedAtLabel}
                        </span>
                      </div>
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
        </div>
      ) : (
        /* Sub-vista 2: Todas las Novedades (Historial Completo Respaldado) */
        <div className="flex-1 flex flex-col md:min-h-0 md:overflow-hidden space-y-3">
          {/* Barra de filtros */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Buscar por título, contenido, guardia..."
                value={busquedaNovedades}
                onChange={(e) => setBusquedaNovedades(e.target.value)}
                className="pl-8 h-9 text-xs rounded-lg bg-background"
              />
            </div>

            <Select value={filtroMes} onValueChange={setFiltroMes}>
              <SelectTrigger className="w-[130px] h-9 text-xs rounded-lg">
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
              <SelectTrigger className="w-[105px] h-9 text-xs rounded-lg">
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
              <SelectTrigger className="w-[165px] h-9 text-xs rounded-lg">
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
              <SelectTrigger className="w-[135px] h-9 text-xs rounded-lg">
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

          <div className="flex-1 md:min-h-0 md:overflow-y-auto overscroll-contain">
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
                      className="w-full text-left group rounded-xl border border-border/60 bg-background hover:border-primary/40 hover:bg-muted/20 p-3.5 sm:p-4 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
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
                              Est. editada
                            </Badge>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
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
                            <span className="inline-flex items-center gap-1 text-primary/80 font-mono font-medium tabular-nums">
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
                      : 'Cada novedad registrada y archivada al cerrar guardia quedará disponible aquí para consulta y respaldo histórico.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
