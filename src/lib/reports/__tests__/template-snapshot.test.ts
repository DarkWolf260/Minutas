import { describe, it, expect } from 'vitest';
import {
  createTemplateSnapshot,
  getReportTemplateSnapshot,
  resolveReportTemplate,
  resolveTemplateForStats,
} from '../template-snapshot';
import { calcularEstadisticasMensuales, obtenerCategoriasReporte } from '@/lib/estadisticas-utils';
import type { Report, Template } from '@/lib/types';

const originalTemplate: Template = {
  id: 'tpl-old-123',
  workspace_id: null,
  name: 'Reporte del estado del tiempo',
  content: '*REPORTE DEL ESTADO DEL TIEMPO*\nFecha: {Fecha}\nHora: {Hora}\nDescripción: {Descripción}',
  type: 'normal',
  is_active: true,
  statistics_category: '15 EVENTOS METEREOLÓGICOS',
};

function makeReport(overrides: Partial<Report> = {}): Report {
  return {
    id: 'rep-1',
    workspace_id: 'ws-1',
    template_id: originalTemplate.id,
    title: 'Reporte del estado del tiempo',
    content: '*REPORTE DEL ESTADO DEL TIEMPO*\nFecha: 25/11/2026\nHora: 08:10 HLV',
    is_relevant: false,
    status: 'En proceso',
    timestamp: new Date(2026, 10, 25, 8, 10).toISOString(),
    form_data: {
      Fecha: '25/11/2026',
      Hora: '08:10 HLV',
      Descripción: 'Cielo despejado',
      _template_snapshot: createTemplateSnapshot(originalTemplate) as any,
    },
    ...overrides,
  };
}

describe('Template snapshot backup and resilient resolution', () => {
  it('falls back to embedded _template_snapshot when the template is deleted', () => {
    const report = makeReport();
    const resolved = resolveReportTemplate(report, [], {}, {});

    expect(resolved.source).toBe('snapshot_deleted');
    expect(resolved.template?.name).toBe('Reporte del estado del tiempo');
    expect(resolved.config?.fields['Descripción']).toBeDefined();
    expect(resolved.canUpdateToLive).toBe(false);
  });

  it('reconnects automatically when the exact same template is deleted and re-uploaded with a new ID', () => {
    const reuploadedTemplate: Template = {
      ...originalTemplate,
      id: 'tpl-new-999', // brand new ID after delete + re-upload
    };

    // Works for reports with snapshot
    const reportWithSnap = makeReport();
    const res1 = resolveReportTemplate(reportWithSnap, [reuploadedTemplate], {}, {});
    expect(res1.source).toBe('reuploaded');
    expect(res1.template?.id).toBe('tpl-new-999');

    // Also works for legacy reports WITHOUT snapshot (matched by normalized title)
    const legacyReport = makeReport({
      form_data: { Fecha: '25/11/2026', Hora: '08:10 HLV' },
    });
    expect(getReportTemplateSnapshot(legacyReport)).toBeNull();

    const res2 = resolveReportTemplate(legacyReport, [reuploadedTemplate], {}, {});
    expect(res2.source).toBe('reuploaded');
    expect(res2.template?.id).toBe('tpl-new-999');
  });

  it('protects existing reports with their snapshot when a template is modified, allowing opt-in to the live version', () => {
    const modifiedTemplate: Template = {
      ...originalTemplate,
      content: '*REPORTE ACTUALIZADO*\nFecha: {Fecha}\nNuevo Campo: {Clima}',
    };
    const report = makeReport();

    // Default: protects original snapshot and offers opt-in
    const protectedRes = resolveReportTemplate(report, [modifiedTemplate], {}, {});
    expect(protectedRes.source).toBe('snapshot_modified');
    expect(protectedRes.template?.content).toBe(originalTemplate.content);
    expect(protectedRes.canUpdateToLive).toBe(true);
    expect(protectedRes.liveCandidate?.id).toBe(modifiedTemplate.id);

    // Opt-in: preferLive switches to the modified live template
    const updatedRes = resolveReportTemplate(report, [modifiedTemplate], {}, {}, { preferLive: true });
    expect(updatedRes.source).toBe('live');
    expect(updatedRes.template?.content).toBe(modifiedTemplate.content);
    expect(updatedRes.config?.fields['Clima']).toBeDefined();
  });

  it('falls back to snapshot when the live template has fatal syntax errors', () => {
    const brokenLiveTemplate: Template = {
      ...originalTemplate,
      content: '*ROTO* {CampoSinCerrar :::if Estatus == "Finalizado"::: sin cierre',
    };
    const report = makeReport();

    const resolved = resolveReportTemplate(report, [brokenLiveTemplate], {}, {});
    expect(resolved.source).toBe('snapshot_broken_live');
    expect(resolved.liveHasSyntaxError).toBe(true);
    expect(resolved.canUpdateToLive).toBe(false);
    expect(resolved.template?.content).toBe(originalTemplate.content);
  });

  it('returns missing cleanly for legacy reports without snapshot when template is deleted', () => {
    const legacyReport = makeReport({
      form_data: { Fecha: '25/11/2026', Hora: '08:10 HLV' },
    });

    const resolved = resolveReportTemplate(legacyReport, [], {}, {});
    expect(resolved.source).toBe('missing');
    expect(resolved.template).toBeNull();
  });

  it('preserves statistics when a template is deleted (via snapshot) or deleted & re-uploaded with a new ID', () => {
    const finalizedReport = makeReport({ status: 'Finalizado' });

    // 1. Deleted template -> statistics still computed from embedded snapshot!
    const statsWithDeletedTpl = calcularEstadisticasMensuales(
      [finalizedReport],
      [],
      {},
      10, // November (0-indexed)
      2026,
      'statistical'
    );
    expect(statsWithDeletedTpl.get('15 EVENTOS METEREOLÓGICOS')?.get(25)).toBe(1);
    expect(obtenerCategoriasReporte(finalizedReport, undefined)).toEqual([
      '15 EVENTOS METEREOLÓGICOS',
    ]);

    // 2. Deleted & re-uploaded with new ID -> resolves to re-uploaded template even for legacy report without snapshot
    const legacyFinalized = makeReport({
      status: 'Finalizado',
      form_data: { Fecha: '25/11/2026', Hora: '08:10 HLV' },
    });
    const reuploadedTemplate: Template = {
      ...originalTemplate,
      id: 'tpl-reuploaded-456',
    };
    const resolvedForStats = resolveTemplateForStats(legacyFinalized, [reuploadedTemplate], {});
    expect(resolvedForStats.template?.id).toBe('tpl-reuploaded-456');

    const statsWithReuploaded = calcularEstadisticasMensuales(
      [legacyFinalized],
      [reuploadedTemplate],
      {},
      10,
      2026,
      'statistical'
    );
    expect(statsWithReuploaded.get('15 EVENTOS METEREOLÓGICOS')?.get(25)).toBe(1);
  });
});
