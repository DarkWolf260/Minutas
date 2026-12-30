import { useState, useMemo, useCallback } from 'react';
import { generateId } from '@/lib/utils/id';
import { toast } from 'sonner';
import type { ManualNovedad } from '@/lib/types';

export function useOrdenDelDiaActivities(periodo: string, definiciones: any) {
  const [actividades, setActividades] = useState<ManualNovedad[]>([]);
  const [idActividadEditando, setIdActividadEditando] = useState<string | null>(null);

  const parseFechasDesdePeriodo = useCallback((periodoStr: string) => {
    const coincidencias = periodoStr.match(/(\d{2})\/(\d{2})\/(\d{4})/g);
    if (!coincidencias || coincidencias.length < 2) {
      const hoy = new Date();
      hoy.setHours(0, 0, 0, 0);
      const mañana = new Date(hoy);
      mañana.setDate(mañana.getDate() + 1);
      return { start: hoy.toISOString(), end: mañana.toISOString() };
    }
    const parsear = (s: string) => {
      const [d, m, y] = s.split('/').map(Number);
      const fecha = new Date(y!, m! - 1, d!);
      fecha.setHours(0, 0, 0, 0);
      return fecha.toISOString();
    };
    return { start: parsear(coincidencias[0]!), end: parsear(coincidencias[1]!) };
  }, []);

  const generarActividadesPorDefecto = useCallback((startDate: string, endDate: string, nombreEstado?: string): ManualNovedad[] => {
    const estado = nombreEstado || 'Anzoátegui';
    const startMs = new Date(startDate).getTime();
    const endMs = new Date(endDate).getTime();
    const diffDays = Math.round((endMs - startMs) / (1000 * 60 * 60 * 24));

    if (diffDays >= 2) {
      const middleDateObj = new Date(startMs + 24 * 60 * 60 * 1000);
      const middleDate = middleDateObj.toISOString();

      return [
        // Día 1
        { id: 'def-1', date: startDate, time: '08:00 HLV', text: 'Se realiza cambio y recepción de Guardia (Inicio Guardia 48H)' },
        { id: 'def-2', date: startDate, time: '08:30 HLV', text: `Se envía reporte del estado del tiempo a la central de Protección Civil ${estado}.` },
        { id: 'def-3', date: startDate, time: '12:00 HLV - 13:00 HLV', text: 'Se realiza monitoreo de las condiciones meteorológicas con sus respectivas predicciones locales.' },
        { id: 'def-4', date: startDate, time: '14:30 HLV', text: `Se envía reporte del estado del tiempo a la central de Protección Civil ${estado}.` },
        { id: 'def-5', date: startDate, time: '16:00 HLV', text: `Se envía segundo corte de novedades diarias a la central de Protección Civil ${estado}.` },
        { id: 'def-6', date: startDate, time: '17:30 HLV', text: `Se envía reporte del estado del tiempo a la central de Protección Civil ${estado}.` },
        { id: 'def-7', date: startDate, time: '18:00 HLV - 19:00 HLV', text: 'Se realiza monitoreo de las condiciones meteorológicas con sus respectivas predicciones locales.' },
        { id: 'def-8', date: startDate, time: '20:00 HLV', text: 'Se realiza mantenimiento y limpieza de las unidades e instalaciones de la sede.' },
        { id: 'def-9', date: startDate, time: '20:30 HLV', text: `Se envía reporte del estado del tiempo a la central de Protección Civil ${estado}.` },
        { id: 'def-10', date: startDate, time: '21:00 HLV', text: 'Se inicia el periodo de descanso del personal.' },

        // Día 2
        { id: 'def-11', date: middleDate, time: '03:00 HLV', text: `Se envía primer corte de novedades diarias a la central de Protección Civil ${estado}.` },
        { id: 'def-12', date: middleDate, time: '04:30 HLV', text: `Se envía reporte del estado del tiempo a la central de Protección Civil ${estado}.` },
        { id: 'def-13', date: middleDate, time: '06:00 HLV', text: 'Culmina el periodo de descanso del personal.' },
        { id: 'def-14', date: middleDate, time: '06:00 HLV - 07:00 HLV', text: 'Se realiza monitoreo de las condiciones meteorológicas con sus respectivas predicciones locales.' },
        { id: 'def-15', date: middleDate, time: '08:00 HLV', text: 'Se continúa con las operaciones correspondientes a la guardia de 48 Horas.' },
        { id: 'def-16', date: middleDate, time: '08:30 HLV', text: `Se envía reporte del estado del tiempo a la central de Protección Civil ${estado}.` },
        { id: 'def-17', date: middleDate, time: '12:00 HLV - 13:00 HLV', text: 'Se realiza monitoreo de las condiciones meteorológicas con sus respectivas predicciones locales.' },
        { id: 'def-18', date: middleDate, time: '14:30 HLV', text: `Se envía reporte del estado del tiempo a la central de Protección Civil ${estado}.` },
        { id: 'def-19', date: middleDate, time: '16:00 HLV', text: `Se envía segundo corte de novedades diarias a la central de Protección Civil ${estado}.` },
        { id: 'def-20', date: middleDate, time: '17:30 HLV', text: `Se envía reporte del estado del tiempo a la central de Protección Civil ${estado}.` },
        { id: 'def-21', date: middleDate, time: '18:00 HLV - 19:00 HLV', text: 'Se realiza monitoreo de las condiciones meteorológicas con sus respectivas predicciones locales.' },
        { id: 'def-22', date: middleDate, time: '20:00 HLV', text: 'Se realiza mantenimiento y limpieza de las unidades e instalaciones de la sede.' },
        { id: 'def-23', date: middleDate, time: '20:30 HLV', text: `Se envía reporte del estado del tiempo a la central de Protección Civil ${estado}.` },
        { id: 'def-24', date: middleDate, time: '21:00 HLV', text: 'Se inicia el periodo de descanso del personal.' },

        // Cierre en Día 3 (08:00 HLV)
        { id: 'def-25', date: endDate, time: '03:00 HLV', text: `Se envía primer corte de novedades diarias a la central de Protección Civil ${estado}.` },
        { id: 'def-26', date: endDate, time: '04:30 HLV', text: `Se envía reporte del estado del tiempo a la central de Protección Civil ${estado}.` },
        { id: 'def-27', date: endDate, time: '06:00 HLV', text: 'Culmina el periodo de descanso del personal.' },
        { id: 'def-28', date: endDate, time: '06:00 HLV - 07:00 HLV', text: 'Se realiza monitoreo de las condiciones meteorológicas con sus respectivas predicciones locales.' },
        { id: 'def-29', date: endDate, time: '08:00 HLV', text: 'Se envía reporte final de novedades correspondiente a la guardia de 48 Horas del día a la dirección estadal y ZOEDAN / Se da culminación a la guardia de 48 Horas.' },
      ];
    }

    return [
      { id: 'def-1', date: startDate, time: '08:00 HLV', text: 'Se realiza cambio y recepción de Guardia' },
      { id: 'def-3', date: startDate, time: '08:30 HLV', text: `Se envía reporte del estado del tiempo a la central de Protección Civil ${estado}.` },
      { id: 'def-4', date: startDate, time: '12:00 HLV - 13:00 HLV', text: 'Se realiza monitoreo de las condiciones meteorológicas con sus respectivas predicciones locales.' },
      { id: 'def-5', date: startDate, time: '14:30 HLV', text: `Se envía reporte del estado del tiempo a la central de Protección Civil ${estado}.` },
      { id: 'def-6', date: startDate, time: '16:00 HLV', text: `Se envía segundo corte de novedades diarias a la central de Protección Civil ${estado}.` },
      { id: 'def-7', date: startDate, time: '17:30 HLV', text: `Se envía reporte del estado del tiempo a la central de Protección Civil ${estado}.` },
      { id: 'def-8', date: startDate, time: '18:00 HLV - 19:00 HLV', text: 'Se realiza monitoreo de las condiciones meteorológicas con sus respectivas predicciones locales.' },
      { id: 'def-9', date: startDate, time: '20:00 HLV', text: 'Se realiza mantenimiento limpieza de las unidades e instalaciones de la sede.' },
      { id: 'def-10', date: startDate, time: '20:30 HLV', text: `Se envía reporte del estado del tiempo a la central de Protección Civil ${estado}.` },
      { id: 'def-11', date: startDate, time: '21:00 HLV', text: 'Se inicia el periodo de descanso del personal.' },
      { id: 'def-12', date: endDate, time: '03:00 HLV', text: `Se envía primer corte de novedades diarias a la central de Protección Civil ${estado}.` },
      { id: 'def-13', date: endDate, time: '04:30 HLV', text: `Se envía reporte del estado del tiempo a la central de Protección Civil ${estado}.` },
      { id: 'def-14', date: endDate, time: '06:00 HLV - 07:00 HLV', text: 'Se realiza monitoreo de las condiciones meteorológicas con sus respectivas predicciones locales.' },
      { id: 'def-15', date: endDate, time: '06:00 HLV', text: 'Culmina el periodo de descanso del personal.' },
      { id: 'def-17', date: endDate, time: '08:00 HLV', text: 'Se envía reporte final de novedades correspondiente a la guardia de 24 Horas del día a la dirección estadal y ZOEDAN / Se da culminación a la guardia de 24 Horas.' },
    ];
  }, []);

  const buscarCampoInsensible = (definicionesMap: Record<string, any>, clave: string): string => {
    if (!definicionesMap) return '';
    const claveBaja = clave.toLowerCase();
    const claveEncontrada = Object.keys(definicionesMap).find((k) => k.toLowerCase() === claveBaja);
    if (!claveEncontrada) return '';
    return definicionesMap[claveEncontrada]?.value || '';
  };

  const manejarAñadirActividad = useCallback((actividad: Omit<ManualNovedad, 'id'>) => {
    setActividades((prev) => [
      ...prev,
      { ...actividad, id: generateId('activity') },
    ]);
  }, []);

  const manejarGuardarEdicionActividad = useCallback((actualizada: ManualNovedad) => {
    setActividades((prev) =>
      prev.map((act) => (act.id === actualizada.id ? actualizada : act))
    );
    setIdActividadEditando(null);
  }, []);

  const manejarEliminarActividad = useCallback((id: string) => {
    setActividades((prev) => prev.filter((act) => act.id !== id));
    if (idActividadEditando === id) setIdActividadEditando(null);
  }, [idActividadEditando]);

  const manejarEditarActividad = useCallback((actividad: ManualNovedad) => {
    setIdActividadEditando(actividad.id);
  }, []);

  const manejarCancelarEdicionActividad = useCallback(() => {
    setIdActividadEditando(null);
  }, []);

  const manejarRestaurarActividades = () => {
    const { start, end } = parseFechasDesdePeriodo(periodo);
    const estado = buscarCampoInsensible(definiciones, 'Estado');
    setActividades(generarActividadesPorDefecto(start, end, estado));
    toast.success('Actividades restauradas con las fechas del periodo');
  };

  const rangoPeriodo = useMemo(
    () => parseFechasDesdePeriodo(periodo),
    [periodo, parseFechasDesdePeriodo]
  );

  const tieneFechasDesactualizadas = useMemo(() => {
    if (actividades.length === 0) return false;
    const toLocalDayKey = (iso: string) => {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const startKey = toLocalDayKey(rangoPeriodo.start);
    const endKey = toLocalDayKey(rangoPeriodo.end);
    if (!startKey || !endKey) return false;
    return actividades.some((act) => {
      const actKey = toLocalDayKey(act.date);
      return actKey !== '' && (actKey < startKey || actKey > endKey);
    });
  }, [actividades, rangoPeriodo]);

  const manejarSincronizarFechasPeriodo = useCallback(() => {
    if (actividades.length === 0) return;
    const startMs = new Date(rangoPeriodo.start).setHours(0, 0, 0, 0);
    const endMs = new Date(rangoPeriodo.end).setHours(0, 0, 0, 0);
    const dayMs = 24 * 60 * 60 * 1000;

    const validDates = actividades
      .map((a) => new Date(a.date).setHours(0, 0, 0, 0))
      .filter((ms) => !Number.isNaN(ms));
    const minMs = validDates.length > 0 ? Math.min(...validDates) : startMs;

    setActividades((prev) =>
      prev.map((act) => {
        const actDayMs = new Date(act.date).setHours(0, 0, 0, 0);
        const offsetDays = Number.isNaN(actDayMs) ? 0 : Math.round((actDayMs - minMs) / dayMs);
        const shiftedMs = Math.min(Math.max(startMs + offsetDays * dayMs, startMs), endMs);
        return { ...act, date: new Date(shiftedMs).toISOString() };
      })
    );
    toast.success('Fechas de actividades ajustadas al periodo actual');
  }, [actividades, rangoPeriodo]);

  const actividadesOrdenadas = useMemo(() => {
    return [...actividades].sort((a, b) => {
      const dateCompare = a.date.localeCompare(b.date);
      if (dateCompare !== 0) return dateCompare;
      return a.time.localeCompare(b.time);
    });
  }, [actividades]);

  return {
    actividades,
    setActividades,
    actividadesOrdenadas,
    idActividadEditando,
    rangoPeriodo,
    tieneFechasDesactualizadas,
    manejarAñadirActividad,
    manejarGuardarEdicionActividad,
    manejarEliminarActividad,
    manejarEditarActividad,
    manejarCancelarEdicionActividad,
    manejarRestaurarActividades,
    manejarSincronizarFechasPeriodo,
    parseFechasDesdePeriodo,
    generarActividadesPorDefecto,
    buscarCampoInsensible
  };
}
