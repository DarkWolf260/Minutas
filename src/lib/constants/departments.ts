/**
 * Department-related constants and utilities for the Minutas application
 */

/**
 * Generates a clean URL/identifier slug for a department based on its name.
 * Normalizes diacritics, strips common prefixes like "Departamento de ", and converts spaces to hyphens.
 *
 * @example
 * generateDepartmentId('Departamento de Operaciones') // "operaciones"
 * generateDepartmentId('Sala de Monitoreo')          // "sala-de-monitoreo"
 * generateDepartmentId('Departamento de Educación')   // "educacion"
 */
export function generateDepartmentId(name: string): string {
  if (!name || !name.trim()) return 'dept';

  const normalized = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  // Try stripping common department prefixes first for cleaner slugs
  const withoutPrefix = normalized
    .replace(/^(?:departamento|dpto\.?|depto\.?)\s+(?:de\s+|del\s+)?/i, '')
    .trim();

  const target = withoutPrefix.length > 0 ? withoutPrefix : normalized;

  const slug = target
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return slug || 'dept';
}

/**
 * Generates a unique department ID ensuring no collisions with existing departments.
 */
export function generateUniqueDepartmentId(
  name: string,
  existingDeptsOrIds?: (string | { id: string })[]
): string {
  const base = generateDepartmentId(name);
  if (!existingDeptsOrIds || existingDeptsOrIds.length === 0) return base;

  const idSet = new Set(
    existingDeptsOrIds.map((item) => (typeof item === 'string' ? item : item.id).toLowerCase())
  );

  if (!idSet.has(base.toLowerCase())) return base;

  let counter = 2;
  while (idSet.has(`${base}-${counter}`.toLowerCase())) {
    counter++;
  }
  return `${base}-${counter}`;
}

export const DEPARTMENT_NAMES = {
  OPERATIONS: 'Departamento de Operaciones',
  SALA_MONITOREO: 'Sala de Monitoreo',
  CEMUPRAD: 'Sala de Monitoreo',
  EDUCATION: 'Departamento de Educación',
  RISKS: 'Departamento de Gestión de Riesgos',
  IT: 'Departamento de Informática',
  LOGISTICS: 'Departamento de Logística',
} as const;

export const DEPARTMENT_IDS = {
  OPERATIONS: generateDepartmentId(DEPARTMENT_NAMES.OPERATIONS),
  SALA_MONITOREO: generateDepartmentId(DEPARTMENT_NAMES.SALA_MONITOREO),
  CEMUPRAD: generateDepartmentId(DEPARTMENT_NAMES.SALA_MONITOREO),
  EDUCATION: generateDepartmentId(DEPARTMENT_NAMES.EDUCATION),
  RISKS: generateDepartmentId(DEPARTMENT_NAMES.RISKS),
  IT: generateDepartmentId(DEPARTMENT_NAMES.IT),
  LOGISTICS: generateDepartmentId(DEPARTMENT_NAMES.LOGISTICS),
} as const;

/**
 * Legacy default department IDs persisted in older cloud/local workspaces
 * before slug-based IDs were introduced.
 */
export const LEGACY_DEPARTMENT_ID_MAP: Record<string, string> = {
  ops: DEPARTMENT_IDS.OPERATIONS,
  cemuprad: DEPARTMENT_IDS.SALA_MONITOREO,
  educ: DEPARTMENT_IDS.EDUCATION,
  riesgos: DEPARTMENT_IDS.RISKS,
  it: DEPARTMENT_IDS.IT,
  log: DEPARTMENT_IDS.LOGISTICS,
};

export const LEGACY_DEPARTMENT_NAMES: Record<string, string> = {
  ops: DEPARTMENT_NAMES.OPERATIONS,
  cemuprad: DEPARTMENT_NAMES.SALA_MONITOREO,
  educ: DEPARTMENT_NAMES.EDUCATION,
  riesgos: DEPARTMENT_NAMES.RISKS,
  it: DEPARTMENT_NAMES.IT,
  log: DEPARTMENT_NAMES.LOGISTICS,
};

const ORPHANED_UUID_DEPT_PATTERN = /^dept_[0-9a-f-]{8,}$/i;

