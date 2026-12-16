import { useState, useCallback, useRef, useEffect } from 'react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { generateId } from '@/lib/utils/id';
import { findValueInform_data } from '@/lib/report-sorter';
import { renderFinalReport } from '@/lib/template-parser';
import { LEADER_ROLES } from '@/lib/constants/roles';
import { calcularEstadisticasPeriodo } from '@/lib/estadisticas-utils';
import { formatStaffMemberForDisplay, getPeriodDurationHours } from '@/lib/formatters';
import {
  resolveActiveGuardContext,
  resolveGuardLeaders,
  parseGuardPeriodStartDate,
  getSortableItemDate,
} from '@/lib/reports/guard-context';
import type { Report, Address } from '@/lib/types';
import type { ArchiveMetadataInput } from '@/lib/reports/archive';
import { useOrdenDelDiaDraft } from '@/hooks/orden-del-dia';
import { useVisibleModules } from '@/hooks/ui';

interface UseReporteFinalGeneratorProps {
  reportesFinalizados: any[];
  novedadesManuales: any[];
  estadisticasLocal: string;
  activeGuard: any;
  settings: any;
  saveSettings: (settings: any) => Promise<void>;
  saveGuardReport: (report: any) => Promise<void>;
  archiveReports: (reportIds: string[], meta: ArchiveMetadataInput) => Promise<void>;
  templates: any[];
  configs: any;
  configuracionesGlobales: any;
  addresses: Address[];
  roles: any[];
  setTabActiva: (tab: string) => void;
  setEstadisticasLocal: (stats: string) => void;
}

const buscarInsensible = (obj: Record<string, string>, key: string): string => {
  const keyLower = key.toLowerCase();
  const foundKey = Object.keys(obj).find((k) => k.toLowerCase() === keyLower);
  return foundKey ? (obj[foundKey] ?? '') : '';
};

