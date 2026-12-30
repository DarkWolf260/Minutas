'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { MinutasDatabase, getDatabase, closeDatabase } from './db';
import { startWorkspaceReplication, triggerCloudSync } from './replication';
import { OfflinePhotosDB } from '../offline-photos';
import { clearActivityImageUrlCache } from '../storage-photos';
import { logger } from '../logger';
import { DatabaseContext } from './db-context';
import {
  DEFAULT_LOCAL_WORKSPACE,
  getVisibleWorkspaces,
  isWorkspaceSwitchAllowed,
  resolveAssignedCloudWorkspace,
} from './workspace-access';
import { cn } from '@/lib/utils';

import { LoadingScreen } from '@/components/common/loading-screen';
import { useAuth } from '@/hooks/admin';
import { useCloudWorkspaces } from '@/hooks/sync';
import { WorkspaceSelectionDialog } from '@/components/shared/workspace-selection-dialog';

interface DatabaseProviderProps {
  children: React.ReactNode;
  setupMode?: boolean;
}

const STORAGE_KEY_ACTIVE = 'active-workspace';
const STORAGE_KEY_LIST = 'workspaces-list';
const STORAGE_KEY_CLOUD_IDS = 'cloud-workspaces-ids';
const DEFAULT_WORKSPACE = DEFAULT_LOCAL_WORKSPACE;

function readSavedCloudIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CLOUD_IDS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

async function purgeWorkspaceFromIndexedDB(dbName: string, workspaceId: string): Promise<void> {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(dbName);

      request.onerror = () => resolve();

      request.onsuccess = (event: any) => {
        const idb = event.target.result as IDBDatabase;
        if (idb.objectStoreNames.length === 0) {
          idb.close();
          resolve();
          return;
        }

        const storeNames = Array.from(idb.objectStoreNames);
        const transaction = idb.transaction(storeNames, 'readwrite');

        transaction.onerror = () => {
          idb.close();
          resolve();
        };

        transaction.oncomplete = () => {
          idb.close();
          resolve();
        };

        storeNames.forEach((storeName) => {
          const store = transaction.objectStore(storeName);
          const cursorRequest = store.openCursor();
          cursorRequest.onsuccess = (cEvent: any) => {
            const cursor = cEvent.target.result as IDBCursorWithValue | null;
            if (!cursor) return;
            const doc = cursor.value;
            const docWs = doc?.workspace_id ?? doc?.data?.workspace_id;
            const keyStr = typeof cursor.key === 'string' ? cursor.key : '';
            if (docWs === workspaceId || (keyStr && keyStr.includes(`-${workspaceId}`))) {
              cursor.delete();
            }
            cursor.continue();
          };
        });
      };
    } catch {
      resolve();
    }
  });
}

export async function wipeWorkspaceLocalData(workspaceId: string): Promise<void> {
  if (typeof window === 'undefined' || !window.indexedDB) return;
  try {
    const targetDbNames = new Set<string>(['minutas']);
    if (typeof window.indexedDB.databases === 'function') {
      const dbs = await window.indexedDB.databases();
      for (const info of dbs) {
        if (info.name && (info.name === 'minutas' || info.name.startsWith('rxdb-dexie-minutas'))) {
          targetDbNames.add(info.name);
        }
      }
    } else {
      // Fallback for browsers without indexedDB.databases() (e.g. older Firefox)
      const known = [
        'rxdb-dexie-minutas--0--personnel',
        'rxdb-dexie-minutas--4--reports',
        'rxdb-dexie-minutas--4--templates',
        'rxdb-dexie-minutas--0--lookups',
        'rxdb-dexie-minutas--0--configs',
        'rxdb-dexie-minutas--0--history',
        'rxdb-dexie-minutas--0--notifications',
      ];
      known.forEach((name) => targetDbNames.add(name));
    }

    await Promise.all(
      Array.from(targetDbNames).map((name) => purgeWorkspaceFromIndexedDB(name, workspaceId))
    );
    logger.info(`Purged local IndexedDB records for workspace: ${workspaceId}`, {
      databases: targetDbNames.size,
    });
  } catch (err) {
    logger.error(`Failed to wipe IndexedDB cache for workspace ${workspaceId}:`, err);
  }
}

