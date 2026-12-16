/**
 * Organization, Personnel, Roles, and Departments hooks.
 *
 * Each collection hook (`usePersonnel`, `useRoles`, `useDepartments`) subscribes
 * ONLY to its own RxDB collection. `useOrganization` composes them alongside
 * `useGuards` for pages that truly need the full aggregate.
 */

'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useDatabase, useWorkspaceManager } from '@/lib/db/db-context';
import { useGuards } from '@/hooks/guardias';
import { createPersonnelRepository, createLookupRepository } from '@/lib/repositories';
import { StaffMemberSchema } from '@/lib/validations/schemas';
import { DEFAULT_ROLES, DEFAULT_DEPARTMENTS } from '@/lib/constants/structure';
import {
  resolveDepartment,
  resolveDepartmentName,
  matchesDepartmentId,
} from '@/lib/constants/departments';
import { generateId } from '@/lib/utils/id';
import { logger } from '@/lib/logger';
import type { StaffMember, StaffRole, Department, Guard } from '@/lib/types';

export interface UseOrganizationReturn {
  // Aggregate data
  personnel: StaffMember[];
  roles: StaffRole[];
  departments: Department[];
  guards: Guard[];
  isLoaded: boolean;
  personnelLoaded: boolean;
  rolesLoaded: boolean;
  departmentsLoaded: boolean;
  guardsLoaded: boolean;

  // Domain Queries & Helpers
  isCedulaDuplicate: (cedula: string, excludeId?: string) => boolean;
  getRoleByName: (name: string) => StaffRole | undefined;
  getRoleName: (name?: string) => string;
  getDepartmentById: (id: string) => Department | undefined;
  getDepartmentName: (id?: string) => string;
  getMembersByGuard: (guardId: string) => StaffMember[];
  getMembersByDepartment: (deptName: string) => StaffMember[];
  getMembersByRole: (roleName: string) => StaffMember[];

  // Personnel Mutations
  addMember: (member: Omit<StaffMember, 'id'>) => Promise<void>;
  addMembers: (members: Omit<StaffMember, 'id'>[]) => Promise<{ added: StaffMember[]; skipped: number }>;
  updateMember: (id: string, updates: Partial<StaffMember>) => Promise<void>;
  removeMember: (id: string) => Promise<void>;
  removeMembers: (ids: string[]) => Promise<void>;
  savePersonnel: (members: StaffMember[]) => Promise<void>;
  clearAllPersonnel: () => Promise<void>;

  // Structure Mutations
  saveRoles: (roles: StaffRole[]) => Promise<void>;
  clearAllRoles: () => Promise<void>;
  saveDepartments: (departments: Department[]) => Promise<void>;
  addDepartment: (department: Department) => Promise<void>;
  removeDepartment: (departmentId: string) => Promise<void>;
  updateDepartment: (department: Department) => Promise<void>;
  clearAllDepartments: () => Promise<void>;
  saveGuards: (guards: Guard[]) => Promise<void>;
  upsertGuard: (guard: Guard) => Promise<void>;
  removeGuard: (guardId: string) => Promise<void>;
}

// ─── Single-Collection Hooks ──────────────────────────────────────────────────

