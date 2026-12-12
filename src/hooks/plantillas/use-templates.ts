/**
 * Hook for managing report templates with field configuration.
 * 
 * Manages templates and their field configurations with automatic parsing,
 * validation, and migration support. Handles dual storage for templates
 * and their associated field configurations.
 * 
 * @returns Template state and operations
 * @property {Template[]} templates - List of all templates
 * @property {Record<string, TemplateConfig>} configs - Field configs per template
 * @property {(template: Template) => void} addTemplate - Create new template
 * @property {(id: string) => void} removeTemplate - Delete template
 * @property {(template: Template) => void} updateTemplate - Update template
 * @property {(id: string, config: TemplateConfig) => void} updateTemplateConfig - Update field config
 * @property {(id: string) => void} toggleTemplateActive - Toggle template active state
 * @property {() => void} clearAllTemplates - Delete all templates
 * @property {boolean} isLoaded - Loading state
 * 
 * @example
 * ```tsx
 * const { templates, addTemplate, configs } = useTemplates();
 * 
 * addTemplate({
 *   id: 'new-template',
 *   name: 'Reporte de Emergencia',
 *   content: '{Fecha}\n{Hora}\n...'
 * });
 * ```
 */

'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { toast } from 'sonner';
import type { Template, TemplateConfig } from '@/lib/types';
import { parseTemplate } from '@/lib/template-parser';
import { buildTemplateConfigFromContent } from '@/lib/template/build-config';
import { createTemplateSnapshot } from '@/lib/reports/template-snapshot';
import { useFieldDefinitions } from '@/hooks/configuracion';
import { useSettings } from '@/hooks/configuracion';
import { useDatabase, useWorkspaceManager } from '@/lib/db/db-context';
import { TemplateSchema } from '@/lib/validations/schemas';
import { logger } from '@/lib/logger';
import { stableStringify } from '@/lib/utils';
import { supabase, isSupabaseOnline } from '@/lib/supabase';
import {
  TemplateCloudService,
  recordTemplateAuditLog,
  authorizeCloudTemplateDelete,
} from '@/lib/template/cloud';
import { generateId } from '@/lib/utils/id';
import { createConfigRepository, createTemplateRepository, DbKeys } from '@/lib/repositories';
import { getUserFriendlyErrorMessage } from '@/lib/error-handler';
import { useAdmin } from '@/hooks/admin';


// Global lock to prevent multiple instances from bootstrapping the same workspace
const bootstrapLocks: Record<string, boolean> = {};

