import { describe, it, expect } from 'vitest';
import { getLogicalState, ensureParsed, commonConflictHandler } from '../db';
import { reportsSchema } from '../schemas';

describe('Database schemas and conflict resolution', () => {
  it('reportsSchema has version 4 and compound index on [workspace_id, timestamp]', () => {
    expect(reportsSchema.version).toBe(4);
    expect(reportsSchema.indexes).toContainEqual(['workspace_id', 'timestamp']);
    expect(reportsSchema.properties.timestamp.maxLength).toBe(50);
  });

  describe('getLogicalState', () => {
    it('strips internal metadata (_rev, _meta, modified) while preserving _deleted', () => {
      const doc = {
        id: 'rep-1',
        workspace_id: 'ws-1',
        title: 'Incidente',
        _rev: '1-abcdef',
        _meta: { lwt: 123 },
        modified: '2026-09-20T10:00:00Z',
        _deleted: false,
      };

      const logical = getLogicalState(doc);
      expect(logical).toEqual({
        id: 'rep-1',
        workspace_id: 'ws-1',
        title: 'Incidente',
        _deleted: false,
      });
      expect(logical._rev).toBeUndefined();
      expect(logical.modified).toBeUndefined();
    });

    it('parses stringified JSON fields when cleaning', () => {
      const doc = {
        id: 'cfg-1',
        workspace_id: 'ws-1',
        data: JSON.stringify({ active_guard_id: 'g-1' }),
      };

      const logical = getLogicalState(doc);
      expect(logical.data).toEqual({ active_guard_id: 'g-1' });
    });
  });

  describe('ensureParsed', () => {
    it('ensures json fields that are strings become parsed objects', () => {
      const raw = {
        id: 'r-1',
        form_data: '{"fieldA": "valueA"}',
        sections: '[{"title": "Sec 1"}]',
      };

      const parsed = ensureParsed(raw);
      expect(parsed.form_data).toEqual({ fieldA: 'valueA' });
      expect(parsed.sections).toEqual([{ title: 'Sec 1' }]);
    });
  });

  describe('commonConflictHandler', () => {
    it('isEqual returns true when data is identical despite differing metadata', () => {
      const local = {
        id: 'item-1',
        workspace_id: 'ws-1',
        data: { a: 1, b: 2 },
        modified: '2026-09-20T10:00:00Z',
        _rev: '1-local',
      };

      const master = {
        id: 'item-1',
        workspace_id: 'ws-1',
        data: { a: 1, b: 2 },
        modified: '2026-09-20T11:00:00Z',
        _rev: '2-master',
      };

      expect(commonConflictHandler.isEqual(local, master)).toBe(true);
    });

    it('resolve retains cloud modified timestamp and merges data objects', async () => {
      const local = {
        id: 'settings',
        workspace_id: 'ws-1',
        data: { new_setting: 'yes' },
        modified: '2026-09-20T12:00:00Z',
      };

      const master = {
        id: 'settings',
        workspace_id: 'ws-1',
        data: { existing_setting: 'persisted' },
        modified: '2026-09-20T12:05:00Z',
      };

      const resolved = await commonConflictHandler.resolve({
        realMasterState: master,
        newDocumentState: local,
      });

      expect(resolved.modified).toBe('2026-09-20T12:05:00Z');
      expect(resolved.data).toEqual({
        existing_setting: 'persisted',
        new_setting: 'yes',
      });
    });

    it('merges concurrent report photos by id and preserves cloud archive metadata in form_data', async () => {
      const master = {
        id: 'rep-42',
        workspace_id: 'ws-1',
        modified: '2026-12-12T10:05:00Z',
        photos: [
          { id: 'p1', url: 'https://cdn/ws-1/rep-42/p1.jpg', pending_upload: false },
          { id: 'p2', url: 'https://cdn/ws-1/rep-42/p2.jpg', pending_upload: false },
        ],
        form_data: {
          Lugar: 'Av. Bolívar',
          _archived: true,
          _guard_report_id: 'gr-9',
          _statistics_override: ['Accidente de Tránsito'],
          _template_snapshot: { id: 'tpl-1', name: 'Accidente', content: '...' },
        },
      };

      const local = {
        id: 'rep-42',
        workspace_id: 'ws-1',
        modified: '2026-12-12T10:00:00Z',
        photos: [
          { id: 'p1', url: '', pending_upload: true },
          { id: 'p3', url: 'https://cdn/ws-1/rep-42/p3.jpg', pending_upload: false },
        ],
        form_data: {
          Lugar: 'Av. Principal',
        },
      };

      const resolved = await commonConflictHandler.resolve({
        realMasterState: master,
        newDocumentState: local,
      });

      expect(resolved.photos.map((p: any) => p.id)).toEqual(['p1', 'p2', 'p3']);
      expect(resolved.photos.find((p: any) => p.id === 'p1')?.url).toBe('https://cdn/ws-1/rep-42/p1.jpg');
      expect(resolved.form_data.Lugar).toBe('Av. Principal');
      expect(resolved.form_data._archived).toBe(true);
      expect(resolved.form_data._guard_report_id).toBe('gr-9');
      expect(resolved.form_data._statistics_override).toEqual(['Accidente de Tránsito']);
      expect(resolved.form_data._template_snapshot).toEqual({ id: 'tpl-1', name: 'Accidente', content: '...' });
    });
  });
});