export function usePersonnel() {
  const db = useDatabase();
  const { currentWorkspace } = useWorkspaceManager();
  const [personnel, setPersonnel] = useState<StaffMember[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    if (!db || !currentWorkspace) return;

    const repo = createPersonnelRepository(db, currentWorkspace);
    const sub = repo.watchAll().subscribe({
      next: (data) => {
        setPersonnel(data);
        setIsLoaded(true);
      },
      error: (err) => {
        logger.error('Error watching personnel', err);
        setIsLoaded(true);
      },
    });

    return () => sub.unsubscribe();
  }, [db, currentWorkspace]);

  const isCedulaDuplicate = useCallback(
    (cedula: string, excludeId?: string) => {
      if (!cedula) return false;
      return personnel.some((p) => p.cedula === cedula && p.id !== excludeId);
    },
    [personnel]
  );

  const addMember = useCallback(
    async (newMember: Omit<StaffMember, 'id'>) => {
      if (!db || !currentWorkspace) return;
      const memberWithId: StaffMember = {
        ...newMember,
        id: generateId('personnel'),
        workspace_id: currentWorkspace,
      } as any;

      const validated = StaffMemberSchema.parse(memberWithId) as StaffMember;
      const repo = createPersonnelRepository(db, currentWorkspace);
      await repo.add(validated);
      logger.info('Personnel added', { id: validated.id, name: validated.name });
    },
    [db, currentWorkspace]
  );

  const addMembers = useCallback(
    async (members: Omit<StaffMember, 'id'>[]) => {
      if (!db || !currentWorkspace) return { added: [], skipped: 0 };
      const existingCedulas = new Set(personnel.filter((p) => p.cedula).map((p) => p.cedula));
      const newMembers: StaffMember[] = [];
      let skippedCount = 0;

      members.forEach((m) => {
        if (m.cedula && existingCedulas.has(m.cedula)) {
          skippedCount++;
          return;
        }
        const id = generateId('personnel');
        newMembers.push({ ...m, id, workspace_id: currentWorkspace } as any);
        if (m.cedula) existingCedulas.add(m.cedula);
      });

      if (newMembers.length > 0) {
        const repo = createPersonnelRepository(db, currentWorkspace);
        await repo.bulkAdd(newMembers);
      }

      return { added: newMembers, skipped: skippedCount };
    },
    [db, currentWorkspace, personnel]
  );

  const updateMember = useCallback(
    async (id: string, updates: Partial<StaffMember>) => {
      if (!db || !currentWorkspace) return;
      const repo = createPersonnelRepository(db, currentWorkspace);
      await repo.update(id, updates);
      logger.info('Personnel updated', { id, updates });
    },
    [db, currentWorkspace]
  );

  const removeMember = useCallback(
    async (id: string) => {
      if (!db || !currentWorkspace) return;
      const repo = createPersonnelRepository(db, currentWorkspace);
      await repo.remove(id);
    },
    [db, currentWorkspace]
  );

  const removeMembers = useCallback(
    async (ids: string[]) => {
      if (!db || !currentWorkspace) return;
      const repo = createPersonnelRepository(db, currentWorkspace);
      await repo.bulkRemove(ids);
    },
    [db, currentWorkspace]
  );

  const savePersonnel = useCallback(
    async (newPersonnel: StaffMember[]) => {
      if (!db || !currentWorkspace) return;
      const repo = createPersonnelRepository(db, currentWorkspace);
      await repo.syncAll(newPersonnel);
    },
    [db, currentWorkspace]
  );

  const clearAllPersonnel = useCallback(async () => {
    if (!db || !currentWorkspace) return;
    const repo = createPersonnelRepository(db, currentWorkspace);
    await repo.clearAll();
  }, [db, currentWorkspace]);

  return {
    personnel,
    isLoaded,
    addMember,
    addMembers,
    updateMember,
    removeMember,
    removeMembers,
    savePersonnel,
    isCedulaDuplicate,
    clearAllPersonnel,
  };
}

