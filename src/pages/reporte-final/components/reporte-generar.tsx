import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { DatePicker } from '@/components/ui/custom/date-picker';
import { TimeHlvInput } from '@/components/ui/custom/time-hlv-input';
import {
  Plus,
  Trash2,
  TrendingUp,
  History,
  RefreshCw,
  Pencil,
  Save,
  X,
  Eye,
  FileEdit,
  BarChart3,
} from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { NovedadManual } from '@/hooks/reporte-final/use-manual-novedades';
import { ConfirmDialog } from '@/components/ui/custom/confirm-dialog';
import type { UseReporteFinalReturn } from '@/hooks/reporte-final';

function formatShortDate(isoDate?: string): string {
  if (!isoDate) return '--/--';
  const parsed = new Date(isoDate);
  if (isNaN(parsed.getTime())) return '--/--';
  return format(parsed, 'dd/MM', { locale: es });
}

export interface ReporteGenerarProps {
  hook: Pick<
    UseReporteFinalReturn,
    | 'estaCargado'
    | 'estadisticasLocal'
    | 'manejarCambiarEstadisticas'
    | 'manejarCalcularEstadisticas'
    | 'periodoStats'
    | 'novedadesManualesOrdenadas'
    | 'idEditandoManual'
    | 'nuevaNovedadFecha'
    | 'setNuevaNovedadFecha'
    | 'nuevaNovedadHora'
    | 'setNuevaNovedadHora'
    | 'nuevaNovedadTexto'
    | 'setNuevaNovedadTexto'
    | 'manejarAgregarNovedadManual'
    | 'manejarEditarNovedadManual'
    | 'manejarCancelarEdicion'
    | 'manejarEliminarNovedadManual'
  >;
}

