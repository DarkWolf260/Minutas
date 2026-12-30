import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { DatePicker } from '@/components/ui/custom/date-picker';
import { formatDateToPeriod, parsePeriodToDate, getPeriodDurationHours } from '@/lib/formatters';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Lock, Shield, Play, Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';

interface GuardConfigCardProps {
  idGuardiaSeleccionada: string;
  setIdGuardiaSeleccionada: (id: string) => void;
  guardiaAbierta: boolean;
  guardias: any[];
  periodo: string;
  setPeriodo: (periodo: string) => void;
  duracion?: number;
  setDuracion?: (duracion: number) => void;
  manejarAbrirGuardia: () => void;
}

export const GuardConfigCard = ({
  idGuardiaSeleccionada,
  setIdGuardiaSeleccionada,
  guardiaAbierta,
  guardias,
  periodo,
  setPeriodo,
  duracion,
  manejarAbrirGuardia,
}: GuardConfigCardProps) => {
  // When a guard is active, derive duration directly from the actual period so badge always matches dates
  const duracionActual = guardiaAbierta && periodo
    ? getPeriodDurationHours(periodo)
    : (duracion || (periodo ? getPeriodDurationHours(periodo) : 24));

  const manejarCambioFecha = (newDateStr: string) => {
    const date = new Date(newDateStr + 'T12:00:00');
    setPeriodo(formatDateToPeriod(date, duracionActual === 48 ? 2 : 1));
  };

  // Compact single-row status strip when guard is already active & locked
  if (guardiaAbierta) {
    return (
      <Card className="w-full border border-border/80 shadow-none bg-card rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
              <Lock className="h-3.5 w-3.5" />
            </div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
              <span className="text-sm font-medium text-foreground">
                Guardia &quot;{idGuardiaSeleccionada}&quot;
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-muted-foreground">
                <Calendar className="h-3 w-3 shrink-0" />
                {periodo}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-mono tabular-nums font-medium px-2 py-0.5 rounded-md bg-muted text-muted-foreground">
              {duracionActual}h
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Activa
            </span>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="w-full border border-border/80 shadow-none bg-card rounded-xl overflow-hidden">
      <div className="p-3.5 space-y-3">
        {/* Top Row: Title, Fixed Duration Info & Open Action */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
              <Shield className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xs font-medium text-foreground">
                  Configuración de guardia
                </h3>
                <span className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground">
                  Turno {duracionActual}h
                </span>
                {!idGuardiaSeleccionada && (
                  <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                    Sin seleccionar
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground font-mono tabular-nums truncate">
                {periodo}
              </p>
            </div>
          </div>

          <Button
            onClick={manejarAbrirGuardia}
            disabled={!idGuardiaSeleccionada}
            size="sm"
            className="h-8 px-3.5 rounded-lg gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs shrink-0"
          >
            <Play className="h-3 w-3 fill-current" />
            Abrir guardia
          </Button>
        </div>

        {/* Bottom Row: 2 Columns (Guard + Start Date, fixed duration from Settings) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor="guard-select" className="text-xs font-medium text-muted-foreground">
              Guardia de turno
            </Label>
            <Select
              value={idGuardiaSeleccionada}
              onValueChange={setIdGuardiaSeleccionada}
            >
              <SelectTrigger
                id="guard-select"
                className={cn(
                  'h-9 rounded-lg font-medium',
                  !idGuardiaSeleccionada && 'border-primary/50 ring-1 ring-primary/20'
                )}
              >
                <SelectValue placeholder="Selecciona guardia..." />
              </SelectTrigger>
              <SelectContent>
                {guardias.map((guard: any) => (
                  <SelectItem key={guard.id} value={guard.id} className="text-xs font-medium cursor-pointer">
                    Guardia &quot;{guard.id}&quot;
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="periodo" className="text-xs font-medium text-muted-foreground">
              Fecha inicio
            </Label>
            <DatePicker
              id="periodo"
              value={parsePeriodToDate(periodo)}
              onChange={manejarCambioFecha}
              className="h-9 rounded-lg"
            />
          </div>
        </div>
      </div>
    </Card>
  );
};
