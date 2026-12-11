'use client';

import { useState, useMemo } from 'react';
import { useReports } from '@/hooks/novedades';
import { useActiveGuard } from '@/hooks/guardias';
import { useRoles } from '@/hooks/personal';
import { useTemplates } from '@/hooks/plantillas';
import { useFieldDefinitions } from '@/hooks/configuracion';
import { useAddresses } from '@/hooks/direcciones';
import { findValueInform_data } from '@/lib/report-sorter';

// Sub-hooks
import { useManualNovedades } from './use-manual-novedades';
import { useReporteFinalStats } from './use-reporte-final-stats';
import { useReporteFinalHistory } from './use-reporte-final-history';
import { useReporteFinalGenerator } from './use-reporte-final-generator';

export function useReporteFinal() {
  // 1. Data Hooks
  const {
    reports: allReports,
    activeReports,
    archivedReports,
    archiveReports,
    updateReportStatisticsOverride,
    isLoaded: reportsLoaded,
  } = useReports();
  const {
    guardsLoaded,
    activeGuard,
    settings,
    saveSettings,
    isLoaded: guardIsLoaded,
    settingsLoaded,
  } = useActiveGuard();
  const { roles, isLoaded: rolesLoadedHook } = useRoles();
  const { templates, configs, isLoaded: templatesLoaded } = useTemplates();
  const { definitions, isLoaded: definitionsLoaded } = useFieldDefinitions();
  const { addresses, isLoaded: addressesLoaded } = useAddresses();

  // 2. Local UI State
  const [tabActiva, setTabActiva] = useState('generate');

  // 3. Common Memos
  const configuracionesGlobales = useMemo(() => {
    const settingsMap: Record<string, string> = {};
    Object.keys(definitions).forEach((key) => {
      if (definitions[key]?.value) {
        settingsMap[key] = definitions[key]!.value!;
      }
    });

    return Object.values(configs).reduce(
      (acc: any, config: any) => {
        Object.keys(config.fields).forEach((fieldName) => {
          const field = config.fields[fieldName];
          if (field && field.type === 'predefined' && field.value) {
            acc[fieldName] = field.value;
          }
        });
        return acc;
      },
      settingsMap
    );
  }, [configs, definitions]);

  const reportesFinalizados = useMemo(() => {
    const currentGuardId = activeGuard?.id;
    return activeReports.filter((report) => {
      if (report.status !== 'Finalizado') return false;
      if (currentGuardId) {
        const reportGuard = findValueInform_data(report.form_data, 'Guardia');
        const finalizedByGuard = report.form_data?._finalized_by_guard || (report.form_data as any)?.finalized_by_guard;

        const matchCreator = reportGuard && String(reportGuard).trim().toUpperCase() === String(currentGuardId).trim().toUpperCase();
        const matchFinalizer = finalizedByGuard && String(finalizedByGuard).trim().toUpperCase() === String(currentGuardId).trim().toUpperCase();

        if (!matchCreator && !matchFinalizer) {
          return false;
        }
      }
      return true;
    });
  }, [activeReports, activeGuard?.id]);

  // 4. Orchestrate Sub-hooks
  const manual = useManualNovedades({ settings, saveSettings, settingsLoaded });
  
  const history = useReporteFinalHistory();

  const stats = useReporteFinalStats({
    settings,
    saveSettings,
    settingsLoaded,
    reportesFinalizados,
    templates,
    configs,
    configuracionesGlobales,
    addresses,
  });

  const generator = useReporteFinalGenerator({
    reportesFinalizados,
    novedadesManuales: manual.novedadesManuales,
    estadisticasLocal: stats.estadisticasLocal,
    activeGuard,
    settings,
    saveSettings,
    saveGuardReport: history.saveGuardReport,
    archiveReports,
    templates,
    configs,
    configuracionesGlobales,
    addresses,
    roles,
    setTabActiva,
    setEstadisticasLocal: stats.setEstadisticasLocal
  });

  const estaCargado =
    reportsLoaded &&
    guardsLoaded &&
    settingsLoaded &&
    rolesLoadedHook &&
    templatesLoaded &&
    definitionsLoaded &&
    addressesLoaded &&
    guardIsLoaded &&
    history.historialLoaded;

  return {
    // Shared state
    tabActiva,
    setTabActiva,
    estaCargado,
    
    // Manual novelties
    ...manual,

    // History
    ...history,
    
    // Stats
    ...stats,

    // Generator
    ...generator,

    // Re-exposing for UI
    reportesFinalizados,
    allReports,
    archivedReports,
    templates,
    configs,
    configuracionesGlobales,
    addresses,
    updateReportStatisticsOverride,
  };
}

export type UseReporteFinalReturn = ReturnType<typeof useReporteFinal>;
