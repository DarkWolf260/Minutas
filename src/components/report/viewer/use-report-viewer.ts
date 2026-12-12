import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { debounce, validateTimeHlv } from '@/lib/utils';
import { renderFinalReport, resolveTemplateTitle } from '@/lib/template-parser';
import { useTemplates } from '@/hooks/plantillas';
import { useFieldDefinitions, useSettings } from '@/hooks/configuracion';
import { useSyncManager } from '@/hooks/sync';
import {
  createTemplateSnapshot,
  resolveReportTemplate,
} from '@/lib/reports/template-snapshot';
import type { Report, TemplateConfig, ReportPhoto } from '@/lib/types';
import type { ReportFormRef } from '../report-form';

interface UseReportViewerProps {
  report: Report | null;
  onSave: (report: Report) => void;
}

export function useReportViewer({ report, onSave }: UseReportViewerProps) {
  const formRef = useRef<ReportFormRef>(null);
  const [status, setStatus] = useState<'En proceso' | 'Finalizado'>('En proceso');
  const [copyButtonText, setCopyButtonText] = useState('Copiar');
  const [saveButtonText, setSaveButtonText] = useState('Guardar Cambios');
  const [previewContent, setPreviewContent] = useState('');
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [preferLiveTemplate, setPreferLiveTemplate] = useState(false);

  const latestPhotosRef = useRef<ReportPhoto[]>([]);

  // Sync ref and live-template preference on mount or when switching reports
  useEffect(() => {
    if (report) {
      latestPhotosRef.current = report.photos || [];
      setPreferLiveTemplate(false);
    }
  }, [report?.id]);

  const { templates, configs, isLoaded } = useTemplates();
  const { definitions } = useFieldDefinitions();
  const { settings } = useSettings();
  const { isSecondary, sendReport: sendToSync, isSyncing: isSendingSyncReport } = useSyncManager();

  const resolved = useMemo(
    () =>
      resolveReportTemplate(report, templates, configs, definitions, {
        preferLive: preferLiveTemplate,
      }),
    [report, templates, configs, definitions, preferLiveTemplate]
  );

  const template = resolved.template;
  const config = useMemo<TemplateConfig>(
    () => resolved.config || { fields: {}, sections: [], layout: [] },
    [resolved.config]
  );

  const isFinalizado = useMemo(() => status === 'Finalizado', [status]);

  const clonedInitialData = useMemo(() => {
    if (!report?.form_data) return undefined;
    try {
      return JSON.parse(JSON.stringify(report.form_data));
    } catch {
      return report.form_data;
    }
  }, [report?.id, report?.form_data]);

  const saveLogic = useCallback(async (
    form_data: Record<string, any>,
    customPhotos?: ReportPhoto[],
    options?: { validateFinalizado?: boolean }
  ) => {
    if (!report || !template) return;

    const borradorObj = (settings.orden_del_dia_draft as any) || (settings as any).ordenDelDiaDraft;
    const esJefeEncargado = borradorObj?.es_jefe_encargado ?? borradorObj?.esJefeEncargado;

    const content = renderFinalReport(template.content, form_data, config, {}, false, {
      Estatus: status,
      Enc: esJefeEncargado ? '(E)' : ''
    });
    const newTitle = String(
      form_data.titulo || form_data.title || resolveTemplateTitle(template.name, form_data, config)
    );

    if (options?.validateFinalizado && status === 'Finalizado') {
      const timeHlvFieldId = Object.keys(config.fields).find(id => config.fields[id]?.type === 'time-hlv') || 'Hora';
      const timeHlvField = config.fields[timeHlvFieldId];
      const allowSingle = (timeHlvField?.modifiers as unknown as string[])?.includes('single') || false;

      const hora = form_data[timeHlvFieldId];
      const timeValidation = validateTimeHlv(hora, true, allowSingle);
      if (!timeValidation.isValid) {
        toast.error(timeValidation.error);
        return;
      }
    }

    const updatedFormData = JSON.parse(JSON.stringify(form_data || {}));
    if (status === 'Finalizado' && settings.active_guard_id) {
      updatedFormData._finalized_by_guard = settings.active_guard_id;
    }

    // Siempre mantener el respaldo de plantilla actualizado al guardar
    if (!updatedFormData._template_snapshot || preferLiveTemplate || resolved.source === 'reuploaded') {
      updatedFormData._template_snapshot = createTemplateSnapshot(template);
    }

    // Si la plantilla fue resubida con un ID nuevo o el usuario adoptó la versión nueva, reconectar template_id
    const nextTemplateId =
      resolved.source === 'reuploaded' || preferLiveTemplate ? template.id : report.template_id;

    const finalReport: Report = {
      ...report,
      template_id: nextTemplateId,
      title: newTitle,
      content: content,
      form_data: updatedFormData,
      status: status,
      timestamp: new Date().toISOString(),
      photos: customPhotos || latestPhotosRef.current,
    };
    await onSave(finalReport);
    setSaveButtonText('Guardado');
  }, [
    report,
    template,
    config,
    status,
    onSave,
    settings.orden_del_dia_draft,
    (settings as any).ordenDelDiaDraft,
    settings.active_guard_id,
    preferLiveTemplate,
    resolved.source,
  ]);

  // Use a ref to always execute the latest saveLogic inside debouncedSave without recreating it,
  // preventing premature flushes and race conditions when status or other dependencies change.
  const saveLogicRef = useRef(saveLogic);
  useEffect(() => {
    saveLogicRef.current = saveLogic;
  }, [saveLogic]);

  const debouncedSave = useMemo(
    () => debounce((form_data: Record<string, any>) => saveLogicRef.current(form_data), 30000),
    []
  );

  useEffect(() => {
    return () => {
      debouncedSave.flush();
    };
  }, [debouncedSave]);

  const prevReportIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (report) {
      // Flush pending saves for the previous report when switching reports
      if (prevReportIdRef.current && prevReportIdRef.current !== report.id) {
        debouncedSave.flush();
      }
      prevReportIdRef.current = report.id;

      setStatus(report.status || 'En proceso');
      setSaveButtonText('Guardar Cambios');
    }
  }, [report, debouncedSave]);

  const handleCopyToClipboard = () => {
    navigator.clipboard.writeText(previewContent);
    setCopyButtonText('¡Copiado!');
    toast.success('Copiado al portapapeles');
    setTimeout(() => setCopyButtonText('Copiar'), 2000);
  };

  const handleSave = async () => {
    if (!formRef.current) return;
    let form_data = formRef.current.getValues();
    if (status === 'Finalizado') {
      const validData = await formRef.current.validate();
      if (!validData) return;
      form_data = validData;
    }
    debouncedSave.cancel();
    await saveLogic(form_data, undefined, { validateFinalizado: true });
  };

  const handleStatusChange = async (newStatus: 'En proceso' | 'Finalizado') => {
    setStatus(newStatus);
    debouncedSave.cancel();

    if (!report) return;

    // Modo respaldo solo lectura (sin plantilla ni snapshot): permitir actualizar estado igualmente
    if (!template || !formRef.current) {
      const updatedFormData = JSON.parse(JSON.stringify(report.form_data || {}));
      updatedFormData.Estatus = newStatus;
      if (newStatus === 'Finalizado' && settings.active_guard_id) {
        updatedFormData._finalized_by_guard = settings.active_guard_id;
      }
      await onSave({
        ...report,
        status: newStatus,
        form_data: updatedFormData,
      });
      toast.success(`Estado actualizado a "${newStatus}"`);
      return;
    }

    const form_data = formRef.current.getValues();

    const borradorObj = (settings.orden_del_dia_draft as any) || (settings as any).ordenDelDiaDraft;
    const esJefeEncargado = borradorObj?.es_jefe_encargado ?? borradorObj?.esJefeEncargado;

    const content = renderFinalReport(template.content, form_data, config, {}, false, {
      Estatus: newStatus,
      Enc: esJefeEncargado ? '(E)' : ''
    });
    const newTitle = String(
      form_data.titulo || form_data.title || resolveTemplateTitle(template.name, form_data, config)
    );
    const updatedFormData = JSON.parse(JSON.stringify(form_data || {}));
    updatedFormData.Estatus = newStatus;
    if (newStatus === 'Finalizado' && settings.active_guard_id) {
      updatedFormData._finalized_by_guard = settings.active_guard_id;
    }
    if (!updatedFormData._template_snapshot || preferLiveTemplate || resolved.source === 'reuploaded') {
      updatedFormData._template_snapshot = createTemplateSnapshot(template);
    }

    const nextTemplateId =
      resolved.source === 'reuploaded' || preferLiveTemplate ? template.id : report.template_id;

    const finalReport: Report = {
      ...report,
      template_id: nextTemplateId,
      title: newTitle,
      content: content,
      form_data: updatedFormData,
      status: newStatus,
      timestamp: new Date().toISOString(),
      photos: formRef.current ? formRef.current.getPhotos() : report.photos,
    };
    await onSave(finalReport);

    // Auto-sync if secondary device to ensure immediate update in cloud/primary
    if (isSecondary && newStatus === 'Finalizado') {
      try {
        await sendToSync(finalReport);
        toast.success('Reporte finalizado y enviado al sistema principal');
      } catch (err) {
        console.error('Failed to auto-sync finalized report', err);
      }
    }

    setSaveButtonText('Guardado');
  };

  const handleAdoptUpdatedTemplate = useCallback(async () => {
    if (!report || !resolved.liveCandidate) return;
    debouncedSave.cancel();
    const live = resolved.liveCandidate;
    const currentFormData = formRef.current
      ? JSON.parse(JSON.stringify(formRef.current.getValues() || {}))
      : JSON.parse(JSON.stringify(report.form_data || {}));

    currentFormData._template_snapshot = createTemplateSnapshot(live);
    setPreferLiveTemplate(true);

    await onSave({
      ...report,
      template_id: live.id,
      form_data: currentFormData,
    });
    toast.success('Plantilla actualizada aplicada a este reporte.');
  }, [report, resolved.liveCandidate, debouncedSave, onSave]);

  const handlePreviewClick = () => {
    if (!formRef.current) return;
    const content = formRef.current.getRenderedContent();
    setPreviewContent(content);
    setCopyButtonText('Copiar');
    setIsPreviewOpen(true);
  };

  const handleDataChange = useCallback(
    (form_data: Record<string, any>, photos?: ReportPhoto[]) => {
      setSaveButtonText('Guardar Cambios');
      if (photos) {
        // Update ref and save immediately for photo additions/deletions/caption changes!
        latestPhotosRef.current = photos;
        saveLogic(form_data, photos);
      } else {
        debouncedSave(form_data);
      }
    },
    [debouncedSave, saveLogic]
  );

  return {
    formRef,
    status,
    setStatus,
    copyButtonText,
    saveButtonText,
    previewContent,
    isPreviewOpen,
    setIsPreviewOpen,
    template,
    config,
    templateSource: resolved.source,
    canUpdateToLive: resolved.canUpdateToLive,
    liveHasSyntaxError: resolved.liveHasSyntaxError,
    handleAdoptUpdatedTemplate,
    isLoaded,
    isFinalizado,
    clonedInitialData,
    handleCopyToClipboard,
    handleSave,
    handleStatusChange,
    handlePreviewClick,
    handleDataChange,
    isSecondary,
    sendToSync,
    isSendingSyncReport,
    settings
  };
}
