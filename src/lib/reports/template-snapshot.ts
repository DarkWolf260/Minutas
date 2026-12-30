import type { FieldConfig, Report, Template, TemplateConfig } from '@/lib/types';
import { cleanTemplateName } from '@/lib/template';
import { validateSyntax } from '@/lib/template/validator';
import { buildTemplateConfigFromContent } from '@/lib/template/build-config';
import { normalizeString } from '@/lib/utils';

export interface ReportTemplateSnapshot {
  id: string;
  name: string;
  content: string;
  type: 'normal' | 'relevante';
  statistics_category?: string | null;
  statistics_sub_categories?: string[] | null;
  statistics_rules?: Template['statistics_rules'];
  disable_main_stat_on_apoyo?: boolean | null;
  disabled_sub_categories_on_apoyo?: string[] | null;
  saved_at: string;
}

export type ResolvedTemplateSource =
  | 'live'
  | 'reuploaded'
  | 'snapshot_deleted'
  | 'snapshot_modified'
  | 'snapshot_broken_live'
  | 'missing';

export interface ResolvedReportTemplate {
  /** Effective template to render/use, or null if neither live nor snapshot exists. */
  template: Template | null;
  /** Effective TemplateConfig corresponding to `template`, or null if missing. */
  config: TemplateConfig | null;
  /** Where the effective template came from. */
  source: ResolvedTemplateSource;
  /** Live template matched by ID or re-uploaded name, if available and valid. */
  liveCandidate: Template | null;
  /** True when the live template was modified relative to the report's snapshot and can be opted into. */
  canUpdateToLive: boolean;
  /** True when the live template exists but contains fatal syntax errors. */
  liveHasSyntaxError: boolean;
}

/**
 * Creates a self-contained snapshot of a Template to embed inside report.form_data._template_snapshot.
 */
export function createTemplateSnapshot(
  template: Template,
  savedAt: string = new Date().toISOString()
): ReportTemplateSnapshot {
  return {
    id: template.id,
    name: template.name,
    content: template.content,
    type: template.type || 'normal',
    statistics_category: template.statistics_category ?? null,
    statistics_sub_categories: template.statistics_sub_categories
      ? [...template.statistics_sub_categories]
      : null,
    statistics_rules: template.statistics_rules
      ? JSON.parse(JSON.stringify(template.statistics_rules))
      : null,
    disable_main_stat_on_apoyo: template.disable_main_stat_on_apoyo ?? null,
    disabled_sub_categories_on_apoyo: template.disabled_sub_categories_on_apoyo
      ? [...template.disabled_sub_categories_on_apoyo]
      : null,
    saved_at: savedAt,
  };
}

/**
 * Extracts a valid ReportTemplateSnapshot from report.form_data, or returns null.
 */
export function getReportTemplateSnapshot(
  report: Pick<Report, 'form_data'> | null | undefined
): ReportTemplateSnapshot | null {
  const fd = report?.form_data as Record<string, unknown> | undefined;
  const raw = fd?._template_snapshot as Partial<ReportTemplateSnapshot> | undefined;
  if (!raw || typeof raw !== 'object') return null;
  if (typeof raw.content !== 'string' || !raw.content.trim()) return null;
  if (typeof raw.name !== 'string' || !raw.name.trim()) return null;

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : 'snapshot',
    name: raw.name,
    content: raw.content,
    type: raw.type === 'relevante' ? 'relevante' : 'normal',
    statistics_category: raw.statistics_category ?? null,
    statistics_sub_categories: Array.isArray(raw.statistics_sub_categories)
      ? raw.statistics_sub_categories
      : null,
    statistics_rules: Array.isArray(raw.statistics_rules) ? raw.statistics_rules : null,
    disable_main_stat_on_apoyo: raw.disable_main_stat_on_apoyo ?? null,
    disabled_sub_categories_on_apoyo: Array.isArray(raw.disabled_sub_categories_on_apoyo)
      ? raw.disabled_sub_categories_on_apoyo
      : null,
    saved_at: typeof raw.saved_at === 'string' ? raw.saved_at : '',
  };
}

