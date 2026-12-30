import { describe, it, expect, beforeEach } from 'vitest';
import { computeLineDiff, computeTemplateChanges } from '../template-audit';
import {
  authorizeCloudTemplateDelete,
  consumeCloudTemplateDeleteAuthorization,
  isCloudTemplateDeleteAuthorized,
  resetCloudTemplateDeleteAuthorizations,
} from '../cloud-delete-guard';

describe('template-audit change detection & diff engine', () => {
  it('summarizes INSERT and DELETE audit entries cleanly', () => {
    const created = computeTemplateChanges(null, {
      id: 't1',
      name: 'Incendio',
      content: '*INCENDIO*\n{Fecha}',
    });
    expect(created.changedSummaries).toEqual(['Plantilla creada']);
    expect(created.contentChanged).toBe(true);

    const deleted = computeTemplateChanges(
      {
        id: 't1',
        name: 'Incendio',
        content: '*INCENDIO*\n{Fecha}',
      },
      null
    );
    expect(deleted.changedSummaries).toEqual(['Plantilla eliminada']);
    expect(deleted.contentChanged).toBe(true);
  });

  it('detects content, metadata, and statistics rule changes on UPDATE', () => {
    const diff = computeTemplateChanges(
      {
        name: 'Accidente',
        type: 'normal',
        is_active: true,
        content: 'Línea 1\nLínea 2',
        statistics_category: '2.1 COLISIÓN',
        statistics_rules: [{ field_id: 'a', operator: '=', condition: '1', category: 'X' }],
      },
      {
        name: 'Accidente de tránsito',
        type: 'relevante',
        is_active: true,
        content: 'Línea 1\nLínea 2 modificada',
        statistics_category: '2.2 COLISIÓN',
        statistics_rules: [],
      }
    );

    expect(diff.contentChanged).toBe(true);
    expect(diff.changedSummaries).toContain('Contenido');
    expect(diff.changedSummaries).toContain('Nombre');
    expect(diff.changedSummaries).toContain('Tipo');
    expect(diff.changedSummaries).toContain('Categoría estadística');
    expect(diff.changedSummaries).toContain('Reglas estadísticas');

    const nameChange = diff.fieldChanges.find((c) => c.field === 'name');
    expect(nameChange).toMatchObject({
      oldValue: 'Accidente',
      newValue: 'Accidente de tránsito',
    });

    const rulesChange = diff.fieldChanges.find((c) => c.field === 'statistics_rules');
    expect(rulesChange).toMatchObject({
      oldValue: '1 regla(s)',
      newValue: '0 regla(s)',
    });
  });

  it('computes accurate LCS line-by-line diffs with line numbers', () => {
    const oldText = 'Encabezado\nFecha: {Fecha}\nHora: {Hora}\nPie';
    const newText = 'Encabezado\nFecha: {Fecha}\nMunicipio: {Municipio}\nHora: {Hora}\nPie actualizado';

    const lines = computeLineDiff(oldText, newText);

    expect(lines.filter((l) => l.type === 'added').map((l) => l.text)).toEqual([
      'Municipio: {Municipio}',
      'Pie actualizado',
    ]);
    expect(lines.filter((l) => l.type === 'removed').map((l) => l.text)).toEqual(['Pie']);
    expect(lines.filter((l) => l.type === 'same').map((l) => l.text)).toEqual([
      'Encabezado',
      'Fecha: {Fecha}',
      'Hora: {Hora}',
    ]);
  });
});

describe('cloud-delete-guard protection against local clearAllTemplates', () => {
  beforeEach(() => {
    resetCloudTemplateDeleteAuthorizations();
  });

  it('blocks unauthorized cloud template deletions (e.g., local Limpiar Plantillas) and allows single authorized deletes once', () => {
    expect(isCloudTemplateDeleteAuthorized('tpl-1')).toBe(false);
    expect(consumeCloudTemplateDeleteAuthorization('tpl-1')).toBe(false);

    authorizeCloudTemplateDelete('tpl-1');
    expect(isCloudTemplateDeleteAuthorized('tpl-1')).toBe(true);
    expect(consumeCloudTemplateDeleteAuthorization('tpl-1')).toBe(true);
    // Consumed on first use so subsequent purges remain blocked
    expect(consumeCloudTemplateDeleteAuthorization('tpl-1')).toBe(false);
  });
});
