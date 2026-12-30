import { useState, useMemo, useEffect, useRef } from 'react';
import { debounce } from '@/lib/utils';
import { calcularEstadisticasPeriodo, formatearEstadisticasPeriodo } from '@/lib/estadisticas-utils';
import { toast } from 'sonner';

interface UseReporteFinalStatsProps {
  settings: any;
  saveSettings: (settings: any) => Promise<void>;
  settingsLoaded: boolean;
  reportesFinalizados: any[];
  templates: any[];
  configs: any;
  configuracionesGlobales: any;
  addresses: any[];
}

export function useReporteFinalStats({
  settings,
  saveSettings,
  settingsLoaded,
  reportesFinalizados,
  templates,
  configs,
  configuracionesGlobales,
  addresses,
}: UseReporteFinalStatsProps) {
  const [estadisticasLocal, setEstadisticasLocal] = useState('');
  const ultimaEstadisticaGuardada = useRef<string | undefined>(undefined);
  const hasHydratedRef = useRef(false);

  // Sync from settings on initial load or external update
  useEffect(() => {
    if (!settingsLoaded) return;
    hasHydratedRef.current = true;
    if (settings.final_report_statistics !== ultimaEstadisticaGuardada.current) {
      setEstadisticasLocal(settings.final_report_statistics || '');
      ultimaEstadisticaGuardada.current = settings.final_report_statistics;
    }
  }, [settingsLoaded, settings.final_report_statistics]);

  const guardarEstadisticasDebounced = useMemo(
    () => debounce((value: string) => {
      if (!hasHydratedRef.current) return;
      ultimaEstadisticaGuardada.current = value;
      void saveSettings({ final_report_statistics: value }).catch((err) => {
        console.error('Error guardando estadísticas:', err);
        toast.error('No se pudieron guardar los cambios en estadísticas.');
      });
    }, 500),
    [saveSettings]
  );

  const manejarCambiarEstadisticas = (value: string) => {
    setEstadisticasLocal(value);
    guardarEstadisticasDebounced(value);
  };

  const manejarCalcularEstadisticas = () => {
    if (reportesFinalizados.length === 0) {
      toast.error('No hay reportes finalizados para calcular estadísticas.');
      return;
    }
    const result = calcularEstadisticasPeriodo(
      reportesFinalizados,
      templates,
      configs,
      configuracionesGlobales,
      addresses,
      settings.guard_period,
      settings.guard_shift_duration
    );
    const formateado = formatearEstadisticasPeriodo(result);

    if (formateado) {
      setEstadisticasLocal(formateado);
      ultimaEstadisticaGuardada.current = formateado;
      void saveSettings({ final_report_statistics: formateado }).catch((err) => {
        console.error('Error guardando estadísticas calculadas:', err);
        toast.error('Se calcularon las estadísticas, pero no se pudieron guardar.');
      });
      toast.success(
        result.isMultiDay
          ? `Estadísticas calculadas y separadas por día (${result.durationHours} horas).`
          : 'Estadísticas calculadas correctamente.'
      );
    } else {
      toast.info('No se encontraron categorías estadísticas en los reportes de la guardia.');
    }
  };

  const periodoStats = useMemo(() => {
    return calcularEstadisticasPeriodo(
      reportesFinalizados,
      templates,
      configs,
      configuracionesGlobales,
      addresses,
      settings.guard_period,
      settings.guard_shift_duration
    );
  }, [
    reportesFinalizados,
    templates,
    configs,
    configuracionesGlobales,
    addresses,
    settings.guard_period,
    settings.guard_shift_duration,
  ]);

  return {
    estadisticasLocal,
    setEstadisticasLocal,
    manejarCambiarEstadisticas,
    guardarEstadisticasDebounced,
    manejarCalcularEstadisticas,
    periodoStats
  };
}
