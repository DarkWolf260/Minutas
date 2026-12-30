import type { Report } from '@/lib/types';

export interface ReportArchiveMetadata {
  archived: boolean;
  archived_at: string;
  guard_report_id?: string;
  guard_period?: string;
  guard_group?: string;
}

export interface ArchiveMetadataInput {
  guard_report_id?: string;
  guard_period?: string;
  guard_group?: string;
  archived_at?: string;
}

/**
 * Returns true if a report has been archived as part of a closed guard.
 * Archive state is persisted inside form_data (JSONB in Supabase) so it
 * syncs immediately across devices without requiring a schema migration.
 */
export function isReportArchived(
  report: Pick<Report, 'form_data'> | null | undefined
): boolean {
  const fd = report?.form_data as Record<string, unknown> | undefined;
  return fd?._archived === true;
}

/**
 * Extracts archive metadata from a report, or returns null if active.
 */
export function getReportArchiveMeta(
  report: Pick<Report, 'form_data'> | null | undefined
): ReportArchiveMetadata | null {
  if (!isReportArchived(report)) return null;
  const fd = report!.form_data as Record<string, unknown>;
  return {
    archived: true,
    archived_at: typeof fd._archived_at === 'string' ? fd._archived_at : '',
    guard_report_id:
      typeof fd._guard_report_id === 'string' && fd._guard_report_id.trim()
        ? fd._guard_report_id
        : undefined,
    guard_period:
      typeof fd._guard_period === 'string' && fd._guard_period.trim()
        ? fd._guard_period
        : undefined,
    guard_group:
      typeof fd._guard_group === 'string' && fd._guard_group.trim()
        ? fd._guard_group
        : undefined,
  };
}

/**
 * Returns the manual statistics override array if explicitly set on this report
 * (including an empty array [] if the user intentionally cleared all categories),
 * or null if automatic template-based statistics should be used.
 */
export function getReportStatisticsOverride(
  report: Pick<Report, 'form_data'> | null | undefined
): string[] | null {
  const fd = report?.form_data as Record<string, unknown> | undefined;
  if (!fd || !Array.isArray(fd._statistics_override)) return null;
  return fd._statistics_override
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim());
}

/**
 * Returns the ISO timestamp of the last manual statistics correction, if any.
 */
export function getReportStatisticsOverrideUpdatedAt(
  report: Pick<Report, 'form_data'> | null | undefined
): string | null {
  const fd = report?.form_data as Record<string, unknown> | undefined;
  return typeof fd?._statistics_override_updated_at === 'string'
    ? fd._statistics_override_updated_at
    : null;
}

/**
 * Returns a new form_data object with archive metadata merged in,
 * preserving all original report form fields untouched.
 */
export function buildArchivedFormData(
  formData: Record<string, unknown> | undefined,
  meta: ArchiveMetadataInput
): Record<string, unknown> {
  return {
    ...(formData || {}),
    _archived: true,
    _archived_at: meta.archived_at || new Date().toISOString(),
    ...(meta.guard_report_id ? { _guard_report_id: meta.guard_report_id } : {}),
    ...(meta.guard_period ? { _guard_period: meta.guard_period } : {}),
    ...(meta.guard_group ? { _guard_group: meta.guard_group } : {}),
  };
}

/**
 * Returns a new form_data object with _statistics_override set (or removed when null),
 * leaving all other report fields untouched.
 */
export function buildStatisticsOverrideFormData(
  formData: Record<string, unknown> | undefined,
  categories: string[] | null
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...(formData || {}) };
  if (categories === null) {
    delete next._statistics_override;
    delete next._statistics_override_updated_at;
  } else {
    next._statistics_override = categories
      .map((c) => c.trim().toUpperCase())
      .filter((c) => c.length > 0);
    next._statistics_override_updated_at = new Date().toISOString();
  }
  return next;
}

export function filterActiveReports(reports: Report[]): Report[] {
  return reports.filter((r) => !isReportArchived(r));
}

export function filterArchivedReports(reports: Report[]): Report[] {
  return reports.filter((r) => isReportArchived(r));
}