/**
 * Converts a ReportTemplateSnapshot into a Template object usable by form/renderer/statistics.
 */
export function snapshotToTemplate(
  snapshot: ReportTemplateSnapshot,
  workspaceId: string | null = null
): Template {
  return {
    id: snapshot.id,
    workspace_id: workspaceId,
    name: snapshot.name,
    content: snapshot.content,
    type: snapshot.type,
    is_active: true,
    statistics_category: snapshot.statistics_category ?? null,
    statistics_sub_categories: snapshot.statistics_sub_categories ?? null,
    statistics_rules: snapshot.statistics_rules ?? null,
    disable_main_stat_on_apoyo: snapshot.disable_main_stat_on_apoyo ?? null,
    disabled_sub_categories_on_apoyo: snapshot.disabled_sub_categories_on_apoyo ?? null,
  };
}

/**
 * Returns a new form_data object with _template_snapshot attached,
 * without overwriting an already-stored snapshot unless `forceOverwrite` is true.
 */
export function withTemplateSnapshot(
  formData: Record<string, unknown> | undefined,
  template: Template,
  options?: { forceOverwrite?: boolean }
): Record<string, unknown> {
  const base = { ...(formData || {}) };
  if (!options?.forceOverwrite && base._template_snapshot) {
    return base;
  }
  base._template_snapshot = createTemplateSnapshot(template);
  return base;
}

function hasFatalSyntaxError(content: string): boolean {
  if (!content || !content.trim()) return true;
  return validateSyntax(content).length > 0;
}

/**
 * Attempts to find a re-uploaded live template matching by normalized name
 * when the original template_id no longer exists.
 */
export function findMatchingLiveTemplateByName(
  report: Pick<Report, 'title' | 'form_data'>,
  templates: Template[]
): Template | undefined {
  const snapshot = getReportTemplateSnapshot(report);
  const candidates: string[] = [];

  if (snapshot?.name) {
    candidates.push(snapshot.name);
    const cleaned = cleanTemplateName(snapshot.name);
    if (cleaned && cleaned !== snapshot.name) candidates.push(cleaned);
  }

  if (report.title) {
    candidates.push(report.title);
    const cleanedTitle = cleanTemplateName(report.title);
    if (cleanedTitle && cleanedTitle !== report.title) candidates.push(cleanedTitle);
  }

  const normalizedTargets = new Set(
    candidates.map((c) => normalizeString(c)).filter((c) => c.length > 0)
  );
  if (normalizedTargets.size === 0) return undefined;

  // Prefer exact normalized name match first
  const exactMatch = templates.find((t) => normalizedTargets.has(normalizeString(t.name)));
  if (exactMatch) return exactMatch;

  // Fallback to cleaned name match (strips {Placeholders} from template name)
  return templates.find((t) => normalizedTargets.has(normalizeString(cleanTemplateName(t.name))));
}

/**
 * Resolves the safest template & config to display/edit a report:
 * - Protects reports when a template is deleted (falls back to snapshot or re-uploaded template).
 * - Protects reports when a template is deleted and re-uploaded with a new ID (matches by name).
 * - Protects existing/in-progress reports when a template is modified or temporarily broken,
 *   while allowing the user to deliberately opt into the updated live template.
 */
