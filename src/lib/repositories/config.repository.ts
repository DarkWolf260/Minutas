import type { MinutasDatabase } from '@/lib/db/db';
import type { AppSettings, ReportDraft, FieldConfig, Guard } from '@/lib/types';
import { DbKeys } from './keys';
import { silentWrite } from './base.repository';
import { stableStringify } from '@/lib/db/db';

export function createConfigRepository(db: MinutasDatabase | null, workspace_id: string) {
  const ws = workspace_id;

  if (!db) throw new Error('Database not initialized');

  const watchUnits = () =>
    db.configs.find({ selector: { type: 'unit', workspace_id: ws } }).$;

  const saveUnits = async (units: string[]) =>
    silentWrite(async () => {
      const allDocs = await db.configs
        .find({ selector: { type: 'unit', workspace_id: ws } })
        .exec();
      await db.configs.bulkRemove(allDocs.map((d: any) => d.primary));
      if (units.length > 0) {
        const toInsert = units.map((name) => ({
          id: DbKeys.unit(ws, name),
          workspace_id: ws,
          type: 'unit' as const,
          name,
          data: { name },
        }));
        await db.configs.bulkInsert(toInsert as any);
      }
    }, { feature: 'Units' });

  const clearAllUnits = async () =>
    silentWrite(async () => {
      const allDocs = await db.configs
        .find({ selector: { type: 'unit', workspace_id: ws } })
        .exec();
      await db.configs.bulkRemove(allDocs.map((d: any) => d.primary));
    }, { feature: 'Units' });

  const getSettings = () =>
    db.configs.findOne(DbKeys.settings(ws)).exec();

  const watchSettings = () =>
    db.configs.findOne(DbKeys.settings(ws)).$;

  const saveSettings = async (
    current: AppSettings,
    patch: Partial<AppSettings>
  ) =>
    silentWrite(
      async () => {
        const doc = await db.configs.findOne(DbKeys.settings(ws)).exec();
        const currentData = doc?.toJSON().data || {};

        // 1. Crear el objeto base limpio
        const merged: any = { ...currentData, ...patch };

        // 2. Eliminar cualquier rastro de corrupción
        Object.keys(merged).forEach(key => {
          if (/^\d+$/.test(key)) delete merged[key];
        });

        // 3. Asegurar consistencia de nombres (Migración Agresiva)
        if (merged.activeGuardId !== undefined) merged.active_guard_id = merged.activeGuardId;
        if (merged.isGuardOpen !== undefined) merged.is_guard_open = merged.isGuardOpen;
        if (merged.guardPeriod !== undefined) merged.guard_period = merged.guardPeriod;
        if (merged.ordenDelDiaDraft !== undefined) merged.orden_del_dia_draft = merged.ordenDelDiaDraft;
        if (merged.finalReportStatistics !== undefined) merged.final_report_statistics = merged.finalReportStatistics;
        if (merged.finalReportManualNovedades !== undefined) merged.final_report_manual_novedades = merged.finalReportManualNovedades;
        if (merged.disabledModules !== undefined) merged.disabled_modules = merged.disabledModules;
        if (merged.reportaroleIds !== undefined) merged.reportarole_ids = merged.reportaroleIds;
        if (merged.whatsappDefaultChatIds !== undefined) merged.whatsapp_default_chat_ids = merged.whatsappDefaultChatIds;
        if (merged.whatsappRecipientGroups !== undefined) merged.whatsapp_recipient_groups = merged.whatsappRecipientGroups;
        // Eliminar versiones viejas y excluir campos estrictamente locales del dispositivo
        delete merged.activeGuardId;
        delete merged.isGuardOpen;
        delete merged.guardPeriod;
        delete merged.ordenDelDiaDraft;
        delete merged.finalReportStatistics;
        delete merged.finalReportManualNovedades;
        delete merged.disabledModules;
        delete merged.reportaroleIds;
        delete merged.whatsappDefaultChatIds;
        delete merged.whatsappRecipientGroups;
        delete merged.whatsappLocalUrl;
        delete merged.whatsapp_local_url;

        // 4. VERIFICACIÓN DE CAMBIO REAL (Freno al bucle)
        if (stableStringify(currentData) === stableStringify(merged)) {
          // No hay cambios reales, no guardar para evitar bucles de replicación
          return;
        }

        return db.configs.upsert({
          id: DbKeys.settings(ws),
          workspace_id: ws,
          type: 'settings',
          data: merged,
        });
      },
      { feature: 'Settings' }
    );

  const initSettings = async (defaults: AppSettings) =>
    silentWrite(
      () => {
        const cleanData = { ...defaults };
        delete (cleanData as any).whatsapp_local_url;
        delete (cleanData as any).whatsappLocalUrl;
        return db.configs.upsert({
          id: DbKeys.settings(ws),
          workspace_id: ws,
          type: 'settings',
          data: cleanData,
        });
      },
      { feature: 'Settings' }
    );

  const watchDraft = () =>
    db.configs.findOne(DbKeys.draft(ws)).$;

  const saveDraft = async (draft: ReportDraft) =>
    silentWrite(
      () =>
        db.configs.upsert({
          id: DbKeys.draft(ws),
          workspace_id: ws,
          type: 'draft',
          name: 'active-draft',
          data: { ...draft, lastSaved: new Date().toISOString() },
        }),
      { feature: 'Drafts' }
    );

  const clearDraft = async () => {
    const doc = await db.configs.findOne(DbKeys.draft(ws)).exec();
    if (!doc) return;
    return silentWrite(() => doc.remove(), { feature: 'Drafts' });
  };

  const watchProfile = () =>
    db.configs.findOne(DbKeys.profile(ws)).$;

  const getProfile = () =>
    db.configs.findOne(DbKeys.profile(ws)).exec();

  const saveProfile = async <T extends object>(current: T, patch: Partial<T>) =>
    silentWrite(
      () =>
        db.configs.upsert({
          id: DbKeys.profile(ws),
          workspace_id: ws,
          type: 'profile',
          data: { ...current, ...patch },
        }),
      { feature: 'Profile', rethrow: true }
    );

  const initProfile = async <T extends object>(defaults: T) =>
    silentWrite(
      () =>
        db.configs.upsert({
          id: DbKeys.profile(ws),
          workspace_id: ws,
          type: 'profile',
          data: { ...defaults },
        }),
      { feature: 'Profile' }
    );

  const clearProfile = async () => {
    const doc = await db.configs.findOne(DbKeys.profile(ws)).exec();
    if (!doc) return;
    return silentWrite(() => doc.remove(), { feature: 'Profile' });
  };

  const getOrdenDelDia = () =>
    db.configs.findOne(DbKeys.ordenDelDia(ws)).exec();

  const watchOrdenDelDia = () =>
    db.configs.findOne(DbKeys.ordenDelDia(ws)).$;

  const saveOrdenDelDia = async (draft: any) =>
    silentWrite(
      () =>
        db.configs.upsert({
          id: DbKeys.ordenDelDia(ws),
          workspace_id: ws,
          type: 'orden_del_dia',
          data: { ...draft, updated_at: new Date().toISOString() },
        }),
      { feature: 'Orden del Día' }
    );

  const watchFieldDefinitions = () =>
    db.configs.find({
      selector: { type: 'field_definition', workspace_id: ws },
    }).$;

  const bulkInitFieldDefinitions = async (
    defs: Record<string, FieldConfig>
  ) => {
    const entries = Object.entries(defs).map(([name, config]) => ({
      id: DbKeys.fieldDefinition(ws, name),
      workspace_id: ws,
      type: 'field_definition' as const,
      name,
      data: { ...config },
    }));
    return silentWrite(() => db.configs.bulkInsert(entries as any), {
      feature: 'FieldDefinitions',
    });
  };

  const saveAllFieldDefinitions = async (
    defs: Record<string, FieldConfig>
  ) =>
    silentWrite(
      async () => {
        const allDocs = await db.configs
          .find({ selector: { type: 'field_definition', workspace_id: ws } })
          .exec();
        const newIds = new Set(Object.keys(defs));
        const toDelete = allDocs.filter(
          (d) => !newIds.has(d.toJSON().name || '')
        );
        if (toDelete.length > 0) {
          await db.configs.bulkRemove(toDelete.map((d) => d.primary));
        }
        const entries = Object.entries(defs).map(([name, config]) => ({
          id: DbKeys.fieldDefinition(ws, name),
          workspace_id: ws,
          type: 'field_definition' as const,
          name,
          data: { ...config },
        }));
        await db.configs.bulkUpsert(entries as any);
      },
      { feature: 'FieldDefinitions' }
    );

  const upsertFieldDefinition = async (fieldName: string, config: FieldConfig) =>
    silentWrite(
      () =>
        db.configs.upsert({
          id: DbKeys.fieldDefinition(ws, fieldName),
          workspace_id: ws,
          type: 'field_definition',
          name: fieldName,
          data: { ...config },
        } as any),
      { feature: 'FieldDefinitions' }
    );

  const removeFieldDefinition = async (fieldName: string) => {
    const doc = await db.configs
      .findOne(DbKeys.fieldDefinition(ws, fieldName))
      .exec();
    if (!doc) return;
    return silentWrite(() => doc.remove(), { feature: 'FieldDefinitions' });
  };

  const clearAllFieldDefinitions = (defaults: Record<string, FieldConfig>) =>
    saveAllFieldDefinitions(defaults);

  const watchGuards = () =>
    db.configs.find({
      selector: { type: 'guard', workspace_id: ws },
    }).$;

  const bulkInitGuards = async (guards: Guard[]) => {
    const docs = guards.map((g) => ({
      id: DbKeys.guard(ws, g.id),
      workspace_id: ws,
      type: 'guard' as const,
      name: g.id,
      data: { ...g },
    }));
    return silentWrite(() => db.configs.bulkInsert(docs), { feature: 'Guards' });
  };

  const upsertGuard = async (guard: Guard) =>
    silentWrite(
      async () => {
        const cleanId = guard.id.trim();
        if (!cleanId) throw new Error('ID de guardia inválido');
        await db.configs.upsert({
          id: DbKeys.guard(ws, cleanId),
          workspace_id: ws,
          type: 'guard' as const,
          name: cleanId,
          data: { ...guard, id: cleanId, workspace_id: ws },
        });
      },
      { feature: 'Guards', rethrow: true }
    );

  const removeGuard = async (guardId: string) =>
    silentWrite(
      async () => {
        const existingDocs = await db.configs
          .find({ selector: { type: 'guard', workspace_id: ws } })
          .exec();

        const targetCanonicalKey = DbKeys.guard(ws, guardId);
        const matches = existingDocs.filter((doc) => {
          const json = doc.toJSON();
          const rawData =
            typeof json.data === 'string'
              ? (() => {
                  try {
                    return JSON.parse(json.data);
                  } catch {
                    return {};
                  }
                })()
              : json.data || {};
          const docKeySuffix =
            typeof doc.id === 'string' && doc.id.includes(':guard:')
              ? doc.id.split(':guard:').slice(1).join(':guard:')
              : doc.id;

          return (
            doc.id === guardId ||
            doc.id === targetCanonicalKey ||
            docKeySuffix === guardId ||
            json.name === guardId ||
            rawData?.id === guardId
          );
        });

        if (matches.length > 0) {
          await Promise.all(matches.map((doc) => doc.remove()));
        }
      },
      { feature: 'Guards', rethrow: true }
    );

  const saveGuards = async (guards: Guard[]) =>
    silentWrite(
      async () => {
        const existingDocs = await db.configs
          .find({ selector: { type: 'guard', workspace_id: ws } })
          .exec();

        // Deduplicate guards by canonical key so bulkUpsert never fails on duplicate PKs
        const uniqueGuards = new Map<string, Guard>();
        for (const g of guards) {
          if (!g?.id) continue;
          uniqueGuards.set(DbKeys.guard(ws, g.id), g);
        }

        const toDelete = existingDocs.filter((doc) => !uniqueGuards.has(doc.id));
        if (toDelete.length > 0) {
          await Promise.all(toDelete.map((doc) => doc.remove()));
        }
        if (uniqueGuards.size > 0) {
          const docs = Array.from(uniqueGuards.entries()).map(([docId, g]) => ({
            id: docId,
            workspace_id: ws,
            type: 'guard' as const,
            name: g.id,
            data: { ...g, workspace_id: ws },
          }));
          await db.configs.bulkUpsert(docs);
        }
      },
      { feature: 'Guards', rethrow: true }
    );

  const clearAllGuards = async (defaults: Guard[]) =>
    silentWrite(
      async () => {
        const allDocs = await db.configs
          .find({ selector: { type: 'guard', workspace_id: ws } })
          .exec();
        await Promise.all(allDocs.map((d) => d.remove()));
        const docs = defaults.map((g) => ({
          id: DbKeys.guard(ws, g.id),
          workspace_id: ws,
          type: 'guard' as const,
          name: g.id,
          data: { ...g },
        }));
        await db.configs.bulkInsert(docs);
      },
      { feature: 'Guards' }
    );

  return {
    watchUnits,
    saveUnits,
    clearAllUnits,
    getSettings,
    watchSettings,
    saveSettings,
    initSettings,
    watchDraft,
    saveDraft,
    clearDraft,
    watchProfile,
    getProfile,
    saveProfile,
    initProfile,
    clearProfile,
    watchFieldDefinitions,
    bulkInitFieldDefinitions,
    saveAllFieldDefinitions,
    upsertFieldDefinition,
    removeFieldDefinition,
    clearAllFieldDefinitions,
    watchGuards,
    bulkInitGuards,
    upsertGuard,
    removeGuard,
    saveGuards,
    clearAllGuards,
    getOrdenDelDia,
    watchOrdenDelDia,
    saveOrdenDelDia,
  };
}

export type ConfigRepository = ReturnType<typeof createConfigRepository>;




