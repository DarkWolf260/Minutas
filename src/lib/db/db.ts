/**
 * RxDB Database initialization and schema definitions
 */

import { createRxDatabase, removeRxDatabase, RxDatabase, RxCollection, addRxPlugin } from 'rxdb';
export { removeRxDatabase };
import { getRxStorageDexie } from 'rxdb/plugins/storage-dexie';
export { getRxStorageDexie };
import { RxDBQueryBuilderPlugin } from 'rxdb/plugins/query-builder';
import { RxDBMigrationSchemaPlugin } from 'rxdb/plugins/migration-schema';

const DB_NAME = 'minutas';

/**
 * Internal state tracking to prevent multiple initialization attempts.
 */

// Types from our application
import {
  StaffMember,
  Report,
  Template,
  TemplateConfig,
  GuardReport,
  Department,
  AppSettings,
  StaffRole,
  Address,
  Guard,
  FieldConfig,
  ReportDraft,
  PersonnelAssignment,
} from '@/lib/types';

import { stableStringify, areEqual } from '../utils-pure';
export { stableStringify };

import {
  personnelSchema,
  reportsSchema,
  templatesSchema,
  lookupsSchema,
  configsSchema,
  historySchema,
  notificationsSchema,
} from './schemas';

import { logger } from '../logger';

// Add necessary plugins
addRxPlugin(RxDBQueryBuilderPlugin);
addRxPlugin(RxDBMigrationSchemaPlugin);

// Collection Types
export type PersonnelCollection = RxCollection<StaffMember>;
export type ReportsCollection = RxCollection<Report>;
export type TemplatesCollection = RxCollection<Template>;

// Consolidated Types
export type LookupItem = {
  id: string; // type:originalId
  workspace_id: string;
  type: 'role' | 'department' | 'address';
  name?: string;
  data: any;
};

export type ConfigItem = {
  id: string; // type:originalId or just 'settings'
  workspace_id: string;
  type: 'settings' | 'unit' | 'field_definition' | 'guard' | 'draft' | 'profile' | 'orden_del_dia' | 'whatsapp_bot_status';
  name?: string;
  data: any;
};

export type HistoryItem = {
  id: string;
  workspace_id: string;
  type: 'guard_history' | 'attendance' | 'assignment_history';
  date: string;
  personnel_id: string;
  data: any;
};

export type LookupsCollection = RxCollection<LookupItem>;
export type ConfigsCollection = RxCollection<ConfigItem>;
export type HistoryCollection = RxCollection<HistoryItem>;

export type NotificationItem = {
  id: string;
  workspace_id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  read: boolean;
  timestamp: string;
  metadata?: any;
};

export type NotificationsCollection = RxCollection<NotificationItem>;

// Database Type
export type MinutasDatabaseCollections = {
  personnel: PersonnelCollection;
  reports: ReportsCollection;
  templates: TemplatesCollection;
  lookups: LookupsCollection;
  configs: ConfigsCollection;
  history: HistoryCollection;
  notifications: NotificationsCollection;
};

export type MinutasDatabase = RxDatabase<MinutasDatabaseCollections>;

/**
 * Database lifecycle management
 * 
 * IMPORTANT: RxDB free version limits collections to 16.
 * We must ensure only ONE database is active at any time.
 */

// Use globalThis to persist the singleton across HMR during development
const _global = globalThis as any;

interface RxDBInternalState {
  activeDatabase: MinutasDatabase | null;
  activeDatabaseName: string | null;
  dbPromiseChain: Promise<any>;
  isDevModePluginAdded: boolean;
  allDatabases: Map<string, any>;
  retryCount: number;
  storage: any | null;
}

const getInternalState = (): RxDBInternalState => {
  if (!_global.__rxdb_singleton) {
    _global.__rxdb_singleton = {
      activeDatabase: null,
      activeDatabaseName: null,
      dbPromiseChain: Promise.resolve(),
      isDevModePluginAdded: false,
      allDatabases: new Map<string, any>(), // name -> instance
      storage: null
    } as RxDBInternalState;
  }
  return _global.__rxdb_singleton;
};

const getStorage = async () => {
  const state = getInternalState();
  if (!state.storage) {
    // IMPORTANT: For ignoreDuplicate: true to work, we MUST use the exact same storage instance
    // on subsequent calls. Reference: https://rxdb.info/rx-database.html#ignoreduplicate
    const baseStorage = getRxStorageDexie();
    if (import.meta.env.DEV) {
      // AJV compiles schemas via new Function(), which strict CSP (script-src 'self') blocks in production.
      const { wrappedValidateAjvStorage } = await import('rxdb/plugins/validate-ajv');
      state.storage = wrappedValidateAjvStorage({ storage: baseStorage });
    } else {
      state.storage = baseStorage;
    }
  }
  return state.storage;
};