export function useReporteFinalGenerator({
  reportesFinalizados,
  novedadesManuales,
  estadisticasLocal,
  activeGuard,
  settings,
  saveSettings,
  saveGuardReport,
  archiveReports,
  templates,
  configs,
  configuracionesGlobales,
  addresses,
  roles,
  setTabActiva,
  setEstadisticasLocal
}: UseReporteFinalGeneratorProps) {
  const { draft: cloudDraft } = useOrdenDelDiaDraft();
  const { isModuleDisabled } = useVisibleModules();
  const [reporteGenerado, setReporteGenerado] = useState('');
  const [esDialogOpenResultado, setEsDialogOpenResultado] = useState(false);
  const [esDialogOpenConfirmarGuardar, setEsDialogOpenConfirmarGuardar] = useState(false);
  const [textoBotonCopiar, setTextoBotonCopiar] = useState('Copiar');
  const [isFinalizing, setIsFinalizing] = useState(false);
  const finalizingRef = useRef(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const manejarGenerarReporte = useCallback(() => {
    if (reportesFinalizados.length === 0 && !estadisticasLocal.trim() && novedadesManuales.length === 0) {
      setReporteGenerado('No hay novedades finalizadas ni estadísticas para reportar.');
      setEsDialogOpenResultado(true);
      return;
    }

    const ordenDelDiaDeshabilitado = isModuleDisabled('orden-del-dia');
    const { staff: personalParaReporte, guardId: idGuardiaParaReporte, isJefeEncargado } =
      resolveActiveGuardContext(settings, cloudDraft, activeGuard, ordenDelDiaDeshabilitado);
    const { directorName: director, jefeOpsName: jefeDeOperaciones } =
      resolveGuardLeaders(personalParaReporte);
    const municipio = buscarInsensible(configuracionesGlobales, 'Municipio');

    const rangoFechasTexto = (() => {
      if (settings.guard_period) {
        const periodStr = settings.guard_period.toUpperCase().trim();
        if (periodStr.includes(' AL ')) {
          const parts = periodStr.split(' AL ');
          const formatearParteFecha = (part: string) => {
            const dateMatch = part.match(/(\d{2})\/(\d{2})\/(\d{4})/);
            if (dateMatch) {
              const [_, d, m, y] = dateMatch;
              const dateObj = new Date(parseInt(y!, 10), parseInt(m!, 10) - 1, parseInt(d!, 10));
              if (!isNaN(dateObj.getTime())) {
                return new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: '2-digit' }).format(dateObj).replace(',', '').toUpperCase();
              }
            }
            return part;
          };
          
          const startStr = formatearParteFecha(parts[0] || '');
          const endStr = formatearParteFecha(parts[1] || '');
          const endDateRaw = parts[1]?.match(/(\d{2})\/(\d{2})\/(\d{4})/);
          if (endDateRaw) {
             const [_, d, m, y] = endDateRaw;
             const dateObj = new Date(parseInt(y!, 10), parseInt(m!, 10) - 1, parseInt(d!, 10));
             const mesLargo = new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(dateObj).toUpperCase();
             return `DESDE EL ${startStr} HASTA EL ${endStr} DE ${mesLargo} DE ${y}`;
          }
          return `DESDE EL ${startStr} HASTA EL ${endStr}`;
        }
        return periodStr;
      }

      const now = new Date();
      const shiftStart = new Date(now);
      if (now.getHours() < 8) shiftStart.setDate(now.getDate() - 1);
      shiftStart.setHours(8, 0, 0, 0);

      const shiftEnd = new Date(shiftStart);
      shiftEnd.setDate(shiftEnd.getDate() + 1);
      shiftEnd.setHours(8, 0, 0, 0);

      const dayStart = new Intl.DateTimeFormat('es-ES', { 
        weekday: 'long', 
        day: '2-digit',
        month: shiftStart.getMonth() !== shiftEnd.getMonth() ? 'long' : undefined
      }).format(shiftStart).replace(',', '');
      
      const dayEnd = new Intl.DateTimeFormat('es-ES', { 
        weekday: 'long', 
        day: '2-digit', 
        month: 'long' 
      }).format(shiftEnd).replace(',', '');
      
      return `DESDE EL ${dayStart.toUpperCase()} HASTA EL ${dayEnd.toUpperCase()} DE ${shiftEnd.getFullYear()}`;
    })();

    const headerParts = [
      `*INSTITUTO AUTÓNOMO DE PROTECCIÓN CIVIL Y ADMINISTRACIÓN DE DESASTRES MUNICIPIO ${(municipio || '').toUpperCase()}*`,
      ``,
    ];

    if (director) headerParts.push(`*DIRECTOR-PRESIDENTE*`, director, ``);
    if (jefeDeOperaciones) headerParts.push(`*JEFE DE OPERACIONES*`, jefeDeOperaciones, ``);

    headerParts.push(`*REPORTE DE NOVEDADES ${rangoFechasTexto}*`, ``);

    if (personalParaReporte) {
      if (idGuardiaParaReporte && idGuardiaParaReporte !== '“”') {
        headerParts.push(`- *EQUIPO DE GUARDIA:* Grupo “${idGuardiaParaReporte}”`);
      }

      const rolesOrdenados = [...roles].sort(
        (a, b) => (a.hierarchy_order ?? a.order ?? 0) - (b.hierarchy_order ?? b.order ?? 0)
      );

      rolesOrdenados
        .filter((r) => !r.is_hidden)
        .forEach((role) => {
          if (
            role.name.toLowerCase() === LEADER_ROLES.DIRECTOR.toLowerCase() ||
            role.name.toLowerCase() === LEADER_ROLES.JEFE_OPERACIONES.toLowerCase()
          ) return;

          const staffKey = Object.keys(personalParaReporte).find(
            (k) => k.toLowerCase() === role.name.toLowerCase()
          );
          const staffList = staffKey ? (personalParaReporte as any)[staffKey] : undefined;
          
          if (staffList && staffList.length > 0 && staffList.some((s: any) => {
            const name = typeof s === 'string' ? s : s?.name;
            return name && name.trim() !== '';
          })) {
            const names = staffList
                .map((member: any) => formatStaffMemberForDisplay(member).trim())
                .join(' / ');
            
            const esJefeServicios = role.name.toLowerCase() === 'jefe de los servicios';
            const displayRole = esJefeServicios && isJefeEncargado
              ? `${role.name.toUpperCase()} (E)`
              : role.name.toUpperCase();

            headerParts.push(`- *${displayRole}:* ${names}`);
          }
        });
    }

    const todasNovedades = [
      ...reportesFinalizados.map((report) => ({
        type: 'report',
        data: report,
        sortDate: getSortableItemDate(report),
      })),
      ...novedadesManuales.map((novedad) => ({
        type: 'manual',
        data: novedad,
        sortDate: getSortableItemDate(novedad),
      })),
    ];

    const todasNovedadesOrdenadas = todasNovedades
      .filter((item) => item.sortDate)
      .sort((a, b) => a.sortDate!.getTime() - b.sortDate!.getTime());

    const contenidoReporte = todasNovedadesOrdenadas
      .map((item) => {
        if (item.type === 'report') {
          const report = item.data as Report;
          const sortDate = item.sortDate!;
          const fechaFormateada = new Intl.DateTimeFormat('es-ES', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
          }).format(sortDate);
          
          const horaStr = findValueInform_data(report.form_data, 'Hora') as string | undefined;
          const timestampText = `${fechaFormateada} ${horaStr || format(sortDate, 'HH:mm')}`.trim();
          const template = templates.find((t) => t.id === report.template_id);
          const config = configs[report.template_id];

          let textoContenido = '';
          if (template && config) {
            const valoresPredefinidosDinamicos = {
              ...configuracionesGlobales,
              Guardia: idGuardiaParaReporte,
              Estatus: (report.status?.trim().toLowerCase() === 'finalizado') ? 'Finalizado' : 'En proceso',
              Enc: isJefeEncargado ? '(E)' : '',
              [LEADER_ROLES.DIRECTOR]: director,
              [LEADER_ROLES.JEFE_OPERACIONES]: jefeDeOperaciones,
            };
            textoContenido = renderFinalReport(
              template.content,
              report.form_data || {},
              config,
              {},
              true,
              valoresPredefinidosDinamicos
            );
          }

          const textoTitulo = ` - *${timestampText}* - *${report.title}*`;
          return textoContenido ? `${textoTitulo}\n\n${textoContenido}` : textoTitulo;
        } else {
          const novedad = item.data;
          const sortDate = item.sortDate!;
          const fechaFormateada = new Intl.DateTimeFormat('es-ES', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
          }).format(sortDate);
          const timestampText = `${fechaFormateada} ${novedad.time}`;
          return ` - *${timestampText}* - *${novedad.text}*`;
        }
      })
      .filter(Boolean)
      .join('\n\n');

    const partesReporteFinal = [...headerParts];
    if (estadisticasLocal.trim()) {
      const duracionHoras = settings.guard_shift_duration || (settings.guard_period ? getPeriodDurationHours(settings.guard_period) : 24);
      const tituloStats = duracionHoras === 48 ? `*ESTADÍSTICAS DE LA GUARDIA (48 HORAS)*` : `*ESTADÍSTICAS DE LA GUARDIA*`;
      partesReporteFinal.push(``, tituloStats, ``, estadisticasLocal.trim());
    }
  
    if (contenidoReporte.trim()) partesReporteFinal.push(``, `*NOVEDADES DE LA GUARDIA*`, ``, contenidoReporte);
    partesReporteFinal.push(``, `*PROTECCIÓN CIVIL ${(municipio || '').toUpperCase()}*`);

    setReporteGenerado(partesReporteFinal.join('\n').trim());
    setEsDialogOpenResultado(true);
    setTextoBotonCopiar('Copiar');
  }, [
    reportesFinalizados, 
    novedadesManuales, 
    estadisticasLocal, 
    settings, 
    activeGuard, 
    configuracionesGlobales, 
    roles, 
    templates, 
    configs,
    cloudDraft,
    isModuleDisabled
  ]);

  const manejarCopiarAlPortapapeles = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(reporteGenerado);
      setTextoBotonCopiar('Copiado');
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setTextoBotonCopiar('Copiar'), 2000);
    } catch (error) {
      console.error('Error copiando reporte:', error);
      toast.error('No se pudo copiar al portapapeles.');
    }
  }, [reporteGenerado]);

  const manejarExportarWord = useCallback(async () => {
    if (!reporteGenerado) return;
    try {
      const { exportReportToWord } = await import('@/lib/export-word');
      const fechaParaNombre = parseGuardPeriodStartDate(settings.guard_period);
      const fechaValida = !isNaN(fechaParaNombre.getTime()) ? fechaParaNombre : new Date();
      const filename = `Reporte de Cierre - ${format(fechaValida, 'dd.MM.yyyy')}`;
      await exportReportToWord(reporteGenerado, filename);
      toast.success('Reporte exportado a Word con éxito');
    } catch (error) {
      console.error('Error exportando reporte a Word:', error);
      toast.error('No se pudo exportar el reporte a Word.');
    }
  }, [reporteGenerado, settings.guard_period]);

  const manejarFinalizarYGuardar = async () => {
    if (finalizingRef.current) return;
    if (!reporteGenerado || !activeGuard) {
      toast.error('No hay contenido de reporte o guardia activa para finalizar.');
      return;
    }

    finalizingRef.current = true;
    setIsFinalizing(true);
    try {
      const reportId = generateId();
      const now = new Date();
      const periodStart = parseGuardPeriodStartDate(settings.guard_period, now);
      const archiveDate = periodStart !== now
        ? new Date(periodStart.getFullYear(), periodStart.getMonth(), periodStart.getDate(), 8, 0, 0)
        : now;

      const isoDate20 = archiveDate.toISOString().split('.')[0] + 'Z';
      const fullIsoDate = now.toISOString();

      const statsResult = calcularEstadisticasPeriodo(
        reportesFinalizados,
        templates,
        configs,
        configuracionesGlobales,
        addresses,
        settings.guard_period,
        settings.guard_shift_duration
      );
      const statsObj = Object.fromEntries(statsResult.totalStats.entries());
      const archivedReportIds = reportesFinalizados.map((report) => report.id);
      const guardSummary = settings.guard_period || `Reporte de Guardia ${activeGuard.id}`;
      const guardGroupName = activeGuard.id.split(' ')[0] || activeGuard.id || '';

      await saveGuardReport({
        id: reportId,
        date: isoDate20,
        generated_at: fullIsoDate,
        summary: guardSummary,
        content: reporteGenerado,
        guard_group: guardGroupName,
        workspace_id: '', 
        statistics: statsObj,
        report_ids: archivedReportIds,
        has_archived_reports: true,
      });

      // Archivar los reportes finalizados de esta guardia en lugar de eliminarlos,
      // preservando el respaldo completo en la nube y la precisión estadística por día.
      await archiveReports(archivedReportIds, {
        guard_report_id: reportId,
        guard_period: guardSummary,
        guard_group: activeGuard.id,
        archived_at: fullIsoDate,
      });

      await saveSettings({ 
        is_guard_open: false,
        guard_period: '', 
        active_guard_id: '',
        final_report_manual_novedades: [], 
        final_report_statistics: '', 
        orden_del_dia_draft: null, 
      });

      setEsDialogOpenConfirmarGuardar(false);
      setEsDialogOpenResultado(false);
      setTabActiva('history'); 
      setEstadisticasLocal('');
      toast.success('Guardia finalizada y novedades respaldadas en el historial.');
    } catch (error) {
      console.error('Error al finalizar y guardar', error);
      toast.error('Error al finalizar la guardia.');
    } finally {
      finalizingRef.current = false;
      setIsFinalizing(false);
    }
  };

  return {
    reporteGenerado,
    esDialogOpenResultado,
    setEsDialogOpenResultado,
    esDialogOpenConfirmarGuardar,
    setEsDialogOpenConfirmarGuardar,
    textoBotonCopiar,
    isFinalizing,
    manejarGenerarReporte,
    manejarCopiarAlPortapapeles,
    manejarExportarWord,
    manejarFinalizarYGuardar
  };
}