export function useRoles() {
  const db = useDatabase();
  const { currentWorkspace, isCloud } = useWorkspaceManager();
  const [roles, setRoles] = useState<StaffRole[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    if (!db || !currentWorkspace) return;
    let initialized = false;

    const repo = createLookupRepository(db, currentWorkspace);
    const sub = repo.watchRoles().subscribe({
      next: (data) => {
        if (data.length > 0) {
          setRoles(
            data.map((item: any) => {
              const raw = typeof item.data === 'string' ? JSON.parse(item.data) : item.data;
              return { ...(raw as StaffRole), workspace_id: currentWorkspace };
            }) as StaffRole[]
          );
          initialized = true;
          setIsLoaded(true);
        } else if (!initialized && data.length === 0) {
          initialized = true;
          setRoles(DEFAULT_ROLES as StaffRole[]);
          setIsLoaded(true);
        } else if (!isCloud) {
          setRoles([]);
          setIsLoaded(true);
        }
      },
      error: (err) => {
        logger.error('Error watching roles', err);
        setIsLoaded(true);
      },
    });

    return () => sub.unsubscribe();
  }, [db, currentWorkspace, isCloud]);

  useEffect(() => {
    if (isCloud && !isLoaded) {
      const timer = setTimeout(() => setIsLoaded(true), 2000);
      return () => clearTimeout(timer);
    }
  }, [isCloud, isLoaded]);

  const saveRoles = useCallback(
    async (newRoles: StaffRole[]) => {
      if (!db || !currentWorkspace) return;
      setRoles(newRoles);
      const repo = createLookupRepository(db, currentWorkspace);
      await repo.saveRoles(newRoles);
    },
    [db, currentWorkspace, isCloud]
  );

  const clearAllRoles = useCallback(async () => {
    if (!db || !currentWorkspace) return;
    const repo = createLookupRepository(db, currentWorkspace);
    await repo.clearAllRoles(DEFAULT_ROLES);
  }, [db, currentWorkspace, isCloud]);

  return {
    roles,
    isLoaded,
    saveRoles,
    clearAllRoles,
  };
}

export function useDepartments() {
  const db = useDatabase();
  const { currentWorkspace, isCloud } = useWorkspaceManager();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    if (!db || !currentWorkspace) return;
    let initialized = false;

    const repo = createLookupRepository(db, currentWorkspace);
    const sub = repo.watchDepartments().subscribe({
      next: async (data) => {
        if (data.length > 0) {
          setDepartments(
            data.map((item: any) => {
              const raw =
                typeof item.data === 'string'
                  ? JSON.parse(item.data)
                  : item.data || {};
              const fallbackId =
                typeof item.id === 'string' && item.id.includes(':dept:')
                  ? item.id.split(':dept:').slice(1).join(':dept:')
                  : item.id;
              return {
                ...(raw as Department),
                id: raw.id || fallbackId,
                name: raw.name || item.name || fallbackId,
                workspace_id: currentWorkspace,
              };
            }) as Department[]
          );
          initialized = true;
          setIsLoaded(true);
        } else if (!initialized && data.length === 0) {
          initialized = true;
          // Only auto-seed defaults in local/offline workspaces.
          // In cloud workspaces, RxDB starts empty before initial replication completes;
          // seeding here would push duplicate slug departments to Supabase.
          if (!isCloud) {
            try {
              await repo.bulkInitDepartments(DEFAULT_DEPARTMENTS);
            } catch (err) {
              logger.error('Failed to auto-seed default departments', err);
            }
          }
          setIsLoaded(true);
        } else if (!isCloud) {
          setDepartments([]);
          setIsLoaded(true);
        }
      },
      error: (err) => {
        logger.error('Error watching departments', err);
        setIsLoaded(true);
      },
    });

    return () => sub.unsubscribe();
  }, [db, currentWorkspace, isCloud]);

  useEffect(() => {
    if (isCloud && !isLoaded) {
      const timer = setTimeout(() => setIsLoaded(true), 2000);
      return () => clearTimeout(timer);
    }
  }, [isCloud, isLoaded]);

  const saveDepartments = useCallback(
    async (newDepartments: Department[]) => {
      if (!db || !currentWorkspace) return;
      const repo = createLookupRepository(db, currentWorkspace);
      await repo.saveDepartments(newDepartments);
    },
    [db, currentWorkspace, isCloud]
  );

  const addDepartment = useCallback(
    async (newDepartment: Department) => {
      if (!db || !currentWorkspace) return;
      const repo = createLookupRepository(db, currentWorkspace);
      await repo.addDepartment(newDepartment);
    },
    [db, currentWorkspace, isCloud]
  );

  const removeDepartment = useCallback(
    async (departmentId: string) => {
      if (!db || !currentWorkspace) return;
      const repo = createLookupRepository(db, currentWorkspace);
      await repo.removeDepartment(departmentId);
    },
    [db, currentWorkspace, isCloud]
  );

  const updateDepartment = useCallback(
    async (updatedDepartment: Department) => {
      if (!db || !currentWorkspace) return;
      const repo = createLookupRepository(db, currentWorkspace);
      await repo.updateDepartment(updatedDepartment);
    },
    [db, currentWorkspace, isCloud]
  );

  const clearAllDepartments = useCallback(async () => {
    if (!db || !currentWorkspace) return;
    const repo = createLookupRepository(db, currentWorkspace);
    await repo.clearAllDepartments(DEFAULT_DEPARTMENTS);
  }, [db, currentWorkspace, isCloud]);

  return {
    departments,
    isLoaded,
    saveDepartments,
    addDepartment,
    removeDepartment,
    updateDepartment,
    clearAllDepartments,
  };
}

