import { describe, it, expect } from 'vitest';
import {
  buildPredefinedConfigMap,
  resolveActiveGuardContext,
  resolveGuardLeaders,
  parseGuardPeriodStartDate,
  getSortableItemDate,
} from '../guard-context';
import type { AppSettings, Guard, Report } from '@/lib/types';

describe('guard-context helpers', () => {
  it('merges global definitions with predefined template fields', () => {
    const map = buildPredefinedConfigMap(
      { Municipio: { type: 'text', value: 'Urbaneja' } as any },
      {
        tpl1: {
          fields: {
            Estado: { type: 'predefined', value: 'Anzoátegui' } as any,
            Hora: { type: 'time-hlv', value: '08:00' } as any,
          },
          sections: [],
          layout: [],
        },
      }
    );

    expect(map).toEqual({ Municipio: 'Urbaneja', Estado: 'Anzoátegui' });
  });

  it('prefers matching cloud draft over settings draft and falls back to activeGuard when orden-del-dia is disabled', () => {
    const cloudDraft: AppSettings['orden_del_dia_draft'] = {
      guard_id: 'A',
      staff: { Director: [{ id: '1', name: 'Ana Gómez', rank: 'OPC I' } as any] },
      es_jefe_encargado: true,
    } as any;
    const activeGuard: Guard = {
      id: 'A',
      staff: { Director: [{ id: '2', name: 'Carlos Ruiz', rank: 'OPC II' } as any] },
    } as any;

    const enabled = resolveActiveGuardContext(
      { active_guard_id: 'A' },
      cloudDraft,
      activeGuard,
      false
    );
    expect(enabled.guardId).toBe('A');
    expect(enabled.isJefeEncargado).toBe(true);
    expect(resolveGuardLeaders(enabled.staff).directorName).toBe('OPC I Ana Gómez');

    const disabled = resolveActiveGuardContext(
      { active_guard_id: 'A' },
      cloudDraft,
      activeGuard,
      true
    );
    expect(disabled.isJefeEncargado).toBe(false);
    expect(resolveGuardLeaders(disabled.staff).directorName).toBe('OPC II Carlos Ruiz');
  });

  it('parses guard period start dates and sorts reports/manual items consistently', () => {
    const start = parseGuardPeriodStartDate('06/12/2026 AL 08/12/2026');
    expect(start.getFullYear()).toBe(2026);
    expect(start.getMonth()).toBe(11);
    expect(start.getDate()).toBe(6);

    const report: Report = {
      id: 'r1',
      workspace_id: 'ws',
      template_id: 't1',
      title: 'Test',
      timestamp: '2026-12-06T00:00:00Z',
      content: '',
      is_relevant: false,
      form_data: { Fecha: '06/12/2026', Hora: '14:30 HLV' },
    };
    const reportDate = getSortableItemDate(report);
    expect(reportDate.getHours()).toBe(14);
    expect(reportDate.getMinutes()).toBe(30);

    const manualDate = getSortableItemDate({ date: '2026-12-06T00:00:00', time: '09:15 HLV' });
    expect(manualDate.getHours()).toBe(9);
    expect(manualDate.getMinutes()).toBe(15);
  });
});
