import { supabase } from '@/lib/supabase';
import { logger } from '@/lib/logger';
import { generateId } from '@/lib/utils/id';
import { triggerCloudSync } from '@/lib/db/replication';
import type { Template } from '@/lib/types';

export interface AdminCloudTemplate {
  id: string;
  workspace_id: string | null;
  name: string;
  content: string;
  type: 'normal' | 'relevante';
  is_active: boolean;
  statistics_category?: string | null;
  statistics_sub_categories?: string[] | null;
  statistics_rules?: any[] | null;
  disable_main_stat_on_apoyo?: boolean | null;
  disabled_sub_categories_on_apoyo?: string[] | null;
  modified?: string | null;
  _deleted?: boolean | null;
}

export interface TemplateAuditLog {
  id: string;
  table_name: string;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  record_id: string | null;
  user_id: string | null;
  user_email: string | null;
  old_data: Partial<AdminCloudTemplate> | null;
  new_data: Partial<AdminCloudTemplate> | null;
  created_at: string;
}

export interface TemplateFieldChange {
  field: string;
  label: string;
  oldValue: string;
  newValue: string;
}

export interface DiffLine {
  type: 'same' | 'added' | 'removed';
  text: string;
  oldLineNumber?: number;
  newLineNumber?: number;
}

function parseMaybeJson<T>(val: unknown): T | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val) as T;
    } catch {
      return null;
    }
  }
  return val as T;
}

function normalizeTemplateRow(row: any): AdminCloudTemplate {
  return {
    id: row.id,
    workspace_id: row.workspace_id ?? null,
    name: row.name || '',
    content: row.content || '',
    type: row.type === 'relevante' ? 'relevante' : 'normal',
    is_active: row.is_active !== undefined ? Boolean(row.is_active) : true,
    statistics_category: row.statistics_category ?? null,
    statistics_sub_categories: parseMaybeJson<string[]>(row.statistics_sub_categories),
    statistics_rules: parseMaybeJson<any[]>(row.statistics_rules),
    disable_main_stat_on_apoyo: row.disable_main_stat_on_apoyo ?? null,
    disabled_sub_categories_on_apoyo: parseMaybeJson<string[]>(row.disabled_sub_categories_on_apoyo),
    modified: row.modified ?? null,
    _deleted: Boolean(row._deleted),
  };
}

function sanitizeAuditPayload(
  template: Partial<Template | AdminCloudTemplate> | null | undefined
): Partial<AdminCloudTemplate> | null {
  if (!template) return null;
  return {
    id: template.id,
    workspace_id: template.workspace_id ?? null,
    name: template.name,
    content: template.content,
    type: template.type || 'normal',
    is_active: template.is_active !== undefined ? template.is_active : true,
    statistics_category: template.statistics_category ?? null,
    statistics_sub_categories: template.statistics_sub_categories ?? null,
    statistics_rules: template.statistics_rules ?? null,
    disable_main_stat_on_apoyo: template.disable_main_stat_on_apoyo ?? null,
    disabled_sub_categories_on_apoyo: template.disabled_sub_categories_on_apoyo ?? null,
    _deleted: (template as any)._deleted ?? false,
  };
}

/**
 * Records a template change in Supabase `public.audit_logs`.
 * Non-blocking: logs a warning if offline or lacking permissions so mutations never fail.
 */
export async function recordTemplateAuditLog(params: {
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  recordId: string;
  oldData?: Partial<Template | AdminCloudTemplate> | null;
  newData?: Partial<Template | AdminCloudTemplate> | null;
}): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return;

    const { error } = await supabase.from('audit_logs').insert({
      table_name: 'templates',
      action: params.action,
      record_id: params.recordId,
      user_id: user.id,
      user_email: user.email || null,
      old_data: sanitizeAuditPayload(params.oldData),
      new_data: sanitizeAuditPayload(params.newData),
    });

    if (error) {
      logger.warn('Could not write template audit log', {
        code: error.code,
        message: error.message,
      });
    }
  } catch (err) {
    logger.warn('Exception while writing template audit log', err);
  }
}

/**
 * Fetches all templates stored in Supabase `public.templates` (including soft-deleted rows)
 * for administrative inspection.
 */
