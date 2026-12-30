import { describe, it, expect } from 'vitest';
import {
  isReportArchived,
  getReportArchiveMeta,
  getReportStatisticsOverride,
  buildArchivedFormData,
  buildStatisticsOverrideFormData,
  filterActiveReports,
  filterArchivedReports,
} from '../archive';
import {
  calcularEstadisticasMensuales,
  obtenerCategoriasReporte,
} from '@/lib/estadisticas-utils';
import type { GuardReport, Report, Template } from '@/lib/types';

function makeReport(overrides: Partial<Report> = {}): Report {
  return {
    id: 'rep-1',
    workspace_id: 'ws-1',
    template_id: 'tpl-1',
    title: 'Accidente de tránsito',
    content: 'Contenido original protegido',
    is_relevant: false,
    status: 'Finalizado',
    timestamp: new Date(2026, 2, 31, 14, 0).toISOString(),
    form_data: {
      Fecha: '31/03/2026',
      Hora: '14:00 HLV',
      Guardia: 'Guardia A',
    },
    ...overrides,
  };
}

const sampleTemplate: Template = {
  id: 'tpl-1',
  workspace_id: 'ws-1',
  name: 'Accidente',
  content: '{Fecha}',
  type: 'normal',
  is_active: true,
  statistics_category: '2.1 COLISIÓN VEHÍCULO-MOTO',
};

describe('Report cloud archiving helpers', () => {
  it('marks reports as archived without mutating original form_data fields', () => {
    const original = makeReport();
    expect(isReportArchived(original)).toBe(false);
    expect(getReportArchiveMeta(original)).toBeNull();

    const archivedFormData = buildArchivedFormData(
      original.form_data as Record<string, unknown>,
      {
        guard_report_id: 'guard-rep-99',
        guard_period: '31/03/2026 AL 02/04/2026',
        guard_group: 'Guardia A',
        archived_at: '2026-04-02T12:00:00.000Z',
      }
    );

    const archivedReport: Report = { ...original, form_data: archivedFormData as any };
    expect(isReportArchived(archivedReport)).toBe(true);
    expect(archivedReport.form_data?.Fecha).toBe('31/03/2026');
    expect(archivedReport.form_data?.Guardia).toBe('Guardia A');
    expect(getReportArchiveMeta(archivedReport)).toEqual({
      archived: true,
      archived_at: '2026-04-02T12:00:00.000Z',
      guard_report_id: 'guard-rep-99',
      guard_period: '31/03/2026 AL 02/04/2026',
      guard_group: 'Guardia A',
    });
  });

  it('separates active and archived reports cleanly', () => {
    const active = makeReport({ id: 'active-1' });
    const archived = makeReport({
      id: 'archived-1',
      form_data: buildArchivedFormData({}, { guard_report_id: 'gr-1' }) as any,
    });

    expect(filterActiveReports([active, archived]).map((r) => r.id)).toEqual(['active-1']);
    expect(filterArchivedReports([active, archived]).map((r) => r.id)).toEqual(['archived-1']);
  });

  it('supports manual statistics override, empty override, and reset to automatic', () => {
    const base = makeReport();
    expect(getReportStatisticsOverride(base)).toBeNull();

    // Override with categories (including duplicates for multiple occurrences)
    const overriddenFd = buildStatisticsOverrideFormData(base.form_data as Record<string, unknown>, [
      '2.2 colisión vehículo-vehículo',
      '2.2 COLISIÓN VEHÍCULO-VEHÍCULO',
    ]);
    const overriddenReport: Report = { ...base, form_data: overriddenFd as any };
    expect(getReportStatisticsOverride(overriddenReport)).toEqual([
      '2.2 COLISIÓN VEHÍCULO-VEHÍCULO',
      '2.2 COLISIÓN VEHÍCULO-VEHÍCULO',
    ]);
    // Original form_data remains untouched
    expect(overriddenReport.form_data?.Fecha).toBe('31/03/2026');

    // Empty override explicitly clears all statistics (not null!)
    const clearedFd = buildStatisticsOverrideFormData(overriddenFd, []);
    const clearedReport: Report = { ...base, form_data: clearedFd as any };
    expect(getReportStatisticsOverride(clearedReport)).toEqual([]);

    // Reset to null restores automatic calculation
    const resetFd = buildStatisticsOverrideFormData(clearedFd, null);
    const resetReport: Report = { ...base, form_data: resetFd as any };
    expect(getReportStatisticsOverride(resetReport)).toBeNull();
  });
});

