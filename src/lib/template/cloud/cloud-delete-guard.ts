/**
 * Guard that protects the global cloud `public.templates` catalog from being
 * wiped by local bulk operations such as "Limpiar Plantillas" (clearAllTemplates).
 *
 * Only explicit, admin-initiated single-template deletions authorize pushing
 * `_deleted: true` to Supabase `public.templates`.
 */

const authorizedTemplateDeletes = new Set<string>();

/**
 * Authorizes pushing `_deleted: true` for a specific template ID to Supabase.
 */
export function authorizeCloudTemplateDelete(templateId: string): void {
  if (!templateId) return;
  authorizedTemplateDeletes.add(templateId);
}

/**
 * Checks whether a template ID is authorized for cloud deletion without consuming it.
 */
export function isCloudTemplateDeleteAuthorized(templateId: string): boolean {
  return authorizedTemplateDeletes.has(templateId);
}

/**
 * Checks and consumes the cloud deletion authorization for a template ID.
 */
export function consumeCloudTemplateDeleteAuthorization(templateId: string): boolean {
  if (!authorizedTemplateDeletes.has(templateId)) return false;
  authorizedTemplateDeletes.delete(templateId);
  return true;
}

/**
 * Clears all pending authorizations (primarily for tests).
 */
export function resetCloudTemplateDeleteAuthorizations(): void {
  authorizedTemplateDeletes.clear();
}