const ensureDevMode = async () => {
  const state = getInternalState();
  if (state.isDevModePluginAdded) return;

  if (import.meta.env.DEV) {
    try {
      const { RxDBDevModePlugin, disableWarnings } = await import('rxdb/plugins/dev-mode');
      if (typeof disableWarnings === 'function') {
        disableWarnings();
      }
      addRxPlugin(RxDBDevModePlugin);
      state.isDevModePluginAdded = true;
    } catch (err) {
      console.error('Failed to load RxDB dev-mode plugin', err);
    }
  }
};

export const getLogicalState = (obj: any) => {
  if (!obj) return null;
  const raw = obj.toJSON ? obj.toJSON() : obj;

  const recursiveClean = (item: any): any => {
    if (item === null || item === undefined) return undefined;
    if (Array.isArray(item)) return item.map(recursiveClean).filter(v => v !== undefined);
    if (typeof item === 'object') {
      const cleaned: any = {};
      Object.keys(item).forEach(k => {
        // Skip internal metadata but KEEP _deleted so sync knows when something is removed
        if (['_rev', '_meta', 'modified', '_modified', 'updated_at', 'created_at'].includes(k)) return;

        let val = item[k];
        // Normalize JSON strings
        if (typeof val === 'string' && (k === 'data' || k === 'form_data' || k === 'statistics_rules' || k === 'statistics_sub_categories' || k === 'sections' || k === 'photos' || k === 'subtasks' || k === 'media')) {
          try { val = JSON.parse(val); } catch (e) { }
        }

        const cleanedVal = recursiveClean(val);
        if (cleanedVal !== undefined) cleaned[k] = cleanedVal;
      });
      return Object.keys(cleaned).length > 0 ? cleaned : {};
    }
    return item;
  };

  return recursiveClean(raw);
};

export const ensureParsed = (obj: any) => {
  if (!obj) return obj;
  const result = { ...obj };
  const jsonFields = ['data', 'form_data', 'sections', 'statistics_rules', 'statistics_sub_categories', 'photos', 'subtasks', 'media'];
  jsonFields.forEach(key => {
    if (typeof result[key] === 'string') {
      try {
        const parsed = JSON.parse(result[key]);
        if (parsed && typeof parsed === 'object') result[key] = parsed;
      } catch (e) { }
    }
  });
  return result;
};

export const commonConflictHandler = {
  isEqual: (a: any, b: any) => {
    const stateA = getLogicalState(a);
    const stateB = getLogicalState(b);
    return stableStringify(stateA) === stableStringify(stateB);
  },
  resolve: (i: any) => {
    const master = i.realMasterState;
    const local = i.newDocumentState;

    if (import.meta.env.DEV) {
      console.log(`[Conflict] Resolving for ${master?.id}`, { master, local });
    }

    const logicalMaster = getLogicalState(master);
    const logicalLocal = getLogicalState(local);
    if (areEqual(logicalMaster, logicalLocal)) {
      return Promise.resolve(ensureParsed(i.realMasterState));
    }

    // AGGRESSIVE LOCAL WINS with object/data merging
    // We take everything from local, but we MUST keep the cloud's 'modified'
    // timestamp exactly as it came to pass the optimistic lock check.
    // For objects with a 'data' field (like configs, lookups), we merge the objects
    // so that workspace settings/configurations from the cloud are not wiped out
    // by local client initializations.
    const resolved = {
      ...local,
      modified: master?.modified || local?.modified || null
    };

    if (local.data !== undefined || master?.data !== undefined) {
      let mergedData = local.data;
      if (local.data && typeof local.data === 'object' && master?.data && typeof master.data === 'object') {
        // Smart Merge during initial sync (modified is null/undefined)
        if (!local.modified || local.modified === null) {
          const isEmptyOrDefault = (val: any) => {
            if (val === null || val === undefined) return true;
            if (typeof val === 'string' && val.trim() === '') return true;
            if (Array.isArray(val) && val.length === 0) return true;
            if (typeof val === 'object' && Object.keys(val).length === 0) return true;
            return false;
          };

          mergedData = { ...master.data };
          Object.keys(local.data).forEach((key) => {
            const localVal = local.data[key];
            const masterVal = master.data[key];
            if (!isEmptyOrDefault(localVal) || isEmptyOrDefault(masterVal)) {
              mergedData[key] = localVal;
            }
          });
        } else {
          // Normal merge
          mergedData = { ...master.data, ...local.data };
        }
      }
      resolved.data = mergedData;
    }

    // Merge report photos by id so concurrent uploads from two operators are preserved
    if (Array.isArray(local.photos) || Array.isArray(master?.photos)) {
      const masterPhotos: any[] = Array.isArray(master?.photos) ? master.photos : [];
      const localPhotos: any[] = Array.isArray(local.photos) ? local.photos : [];
      const photoMap = new Map<string, any>();
      for (const p of masterPhotos) {
        if (p?.id) photoMap.set(p.id, p);
      }
      for (const p of localPhotos) {
        if (p?.id) {
          const existing = photoMap.get(p.id);
          // Prefer whichever version has already finished uploading to storage
          photoMap.set(p.id, existing?.url && !p.url ? { ...p, url: existing.url, pending_upload: false } : p);
        }
      }
      resolved.photos = Array.from(photoMap.values());
    }

    // Merge report form_data preserving cloud-only internal metadata (_archived, overrides, template snapshots)
    if (
      local.form_data && typeof local.form_data === 'object' &&
      master?.form_data && typeof master.form_data === 'object'
    ) {
      const mergedFormData = { ...master.form_data, ...local.form_data };
      const protectedMetaKeys = ['_archived', '_archived_at', '_guard_report_id', '_statistics_override', '_template_snapshot'];
      for (const metaKey of protectedMetaKeys) {
        if (master.form_data[metaKey] !== undefined && local.form_data[metaKey] === undefined) {
          mergedFormData[metaKey] = master.form_data[metaKey];
        }
      }
      resolved.form_data = mergedFormData;
    }

    return Promise.resolve(ensureParsed(resolved));
  }
};