export async function fetchAdminCloudTemplates(): Promise<{
  templates: AdminCloudTemplate[];
  error: string | null;
}> {
  try {
    const { data, error } = await supabase
      .from('templates')
      .select(
        'id, workspace_id, name, content, type, is_active, statistics_category, statistics_sub_categories, statistics_rules, disable_main_stat_on_apoyo, disabled_sub_categories_on_apoyo, modified, _deleted'
      )
      .order('name', { ascending: true });

    if (error) throw error;
    return {
      templates: (data || []).map(normalizeTemplateRow),
      error: null,
    };
  } catch (err: any) {
    logger.error('Failed to fetch admin cloud templates', err);
    return {
      templates: [],
      error: err?.message || 'Error al consultar las plantillas en la nube.',
    };
  }
}

/**
 * Fetches template change history from Supabase `public.audit_logs`.
 */
export async function fetchTemplateAuditLogs(limit = 200): Promise<{
  logs: TemplateAuditLog[];
  error: string | null;
}> {
  try {
    const { data, error } = await supabase
      .from('audit_logs')
      .select('id, table_name, action, record_id, user_id, user_email, old_data, new_data, created_at')
      .eq('table_name', 'templates')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw error;
    return {
      logs: (data || []) as TemplateAuditLog[],
      error: null,
    };
  } catch (err: any) {
    logger.error('Failed to fetch template audit logs', err);
    return {
      logs: [],
      error: err?.message || 'Error al consultar el historial de cambios.',
    };
  }
}

/**
 * Restores a soft-deleted template or reverts a cloud template to a previous snapshot from audit_logs.
 */
export async function restoreCloudTemplateVersion(
  target: Partial<AdminCloudTemplate> & { id: string; name: string; content: string },
  currentRow?: AdminCloudTemplate | null
): Promise<{ success: boolean; error?: string }> {
  try {
    const nowIso = new Date().toISOString();
    const payload = {
      id: target.id,
      workspace_id: target.workspace_id ?? null,
      name: target.name,
      content: target.content,
      type: target.type || 'normal',
      is_active: target.is_active !== undefined ? target.is_active : true,
      statistics_category: target.statistics_category ?? null,
      statistics_sub_categories: target.statistics_sub_categories ?? [],
      statistics_rules: target.statistics_rules ?? [],
      disable_main_stat_on_apoyo: target.disable_main_stat_on_apoyo ?? null,
      disabled_sub_categories_on_apoyo: target.disabled_sub_categories_on_apoyo ?? [],
      modified: nowIso,
      _deleted: false,
    };

    const { error } = await supabase
      .from('templates')
      .upsert(payload, { onConflict: 'id' });

    if (error) throw error;

    await recordTemplateAuditLog({
      action: currentRow ? 'UPDATE' : 'INSERT',
      recordId: target.id,
      oldData: currentRow || null,
      newData: payload,
    });

    triggerCloudSync();

    return { success: true };
  } catch (err: any) {
    logger.error('Failed to restore cloud template version', err);
    return {
      success: false,
      error: err?.message || 'No se pudo restaurar la plantilla en la nube.',
    };
  }
}

/**
 * Creates or updates a global cloud template (`workspace_id = null`) directly from Admin Panel,
 * logging the diff in `audit_logs` and triggering RxDB resync.
 */