describe('Statistics accuracy with archived reports, overrides, and legacy guard_history', () => {
  it('attributes archived reports across a 48h shift crossing month boundaries to their exact days and avoids double-counting GuardReport', () => {
    const guardReportId = 'guard-close-march-april';

    const repMarch31 = makeReport({
      id: 'rep-mar-31',
      form_data: buildArchivedFormData(
        { Fecha: '31/03/2026', Hora: '15:00 HLV' },
        { guard_report_id: guardReportId }
      ) as any,
    });

    // April 1 at 01:30 -> in 'statistical' mode belongs to March 31, in 'standard' mode belongs to April 1!
    const repApril1Early = makeReport({
      id: 'rep-apr-01-early',
      form_data: buildArchivedFormData(
        { Fecha: '01/04/2026', Hora: '01:30 HLV' },
        { guard_report_id: guardReportId }
      ) as any,
    });

    const repApril1Day = makeReport({
      id: 'rep-apr-01-day',
      form_data: buildArchivedFormData(
        { Fecha: '01/04/2026', Hora: '10:00 HLV' },
        { guard_report_id: guardReportId }
      ) as any,
    });

    const guardReport: GuardReport = {
      id: guardReportId,
      workspace_id: 'ws-1',
      date: '2026-03-31T08:00:00Z',
      generated_at: '2026-04-02T08:00:00Z',
      guard_group: 'Guardia A',
      content: 'Cierre consolidado',
      statistics: {
        '2.1 COLISIÓN VEHÍCULO-MOTO': 3,
      },
      report_ids: ['rep-mar-31', 'rep-apr-01-early', 'rep-apr-01-day'],
      has_archived_reports: true,
    };

    const allReports = [repMarch31, repApril1Early, repApril1Day];

    // Statistical mode (03:00 cutoff): March 31 gets 2 (repMarch31 + repApril1Early), April 1 gets 1
    const marchStat = calcularEstadisticasMensuales(
      allReports,
      [sampleTemplate],
      {},
      2, // March (0-indexed)
      2026,
      'statistical',
      {},
      [guardReport]
    );
    const aprilStat = calcularEstadisticasMensuales(
      allReports,
      [sampleTemplate],
      {},
      3, // April
      2026,
      'statistical',
      {},
      [guardReport]
    );

    expect(marchStat.get('2.1 COLISIÓN VEHÍCULO-MOTO')?.get(31)).toBe(2);
    expect(aprilStat.get('2.1 COLISIÓN VEHÍCULO-MOTO')?.get(1)).toBe(1);

    // Standard mode (00:00 cutoff): March 31 gets 1, April 1 gets 2 (NO double counting from guardReport!)
    const marchStd = calcularEstadisticasMensuales(
      allReports,
      [sampleTemplate],
      {},
      2,
      2026,
      'standard',
      {},
      [guardReport]
    );
    const aprilStd = calcularEstadisticasMensuales(
      allReports,
      [sampleTemplate],
      {},
      3,
      2026,
      'standard',
      {},
      [guardReport]
    );

    expect(marchStd.get('2.1 COLISIÓN VEHÍCULO-MOTO')?.get(31)).toBe(1);
    expect(aprilStd.get('2.1 COLISIÓN VEHÍCULO-MOTO')?.get(1)).toBe(2);
  });

  it('preserves legacy GuardReport statistics when no individual archived reports exist', () => {
    const legacyGuard: GuardReport = {
      id: 'legacy-guard-1',
      workspace_id: 'ws-1',
      date: '2026-01-10T12:00:00Z',
      generated_at: '2026-01-11T08:00:00Z',
      guard_group: 'Guardia B',
      content: 'Cierre antiguo',
      statistics: {
        '12 AUXILIO VIAL': 4,
      },
    };

    const janStats = calcularEstadisticasMensuales(
      [],
      [sampleTemplate],
      {},
      0, // January
      2026,
      'statistical',
      {},
      [legacyGuard]
    );

    expect(janStats.get('12 AUXILIO VIAL')?.get(10)).toBe(4);
  });

  it('uses _statistics_override in obtenerCategoriasReporte even if template is missing, and respects ignoreOverride', () => {
    const overridden = makeReport({
      form_data: buildStatisticsOverrideFormData(
        { Fecha: '15/02/2026', Hora: '10:00 HLV' },
        ['16.2 INCENDIOS DE VIVIENDA', '16.2 INCENDIOS DE VIVIENDA']
      ) as any,
    });

    // Even without template, override applies!
    expect(obtenerCategoriasReporte(overridden, undefined)).toEqual([
      '16.2 INCENDIOS DE VIVIENDA',
      '16.2 INCENDIOS DE VIVIENDA',
    ]);

    // With ignoreOverride: true, falls back to template's automatic category
    expect(
      obtenerCategoriasReporte(overridden, sampleTemplate, undefined, {}, [], { ignoreOverride: true })
    ).toEqual(['2.1 COLISIÓN VEHÍCULO-MOTO']);

    // Cleared override ([]) returns empty array instead of template category
    const cleared = makeReport({
      form_data: buildStatisticsOverrideFormData(
        { Fecha: '15/02/2026', Hora: '10:00 HLV' },
        []
      ) as any,
    });
    expect(obtenerCategoriasReporte(cleared, sampleTemplate)).toEqual([]);
  });
});