function normalizeDeptLookup(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export interface ResolveDepartmentOptions {
  roleName?: string;
  roles?: ReadonlyArray<{ name: string; department_scope?: string[] }>;
}

/**
 * Resolves a stored department identifier (or name) against the workspace's
 * current departments list, handling:
 *  1. Exact ID match (including legacy or custom `dept_<uuid>` IDs still present)
 *  2. Case-insensitive ID match
 *  3. Legacy default ID aliases (`ops` -> `operaciones`, `riesgos` -> `gestion-de-riesgos`, etc.)
 *     and reverse aliases (e.g. role using `operaciones` in a workspace still storing `ops`)
 *  4. Normalized department name or generated slug match
 *  5. Optional fallback via the member's assigned role `department_scope` when the stored ID is orphaned
 */
export function resolveDepartment<T extends { id: string; name: string }>(
  deptIdOrName: string | undefined | null,
  departments: ReadonlyArray<T>,
  options?: ResolveDepartmentOptions
): T | undefined {
  const raw = deptIdOrName?.trim();
  if (raw && raw !== 'none') {
    const exact = departments.find((d) => d.id === raw);
    if (exact) return exact;

    const lower = raw.toLowerCase();
    const caseInsensitive = departments.find((d) => d.id.toLowerCase() === lower);
    if (caseInsensitive) return caseInsensitive;

    // Legacy -> new slug alias (e.g. 'ops' -> 'operaciones')
    const canonicalFromLegacy = LEGACY_DEPARTMENT_ID_MAP[lower];
    if (canonicalFromLegacy) {
      const aliased = departments.find((d) => d.id.toLowerCase() === canonicalFromLegacy);
      if (aliased) return aliased;
    }

    // Reverse alias: new slug -> legacy ID (e.g. 'operaciones' in a workspace that still has 'ops')
    const legacyEntry = Object.entries(LEGACY_DEPARTMENT_ID_MAP).find(
      ([, slug]) => slug === lower
    );
    if (legacyEntry) {
      const legacyMatch = departments.find((d) => d.id.toLowerCase() === legacyEntry[0]);
      if (legacyMatch) return legacyMatch;
    }

    // Name or slug match (e.g. CSV import storing 'Departamento de Operaciones' or 'Operaciones')
    const normalizedRaw = normalizeDeptLookup(raw);
    const slugRaw = generateDepartmentId(raw);
    const byNameOrSlug = departments.find((d) => {
      const normName = normalizeDeptLookup(d.name);
      return (
        normName === normalizedRaw ||
        generateDepartmentId(d.name) === slugRaw ||
        d.id.toLowerCase() === slugRaw
      );
    });
    if (byNameOrSlug) return byNameOrSlug;
  }

  // Fallback: infer department from the member's role scope (recovers orphaned `dept_<uuid>` records)
  if (options?.roleName && options.roles?.length) {
    const targetRoleNorm = normalizeDeptLookup(options.roleName);
    const matchedRole = options.roles.find(
      (r) => normalizeDeptLookup(r.name) === targetRoleNorm
    );
    if (matchedRole?.department_scope?.length) {
      for (const scopeId of matchedRole.department_scope) {
        if (!scopeId || scopeId === 'all') continue;
        const resolvedFromRole = resolveDepartment(scopeId, departments);
        if (resolvedFromRole) return resolvedFromRole;
      }
    }
  }

  return undefined;
}

/**
 * Resolves a stored department value to its canonical ID in `departments` (when present).
 */
export function resolveDepartmentId<T extends { id: string; name: string }>(
  deptIdOrName: string | undefined | null,
  departments: ReadonlyArray<T>,
  options?: ResolveDepartmentOptions
): string | undefined {
  return resolveDepartment(deptIdOrName, departments, options)?.id;
}

/**
 * Resolves a stored department value to a human-readable display name.
 * Never leaks raw orphaned `dept_<uuid>` identifiers to the UI.
 */
export function resolveDepartmentName<T extends { id: string; name: string }>(
  deptIdOrName: string | undefined | null,
  departments: ReadonlyArray<T>,
  options?: ResolveDepartmentOptions
): string | null {
  const matched = resolveDepartment(deptIdOrName, departments, options);
  if (matched) return matched.name;

  const raw = deptIdOrName?.trim();
  if (!raw || raw === 'none') return null;

  const legacyName = LEGACY_DEPARTMENT_NAMES[raw.toLowerCase()];
  if (legacyName) return legacyName;

  // Hide orphaned auto-generated UUIDs (e.g. `dept_30667f0a-...`) when the department no longer exists
  if (ORPHANED_UUID_DEPT_PATTERN.test(raw)) return null;

  return raw;
}

/**
 * Checks whether a stored department/scope ID corresponds to a target department ID
 * taking legacy aliases into account.
 */
export function matchesDepartmentId(
  storedId: string | undefined | null,
  targetDeptId: string,
  departments: ReadonlyArray<{ id: string; name: string }> = []
): boolean {
  if (!storedId || storedId === 'none') return false;
  if (storedId === targetDeptId) return true;
  if (storedId.toLowerCase() === targetDeptId.toLowerCase()) return true;

  if (departments.length > 0) {
    const resolved = resolveDepartmentId(storedId, departments);
    if (resolved) return resolved === targetDeptId;
  }

  const storedCanonical = LEGACY_DEPARTMENT_ID_MAP[storedId.toLowerCase()] ?? storedId.toLowerCase();
  const targetCanonical = LEGACY_DEPARTMENT_ID_MAP[targetDeptId.toLowerCase()] ?? targetDeptId.toLowerCase();
  return storedCanonical === targetCanonical;
}