export async function saveAdminCloudTemplate(
  input: Partial<AdminCloudTemplate> & { name: string; content: string },
  currentRow?: AdminCloudTemplate | null
): Promise<{ success: boolean; template?: AdminCloudTemplate; error?: string }> {
  const cleanName = input.name.trim();
  if (!cleanName || !input.content) {
    return { success: false, error: 'La plantilla debe tener nombre y contenido.' };
  }

  try {
    const nowIso = new Date().toISOString();
    const recordId = input.id || currentRow?.id || generateId('template');

    const payload = {
      id: recordId,
      workspace_id: null,
      name: cleanName,
      content: input.content,
      type: (input.type || currentRow?.type || 'normal') as 'normal' | 'relevante',
      is_active:
        input.is_active !== undefined
          ? Boolean(input.is_active)
          : currentRow?.is_active !== undefined
            ? Boolean(currentRow.is_active)
            : true,
      statistics_category:
        input.statistics_category !== undefined
          ? input.statistics_category
          : (currentRow?.statistics_category ?? null),
      statistics_sub_categories:
        input.statistics_sub_categories !== undefined
          ? input.statistics_sub_categories
          : (currentRow?.statistics_sub_categories ?? []),
      statistics_rules:
        input.statistics_rules !== undefined
          ? input.statistics_rules
          : (currentRow?.statistics_rules ?? []),
      disable_main_stat_on_apoyo:
        input.disable_main_stat_on_apoyo !== undefined
          ? input.disable_main_stat_on_apoyo
          : (currentRow?.disable_main_stat_on_apoyo ?? null),
      disabled_sub_categories_on_apoyo:
        input.disabled_sub_categories_on_apoyo !== undefined
          ? input.disabled_sub_categories_on_apoyo
          : (currentRow?.disabled_sub_categories_on_apoyo ?? []),
      modified: nowIso,
      _deleted: false,
    };

    const { data, error } = await supabase
      .from('templates')
      .upsert(payload, { onConflict: currentRow ? 'id' : 'name' })
      .select(
        'id, workspace_id, name, content, type, is_active, statistics_category, statistics_sub_categories, statistics_rules, disable_main_stat_on_apoyo, disabled_sub_categories_on_apoyo, modified, _deleted'
      )
      .single();

    if (error) throw error;

    const saved = normalizeTemplateRow(data || payload);

    await recordTemplateAuditLog({
      action: currentRow ? 'UPDATE' : 'INSERT',
      recordId: saved.id,
      oldData: currentRow || null,
      newData: saved,
    });

    triggerCloudSync();

    return { success: true, template: saved };
  } catch (err: any) {
    logger.error('Failed to save admin cloud template', err);
    return {
      success: false,
      error: err?.message || 'No se pudo guardar la plantilla en la nube.',
    };
  }
}

/**
 * Soft-deletes a cloud template (`_deleted = true`) from Admin Panel so it remains recoverable.
 */
export async function softDeleteAdminCloudTemplate(
  target: AdminCloudTemplate
): Promise<{ success: boolean; error?: string }> {
  try {
    const nowIso = new Date().toISOString();
    const { error } = await supabase
      .from('templates')
      .update({ _deleted: true, modified: nowIso })
      .eq('id', target.id);

    if (error) throw error;

    await recordTemplateAuditLog({
      action: 'DELETE',
      recordId: target.id,
      oldData: target,
      newData: { ...target, _deleted: true, modified: nowIso },
    });

    triggerCloudSync();

    return { success: true };
  } catch (err: any) {
    logger.error('Failed to soft-delete admin cloud template', err);
    return {
      success: false,
      error: err?.message || 'No se pudo eliminar la plantilla en la nube.',
    };
  }
}

/**
 * Permanently deletes a cloud template row from Supabase `public.templates` (irreversible).
 */
export async function hardDeleteAdminCloudTemplate(
  target: AdminCloudTemplate
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase
      .from('templates')
      .delete()
      .eq('id', target.id);

    if (error) throw error;

    await recordTemplateAuditLog({
      action: 'DELETE',
      recordId: target.id,
      oldData: target,
      newData: null,
    });

    triggerCloudSync();

    return { success: true };
  } catch (err: any) {
    logger.error('Failed to permanently delete admin cloud template', err);
    return {
      success: false,
      error: err?.message || 'No se pudo eliminar permanentemente la plantilla.',
    };
  }
}

/**
 * Bulk-restores multiple soft-deleted cloud templates in a single DB query + single resync.
 */