const createDatabase = async (): Promise<MinutasDatabase> => {
  const name = DB_NAME;
  const state = getInternalState();

  // 1. Immediate check
  const existing = state.allDatabases.get(name);
  if (existing && !existing.destroyed) {
    logger.info(`Returning existing database instance (Pre-init check): [${name}]`);
    return existing;
  }

  await ensureDevMode();

  // 2. Double-check after any potential async/await context switch
  const existingAfterDev = state.allDatabases.get(name);
  if (existingAfterDev && !existingAfterDev.destroyed) {
    logger.info(`Returning existing database instance (Post-dev check): [${name}]`);
    return existingAfterDev;
  }

  logger.info(`Creating central database instance: [${name}]`);
  let database: MinutasDatabase;

  try {
    const canUseMultiInstance =
      typeof window !== 'undefined' &&
      typeof BroadcastChannel !== 'undefined' &&
      import.meta.env.MODE !== 'test';

    database = await createRxDatabase<MinutasDatabaseCollections>({
      name: name,
      storage: await getStorage(),
      ignoreDuplicate: import.meta.env.DEV,
      multiInstance: canUseMultiInstance,
    });

    // 3. Register IMMEDIATELY in the global tracking
    state.allDatabases.set(name, database);
  } catch (err: any) {
    const rxErr = err as any;
    logger.error(`Failed to create RxDatabase [${name}]`, {
      message: err.message,
      code: rxErr.code,
      parameters: rxErr.parameters,
      stack: err.stack
    });
    throw err;
  }

  logger.info(`Central database [${name}] initialized successfully.`);

  try {
    const collectionsConfig: Record<string, any> = {
      personnel: {
        schema: personnelSchema,
        conflictHandler: commonConflictHandler,
      },
      reports: {
        schema: reportsSchema,
        conflictHandler: commonConflictHandler,
        migrationStrategies: {
          1: function (oldDoc: any) {
            oldDoc.sections = oldDoc.sections || [];
            return oldDoc;
          },
          2: function (oldDoc: any) {
            oldDoc.photos = oldDoc.photos || [];
            return oldDoc;
          },
          3: function (oldDoc: any) {
            // New fields (pending_upload, local_blob_id) are optional/nullable.
            // No data transformation is required, return as is.
            return oldDoc;
          },
          4: function (oldDoc: any) {
            // Version 4 adds compound index ['workspace_id', 'timestamp'] and maxLength: 50.
            return oldDoc;
          }
        }
      },
      templates: {
        schema: templatesSchema,
        conflictHandler: commonConflictHandler,
        migrationStrategies: {
          1: function (oldDoc: any) {
            oldDoc.statistics_rules = oldDoc.statistics_rules || [];
            if (Array.isArray(oldDoc.statistics_rules)) {
              oldDoc.statistics_rules = oldDoc.statistics_rules.map((rule: any) => {
                if (rule && rule.category && !rule.categories) {
                  rule.categories = [rule.category];
                }
                return rule;
              });
            }
            return oldDoc;
          },
          2: function (oldDoc: any) {
            // New fields (disable_on_apoyo, disable_main_stat_on_apoyo,
            // disabled_sub_categories_on_apoyo) are optional/nullable — no
            // data transformation needed; pass existing documents through.
            return oldDoc;
          },
          3: function (oldDoc: any) {
            delete oldDoc.description;
            return oldDoc;
          },
          4: function (oldDoc: any) {
            oldDoc.disable_main_stat_on_apoyo = oldDoc.disable_main_stat_on_apoyo ?? null;
            oldDoc.disabled_sub_categories_on_apoyo = oldDoc.disabled_sub_categories_on_apoyo ?? null;
            return oldDoc;
          }
        }
      },

      lookups: {
        schema: lookupsSchema,
        conflictHandler: commonConflictHandler,
      },
      configs: {
        schema: configsSchema,
        conflictHandler: commonConflictHandler,
      },
      history: {
        schema: historySchema,
        conflictHandler: commonConflictHandler,
      },
      notifications: {
        schema: notificationsSchema,
      },
    };

    for (const [key, config] of Object.entries(collectionsConfig)) {
      try {
        await database.addCollections({ [key]: config });
      } catch (colErr: any) {
        const rxErr = colErr as any;
        logger.error(`Failed to add collection [${key}] to database [${name}]`, {
          message: colErr.message,
          code: rxErr.code,
          parameters: rxErr.parameters
        });
        throw colErr;
      }
    }

    // Ensure modified is never undefined in the local database
    Object.values(database.collections).forEach(col => {
      col.postCreate((docData: any, rxDoc: any) => {
        if (docData.modified === undefined) {
          rxDoc.incrementalPatch({ modified: null });
        }
      });
    });

  } catch (err: any) {
    const rxErr = err as any;
    logger.error(`Failed to initialize collections for database [${name}]. Cleaning up...`, {
      message: err.message,
      code: rxErr.code,
      parameters: rxErr.parameters
    });
    await safeDestroy(database, name);
    throw err;
  }

  return database;
};