export function resolveReportTemplate(
  report: Report | null | undefined,
  templates: Template[],
  configs: Record<string, TemplateConfig>,
  globalDefinitions: Record<string, FieldConfig> = {},
  options?: { preferLive?: boolean }
): ResolvedReportTemplate {
  if (!report) {
    return {
      template: null,
      config: null,
      source: 'missing',
      liveCandidate: null,
      canUpdateToLive: false,
      liveHasSyntaxError: false,
    };
  }

  const snapshot = getReportTemplateSnapshot(report);
  const liveById = templates.find((t) => t.id === report.template_id) ?? null;
  const liveByName = liveById ? null : (findMatchingLiveTemplateByName(report, templates) ?? null);
  const liveMatch = liveById || liveByName;
  const matchedByReupload = !liveById && !!liveByName;

  const getConfigForTemplate = (tpl: Template): TemplateConfig => {
    if (configs[tpl.id]) return configs[tpl.id]!;
    return buildTemplateConfigFromContent(tpl.content, globalDefinitions);
  };

  // Case 1: Live template exists (either exact ID or re-uploaded with same name)
  if (liveMatch) {
    const liveBroken = hasFatalSyntaxError(liveMatch.content);

    if (liveBroken) {
      // Live template has fatal syntax error -> fall back to snapshot if available
      if (snapshot && !hasFatalSyntaxError(snapshot.content)) {
        const snapTpl = snapshotToTemplate(snapshot, report.workspace_id);
        return {
          template: snapTpl,
          config: buildTemplateConfigFromContent(snapTpl.content, globalDefinitions),
          source: 'snapshot_broken_live',
          liveCandidate: null,
          canUpdateToLive: false,
          liveHasSyntaxError: true,
        };
      }
      return {
        template: null,
        config: null,
        source: 'missing',
        liveCandidate: null,
        canUpdateToLive: false,
        liveHasSyntaxError: true,
      };
    }

    // Live template is valid. If report has a snapshot with DIFFERENT content and caller didn't opt into live:
    if (snapshot && !options?.preferLive && snapshot.content.trim() !== liveMatch.content.trim()) {
      const snapTpl = snapshotToTemplate(snapshot, report.workspace_id);
      if (!hasFatalSyntaxError(snapTpl.content)) {
        return {
          template: snapTpl,
          config: buildTemplateConfigFromContent(snapTpl.content, globalDefinitions),
          source: 'snapshot_modified',
          liveCandidate: liveMatch,
          canUpdateToLive: true,
          liveHasSyntaxError: false,
        };
      }
    }

    // Live template is valid and matches snapshot (or no snapshot yet, or user opted in)
    return {
      template: liveMatch,
      config: getConfigForTemplate(liveMatch),
      source: matchedByReupload ? 'reuploaded' : 'live',
      liveCandidate: liveMatch,
      canUpdateToLive: false,
      liveHasSyntaxError: false,
    };
  }

  // Case 2: Template was deleted (no match by ID or name) -> use snapshot backup if present
  if (snapshot && !hasFatalSyntaxError(snapshot.content)) {
    const snapTpl = snapshotToTemplate(snapshot, report.workspace_id);
    return {
      template: snapTpl,
      config: buildTemplateConfigFromContent(snapTpl.content, globalDefinitions),
      source: 'snapshot_deleted',
      liveCandidate: null,
      canUpdateToLive: false,
      liveHasSyntaxError: false,
    };
  }

  // Case 3: Neither live template nor snapshot exists (legacy report whose template was deleted)
  return {
    template: null,
    config: null,
    source: 'missing',
    liveCandidate: null,
    canUpdateToLive: false,
    liveHasSyntaxError: false,
  };
}

/**
 * Resolves a template & config specifically for statistics calculation:
 * 1. Exact ID match in live templates (so rule updates in Plantillas still apply)
 * 2. Re-uploaded template match by normalized name
 * 3. Embedded _template_snapshot fallback (so deleting a template never erases statistics)
 */
export function resolveTemplateForStats(
  report: Report,
  templates: Template[],
  configs: Record<string, TemplateConfig>
): { template?: Template; config?: TemplateConfig } {
  const byId = templates.find((t) => t.id === report.template_id);
  if (byId) {
    return { template: byId, config: configs[byId.id] };
  }

  const byName = findMatchingLiveTemplateByName(report, templates);
  if (byName) {
    return { template: byName, config: configs[byName.id] };
  }

  const snapshot = getReportTemplateSnapshot(report);
  if (snapshot) {
    const snapTpl = snapshotToTemplate(snapshot, report.workspace_id);
    return {
      template: snapTpl,
      config: buildTemplateConfigFromContent(snapTpl.content),
    };
  }

  return { template: undefined, config: undefined };
}