export async function bulkRestoreAdminCloudTemplates(
  targets: AdminCloudTemplate[]
): Promise<{ success: boolean; count: number; error?: string }> {
  if (targets.length === 0) return { success: true, count: 0 };
  try {
    const nowIso = new Date().toISOString();
    const ids = targets.map((t) => t.id);

    const { error } = await supabase
      .from('templates')
      .update({ _deleted: false, is_active: true, modified: nowIso })
      .in('id', ids);

    if (error) throw error;

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      await supabase.from('audit_logs').insert(
        targets.map((tpl) => ({
          table_name: 'templates',
          action: 'UPDATE',
          record_id: tpl.id,
          user_id: user.id,
          user_email: user.email || null,
          old_data: sanitizeAuditPayload(tpl),
          new_data: sanitizeAuditPayload({ ...tpl, _deleted: false, is_active: true }),
        }))
      );
    }

    triggerCloudSync();
    return { success: true, count: targets.length };
  } catch (err: any) {
    logger.error('Failed to bulk-restore admin cloud templates', err);
    return {
      success: false,
      count: 0,
      error: err?.message || 'No se pudieron restaurar las plantillas.',
    };
  }
}

/**
 * Bulk permanently deletes multiple soft-deleted cloud templates in a single DB query + single resync.
 */
export async function bulkHardDeleteAdminCloudTemplates(
  targets: AdminCloudTemplate[]
): Promise<{ success: boolean; count: number; error?: string }> {
  if (targets.length === 0) return { success: true, count: 0 };
  try {
    const ids = targets.map((t) => t.id);

    const { error } = await supabase
      .from('templates')
      .delete()
      .in('id', ids);

    if (error) throw error;

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      await supabase.from('audit_logs').insert(
        targets.map((tpl) => ({
          table_name: 'templates',
          action: 'DELETE',
          record_id: tpl.id,
          user_id: user.id,
          user_email: user.email || null,
          old_data: sanitizeAuditPayload(tpl),
          new_data: null,
        }))
      );
    }

    triggerCloudSync();
    return { success: true, count: targets.length };
  } catch (err: any) {
    logger.error('Failed to bulk hard-delete admin cloud templates', err);
    return {
      success: false,
      count: 0,
      error: err?.message || 'No se pudieron eliminar permanentemente las plantillas.',
    };
  }
}

/**
 * Toggles `is_active` on a cloud template directly from Admin Panel.
 */
export async function toggleAdminCloudTemplateActive(
  target: AdminCloudTemplate
): Promise<{ success: boolean; is_active?: boolean; error?: string }> {
  const nextActive = !target.is_active;
  try {
    const nowIso = new Date().toISOString();
    const { error } = await supabase
      .from('templates')
      .update({ is_active: nextActive, modified: nowIso })
      .eq('id', target.id);

    if (error) throw error;

    await recordTemplateAuditLog({
      action: 'UPDATE',
      recordId: target.id,
      oldData: target,
      newData: { ...target, is_active: nextActive, modified: nowIso },
    });

    triggerCloudSync();

    return { success: true, is_active: nextActive };
  } catch (err: any) {
    logger.error('Failed to toggle admin cloud template active flag', err);
    return {
      success: false,
      error: err?.message || 'No se pudo actualizar el estado de la plantilla.',
    };
  }
}

function stringifySimple(val: unknown): string {
  if (val === null || val === undefined || val === '') return 'Sin definir';
  if (typeof val === 'boolean') return val ? 'Sí' : 'No';
  if (Array.isArray(val)) {
    if (val.length === 0) return 'Ninguna';
    return val
      .map((item) => (typeof item === 'string' ? item : JSON.stringify(item)))
      .join(', ');
  }
  return String(val);
}

/**
 * Summarizes metadata and statistical changes between old_data and new_data of a template audit entry.
 */