export function DatabaseProvider({ children, setupMode = false }: DatabaseProviderProps) {
  const [db, setDb] = useState<MinutasDatabase | null>(null);
  const [currentWorkspace, setCurrentWorkspace] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem(STORAGE_KEY_ACTIVE) || DEFAULT_WORKSPACE;
    }
    return DEFAULT_WORKSPACE;
  });
  const [workspaces, setWorkspaces] = useState<string[]>([DEFAULT_WORKSPACE]);
  const [cloudWorkspaces, setCloudWorkspaces] = useState<any[]>([]);
  const [cloudWorkspacesLoaded, setCloudWorkspacesLoaded] = useState(false);
  const [cachedCloudIds, setCachedCloudIds] = useState<string[]>(() => readSavedCloudIds());
  const [error, setError] = useState<Error | null>(null);
  const [isSwitching, setIsSwitching] = useState(false);
  const replicationRef = React.useRef<any>(null);

  const { user, isAuthenticated, loading, isSessionTimedOut, lastAuthEvent } = useAuth();
  const { fetchCloudWorkspaces } = useCloudWorkspaces();

  const allowedCloudIds = useMemo(() => {
    if (cloudWorkspaces.length > 0) {
      return cloudWorkspaces.map((ws) => ws.id);
    }
    if (isAuthenticated && cachedCloudIds.length > 0) {
      return cachedCloudIds;
    }
    return [];
  }, [cloudWorkspaces, isAuthenticated, cachedCloudIds]);

  const isCloud = allowedCloudIds.includes(currentWorkspace);

  const visibleWorkspaces = useMemo(
    () => getVisibleWorkspaces(isAuthenticated, workspaces, allowedCloudIds),
    [isAuthenticated, workspaces, allowedCloudIds]
  );

  // Load initial local workspace list
  useEffect(() => {
    const savedList = localStorage.getItem(STORAGE_KEY_LIST);
    if (savedList) {
      try {
        const localList = JSON.parse(savedList);
        if (Array.isArray(localList) && localList.length > 0) {
          setWorkspaces(localList);
        }
      } catch (e) {
        console.error('Failed to parse workspaces list', e);
      }
    }
  }, []);

  // Fetch assigned cloud workspaces and immediately enter the user's assigned workspace
  useEffect(() => {
    let cancelled = false;

    async function syncCloud() {
      if (loading) return;

      if (!isAuthenticated || !user) {
        setCloudWorkspaces([]);
        setCloudWorkspacesLoaded(false);
        return;
      }

      setCloudWorkspacesLoaded(false);

      const cloudList = await fetchCloudWorkspaces();
      if (cancelled) return;

      if (cloudList.length > 0) {
        setCloudWorkspaces(cloudList);
        const cloudIds = cloudList.map((ws) => ws.id);
        setCachedCloudIds(cloudIds);
        localStorage.setItem(STORAGE_KEY_CLOUD_IDS, JSON.stringify(cloudIds));

        const savedActive = localStorage.getItem(STORAGE_KEY_ACTIVE) || currentWorkspace;
        const assignedTarget = resolveAssignedCloudWorkspace(savedActive, cloudIds);
        if (assignedTarget) {
          setCurrentWorkspace(assignedTarget);
          localStorage.setItem(STORAGE_KEY_ACTIVE, assignedTarget);
        }
      } else {
        // Offline reload fallback: keep cached assigned cloud workspace if still authenticated
        const savedCloudIds = readSavedCloudIds();
        if (savedCloudIds.length > 0 && !navigator.onLine) {
          setCachedCloudIds(savedCloudIds);
          const savedActive = localStorage.getItem(STORAGE_KEY_ACTIVE) || currentWorkspace;
          const assignedTarget = resolveAssignedCloudWorkspace(savedActive, savedCloudIds);
          if (assignedTarget) {
            setCurrentWorkspace(assignedTarget);
            localStorage.setItem(STORAGE_KEY_ACTIVE, assignedTarget);
          }
        } else {
          setCloudWorkspaces([]);
          setCachedCloudIds([]);
          localStorage.removeItem(STORAGE_KEY_CLOUD_IDS);
        }
      }

      setCloudWorkspacesLoaded(true);
    }

    syncCloud();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user?.id, loading, fetchCloudWorkspaces]);

  // Safety guard: while authenticated with assigned cloud workspaces, never stay in an offline workspace
  useEffect(() => {
    if (!isAuthenticated || allowedCloudIds.length === 0) return;
    const assigned = resolveAssignedCloudWorkspace(currentWorkspace, allowedCloudIds);
    if (assigned && assigned !== currentWorkspace) {
      setCurrentWorkspace(assigned);
      localStorage.setItem(STORAGE_KEY_ACTIVE, assigned);
    }
  }, [isAuthenticated, allowedCloudIds, currentWorkspace]);

  // Keep track of the last known cloud workspaces
  const cloudWorkspacesRef = React.useRef<any[]>([]);
  useEffect(() => {
    if (cloudWorkspaces.length > 0) {
      cloudWorkspacesRef.current = cloudWorkspaces;
    }
  }, [cloudWorkspaces]);

  // Clean up only cloud workspaces from IndexedDB when logging out, keeping offline workspaces completely intact
  useEffect(() => {
    if (loading) return; // Wait until authentication state is loaded to prevent false positive wipes on app start
    // Do NOT wipe cloud workspaces on offline/slow boot session timeouts
    if (isSessionTimedOut && lastAuthEvent !== 'SIGNED_OUT') return;
    if (!isAuthenticated) {
      // Retrieve cloud workspaces from both memory Ref and localStorage (handles expired sessions on app load)
      let cloudIds: string[] = [];
      
      const cloudWss = cloudWorkspacesRef.current;
      if (cloudWss && cloudWss.length > 0) {
        cloudIds = cloudWss.map(ws => ws.id);
      } else {
        const savedCloudIds = localStorage.getItem('cloud-workspaces-ids');
        if (savedCloudIds) {
          try {
            cloudIds = JSON.parse(savedCloudIds);
          } catch (e) {
            console.error('Failed to parse saved cloud workspaces IDs', e);
          }
        }
      }

      if (cloudIds.length === 0) return;

      logger.info('Authentication state is inactive. Wiping cloud workspaces data locally to prevent data exposure...');
      
      const wipeAll = async () => {
        // 1. Cancel any active replication BEFORE wiping so local deletes never push to Supabase
        if (replicationRef.current) {
          try {
            await replicationRef.current.cancel();
          } catch {
            // ignore
          }
          replicationRef.current = null;
        }

        // 2. Close active RxDB instance so in-memory caches and locks release cleanly
        try {
          await closeDatabase();
        } catch {
          // ignore
        }

        // 3. Physically purge cloud workspace docs across all rxdb-dexie-minutas* stores
        for (const workspaceId of cloudIds) {
          await wipeWorkspaceLocalData(workspaceId);
        }

        // 4. Clear cached offline photo blobs, signed URL cache and Cache API image cache
        clearActivityImageUrlCache();
        await OfflinePhotosDB.clearAll();
        if (typeof window !== 'undefined' && 'caches' in window) {
          try {
            await window.caches.delete('supabase-storage-cache');
          } catch {
            // ignore
          }
        }

        // 5. Reopen a clean RxDB instance for offline mode
        try {
          const freshDb = await getDatabase();
          setDb(freshDb);
        } catch (reopenErr) {
          logger.error('Failed to reopen RxDB after cloud logout wipe:', reopenErr);
        }

        logger.info('Successfully cleared all local cloud workspace data and media caches from PC.');
        cloudWorkspacesRef.current = [];
        setCachedCloudIds([]);
        localStorage.removeItem(STORAGE_KEY_CLOUD_IDS);
      };
      
      void wipeAll();

      // Switch workspace if the current one was cloud-based
      if (cloudIds.includes(currentWorkspace)) {
        setCurrentWorkspace(DEFAULT_WORKSPACE);
        localStorage.setItem(STORAGE_KEY_ACTIVE, DEFAULT_WORKSPACE);
      }

      // Remove cloud workspaces from local storage lists
      setWorkspaces(prev => {
        const filtered = prev.filter(id => !cloudIds.includes(id));
        if (!filtered.includes(DEFAULT_WORKSPACE)) {
          filtered.unshift(DEFAULT_WORKSPACE);
        }
        localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(filtered));
        return filtered;
      });
    }
  }, [isAuthenticated, currentWorkspace, loading, isSessionTimedOut, lastAuthEvent]);

  useEffect(() => {
    let mounted = true;

    async function migrateData(database: MinutasDatabase) {
      const hasMigrated = localStorage.getItem('rxdb-migrated-single');
      if (hasMigrated) return;

      logger.info('Performing initial multi-tenant check...');
      // Note: Data migration for existing default workspace should be handled by RxDB migration strategies
      localStorage.setItem('rxdb-migrated-single', 'true');
    }

    async function initDB() {
      try {
        if (!mounted) return;

        // Initialize central database once
        const database = await getDatabase();
        
        if (mounted) {
          await migrateData(database);
          // Small delay for initial splash feel (skip in setup mode)
          if (!setupMode) {
            await new Promise(resolve => setTimeout(resolve, 800));
          }
          setDb(database);
          logger.info(`RxDB Central instance initialized successfully`);
        }
      } catch (err) {
        logger.error(`Failed to initialize RxDB Central instance`, err);
        if (mounted) {
          setError(err instanceof Error ? err : new Error('Unknown database error'));
        }
      }
    }

    initDB();

    return () => {
      mounted = false;
    };
  }, []); // Only run once on mount

  // NEW: Content Replication Logic
  useEffect(() => {
    let cancelled = false;
    let replicationInstance: { cancel: () => void } | null = null;

    // Solo iniciar la replicación si la base de datos está lista, el workspace es en la nube (isCloud) y el usuario está autenticado.
    const shouldReplicate = 
      db !== null && 
      !!currentWorkspace && 
      currentWorkspace !== DEFAULT_WORKSPACE && 
      isCloud && 
      isAuthenticated;

    if (shouldReplicate && db) {
      logger.info(`Starting cloud replication for content in workspace: ${currentWorkspace}`);
      startWorkspaceReplication(db, currentWorkspace).then((res) => {
        if (cancelled) {
          res?.cancel();
          return;
        }
        if (res) {
          replicationInstance = res;
          replicationRef.current = res;
          
          // Force immediate initial sync from cloud
          setTimeout(() => {
            triggerCloudSync();
          }, 500);
        }
      });
    }

    return () => {
      cancelled = true;
      if (replicationInstance) {
        replicationInstance.cancel();
      }
      if (replicationRef.current) {
        replicationRef.current.cancel();
        replicationRef.current = null;
      }
    };
  }, [db, currentWorkspace, isCloud, isAuthenticated]);

  const switchWorkspace = async (name: string) => {
    if (name === currentWorkspace) return;

    if (!isWorkspaceSwitchAllowed(name, isAuthenticated, allowedCloudIds)) {
      logger.warn(`Blocked switch to unauthorized/offline workspace "${name}" while authenticated.`);
      toast.error('Cierra sesión si deseas acceder al área local (offline).');
      return;
    }

    setIsSwitching(true);

    // Aesthetic delay for the transition
    await new Promise(resolve => setTimeout(resolve, 600));

    setCurrentWorkspace(name);
    localStorage.setItem(STORAGE_KEY_ACTIVE, name);

    // Ensure local workspaces list only tracks offline workspaces
    if (!isAuthenticated && !workspaces.includes(name)) {
      const newList = [...workspaces, name];
      setWorkspaces(newList);
      localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(newList));
    }

    // Keep overlay a bit longer to hide re-rendering
    await new Promise(resolve => setTimeout(resolve, 400));
    setIsSwitching(false);
  };

  const createWorkspace = async (name: string) => {
    if (isAuthenticated) {
      toast.error('Cierra sesión para crear un área de trabajo local (offline).');
      return;
    }
    const sanitized = name.trim().toLowerCase().replace(/[^a-z0-9]/g, '-');
    if (!sanitized || workspaces.includes(sanitized)) return;

    const newList = [...workspaces, sanitized];
    setWorkspaces(newList);
    localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(newList));
    await switchWorkspace(sanitized);
  };

  const deleteWorkspace = async (name: string) => {
    if (name === DEFAULT_WORKSPACE) return; // Don't delete default
    
    // Purge records via RxDB collections if active to maintain reactive state & memory cache
    if (db && db.collections) {
      try {
        const collections = Object.values(db.collections);
        await Promise.all(
          collections.map((col: any) =>
            col.find({ selector: { workspace_id: name } }).remove().catch((e: any) => {
              logger.warn(`Error removing workspace ${name} docs from ${col.name}:`, e);
            })
          )
        );
      } catch (err) {
        logger.error(`Error purging workspace ${name} from RxDB collections:`, err);
      }
    }

    // Physical deletion fallback from IndexedDB to ensure no orphaned records remain
    await wipeWorkspaceLocalData(name);
    
    const newList = workspaces.filter((w: string) => w !== name);
    setWorkspaces(newList);
    localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(newList));
    
    if (currentWorkspace === name) {
      await switchWorkspace(DEFAULT_WORKSPACE);
    }
  };

  const exportWorkspace = async (name: string) => {
    if (!db) return;
    try {
      const exportData: any = {
        metadata: {
          workspace_id: name,
          exportDate: new Date().toISOString(),
          app: 'PC Reportes',
          version: '1.0'
        },
        collections: {}
      };

      const collectionNames = Object.keys(db.collections);
      for (const colName of collectionNames) {
        const docs = await (db.collections as any)[colName].find({
          selector: { workspace_id: name }
        }).exec();
        exportData.collections[colName] = docs.map((d: any) => d.toJSON());
      }

      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `minutas-backup-${name}-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      logger.info(`Workspace [${name}] exported successfully`);
    } catch (err) {
      logger.error(`Failed to export workspace [${name}]`, err);
      alert('Error al exportar el área de trabajo: ' + (err as Error).message);
    }
  };

  const importWorkspace = async (file: File) => {
    if (!db) return;
    if (isAuthenticated) {
      toast.error('Cierra sesión para importar un área de trabajo local (offline).');
      return;
    }
    setIsSwitching(true);
    try {
      const text = await file.text();
      const importData = JSON.parse(text);
      
      if (!importData.metadata || !importData.collections) {
        throw new Error('Formato de archivo de respaldo inválido.');
      }

      const workspace_id = importData.metadata.workspace_id;
      
      // 1. Ensure workspace is in the list
      if (!workspaces.includes(workspace_id)) {
        const newList = [...workspaces, workspace_id];
        setWorkspaces(newList);
        localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(newList));
      }

      // 2. Import data to collections
      const idMapping: Record<string, string> = {};
      const collectionEntries = Object.entries(importData.collections);

      // Sort collections: process templates first to build remapping table
      collectionEntries.sort(([a], [b]) => (a === 'templates' ? -1 : b === 'templates' ? 1 : 0));

      for (const [colName, docs] of collectionEntries) {
        const collection = (db.collections as any)[colName];
        if (!collection) {
          logger.warn(`Collection ${colName} not found in database during import. Skipping.`);
          continue;
        }

        for (const doc of (docs as any[])) {
          const docToUpsert = { ...doc };

          // 1. Semantic Deduplication for Templates
          if (colName === 'templates') {
            const existing = await collection.findOne({
              selector: {
                workspace_id: workspace_id,
                name: doc.name
              }
            }).exec();

            if (existing && existing.id !== doc.id) {
              logger.info(`Deduplicating template [${doc.name}]: mapping imported ${doc.id} -> existing ${existing.id}`);
              idMapping[doc.id] = existing.id;
              docToUpsert.id = existing.id;
            }
          } 
          else if (colName === 'reports') {
            // Ensure reports point to the correct deduplicated template
            const mappedtemplate_id = idMapping[doc.template_id];
            if (mappedtemplate_id) {
              docToUpsert.template_id = mappedtemplate_id;
            }
          }

          // Use upsert to handle existing documents
          await collection.upsert(docToUpsert);
        }
      }

      logger.info(`Workspace [${workspace_id}] imported successfully`);
      // Use switchWorkspace to activate it immediately
      await switchWorkspace(workspace_id);
    } catch (err) {
      logger.error('Failed to import workspace', err);
      alert('Error al importar el área de trabajo: ' + (err as Error).message);
    } finally {
      setIsSwitching(false);
    }
  };

  const handleHardReset = async () => {
    if (!confirm('¿Estás seguro? Esto borrará todos los datos locales de la aplicación.')) return;
    
    try {
      logger.info('Performing hard reset of all local databases...');
      
      // Close active RxDB connections first so deleteDatabase doesn't block
      try {
        await closeDatabase();
      } catch (closeErr) {
        logger.warn('Error closing RxDB before hard reset:', closeErr);
      }

      // Delete all IndexedDB databases
      if (window.indexedDB?.databases) {
        const dbs = await window.indexedDB.databases();
        for (const dbInfo of dbs) {
          if (dbInfo.name) window.indexedDB.deleteDatabase(dbInfo.name);
        }
      } else {
        window.indexedDB.deleteDatabase('minutas');
      }
      
      localStorage.clear();
      window.location.reload();
    } catch (e) {
      alert('Error al resetear: ' + (e as Error).message);
    }
  };

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background p-4">
        <div className="p-8 max-w-md bg-card border border-destructive/30 rounded-2xl text-center shadow-2xl overflow-hidden relative group">
          <div className="absolute top-0 left-0 w-full h-1 bg-destructive/50" />
          
          <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-6 transition-transform duration-500">
            <svg className="w-8 h-8 text-destructive" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>

          <h2 className="text-2xl font-bold text-foreground mb-3">Error en la base de datos</h2>
          <div className="max-h-[200px] overflow-y-auto mb-6 px-2 custom-scrollbar">
            <p className="text-xs text-muted-foreground leading-relaxed break-words text-left font-mono bg-muted/30 p-3 rounded-lg border border-border/50">
              {error.message.includes('DB9') 
                ? 'Se detectó un conflicto crítico de configuración en el almacenamiento local. Los intentos de recuperación automática han fallado.'
                : error.message}
            </p>
          </div>

          <div className="text-xs text-left mb-6 p-4 rounded-xl border bg-muted/10 border-border space-y-2">
            <p className="text-muted-foreground leading-relaxed">
              Si estabas trabajando en la <strong>nube</strong>, por favor utiliza el botón de <strong>Limpiar Todo (Hard Reset)</strong> a continuación y procede a iniciar sesión nuevamente.
            </p>
            <p className="text-destructive font-medium leading-relaxed">
              Si estabas en un <strong>entorno local</strong>, por favor <strong>contacta con un administrador</strong> y <strong>NO</strong> utilices dicho botón.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <Button 
              variant="default"
              size="lg"
              onClick={() => window.location.reload()} 
              className="w-full shadow-2xs rounded-xl"
            >
              Reintentar Conexión
            </Button>
            
            <Button 
              variant="outline"
              size="lg"
              onClick={handleHardReset} 
              className="w-full border-destructive/20 text-destructive hover:bg-destructive/10 hover:border-destructive/30 transition-colors duration-300"
            >
              Limpiar Todo (Hard Reset)
            </Button>
            
            <p className="text-[10px] text-muted-foreground mt-4 uppercase opacity-50">
              Usa el "Hard Reset" solo si el reintento no funciona.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const isResolvingAssignedWorkspace =
    !setupMode &&
    isAuthenticated &&
    !cloudWorkspacesLoaded &&
    currentWorkspace === DEFAULT_WORKSPACE;

  if ((!db && !setupMode) || isResolvingAssignedWorkspace) {
    return (
      <LoadingScreen
        message={
          isResolvingAssignedWorkspace
            ? 'Ingresando a tu área de trabajo asignada...'
            : `Iniciando área de trabajo: ${currentWorkspace}...`
        }
      />
    );
  }

  return (
    <DatabaseContext.Provider value={{ 
      db, 
      currentWorkspace, 
      workspaces: visibleWorkspaces, 
      cloudWorkspaces,
      isCloud,
      switchWorkspace, 
      deleteWorkspace,
      createWorkspace,
      exportWorkspace,
      importWorkspace
    }}>
      {isSwitching && <LoadingScreen isOverlay message="Cambiando área de trabajo..." />}
      <WorkspaceSelectionDialog />
      {children}
    </DatabaseContext.Provider>
  );
}