// ─── Composite Aggregate Hook ─────────────────────────────────────────────────

export function useOrganization(): UseOrganizationReturn {
  const {
    personnel,
    isLoaded: personnelLoaded,
    isCedulaDuplicate,
    addMember,
    addMembers,
    updateMember,
    removeMember,
    removeMembers,
    savePersonnel,
    clearAllPersonnel,
  } = usePersonnel();
  const { roles, isLoaded: rolesLoaded, saveRoles, clearAllRoles } = useRoles();
  const {
    departments,
    isLoaded: departmentsLoaded,
    saveDepartments,
    addDepartment,
    removeDepartment,
    updateDepartment,
    clearAllDepartments,
  } = useDepartments();
  const {
    guards,
    isLoaded: guardsLoaded,
    saveGuards,
    upsertGuard,
    removeGuard,
  } = useGuards();

  const isLoaded = personnelLoaded && rolesLoaded && departmentsLoaded && guardsLoaded;

  const rolesMap = useMemo(() => {
    const map = new Map<string, StaffRole>();
    roles.forEach((r) => map.set(r.name, r));
    return map;
  }, [roles]);

  const departmentsMap = useMemo(() => {
    const map = new Map<string, Department>();
    departments.forEach((d) => map.set(d.id, d));
    return map;
  }, [departments]);

  const getRoleByName = useCallback((name: string) => rolesMap.get(name), [rolesMap]);

  const getRoleName = useCallback(
    (name?: string) => {
      if (!name) return '';
      return rolesMap.get(name)?.name || name;
    },
    [rolesMap]
  );

  const getDepartmentById = useCallback(
    (id: string) => departmentsMap.get(id) ?? resolveDepartment(id, departments),
    [departmentsMap, departments]
  );

  const getDepartmentName = useCallback(
    (id?: string) => {
      if (!id) return '';
      return departmentsMap.get(id)?.name ?? resolveDepartmentName(id, departments) ?? '';
    },
    [departmentsMap, departments]
  );

  const getMembersByGuard = useCallback(
    (guardId: string) => {
      const targetGuard = guards.find((g) => g.id === guardId);
      if (!targetGuard || !targetGuard.staff) return [];
      return Object.values(targetGuard.staff).flat();
    },
    [guards]
  );

  const getMembersByDepartment = useCallback(
    (deptName: string) =>
      personnel.filter((m) => matchesDepartmentId(m.department, deptName, departments)),
    [personnel, departments]
  );

  const getMembersByRole = useCallback(
    (roleName: string) => personnel.filter((m) => m.role_id === roleName),
    [personnel]
  );

  return {
    personnel,
    roles,
    departments,
    guards,
    isLoaded,
    personnelLoaded,
    rolesLoaded,
    departmentsLoaded,
    guardsLoaded,

    isCedulaDuplicate,
    getRoleByName,
    getRoleName,
    getDepartmentById,
    getDepartmentName,
    getMembersByGuard,
    getMembersByDepartment,
    getMembersByRole,

    addMember,
    addMembers,
    updateMember,
    removeMember,
    removeMembers,
    savePersonnel,
    clearAllPersonnel,

    saveRoles,
    clearAllRoles,
    saveDepartments,
    addDepartment,
    removeDepartment,
    updateDepartment,
    clearAllDepartments,
    saveGuards,
    upsertGuard,
    removeGuard,
  };
}