export function ReporteGenerar({ hook }: ReporteGenerarProps) {
  const [esDialogOpenEliminar, setEsDialogOpenEliminar] = useState(false);
  const [idParaEliminar, setIdParaEliminar] = useState<string | null>(null);
  const [vistaStats, setVistaStats] = useState<'visual' | 'texto'>('visual');
  const [mostrarFormularioManual, setMostrarFormularioManual] = useState(false);

  const {
    estaCargado,
    estadisticasLocal,
    manejarCambiarEstadisticas,
    manejarCalcularEstadisticas,
    periodoStats,
    novedadesManualesOrdenadas,
    idEditandoManual,
    nuevaNovedadFecha,
    setNuevaNovedadFecha,
    nuevaNovedadHora,
    setNuevaNovedadHora,
    nuevaNovedadTexto,
    setNuevaNovedadTexto,
    manejarAgregarNovedadManual,
    manejarEditarNovedadManual,
    manejarCancelarEdicion,
    manejarEliminarNovedadManual,
  } = hook;

  const formularioAbierto = mostrarFormularioManual || Boolean(idEditandoManual);
  const puedeGuardarManual =
    nuevaNovedadHora.trim().length > 0 && nuevaNovedadTexto.trim().length > 0;

  const totalStatsCount = useMemo(() => {
    if (!periodoStats) return 0;
    return Array.from(periodoStats.totalStats.values()).reduce((sum, n) => sum + n, 0);
  }, [periodoStats]);

  const getDayCount = (statsMap: Map<string, number>) => {
    return Array.from(statsMap.values()).reduce((sum, n) => sum + n, 0);
  };

  const handleSubmitManual = async () => {
    const saved = await manejarAgregarNovedadManual();
    if (saved) {
      setMostrarFormularioManual(false);
    }
  };

  const handleCloseFormulario = () => {
    manejarCancelarEdicion();
    setMostrarFormularioManual(false);
  };

  const datePickerValue = !isNaN(nuevaNovedadFecha.getTime())
    ? format(nuevaNovedadFecha, 'yyyy-MM-dd')
    : format(new Date(), 'yyyy-MM-dd');

  if (!estaCargado) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1">
        <Skeleton className="h-[420px] w-full rounded-xl" />
        <Skeleton className="h-[420px] w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6 flex-1 flex flex-col md:min-h-0">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1 md:min-h-0">
        {/* Estadísticas Card */}
        <Card className="flex flex-col border-border/80 shadow-xs md:min-h-0">
          <CardHeader className="pb-3 border-b bg-muted/20">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <TrendingUp className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-base font-semibold">Estadísticas</CardTitle>
                    {periodoStats && (
                      <Badge variant="secondary" className="text-[11px] font-mono tabular-nums px-2 py-0">
                        {periodoStats.durationHours || (periodoStats.isMultiDay ? 48 : 24)}h
                      </Badge>
                    )}
                  </div>
                  <CardDescription className="text-xs">
                    Resumen numérico y desglose de operatividad
                  </CardDescription>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center p-0.5 bg-muted rounded-lg border border-border/60">
                  <button
                    type="button"
                    onClick={() => setVistaStats('visual')}
                    className={cn(
                      'px-2.5 py-1 text-xs font-medium rounded-md transition-colors flex items-center gap-1 cursor-pointer',
                      vistaStats === 'visual'
                        ? 'bg-background text-foreground shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Resumen
                  </button>
                  <button
                    type="button"
                    onClick={() => setVistaStats('texto')}
                    className={cn(
                      'px-2.5 py-1 text-xs font-medium rounded-md transition-colors flex items-center gap-1 cursor-pointer',
                      vistaStats === 'texto'
                        ? 'bg-background text-foreground shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <FileEdit className="h-3.5 w-3.5" />
                    Texto
                  </button>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={manejarCalcularEstadisticas}
                  title="Calcular y sincronizar estadísticas para el reporte"
                  className="h-8 text-xs font-medium gap-1.5 rounded-lg"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Actualizar
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="pt-4 flex-1 flex flex-col gap-3.5 md:min-h-0">
            {/* KPI Cards Breakdown */}
            {periodoStats && periodoStats.isMultiDay ? (
              <div className="grid grid-cols-3 gap-2.5">
                {periodoStats.days.map((dayGroup, idx) => {
                  const count = getDayCount(dayGroup.stats);
                  const isDay1 = idx === 0;
                  const isCierre = idx === periodoStats.days.length - 1;

                  return (
                    <div
                      key={dayGroup.dayNumber}
                      className="p-2.5 rounded-lg border border-border/70 bg-muted/25 flex flex-col justify-between"
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="text-xs font-medium text-foreground truncate">
                          {dayGroup.label || dayGroup.dateStr}
                        </span>
                        <span className="text-[11px] text-muted-foreground font-mono tabular-nums truncate">
                          {isDay1 ? 'Inicio - 23:59' : isCierre ? '00:00 - Entrega' : '00:00 - 23:59'}
                        </span>
                      </div>
                      <div className="mt-2 flex items-baseline gap-1">
                        <span className="text-xl font-semibold font-mono tabular-nums tracking-tight text-foreground">
                          {count}
                        </span>
                        <span className="text-[11px] text-muted-foreground">nov.</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-3 bg-muted/25 rounded-lg border border-border/70 flex items-center justify-between">
                <div>
                  <span className="text-xs font-medium text-foreground">Guardia ordinaria (24 horas)</span>
                  <p className="text-xs text-muted-foreground">Estadísticas consolidadas del período activo</p>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-semibold font-mono tabular-nums text-foreground">
                    {totalStatsCount}
                  </span>
                  <span className="text-xs text-muted-foreground">novedades</span>
                </div>
              </div>
            )}

            {/* Total Indicator Strip */}
            <div className="flex items-center justify-between px-3 py-2 bg-muted/35 rounded-lg text-xs border border-border/50">
              <span className="text-muted-foreground flex items-center gap-1.5 font-medium">
                <BarChart3 className="h-3.5 w-3.5 text-primary" />
                Total guardia ({periodoStats?.durationHours || 24}h)
              </span>
              <span className="font-mono font-semibold tabular-nums text-foreground">
                {totalStatsCount} {totalStatsCount === 1 ? 'evento' : 'eventos'}
              </span>
            </div>

            {/* Content Switcher: Visual vs Textarea */}
            {vistaStats === 'visual' ? (
              <ScrollArea className="flex-1 md:min-h-0 min-h-[220px] rounded-lg border border-border/70 bg-background p-3">
                {periodoStats && periodoStats.totalStats.size > 0 ? (
                  <div className="space-y-4">
                    {periodoStats.days.map((day) => (
                      <div key={day.dayNumber} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground border-b border-border/60 pb-1">
                          <span>{day.label}</span>
                          <Badge variant="secondary" className="text-[11px] font-mono tabular-nums">
                            {getDayCount(day.stats)}
                          </Badge>
                        </div>
                        {day.stats.size === 0 ? (
                          <p className="text-xs text-muted-foreground pl-1">Sin novedades estadísticas</p>
                        ) : (
                          <div className="grid grid-cols-1 gap-1 pl-1">
                            {Array.from(day.stats.entries())
                              .filter(([_, count]) => count > 0)
                              .sort((a, b) => b[1] - a[1])
                              .map(([cat, count]) => (
                                <div key={cat} className="flex items-center justify-between py-0.5 text-xs">
                                  <span className="text-muted-foreground truncate pr-2">
                                    {cat.replace(/^[\d.]+\s*/, '')}
                                  </span>
                                  <span className="font-mono font-semibold tabular-nums text-foreground shrink-0">
                                    {count < 10 ? `0${count}` : count}
                                  </span>
                                </div>
                              ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state-container py-8">
                    <div className="empty-state-icon-box">
                      <TrendingUp className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <p className="empty-state-title">Sin novedades estadísticas</p>
                    <p className="empty-state-desc">
                      No se han registrado novedades estadísticas en esta guardia.
                    </p>
                  </div>
                )}
              </ScrollArea>
            ) : (
              <div className="space-y-2 flex-1 flex flex-col md:min-h-0">
                <ScrollArea className="flex-1 md:min-h-0 min-h-[220px] rounded-lg border border-[hsl(var(--field-border))] bg-[hsl(var(--field-bg))] focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 transition-[border-color,box-shadow]">
                  <Textarea
                    id="stats"
                    placeholder="Las estadísticas se generarán automáticamente al presionar 'Actualizar'..."
                    className="min-h-[220px] h-full w-full font-mono text-xs leading-relaxed resize-none border-none focus-visible:ring-0 focus-visible:border-transparent shadow-none bg-transparent p-3"
                    value={estadisticasLocal}
                    onChange={(e) => manejarCambiarEstadisticas(e.target.value)}
                  />
                </ScrollArea>
                <p className="text-xs text-muted-foreground px-1">
                  Puedes editar este formato libremente antes de generar el reporte; los cambios se guardan automáticamente.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Novedades Manuales Card */}
        <Card className="flex flex-col border-border/80 shadow-xs md:min-h-0">
          <CardHeader className="pb-3 border-b bg-muted/20">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <History className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-base font-semibold truncate">Novedades manuales</CardTitle>
                    <Badge variant="secondary" className="text-[11px] font-mono tabular-nums px-2 py-0">
                      {novedadesManualesOrdenadas.length}
                    </Badge>
                  </div>
                  <CardDescription className="text-xs truncate">
                    Apertura, cierre y notas especiales de guardia
                  </CardDescription>
                </div>
              </div>

              <Button
                type="button"
                variant={formularioAbierto ? 'ghost' : 'outline'}
                size="sm"
                onClick={() => {
                  if (formularioAbierto) {
                    handleCloseFormulario();
                  } else {
                    setMostrarFormularioManual(true);
                  }
                }}
                className="h-8 text-xs font-medium gap-1.5 rounded-lg shrink-0"
              >
                {formularioAbierto ? (
                  <>
                    <X className="h-3.5 w-3.5" />
                    Cerrar
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    Nueva
                  </>
                )}
              </Button>
            </div>
          </CardHeader>

          <CardContent className="pt-4 flex-1 flex flex-col gap-4 md:min-h-0">
            {formularioAbierto && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-muted/30 rounded-lg border border-border/70">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">Fecha</Label>
                  <DatePicker
                    value={datePickerValue}
                    onChange={(val: string) => {
                      const next = new Date(`${val}T00:00:00`);
                      if (!isNaN(next.getTime())) setNuevaNovedadFecha(next);
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">Hora</Label>
                  <TimeHlvInput
                    value={nuevaNovedadHora}
                    onChange={setNuevaNovedadHora}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs font-medium text-muted-foreground">
                    Descripción del evento
                  </Label>
                  <Textarea
                    placeholder="Ej: Se inicia la guardia preventiva..."
                    className="min-h-[68px] py-2 text-sm resize-none"
                    value={nuevaNovedadTexto}
                    onChange={(e) => setNuevaNovedadTexto(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && puedeGuardarManual) {
                        e.preventDefault();
                        void handleSubmitManual();
                      }
                    }}
                  />
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-muted-foreground hidden sm:inline">
                      Ctrl+Enter para guardar
                    </span>
                    <div className="flex items-center gap-2 ml-auto">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleCloseFormulario}
                        className="h-8 text-xs font-medium rounded-lg"
                      >
                        Cancelar
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={!puedeGuardarManual}
                        onClick={() => void handleSubmitManual()}
                        className="h-8 px-3.5 text-xs font-medium rounded-lg gap-1.5"
                      >
                        {idEditandoManual ? (
                          <>
                            <Save className="h-3.5 w-3.5" />
                            Guardar cambios
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" />
                            Agregar
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <ScrollArea className="flex-1 md:min-h-0 pr-3 -mr-3">
              <div className="space-y-2.5">
                {novedadesManualesOrdenadas.map((novedad: NovedadManual) => (
                  <div
                    key={novedad.id}
                    className={cn(
                      'group flex items-start gap-3 p-3 rounded-lg border transition-colors duration-150',
                      idEditandoManual === novedad.id
                        ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                        : 'border-border/70 hover:border-border bg-background'
                    )}
                  >
                    <div className="flex flex-col items-center gap-1 shrink-0 pt-0.5 min-w-[66px]">
                      <Badge
                        variant="outline"
                        className="text-[11px] font-mono tabular-nums font-medium px-1.5 py-0 border-primary/30 text-primary bg-primary/5"
                      >
                        {novedad.time}
                      </Badge>
                      <span className="text-[11px] font-mono tabular-nums text-muted-foreground">
                        {formatShortDate(novedad.date)}
                      </span>
                    </div>
                    <p className="flex-1 text-sm leading-relaxed text-foreground">
                      {novedad.text}
                    </p>
                    <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity shrink-0">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground hover:text-primary hover:bg-primary/10"
                        onClick={() => manejarEditarNovedadManual(novedad)}
                        aria-label="Editar novedad"
                        title="Editar novedad"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        onClick={() => {
                          setIdParaEliminar(novedad.id);
                          setEsDialogOpenEliminar(true);
                        }}
                        aria-label="Eliminar novedad"
                        title="Eliminar novedad"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
                {novedadesManualesOrdenadas.length === 0 && (
                  <div className="empty-state-container py-10">
                    <div className="empty-state-icon-box">
                      <History className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <p className="empty-state-title">Sin novedades manuales</p>
                    <p className="empty-state-desc">
                      Usa el botón «Nueva» para agregar eventos de apertura, cierre o notas especiales.
                    </p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={esDialogOpenEliminar}
        onOpenChange={setEsDialogOpenEliminar}
        title="¿Eliminar novedad manual?"
        message="Esta acción no se puede deshacer. La novedad se eliminará permanentemente."
        confirmText="Eliminar"
        variant="destructive"
        onConfirm={() => {
          if (idParaEliminar) {
            void manejarEliminarNovedadManual(idParaEliminar);
            setIdParaEliminar(null);
          }
        }}
      />
    </div>
  );
}
