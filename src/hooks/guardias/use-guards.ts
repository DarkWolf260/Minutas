/**
 * Hook for managing guard assignments with RxDB persistence.
 */

'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import type { Guard } from '@/lib/types';
import { useDatabase, useWorkspaceManager } from '@/lib/db/db-context';
import { logger } from '@/lib/logger';
import { createConfigRepository } from '@/lib/repositories';

const defaultGuards: Guard[] = [
  { id: 'A', staff: {} },
  { id: 'B', staff: {} },
  { id: 'C', staff: {} },
  { id: 'D', staff: {} },
];

export function useGuards() {
  const db = useDatabase();
  const { currentWorkspace, isCloud } = useWorkspaceManager();
  const [guards, setGuards] = useState<Guard[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const persistedRef = useRef(false);
  const guardsRef = useRef<Guard[]>([]);

  useEffect(() => {
    guardsRef.current = guards;
  }, [guards]);

  useEffect(() => {
    if (!db || !currentWorkspace) return;
    let initialized = false;
    persistedRef.current = false;

    const repo = createConfigRepository(db, currentWorkspace);
    const sub = repo.watchGuards().subscribe((data) => {
      if (data.length > 0) {
        persistedRef.current = true;
        const seen = new Map<string, Guard>();
        for (const d of data) {
          const item = d.toJSON ? d.toJSON() : d;
          const rawData =
            typeof item.data === 'string'
              ? (() => {
                  try {
                    return JSON.parse(item.data);
                  } catch {
                    return {};
                  }
                })()
              : item.data || {};
          const fallbackId =
            typeof item.id === 'string' && item.id.includes(':guard:')
              ? item.id.split(':guard:').slice(1).join(':guard:')
              : item.id;
          const resolvedId = String(rawData?.id || item.name || fallbackId || '');
          if (!resolvedId) continue;
          const guardObj: Guard = {
            ...(rawData as Guard),
            id: resolvedId,
            staff: (rawData as Guard)?.staff || {},
            workspace_id: currentWorkspace,
          };
          // Prefer canonical doc key over legacy duplicate if both exist
          const isCanonical = item.id === `${currentWorkspace}:guard:${resolvedId}`;
          if (!seen.has(resolvedId) || isCanonical) {
            seen.set(resolvedId, guardObj);
          }
        }
        setGuards(Array.from(seen.values()).sort((a, b) => a.id.localeCompare(b.id)));
        initialized = true;
      } else if (!initialized && !isCloud) {
        initialized = true;
        persistedRef.current = false;
        setGuards(defaultGuards);
      } else {
        initialized = true;
        persistedRef.current = false;
        setGuards([]);
      }
      setIsLoaded(true);
    });

    return () => sub.unsubscribe();
  }, [db, currentWorkspace, isCloud]);

  const upsertGuard = useCallback(
    async (guard: Guard) => {
      if (!db || !currentWorkspace) return;
      const repo = createConfigRepository(db, currentWorkspace);
      if (!persistedRef.current && !isCloud && guardsRef.current.length > 0) {
        const merged = [
          ...guardsRef.current.filter((g) => g.id !== guard.id),
          guard,
        ];
        await repo.saveGuards(merged);
        return;
      }
      await repo.upsertGuard(guard);
    },
    [db, currentWorkspace, isCloud]
  );

  const removeGuard = useCallback(
    async (guardId: string) => {
      if (!db || !currentWorkspace) return;
      const repo = createConfigRepository(db, currentWorkspace);
      if (!persistedRef.current && !isCloud && guardsRef.current.length > 0) {
        const remaining = guardsRef.current.filter((g) => g.id !== guardId);
        await repo.saveGuards(remaining);
        if (remaining.length === 0) {
          setGuards([]);
        }
        return;
      }
      await repo.removeGuard(guardId);
    },
    [db, currentWorkspace, isCloud]
  );

  const saveGuards = useCallback(
    async (newGuards: Guard[]) => {
      if (!db || !currentWorkspace) return;
      const repo = createConfigRepository(db, currentWorkspace);
      await repo.saveGuards(newGuards);
    },
    [db, currentWorkspace]
  );

  const clearAllGuards = useCallback(async () => {
    if (!db || !currentWorkspace) return;
    const repo = createConfigRepository(db, currentWorkspace);
    await repo.clearAllGuards(defaultGuards);
  }, [db, currentWorkspace]);

  return { guards, saveGuards, upsertGuard, removeGuard, isLoaded, clearAllGuards };
}

