import { formatStaffMemberForDisplay } from '@/lib/formatters';
import { getReportDateTime } from '@/lib/report-sorter';
import { LEADER_ROLES } from '@/lib/constants/roles';
import type {
  AppSettings,
  FieldConfig,
  Guard,
  Report,
  StaffMember,
  TemplateConfig,
} from '@/lib/types';

type OrdenDelDiaDraftLike = NonNullable<AppSettings['orden_del_dia_draft']>;

export interface ActiveGuardContext {
  draft?: OrdenDelDiaDraftLike;
  staff?: Record<string, (StaffMember | string)[]>;
  guardId: string;
  isJefeEncargado: boolean;
}

/**
 * Combines global field definitions with predefined values declared in template configs.
 */
export function buildPredefinedConfigMap(
  definitions: Record<string, FieldConfig>,
  configs: Record<string, TemplateConfig>
): Record<string, string> {
  const result: Record<string, string> = {};

  Object.keys(definitions || {}).forEach((key) => {
    const val = definitions[key]?.value;
    if (val) result[key] = val;
  });

  Object.values(configs || {}).forEach((config) => {
    if (!config?.fields) return;
    Object.keys(config.fields).forEach((fieldName) => {
      const field = config.fields[fieldName];
      if (field && field.type === 'predefined' && field.value) {
        result[fieldName] = field.value;
      }
    });
  });

  return result;
}

/**
 * Resolves the effective draft, staff map, guard ID, and `(E)` flag for the active guard.
 */
export function resolveActiveGuardContext(
  settings: Partial<AppSettings>,
  cloudDraft: OrdenDelDiaDraftLike | null | undefined,
  activeGuard: Guard | null | undefined,
  ordenDelDiaDisabled: boolean = false
): ActiveGuardContext {
  const activeGuardId = settings.active_guard_id || '';
  const settingsDraft =
    settings.orden_del_dia_draft || (settings as any).ordenDelDiaDraft;

  const draft = !ordenDelDiaDisabled
    ? cloudDraft && cloudDraft.guard_id === activeGuardId
      ? cloudDraft
      : settingsDraft
    : undefined;

  const draftGuardId = draft ? ((draft as any).guard_id ?? (draft as any).guardId) : undefined;
  const draftMatchesGuard = Boolean(draft && draftGuardId === activeGuardId);

  const staff = draftMatchesGuard ? draft?.staff : activeGuard?.staff;
  const guardId = draftMatchesGuard
    ? draftGuardId || ''
    : activeGuard?.id || activeGuardId || '';

  const isJefeEncargado = Boolean(
    !ordenDelDiaDisabled &&
      ((draft as any)?.es_jefe_encargado ??
        (draft as any)?.esJefeEncargado ??
        settingsDraft?.es_jefe_encargado ??
        (settingsDraft as any)?.esJefeEncargado)
  );

  return { draft, staff, guardId, isJefeEncargado };
}

/**
 * Finds the first staff member assigned to a role (case-insensitive).
 */
export function findRoleLeadMember(
  staff: Record<string, (StaffMember | string)[]> | undefined,
  roleName: string
): StaffMember | string | undefined {
  if (!staff) return undefined;
  const key = Object.keys(staff).find(
    (k) => k.toLowerCase() === roleName.toLowerCase()
  );
  if (!key) return undefined;
  const members = staff[key];
  return members && members.length > 0 ? members[0] : undefined;
}

/**
 * Resolves Director and Jefe de Operaciones (object + formatted name) from a staff map.
 */
export function resolveGuardLeaders(
  staff: Record<string, (StaffMember | string)[]> | undefined
) {
  const directorMember = findRoleLeadMember(staff, LEADER_ROLES.DIRECTOR);
  const jefeOpsMember = findRoleLeadMember(staff, LEADER_ROLES.JEFE_OPERACIONES);

  return {
    directorMember: typeof directorMember === 'object' ? directorMember : undefined,
    jefeOpsMember: typeof jefeOpsMember === 'object' ? jefeOpsMember : undefined,
    directorName: directorMember ? formatStaffMemberForDisplay(directorMember).trim() : '',
    jefeOpsName: jefeOpsMember ? formatStaffMemberForDisplay(jefeOpsMember).trim() : '',
  };
}

/**
 * Extracts the start Date of a guard period string ("DD/MM/YYYY AL DD/MM/YYYY"),
 * returning `fallback` when missing or invalid.
 */
export function parseGuardPeriodStartDate(
  guardPeriod?: string,
  fallback: Date = new Date()
): Date {
  if (!guardPeriod) return fallback;
  const firstPart = guardPeriod.split(/ AL /i)[0]?.trim();
  const match = firstPart?.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!match) return fallback;

  const [, d, m, y] = match;
  const parsed = new Date(parseInt(y!, 10), parseInt(m!, 10) - 1, parseInt(d!, 10));
  return isNaN(parsed.getTime()) ? fallback : parsed;
}

/**
 * Returns the chronological Date for either a Report or a ManualNovedad entry.
 */
export function getSortableItemDate(item: Report | { date: string; time?: string }): Date {
  if ('template_id' in item) {
    return getReportDateTime(item) ?? new Date(item.timestamp);
  }

  const sortDate = new Date(item.date);
  const timeMatch = item.time?.match(/(\d{2}):(\d{2})/);
  if (timeMatch && timeMatch[1] && timeMatch[2]) {
    const hours = parseInt(timeMatch[1], 10);
    const minutes = parseInt(timeMatch[2], 10);
    if (!isNaN(hours) && !isNaN(minutes)) {
      sortDate.setHours(hours, minutes, 0, 0);
    }
  }
  return sortDate;
}