export function computeTemplateChanges(
  oldData: Partial<AdminCloudTemplate> | null | undefined,
  newData: Partial<AdminCloudTemplate> | null | undefined
): {
  changedSummaries: string[];
  fieldChanges: TemplateFieldChange[];
  contentChanged: boolean;
} {
  const changedSummaries: string[] = [];
  const fieldChanges: TemplateFieldChange[] = [];

  if (!oldData && newData) {
    return {
      changedSummaries: ['Plantilla creada'],
      fieldChanges: [],
      contentChanged: Boolean(newData.content),
    };
  }

  if (oldData && !newData) {
    return {
      changedSummaries: ['Plantilla eliminada'],
      fieldChanges: [],
      contentChanged: Boolean(oldData.content),
    };
  }

  if (!oldData || !newData) {
    return { changedSummaries: [], fieldChanges: [], contentChanged: false };
  }

  const checkField = (
    field: keyof AdminCloudTemplate,
    label: string,
    summaryLabel: string
  ) => {
    const oldVal = oldData[field];
    const newVal = newData[field];
    const oldStr = JSON.stringify(oldVal ?? null);
    const newStr = JSON.stringify(newVal ?? null);
    if (oldStr !== newStr) {
      changedSummaries.push(summaryLabel);
      fieldChanges.push({
        field: String(field),
        label,
        oldValue: stringifySimple(oldVal),
        newValue: stringifySimple(newVal),
      });
    }
  };

  checkField('name', 'Nombre', 'Nombre');
  checkField('type', 'Tipo', 'Tipo');
  checkField('is_active', 'Activa', 'Estado');
  checkField('_deleted', 'Eliminada', 'Eliminación / Restauración');
  checkField('statistics_category', 'Categoría estadística', 'Categoría estadística');
  checkField('statistics_sub_categories', 'Subcategorías estadísticas', 'Subcategorías');
  checkField('disable_main_stat_on_apoyo', 'Desactivar principal en apoyo', 'Reglas de apoyo');
  checkField(
    'disabled_sub_categories_on_apoyo',
    'Subcategorías desactivadas en apoyo',
    'Reglas de apoyo'
  );

  const oldRules = JSON.stringify(oldData.statistics_rules ?? []);
  const newRules = JSON.stringify(newData.statistics_rules ?? []);
  if (oldRules !== newRules) {
    changedSummaries.push('Reglas estadísticas');
    const oldCount = Array.isArray(oldData.statistics_rules) ? oldData.statistics_rules.length : 0;
    const newCount = Array.isArray(newData.statistics_rules) ? newData.statistics_rules.length : 0;
    fieldChanges.push({
      field: 'statistics_rules',
      label: 'Reglas estadísticas',
      oldValue: `${oldCount} regla(s)`,
      newValue: `${newCount} regla(s)`,
    });
  }

  const contentChanged = (oldData.content || '') !== (newData.content || '');
  if (contentChanged) {
    changedSummaries.unshift('Contenido');
  }

  return {
    changedSummaries: Array.from(new Set(changedSummaries)),
    fieldChanges,
    contentChanged,
  };
}

/**
 * Computes a clean LCS-based line-by-line diff between two template contents.
 */
export function computeLineDiff(oldText: string, newText: string): DiffLine[] {
  const oldLines = oldText ? oldText.replace(/\r\n/g, '\n').split('\n') : [];
  const newLines = newText ? newText.replace(/\r\n/g, '\n').split('\n') : [];

  const n = oldLines.length;
  const m = newLines.length;

  // Guard against extremely large inputs to keep UI instant
  if (n * m > 250_000) {
    return [
      ...oldLines.map((text, idx) => ({ type: 'removed' as const, text, oldLineNumber: idx + 1 })),
      ...newLines.map((text, idx) => ({ type: 'added' as const, text, newLineNumber: idx + 1 })),
    ];
  }

  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));

  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (oldLines[i] === newLines[j]) {
        dp[i]![j] = dp[i + 1]![j + 1]! + 1;
      } else {
        dp[i]![j] = Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
      }
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;

  while (i < n && j < m) {
    if (oldLines[i] === newLines[j]) {
      result.push({
        type: 'same',
        text: oldLines[i]!,
        oldLineNumber: i + 1,
        newLineNumber: j + 1,
      });
      i++;
      j++;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) {
      result.push({
        type: 'removed',
        text: oldLines[i]!,
        oldLineNumber: i + 1,
      });
      i++;
    } else {
      result.push({
        type: 'added',
        text: newLines[j]!,
        newLineNumber: j + 1,
      });
      j++;
    }
  }

  while (i < n) {
    result.push({ type: 'removed', text: oldLines[i]!, oldLineNumber: i + 1 });
    i++;
  }

  while (j < m) {
    result.push({ type: 'added', text: newLines[j]!, newLineNumber: j + 1 });
    j++;
  }

  return result;
}
