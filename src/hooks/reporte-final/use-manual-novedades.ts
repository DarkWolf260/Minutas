import { useState, useMemo, useEffect, useRef } from 'react';
import { generateId } from '@/lib/utils/id';
import { toast } from 'sonner';
import { findValueInform_data } from '@/lib/report-sorter';
import { getPeriodDurationHours } from '@/lib/formatters';
import { parseGuardPeriodStartDate } from '@/lib/reports/guard-context';
import type { Report } from '@/lib/types';

export interface NovedadManual {
  id: string;
  date: string; // ISO format
  time: string;
  text: string;
}

interface UseManualNovedadesProps {
  settings: any;
  saveSettings: (settings: any) => Promise<void>;
  settingsLoaded: boolean;
}

export function useManualNovedades({ settings, saveSettings, settingsLoaded }: UseManualNovedadesProps) {
  const [idEditandoManual, setIdEditandoManual] = useState<string | null>(null);
  const [nuevaNovedadFecha, setNuevaNovedadFecha] = useState<Date>(() =>
    parseGuardPeriodStartDate(settings?.guard_period)
  );
  const [nuevaNovedadHora, setNuevaNovedadHora] = useState('');
  const [nuevaNovedadTexto, setNuevaNovedadTexto] = useState('');
  const hasSeededPeriodRef = useRef<string | null>(null);

  const novedadesManuales = useMemo(
    () => settings.final_report_manual_novedades || [],
    [settings.final_report_manual_novedades]
  );

  // Sync default date for new manual entries when the active guard period changes (not while editing)
  useEffect(() => {
    if (idEditandoManual || !settings.guard_period) return;
    const periodStart = parseGuardPeriodStartDate(settings.guard_period);
    if (!isNaN(periodStart.getTime())) {
      setNuevaNovedadFecha(periodStart);
    }
  }, [settings.guard_period, idEditandoManual]);

  // Seed default start/end novelties once per active guard period, using its real duration and dates
  useEffect(() => {
    if (!settingsLoaded) return;
    if (settings.is_guard_open === false) return;

    const seedKey = `${settings.active_guard_id || ''}|${settings.guard_period || ''}`;
    if (settings.final_report_manual_novedades && settings.final_report_manual_novedades.length > 0) {
      hasSeededPeriodRef.current = seedKey;
      return;
    }
    if (hasSeededPeriodRef.current === seedKey) return;
    hasSeededPeriodRef.current = seedKey;

    const durationHours =
      settings.guard_shift_duration ||
      (settings.guard_period ? getPeriodDurationHours(settings.guard_period) : 24);
    const daysToAdd = Math.max(1, Math.round(durationHours / 24));

    const startDate = parseGuardPeriodStartDate(settings.guard_period);
    startDate.setHours(8, 0, 0, 0);

    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + daysToAdd);
    endDate.setHours(8, 0, 0, 0);

    const novedadInicioDefecto: NovedadManual = {
      id: `${generateId('manual')}_start`,
      date: startDate.toISOString(),
      time: '08:00 HLV',
      text: `Se inicia la guardia preventiva de ${durationHours} horas`,
    };

    const novedadFinDefecto: NovedadManual = {
      id: `${generateId('manual')}_end`,
      date: endDate.toISOString(),
      time: '08:00 HLV',
      text: `Se da culminación a la guardia preventiva de ${durationHours} horas`,
    };

    void saveSettings({
      final_report_manual_novedades: [novedadInicioDefecto, novedadFinDefecto],
    }).catch((err) => {
      console.error('Error inicializando novedades manuales por defecto:', err);
    });
  }, [
    settingsLoaded,
    settings.is_guard_open,
    settings.active_guard_id,
    settings.guard_period,
    settings.guard_shift_duration,
    settings.final_report_manual_novedades?.length,
    saveSettings,
  ]);

  const manejarAgregarNovedadManual = async () => {
    const hora = nuevaNovedadHora.trim();
    const texto = nuevaNovedadTexto.trim();
    if (!hora || !texto) {
      toast.error('Por favor completa la hora y la descripción de la novedad.');
      return false;
    }

    const fechaSegura = !isNaN(nuevaNovedadFecha.getTime()) ? nuevaNovedadFecha : new Date();

    try {
      if (idEditandoManual) {
        await saveSettings({
          final_report_manual_novedades: novedadesManuales.map((n: NovedadManual) =>
            n.id === idEditandoManual
              ? { ...n, date: fechaSegura.toISOString(), time: hora, text: texto }
              : n
          ),
        });
        setIdEditandoManual(null);
        toast.success('Novedad actualizada.');
      } else {
        const nuevaNovedad: NovedadManual = {
          id: generateId('manual'),
          date: fechaSegura.toISOString(),
          time: hora,
          text: texto,
        };
        await saveSettings({
          final_report_manual_novedades: [...novedadesManuales, nuevaNovedad],
        });
      }
      setNuevaNovedadHora('');
      setNuevaNovedadTexto('');
      return true;
    } catch (error) {
      console.error('Error guardando novedad manual:', error);
      toast.error('No se pudo guardar la novedad manual.');
      return false;
    }
  };

  const manejarEditarNovedadManual = (novedad: NovedadManual) => {
    setIdEditandoManual(novedad.id);
    const parsed = new Date(novedad.date);
    setNuevaNovedadFecha(isNaN(parsed.getTime()) ? new Date() : parsed);
    setNuevaNovedadHora(novedad.time);
    setNuevaNovedadTexto(novedad.text);
  };

  const manejarCancelarEdicion = () => {
    setIdEditandoManual(null);
    setNuevaNovedadHora('');
    setNuevaNovedadTexto('');
  };

  const manejarEliminarNovedadManual = async (idParaEliminar: string) => {
    const seedKey = `${settings.active_guard_id || ''}|${settings.guard_period || ''}`;
    hasSeededPeriodRef.current = seedKey;
    try {
      await saveSettings({
        final_report_manual_novedades: novedadesManuales.filter(
          (n: NovedadManual) => n.id !== idParaEliminar
        ),
      });
      if (idEditandoManual === idParaEliminar) {
        manejarCancelarEdicion();
      }
    } catch (error) {
      console.error('Error eliminando novedad manual:', error);
      toast.error('No se pudo eliminar la novedad manual.');
    }
  };

  const obtenerFechaOrdenamiento = (novedad: Report | NovedadManual | any): Date | null => {
    if ('template_id' in novedad) {
      const fechaStr = findValueInform_data(novedad.form_data, 'Fecha') as string | undefined;
      const horaStr = findValueInform_data(novedad.form_data, 'Hora') as string | undefined;

      if (fechaStr && horaStr) {
        const timeMatch = horaStr.match(/(\d{2}):(\d{2})/);
        if (timeMatch) {
          const mappedValues = timeMatch.slice(1).map(Number);
          const hours = mappedValues[0];
          const minutes = mappedValues[1];
          if (hours !== undefined && minutes !== undefined && !isNaN(hours) && !isNaN(minutes)) {
            const sortDate = new Date(`${fechaStr}T00:00:00`);
            if (!isNaN(sortDate.getTime())) {
              sortDate.setHours(hours, minutes);
              return sortDate;
            }
          }
        }
      }
      const fallback = new Date(novedad.timestamp);
      return isNaN(fallback.getTime()) ? null : fallback;
    } else {
      const sortDate = new Date(novedad.date);
      if (isNaN(sortDate.getTime())) return null;
      const timeMatch = typeof novedad.time === 'string' ? novedad.time.match(/(\d{2}):(\d{2})/) : null;

      if (timeMatch && timeMatch[1] && timeMatch[2]) {
        const hours = parseInt(timeMatch[1], 10);
        const minutes = parseInt(timeMatch[2], 10);
        if (!isNaN(hours) && !isNaN(minutes)) {
          sortDate.setHours(hours, minutes, 0, 0);
        }
      }
      return sortDate;
    }
  };

  const novedadesManualesOrdenadas = useMemo(() => {
    return [...novedadesManuales].sort((a, b) => {
      const dateA = obtenerFechaOrdenamiento(a);
      const dateB = obtenerFechaOrdenamiento(b);
      if (dateA && dateB) return dateA.getTime() - dateB.getTime();
      if (dateA) return -1;
      if (dateB) return 1;
      return 0;
    });
  }, [novedadesManuales]);

  return {
    novedadesManuales,
    novedadesManualesOrdenadas,
    idEditandoManual,
    setIdEditandoManual,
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
  };
}