/**
 * Helper to safely destroy a database instance and remove from tracking
 */
const safeDestroy = async (db: any, name: string) => {
  if (!db || db.destroyed) {
    if (db) getInternalState().allDatabases.delete(name);
    return;
  }
  const state = getInternalState();

  try {
    if (typeof db.destroy === 'function') {
      logger.info(`Destroying database [${name}] to free up collection slots...`);
      await db.destroy();
      logger.info(`Database [${name}] destroyed successfully.`);
    }
  } catch (err) {
    logger.error(`Error destroying database [${name}]:`, err);
  } finally {
    state.allDatabases.delete(name);
  }
};

/**
 * Serialized getter for the database.
 */
export const getDatabase = async (workspaceName: string = 'minutasdb'): Promise<MinutasDatabase> => {
  logger.info('--- DB v2_resync Initializing ---');
  const state = getInternalState();
  const dbName = DB_NAME;

  // Use a promise chain that catches errors to prevent the entire chain from breaking
  state.dbPromiseChain = state.dbPromiseChain.catch(() => { }).then(async () => {
    // Check if what we want is already active
    if (state.activeDatabase && !(state.activeDatabase as any).destroyed) {
      return state.activeDatabase;
    }

    // AGGRESSIVE CLEANUP: Close ALL databases in the tracking map except the central one if it exists
    const trackedDbs = Array.from(state.allDatabases.entries());
    for (const [name, dbInstance] of (trackedDbs as any)) {
      if (name !== dbName) {
        await safeDestroy(dbInstance, name);
      }
    }

    // Safety delay to allow internal RxDB collection registry to update
    await new Promise(resolve => setTimeout(resolve, 50));

    // Explicitly reset active state
    state.activeDatabase = null;
    state.activeDatabaseName = null;

    // Initialize the central database
    try {
      const db = await createDatabase();
      state.activeDatabase = db;
      state.activeDatabaseName = dbName;
      return db;
    } catch (err: any) {
      // Re-throw so the caller knows it failed
      throw err;
    }
  });

  return state.dbPromiseChain;
};

/**
 * Explicitly close the database
 */
export const closeDatabase = async () => {
  const state = getInternalState();
  state.dbPromiseChain = state.dbPromiseChain.catch(() => { }).then(async () => {
    const trackedDbs = Array.from(state.allDatabases.entries());
    for (const [dbName, dbInstance] of (trackedDbs as any)) {
      await safeDestroy(dbInstance, dbName);
    }
    state.activeDatabase = null;
    state.activeDatabaseName = null;
  });
  return state.dbPromiseChain;
};