export function useTemplates() {
  const db = useDatabase();
  const { currentWorkspace, isCloud } = useWorkspaceManager();
  const { isAdmin } = useAdmin();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [isTemplatesLoaded, setIsTemplatesLoaded] = useState(false);

  const { definitions: globalDefinitions, isLoaded: definitionsLoaded } = useFieldDefinitions();
  const { isLoaded: settingsLoaded } = useSettings();

  useEffect(() => {
    if (!db || !currentWorkspace) return;

    const templateRepo = createTemplateRepository(db, currentWorkspace, isCloud);
    const subTemplates = templateRepo.watchAll().subscribe(data => {
      setTemplates(data);
      setIsTemplatesLoaded(true);
    });

    return () => {
      subTemplates.unsubscribe();
    };
  }, [db, currentWorkspace, isCloud]);

  // Calcular las configuraciones de plantilla en memoria
  const configs = useMemo(() => {
    if (!isTemplatesLoaded || !definitionsLoaded || templates.length === 0) {
      return {};
    }

    const newConfigs: Record<string, TemplateConfig> = {};

    templates.forEach(template => {
      newConfigs[template.id] = buildTemplateConfigFromContent(template.content, globalDefinitions);
    });

    return newConfigs;
  }, [isTemplatesLoaded, definitionsLoaded, templates, globalDefinitions]);

  // Migrate templates with workspace_id !== null to null in cloud mode
  useEffect(() => {
    if (!db || !currentWorkspace || !isCloud) return;

    const migrateTemplates = async () => {
      try {
        const templatesToMigrate = await db.templates.find({
          selector: {
            workspace_id: { $ne: null }
          }
        }).exec();

        if (templatesToMigrate.length > 0) {
          logger.info(`Migrating ${templatesToMigrate.length} templates in cloud mode to workspace_id: null`);
          await Promise.all(
            templatesToMigrate.map(async (doc) => {
              await doc.patch({ workspace_id: null });
            })
          );
        }
      } catch (err) {
        logger.error('Failed to migrate cloud templates', err);
      }
    };

    migrateTemplates();
  }, [db, currentWorkspace, isCloud]);

  // Bootstrap initial templates from Cloud ONLY if:
  //   1. No local templates exist yet
  //   2. The user explicitly opted in during onboarding (minutas-template-bootstrap-ok)
  //   3. The setup flow has been completed (minutas-setup-complete-v1)
  const [isBootstrapping, setIsBootstrapping] = useState(false);

  useEffect(() => {
    if (isTemplatesLoaded && templates.length === 0 && db && currentWorkspace) {
      // Check global lock for this specific workspace
      if (bootstrapLocks[currentWorkspace]) return;

      // Respect the user's choice from onboarding — don't auto-download if they skipped
      let userOptedIn = false;
      try {
        userOptedIn = localStorage.getItem('minutas-template-bootstrap-ok') === 'true';
      } catch {
        userOptedIn = sessionStorage.getItem('minutas-template-bootstrap-ok') === 'true';
      }
      if (!userOptedIn) return;

      bootstrapLocks[currentWorkspace] = true;
      
      const doBootstrap = async () => {
        setIsBootstrapping(true);
        const toastId = toast.loading('Sincronizando plantillas...');

        const result = await TemplateCloudService.bootstrapWorkspace(db, currentWorkspace, isCloud);

        if (!result.success) {
          bootstrapLocks[currentWorkspace] = false;
          if (result.error !== 'Backend no disponible') {
            toast.error(result.error || 'No se pudieron descargar las plantillas iniciales.', { id: toastId });
          } else {
            toast.dismiss(toastId);
          }
        } else {
          if (result.count > 0) {
            toast.success(`${result.count} plantillas sincronizadas automáticamente.`, { id: toastId });
          } else {
            toast.dismiss(toastId);
          }
          try {
            localStorage.removeItem('minutas-template-bootstrap-ok');
          } catch {
            sessionStorage.removeItem('minutas-template-bootstrap-ok');
          }
        }
        setIsBootstrapping(false);
      };

      doBootstrap();
    }
  }, [isTemplatesLoaded, templates.length, db, currentWorkspace]);

  const addTemplate = async (newTemplate: Template) => {
    if (!db || !currentWorkspace) return;
    try {
      const validatedTemplate = TemplateSchema.parse({
        ...newTemplate,
        workspace_id: isCloud ? null : currentWorkspace,
      });

      const { errors } = parseTemplate(validatedTemplate.content);

      if (errors.length > 0) {
        toast.error(`La plantilla tiene errores: ${errors[0]}`);
        logger.warn('Template has parsing errors', { id: validatedTemplate.id, errors });
      } else {
        toast.success(`Plantilla "${validatedTemplate.name}" agregada correctamente.`);
        logger.info('Template added', {
          id: validatedTemplate.id,
          name: validatedTemplate.name,
          workspace_id: validatedTemplate.workspace_id,
        });
      }

      const templateRepo = createTemplateRepository(db, currentWorkspace, isCloud);
      const savedTemplate = {
        ...validatedTemplate,
        workspace_id: validatedTemplate.workspace_id ?? null,
        is_active: errors.length === 0,
      };
      await templateRepo.add(savedTemplate);
      if (isCloud) {
        void recordTemplateAuditLog({
          action: 'INSERT',
          recordId: savedTemplate.id,
          oldData: null,
          newData: savedTemplate,
        });
      }
    } catch (error) {
      logger.error('Error adding template', error);
      toast.error(getUserFriendlyErrorMessage(error));
    }
  };

  /**
   * Respalda automáticamente la versión actual de una plantilla dentro de todos los reportes
   * existentes que la usan y aún no tienen `_template_snapshot`, antes de editarla o borrarla.
   */
  const backupTemplateToExistingReports = useCallback(
    async (templateToBackup: Template | undefined) => {
      if (!db || !currentWorkspace || !templateToBackup) return;
      try {
        const docs = await db.reports
          .find({
            selector: {
              workspace_id: currentWorkspace,
              template_id: templateToBackup.id,
            },
          })
          .exec();

        const snapshot = createTemplateSnapshot(templateToBackup);
        await Promise.all(
          docs.map(async (doc) => {
            const json = doc.toJSON() as any;
            const currentFormData = (json.form_data || {}) as Record<string, unknown>;
            if (currentFormData._template_snapshot) return;
            await doc.patch({
              form_data: {
                ...currentFormData,
                _template_snapshot: snapshot,
              } as any,
            });
          })
        );
      } catch (err) {
        logger.warn('Failed to back up template snapshot onto existing reports', {
          template_id: templateToBackup.id,
          error: err,
        });
      }
    },
    [db, currentWorkspace]
  );

  const removeTemplate = async (template_id: string) => {
    if (!db || !currentWorkspace) return;
    if (isCloud && !isAdmin) {
      toast.error('No tienes permisos para eliminar plantillas en la nube.');
      return;
    }
    const existing = templates.find((t) => t.id === template_id);
    await backupTemplateToExistingReports(existing);
    if (isCloud && isAdmin) {
      authorizeCloudTemplateDelete(template_id);
    }
    const repo = createTemplateRepository(db, currentWorkspace, isCloud);
    await repo.remove(template_id);
    if (isCloud && existing) {
      void recordTemplateAuditLog({
        action: 'DELETE',
        recordId: template_id,
        oldData: existing,
        newData: { ...existing, _deleted: true } as any,
      });
    }
    logger.info('Template removed', { id: template_id });
  };

  const updateTemplate = async (updatedTemplate: Template): Promise<string | undefined> => {
    if (!db || !currentWorkspace) return;
    try {
      if (isCloud && !isAdmin) {
        const errMsg = 'No tienes permisos para modificar las plantillas en la nube.';
        logger.error(errMsg);
        toast.error(errMsg);
        return undefined;
      }

      const existing = templates.find((t) => t.id === updatedTemplate.id);
      if (existing && existing.content.trim() !== updatedTemplate.content.trim()) {
        await backupTemplateToExistingReports(existing);
      }

      const validatedTemplate = TemplateSchema.parse({
        ...updatedTemplate,
        workspace_id: isCloud ? null : currentWorkspace,
      });
      const repo = createTemplateRepository(db, currentWorkspace, isCloud);
      const savedTemplate = {
        ...validatedTemplate,
        workspace_id: validatedTemplate.workspace_id ?? null,
      };
      await repo.update(savedTemplate);
      if (isCloud) {
        void recordTemplateAuditLog({
          action: 'UPDATE',
          recordId: savedTemplate.id,
          oldData: existing || null,
          newData: savedTemplate,
        });
      }
      logger.info('Template updated', { id: validatedTemplate.id, workspace_id: validatedTemplate.workspace_id });
      return validatedTemplate.id;
    } catch (error) {
      logger.error('Failed to update template', error);
      toast.error(getUserFriendlyErrorMessage(error));
      return undefined;
    }
  };

  const toggleTemplateActive = useCallback(async (template_id: string) => {
    if (!db || !currentWorkspace) return;
    const existing = templates.find((t) => t.id === template_id);
    const repo = createTemplateRepository(db, currentWorkspace, isCloud);
    await repo.toggle(template_id);
    if (isCloud && existing) {
      void recordTemplateAuditLog({
        action: 'UPDATE',
        recordId: template_id,
        oldData: existing,
        newData: { ...existing, is_active: !existing.is_active },
      });
    }
  }, [db, currentWorkspace, isCloud, templates]);

  const clearAllTemplates = useCallback(async () => {
    if (!db || !currentWorkspace) return;
    // Prevent auto-bootstrap from triggering immediately after manual clear
    bootstrapLocks[currentWorkspace] = true;
    const repo = createTemplateRepository(db, currentWorkspace, isCloud);
    await repo.clearAll();
  }, [db, currentWorkspace, isCloud]);

  return useMemo(() => ({
    templates,
    configs,
    addTemplate,
    removeTemplate,
    updateTemplate,
    toggleTemplateActive,
    clearAllTemplates,
    isLoaded: isTemplatesLoaded && definitionsLoaded && settingsLoaded
  }), [
    templates, 
    configs, 
    addTemplate, 
    removeTemplate, 
    updateTemplate, 
    toggleTemplateActive, 
    clearAllTemplates, 
    isTemplatesLoaded, 
    definitionsLoaded, 
    settingsLoaded
  ]);
}



