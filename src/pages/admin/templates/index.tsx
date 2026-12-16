import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  RefreshCw,
  FileText,
  History,
  Search,
  Cloud,
  Trash2,
  RotateCcw,
  Eye,
  Clock,
  User,
  GitCompare,
  PlusCircle,
  Plus,
  Pencil,
  AlertTriangle,
  X,
  BarChart3,
  Settings2,
  Upload,
  CloudDownload,
  MoreVertical,
  Power,
} from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { toast } from 'sonner';
import { AppBarActionPortal } from '@/components/layout/app-bar-action-portal';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/custom/confirm-dialog';
import { TemplateBuilder } from '@/components/template/template-builder';
import { TemplateEditor } from '@/components/template/template-editor';
import {
  TemplateDetailModal,
  type RestoreTargetPayload,
} from './components/template-detail-modal';
import { TemplateDiffModal } from './components/template-diff-modal';
import { cn, normalizeString } from '@/lib/utils';
import { validateSyntax } from '@/lib/template/validator';
import { buildTemplateConfigFromContent } from '@/lib/template/build-config';
import type { Template } from '@/lib/types';
import {
  fetchAdminCloudTemplates,
  fetchTemplateAuditLogs,
  restoreCloudTemplateVersion,
  saveAdminCloudTemplate,
  softDeleteAdminCloudTemplate,
  hardDeleteAdminCloudTemplate,
  toggleAdminCloudTemplateActive,
  computeTemplateChanges,
  computeLineDiff,
  type AdminCloudTemplate,
  type TemplateAuditLog,
} from '@/lib/template/cloud';

function formatDateTime(iso?: string | null): string {
  if (!iso) return 'Sin fecha';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return 'Sin fecha';
  return format(d, "dd MMM yyyy '·' HH:mm", { locale: es });
}

const ACTION_META = {
  INSERT: {
    label: 'Creada',
    icon: PlusCircle,
    badgeClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
  },
  UPDATE: {
    label: 'Modificada',
    icon: Pencil,
    badgeClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30',
  },
  DELETE: {
    label: 'Eliminada',
    icon: Trash2,
    badgeClass: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30',
  },
} as const;

export default function AdminTemplatesPage() {
  const [activeTab, setActiveTab] = useState<'cloud' | 'changes'>('cloud');
  const [templates, setTemplates] = useState<AdminCloudTemplate[]>([]);
  const [logs, setLogs] = useState<TemplateAuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filtros de Plantillas en la Nube
  const [searchTemplates, setSearchTemplates] = useState('');
  const [statusFilter, setStatusFilter] = useState<'active' | 'deleted' | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'normal' | 'relevante'>('all');

  // Filtros de Historial de Cambios
  const [searchLogs, setSearchLogs] = useState('');
  const [actionFilter, setActionFilter] = useState<'all' | 'INSERT' | 'UPDATE' | 'DELETE'>('all');
  const [selectedTemplateIdFilter, setSelectedTemplateIdFilter] = useState<string | null>(null);

  // Modo de gestión: listado, constructor (crear/editar código) o configuración (tipo/estadísticas)
  const [viewMode, setViewMode] = useState<'list' | 'builder' | 'configure'>('list');
  const [editingTemplate, setEditingTemplate] = useState<AdminCloudTemplate | null>(null);
  const [configuringTemplate, setConfiguringTemplate] = useState<AdminCloudTemplate | null>(null);
  const [isSyntaxGuideOpen, setIsSyntaxGuideOpen] = useState(false);

  // Modales
  const [viewingTemplate, setViewingTemplate] = useState<AdminCloudTemplate | null>(null);
  const [viewingLog, setViewingLog] = useState<TemplateAuditLog | null>(null);
  const [showFullDiff, setShowFullDiff] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<RestoreTargetPayload | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminCloudTemplate | null>(null);
  const [hardDeleteTarget, setHardDeleteTarget] = useState<AdminCloudTemplate | null>(null);
  const [isConfirmBulkRestoreOpen, setIsConfirmBulkRestoreOpen] = useState(false);
  const [isConfirmBulkPurgeOpen, setIsConfirmBulkPurgeOpen] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const [tplRes, logsRes] = await Promise.all([
      fetchAdminCloudTemplates(),
      fetchTemplateAuditLogs(250),
    ]);

    if (tplRes.error) {
      setErrorMsg(tplRes.error);
      toast.error(tplRes.error);
    } else {
      setTemplates(tplRes.templates);
    }

    if (logsRes.error) {
      toast.error(logsRes.error);
    } else {
      setLogs(logsRes.logs);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const metrics = useMemo(() => {
    const active = templates.filter((t) => !t._deleted);
    const deleted = templates.filter((t) => t._deleted);
    const relevant = active.filter((t) => t.type === 'relevante');
    return {
      activeCount: active.length,
      deletedCount: deleted.length,
      relevantCount: relevant.length,
      logsCount: logs.length,
    };
  }, [templates, logs]);

  const changeCountByRecordId = useMemo(() => {
    const map = new Map<string, number>();
    logs.forEach((log) => {
      if (log.record_id) {
        map.set(log.record_id, (map.get(log.record_id) || 0) + 1);
      }
    });
    return map;
  }, [logs]);

  const filteredTemplates = useMemo(() => {
    const q = normalizeString(searchTemplates);
    return templates.filter((tpl) => {
      if (statusFilter === 'active' && tpl._deleted) return false;
      if (statusFilter === 'deleted' && !tpl._deleted) return false;
      if (typeFilter !== 'all' && tpl.type !== typeFilter) return false;
      if (q) {
        const haystack = `${tpl.name} ${tpl.content} ${tpl.statistics_category || ''} ${tpl.id}`;
        if (!normalizeString(haystack).includes(q)) return false;
      }
      return true;
    });
  }, [templates, searchTemplates, statusFilter, typeFilter]);

  const filteredLogs = useMemo(() => {
    const q = normalizeString(searchLogs);
    return logs.filter((log) => {
      if (selectedTemplateIdFilter && log.record_id !== selectedTemplateIdFilter) return false;
      if (actionFilter !== 'all' && log.action !== actionFilter) return false;
      if (q) {
        const name = log.new_data?.name || log.old_data?.name || '';
        const haystack = `${name} ${log.user_email || ''} ${log.record_id || ''}`;
        if (!normalizeString(haystack).includes(q)) return false;
      }
      return true;
    });
  }, [logs, searchLogs, actionFilter, selectedTemplateIdFilter]);

  const selectedTemplateFilterName = useMemo(() => {
    if (!selectedTemplateIdFilter) return null;
    const found = templates.find((t) => t.id === selectedTemplateIdFilter);
    if (found) return found.name;
    const foundInLogs = logs.find((l) => l.record_id === selectedTemplateIdFilter);
    return foundInLogs?.new_data?.name || foundInLogs?.old_data?.name || selectedTemplateIdFilter;
  }, [selectedTemplateIdFilter, templates, logs]);

  const viewingTemplateLogs = useMemo(() => {
    if (!viewingTemplate) return [];
    return logs.filter((l) => l.record_id === viewingTemplate.id).slice(0, 10);
  }, [viewingTemplate, logs]);

  const viewingLogDetails = useMemo(() => {
    if (!viewingLog) return null;
    const changes = computeTemplateChanges(viewingLog.old_data, viewingLog.new_data);
    const oldContent = viewingLog.old_data?.content || '';
    const newContent = viewingLog.new_data?.content || '';
    const fullDiff = computeLineDiff(oldContent, newContent);
    const changedIndices = new Set<number>();
    fullDiff.forEach((line, idx) => {
      if (line.type !== 'same') {
        for (let k = Math.max(0, idx - 2); k <= Math.min(fullDiff.length - 1, idx + 2); k++) {
          changedIndices.add(k);
        }
      }
    });
    const compactDiff = fullDiff.filter((_, idx) => changedIndices.has(idx));
    return {
      ...changes,
      fullDiff,
      compactDiff,
      addedLines: fullDiff.filter((l) => l.type === 'added').length,
      removedLines: fullDiff.filter((l) => l.type === 'removed').length,
    };
  }, [viewingLog]);

  const handleCopyContent = (id: string, content: string) => {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    toast.success('Contenido de plantilla copiado');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleOpenTemplateHistory = (tplId: string) => {
    setSelectedTemplateIdFilter(tplId);
    setViewingTemplate(null);
    setActiveTab('changes');
  };

  const handleConfirmRestore = async () => {
    if (!restoreTarget) return;
    setIsRestoring(true);
    try {
      const currentRow = templates.find((t) => t.id === restoreTarget.template.id) || null;
      const res = await restoreCloudTemplateVersion(restoreTarget.template, currentRow);
      if (res.success) {
        toast.success(`Plantilla "${restoreTarget.template.name}" restaurada en la nube.`);
        setRestoreTarget(null);
        setViewingLog(null);
        setViewingTemplate(null);
        await loadData();
      } else {
        toast.error(res.error || 'No se pudo restaurar la plantilla.');
      }
    } finally {
      setIsRestoring(false);
    }
  };

  const handleConfirmBulkRestore = async () => {
    const deletedTemplates = templates.filter((t) => t._deleted);
    if (deletedTemplates.length === 0) return;

    setIsRestoring(true);
    try {
      let restored = 0;
      for (const tpl of deletedTemplates) {
        const res = await restoreCloudTemplateVersion(tpl, tpl);
        if (res.success) restored++;
      }
      toast.success(`${restored} plantilla(s) restaurada(s) en la nube.`);
      setIsConfirmBulkRestoreOpen(false);
      await loadData();
    } finally {
      setIsRestoring(false);
    }
  };

  const toEditorTemplate = (tpl: AdminCloudTemplate): Template => ({
    id: tpl.id,
    workspace_id: tpl.workspace_id,
    name: tpl.name,
    content: tpl.content,
    type: tpl.type,
    is_active: tpl.is_active,
    statistics_category: tpl.statistics_category,
    statistics_sub_categories: tpl.statistics_sub_categories,
    statistics_rules: tpl.statistics_rules,
    disable_main_stat_on_apoyo: tpl.disable_main_stat_on_apoyo,
    disabled_sub_categories_on_apoyo: tpl.disabled_sub_categories_on_apoyo,
  });

  const handleOpenCreateBuilder = () => {
    setViewingTemplate(null);
    setEditingTemplate(null);
    setConfiguringTemplate(null);
    setViewMode('builder');
  };

  const handleOpenEditBuilder = (tpl: AdminCloudTemplate) => {
    setViewingTemplate(null);
    setConfiguringTemplate(null);
    setEditingTemplate(tpl);
    setViewMode('builder');
  };

  const handleOpenConfigure = (tpl: AdminCloudTemplate) => {
    setViewingTemplate(null);
    setEditingTemplate(null);
    setConfiguringTemplate(tpl);
    setViewMode('configure');
  };

  const handleBuilderAdd = async (newTpl: Template) => {
    setIsMutating(true);
    try {
      const existingByName = templates.find(
        (t) => t.name.toLowerCase() === newTpl.name.trim().toLowerCase()
      ) || null;
      const res = await saveAdminCloudTemplate(
        {
          id: existingByName?.id || newTpl.id,
          name: newTpl.name,
          content: newTpl.content,
          type: newTpl.type || 'normal',
          is_active: newTpl.is_active ?? true,
        },
        existingByName
      );
      if (res.success) {
        toast.success(`Plantilla "${newTpl.name}" guardada en la nube.`);
        setViewMode('list');
        setEditingTemplate(null);
        await loadData();
      } else {
        toast.error(res.error || 'No se pudo crear la plantilla en la nube.');
      }
    } finally {
      setIsMutating(false);
    }
  };

  const handleBuilderUpdate = async (id: string, updates: Partial<Template>) => {
    const current = templates.find((t) => t.id === id) || editingTemplate;
    if (!current) return;
    setIsMutating(true);
    try {
      const res = await saveAdminCloudTemplate(
        {
          ...current,
          ...updates,
          id: current.id,
          name: updates.name || current.name,
          content: updates.content ?? current.content,
        },
        current
      );
      if (res.success) {
        toast.success(`Plantilla "${updates.name || current.name}" actualizada en la nube.`);
        setViewMode('list');
        setEditingTemplate(null);
        await loadData();
      } else {
        toast.error(res.error || 'No se pudo actualizar la plantilla en la nube.');
      }
    } finally {
      setIsMutating(false);
    }
  };

  const handleSaveConfiguredTemplate = async (updated: Template) => {
    const current = templates.find((t) => t.id === updated.id) || configuringTemplate;
    if (!current) return;
    setIsMutating(true);
    try {
      const res = await saveAdminCloudTemplate(
        {
          ...current,
          ...updated,
          id: current.id,
          name: updated.name || current.name,
          content: updated.content ?? current.content,
        },
        current
      );
      if (res.success && res.template) {
        setConfiguringTemplate(res.template);
        toast.success(`Configuración de "${res.template.name}" guardada en la nube.`);
        await loadData();
      } else {
        toast.error(res.error || 'No se pudo guardar la configuración en la nube.');
      }
    } finally {
      setIsMutating(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsMutating(true);
    try {
      const res = await softDeleteAdminCloudTemplate(deleteTarget);
      if (res.success) {
        toast.success(`Plantilla "${deleteTarget.name}" movida a eliminadas (recuperable).`);
        setDeleteTarget(null);
        setViewingTemplate(null);
        await loadData();
      } else {
        toast.error(res.error || 'No se pudo eliminar la plantilla.');
      }
    } finally {
      setIsMutating(false);
    }
  };

  const handleConfirmHardDelete = async () => {
    if (!hardDeleteTarget) return;
    setIsMutating(true);
    try {
      const res = await hardDeleteAdminCloudTemplate(hardDeleteTarget);
      if (res.success) {
        toast.success(`Plantilla "${hardDeleteTarget.name}" eliminada permanentemente de la nube.`);
        setHardDeleteTarget(null);
        setViewingTemplate(null);
        await loadData();
      } else {
        toast.error(res.error || 'No se pudo eliminar permanentemente la plantilla.');
      }
    } finally {
      setIsMutating(false);
    }
  };

  const handleConfirmBulkPurge = async () => {
    const deletedTemplates = templates.filter((t) => t._deleted);
    if (deletedTemplates.length === 0) return;

    setIsMutating(true);
    try {
      let purged = 0;
      for (const tpl of deletedTemplates) {
        const res = await hardDeleteAdminCloudTemplate(tpl);
        if (res.success) purged++;
      }
      toast.success(`${purged} plantilla(s) eliminada(s) permanentemente de la nube.`);
      setIsConfirmBulkPurgeOpen(false);
      await loadData();
    } finally {
      setIsMutating(false);
    }
  };

  const handleToggleActive = async (tpl: AdminCloudTemplate) => {
    setIsMutating(true);
    try {
      const res = await toggleAdminCloudTemplateActive(tpl);
      if (res.success) {
        toast.success(
          res.is_active
            ? `Plantilla "${tpl.name}" activada en la nube.`
            : `Plantilla "${tpl.name}" desactivada en la nube.`
        );
        await loadData();
      } else {
        toast.error(res.error || 'No se pudo cambiar el estado de la plantilla.');
      }
    } finally {
      setIsMutating(false);
    }
  };

  const handleDownloadTemplateTxt = (tpl: AdminCloudTemplate) => {
    const blob = new Blob([tpl.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${tpl.name}.txt`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadCloudBackup = () => {
    const activeTemplates = templates.filter((t) => !t._deleted);
    if (activeTemplates.length === 0) {
      toast.info('No hay plantillas activas para exportar.');
      return;
    }
    const payload = activeTemplates.map((t) => ({
      name: t.name,
      content: t.content,
      type: t.type,
      is_active: t.is_active,
      statistics_category: t.statistics_category ?? null,
      statistics_sub_categories: t.statistics_sub_categories ?? [],
      statistics_rules: t.statistics_rules ?? [],
      disable_main_stat_on_apoyo: t.disable_main_stat_on_apoyo ?? null,
      disabled_sub_categories_on_apoyo: t.disabled_sub_categories_on_apoyo ?? [],
    }));
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'plantillas-nube-backup.json');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleUploadFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setIsMutating(true);
    let savedCount = 0;
    let errorCount = 0;

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file) continue;

        const text = await file.text();

        if (file.name.toLowerCase().endsWith('.json')) {
          try {
            const parsed = JSON.parse(text);
            const items = Array.isArray(parsed) ? parsed : [parsed];
            for (const item of items) {
              if (!item || typeof item !== 'object' || !item.name || !item.content) continue;
              const existing =
                templates.find((t) => t.name.toLowerCase() === String(item.name).trim().toLowerCase()) ||
                null;
              const res = await saveAdminCloudTemplate(
                {
                  id: existing?.id,
                  name: String(item.name),
                  content: String(item.content),
                  type: item.type === 'relevante' ? 'relevante' : existing?.type || 'normal',
                  is_active: item.is_active !== undefined ? Boolean(item.is_active) : existing?.is_active ?? true,
                  statistics_category: item.statistics_category ?? existing?.statistics_category ?? null,
                  statistics_sub_categories: item.statistics_sub_categories ?? existing?.statistics_sub_categories ?? [],
                  statistics_rules: item.statistics_rules ?? existing?.statistics_rules ?? [],
                  disable_main_stat_on_apoyo:
                    item.disable_main_stat_on_apoyo !== undefined
                      ? item.disable_main_stat_on_apoyo
                      : existing?.disable_main_stat_on_apoyo ?? null,
                  disabled_sub_categories_on_apoyo:
                    item.disabled_sub_categories_on_apoyo ?? existing?.disabled_sub_categories_on_apoyo ?? [],
                },
                existing
              );
              if (res.success) savedCount++;
              else errorCount++;
            }
          } catch {
            errorCount++;
          }
        } else {
          const name = file.name.replace(/\.txt$/i, '').trim();
          if (!name || !text.trim()) continue;
          const existing =
            templates.find((t) => t.name.toLowerCase() === name.toLowerCase()) || null;
          const res = await saveAdminCloudTemplate(
            {
              id: existing?.id,
              name,
              content: text,
              type: existing?.type || 'normal',
            },
            existing
          );
          if (res.success) savedCount++;
          else errorCount++;
        }
      }

      if (savedCount > 0) {
        toast.success(`${savedCount} plantilla(s) subida(s) a la nube.`);
        await loadData();
      }
      if (errorCount > 0) {
        toast.error(`${errorCount} archivo(s) no se pudieron procesar.`);
      }
    } finally {
      event.target.value = '';
      setIsMutating(false);
    }
  };

  const configuringTemplateConfig = useMemo(() => {
    if (!configuringTemplate) return null;
    return buildTemplateConfigFromContent(configuringTemplate.content);
  }, [configuringTemplate]);

  if (viewMode === 'builder') {
    return (
      <div className="flex-1 flex flex-col min-h-0 bg-background overflow-hidden">
        <AppBarActionPortal>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setViewMode('list');
                setEditingTemplate(null);
              }}
              className="h-9 px-2.5 gap-1.5 rounded-xl"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Volver a Plantillas Nube</span>
            </Button>
          </div>
        </AppBarActionPortal>

        <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-6 flex-1 min-h-0 flex flex-col overflow-y-auto md:overflow-hidden">
          <TemplateBuilder
            onOpenInfoDialog={() => setIsSyntaxGuideOpen(true)}
            initialTemplate={editingTemplate ? toEditorTemplate(editingTemplate) : null}
            onUpdate={handleBuilderUpdate}
            onAdd={handleBuilderAdd}
            onCancel={() => {
              setViewMode('list');
              setEditingTemplate(null);
            }}
          />
        </div>

        <Dialog open={isSyntaxGuideOpen} onOpenChange={setIsSyntaxGuideOpen}>
          <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col p-0">
            <DialogHeader className="p-6 pb-2">
              <DialogTitle className="text-2xl">Guía de Plantillas</DialogTitle>
              <DialogDescription>Sintaxis para crear y editar plantillas de la nube.</DialogDescription>
            </DialogHeader>
            <ScrollArea className="flex-1 p-0" type="always">
              <div className="p-6 pt-2 space-y-4 text-sm">
                <div>
                  <h4 className="font-bold mb-1">1. Campos básicos</h4>
                  <p className="text-muted-foreground">Usa llaves: <code>{`{Nombre del Campo}`}</code>.</p>
                </div>
                <div>
                  <h4 className="font-bold mb-1">2. Secciones y repetibles</h4>
                  <p className="text-muted-foreground">Agrupa con <code>[&quot;Sección&quot; {`{Campo}`}]</code> o repetible con <code>*</code> al final.</p>
                </div>
                <div>
                  <h4 className="font-bold mb-1">3. Tipos de entrada</h4>
                  <p className="text-muted-foreground font-mono text-xs">
                    {`{Descripción:textarea}`}, {`{Fecha:date}`}, {`{Opción:dropdown(A|B)}`}, {`{Municipio:municipios}`}
                  </p>
                </div>
              </div>
            </ScrollArea>
            <DialogFooter className="p-6 pt-2 border-t">
              <DialogClose asChild>
                <Button className="w-full sm:w-auto">Entendido</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  if (viewMode === 'configure' && configuringTemplate && configuringTemplateConfig) {
    return (
      <div className="flex-1 flex flex-col min-h-0 bg-background overflow-hidden">
        <AppBarActionPortal>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setViewMode('list');
                setConfiguringTemplate(null);
              }}
              className="h-9 px-2.5 gap-1.5 rounded-xl"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Volver a Plantillas Nube</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleOpenEditBuilder(configuringTemplate)}
              className="h-9 px-3 gap-1.5 rounded-xl font-semibold"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Editar código</span>
            </Button>
          </div>
        </AppBarActionPortal>

        <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-6 flex-1 min-h-0 flex flex-col overflow-hidden">
          <TemplateEditor
            key={configuringTemplate.id}
            template={toEditorTemplate(configuringTemplate)}
            config={configuringTemplateConfig}
            isReadOnly={false}
            onTemplateChange={handleSaveConfiguredTemplate}
            onOpenBuilder={() => handleOpenEditBuilder(configuringTemplate)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-background overflow-hidden">
      <AppBarActionPortal>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" asChild className="h-9 px-2.5 gap-1.5 rounded-xl">
            <Link to="/admin">
              <ChevronLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Panel Admin</span>
            </Link>
          </Button>
          <Button
            variant="default"
            size="sm"
            onClick={handleOpenCreateBuilder}
            disabled={isMutating}
            className="h-9 px-3 gap-1.5 rounded-xl font-semibold"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Nueva plantilla</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={loadData}
            disabled={loading}
            className="h-9 px-3 gap-1.5 rounded-xl font-semibold"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            <span className="hidden sm:inline">Actualizar</span>
          </Button>
        </div>
      </AppBarActionPortal>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 space-y-5">
        {/* KPIs rápidos */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 shrink-0">
          <Card className="border-border/60 rounded-xl shadow-2xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase text-muted-foreground">
                  Activas en la Nube
                </p>
                <p className="text-2xl font-semibold mt-0.5 tabular-nums">
                  {loading ? '...' : metrics.activeCount}
                </p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                <Cloud className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 rounded-xl shadow-2xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase text-muted-foreground">
                  Tipo Relevante
                </p>
                <p className="text-2xl font-semibold mt-0.5 tabular-nums">
                  {loading ? '...' : metrics.relevantCount}
                </p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                <FileText className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 rounded-xl shadow-2xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase text-muted-foreground">
                  Eliminadas (Recuperables)
                </p>
                <p className="text-2xl font-semibold mt-0.5 tabular-nums">
                  {loading ? '...' : metrics.deletedCount}
                </p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
                <Trash2 className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 rounded-xl shadow-2xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase text-muted-foreground">
                  Cambios Registrados
                </p>
                <p className="text-2xl font-semibold mt-0.5 tabular-nums">
                  {loading ? '...' : metrics.logsCount}
                </p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-violet-500/10 text-violet-500 flex items-center justify-center">
                <History className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive flex items-center gap-2 shrink-0">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Pestañas principales */}
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as 'cloud' | 'changes')}
          className="space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <TabsList className="grid grid-cols-2 w-full sm:w-[380px] h-10 p-1 bg-muted/60 rounded-xl">
              <TabsTrigger value="cloud" className="text-xs font-semibold gap-1.5 rounded-lg">
                <Cloud className="h-3.5 w-3.5" />
                Plantillas en la Nube
              </TabsTrigger>
              <TabsTrigger value="changes" className="text-xs font-semibold gap-1.5 rounded-lg">
                <GitCompare className="h-3.5 w-3.5" />
                Historial de Cambios
              </TabsTrigger>
            </TabsList>
          </div>

          {/* TAB 1: PLANTILLAS EN LA NUBE */}
          <TabsContent
            value="cloud"
            className="mt-0 space-y-4 data-[state=inactive]:hidden focus-visible:outline-none"
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <Input
                  placeholder="Buscar por nombre, contenido o categoría..."
                  value={searchTemplates}
                  onChange={(e) => setSearchTemplates(e.target.value)}
                  className="pl-9 h-9 text-xs sm:text-sm rounded-[8px] bg-background"
                />
              </div>

              <Select
                value={statusFilter}
                onValueChange={(v) => setStatusFilter(v as 'active' | 'deleted' | 'all')}
              >
                <SelectTrigger className="w-[155px] h-9 text-xs rounded-[8px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Activas ({metrics.activeCount})</SelectItem>
                  <SelectItem value="deleted">Eliminadas ({metrics.deletedCount})</SelectItem>
                  <SelectItem value="all">Todas ({templates.length})</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={typeFilter}
                onValueChange={(v) => setTypeFilter(v as 'all' | 'normal' | 'relevante')}
              >
                <SelectTrigger className="w-[155px] h-9 text-xs rounded-[8px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los tipos</SelectItem>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="relevante">Relevante</SelectItem>
                </SelectContent>
              </Select>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isMutating}
                onClick={() => fileInputRef.current?.click()}
                className="h-9 px-3 text-xs font-semibold rounded-[8px]"
              >
                <Upload className="h-3.5 w-3.5 mr-1.5" />
                Subir .txt / .json
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.json"
                multiple
                className="hidden"
                onChange={handleUploadFiles}
              />

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={metrics.activeCount === 0}
                onClick={handleDownloadCloudBackup}
                className="h-9 px-3 text-xs font-semibold rounded-[8px]"
              >
                <CloudDownload className="h-3.5 w-3.5 mr-1.5" />
                Backup .json
              </Button>

              {metrics.deletedCount > 0 && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isRestoring || isMutating}
                    onClick={() => setIsConfirmBulkRestoreOpen(true)}
                    className="h-9 px-3 text-xs font-semibold rounded-[8px] text-emerald-700 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10"
                  >
                    <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                    Restaurar eliminadas ({metrics.deletedCount})
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isRestoring || isMutating}
                    onClick={() => setIsConfirmBulkPurgeOpen(true)}
                    className="h-9 px-3 text-xs font-semibold rounded-[8px] text-destructive border-destructive/30 hover:bg-destructive/10"
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                    Vaciar eliminadas ({metrics.deletedCount})
                  </Button>
                </>
              )}
            </div>

            {!loading && metrics.activeCount === 0 && metrics.deletedCount > 0 && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3">
                <span>
                  Las {metrics.deletedCount} plantillas en la nube figuran como eliminadas y no se sincronizarán como activas hasta que las restaures.
                </span>
              </div>
            )}

            <div className="space-y-3">
                {loading ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                      <div key={i} className="h-36 rounded-xl bg-muted/40 animate-pulse" />
                    ))}
                  </div>
                ) : filteredTemplates.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {filteredTemplates.map((tpl) => {
                      const syntaxErrors = validateSyntax(tpl.content);
                      const rulesCount = Array.isArray(tpl.statistics_rules)
                        ? tpl.statistics_rules.filter((r) => r?.field_id !== '__meta__').length
                        : 0;
                      const changesCount = changeCountByRecordId.get(tpl.id) || 0;

                      return (
                        <Card
                          key={tpl.id}
                          className={cn(
                            'rounded-xl border transition-colors hover:shadow-sm flex flex-col justify-between bg-card',
                            tpl._deleted
                              ? 'border-rose-500/30 bg-rose-500/[0.02]'
                              : 'border-border/60 hover:border-primary/40'
                          )}
                        >
                          <CardContent className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                            <div className="space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <h3 className="font-bold text-sm text-foreground line-clamp-2">
                                  {tpl.name}
                                </h3>
                                <div className="flex items-center gap-1 shrink-0">
                                  {tpl._deleted ? (
                                    <Badge
                                      variant="outline"
                                      className="text-[10px] bg-rose-500/10 text-rose-600 border-rose-500/30"
                                    >
                                      Eliminada
                                    </Badge>
                                  ) : tpl.is_active ? (
                                    <Badge
                                      variant="outline"
                                      className="text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                                    >
                                      Activa
                                    </Badge>
                                  ) : (
                                    <Badge variant="secondary" className="text-[10px]">
                                      Inactiva
                                    </Badge>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge variant="secondary" className="text-[10px] capitalize">
                                  {tpl.type}
                                </Badge>
                                {tpl.statistics_category && (
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] max-w-[200px] truncate"
                                    title={tpl.statistics_category}
                                  >
                                    <BarChart3 className="h-3 w-3 mr-1 shrink-0 text-primary" />
                                    {tpl.statistics_category}
                                  </Badge>
                                )}
                                {rulesCount > 0 && (
                                  <Badge variant="outline" className="text-[10px]">
                                    {rulesCount} {rulesCount === 1 ? 'regla' : 'reglas'}
                                  </Badge>
                                )}
                                {syntaxErrors.length > 0 && (
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30"
                                  >
                                    Error sintaxis
                                  </Badge>
                                )}
                              </div>

                              <p className="text-[11px] font-mono text-muted-foreground line-clamp-2 bg-muted/30 rounded-lg p-2 border border-border/40">
                                {tpl.content}
                              </p>
                            </div>

                            <div className="pt-2 border-t flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground truncate">
                                <Clock className="h-3 w-3 shrink-0" />
                                {formatDateTime(tpl.modified)}
                              </span>

                              <div className="flex items-center gap-1 shrink-0">
                                {!tpl._deleted && (
                                  <>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => handleOpenConfigure(tpl)}
                                      className="h-7 px-2 text-xs font-semibold"
                                      title="Configurar tipo y estadísticas"
                                    >
                                      <Settings2 className="h-3.5 w-3.5 mr-1" />
                                      Configurar
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => handleOpenEditBuilder(tpl)}
                                      className="h-7 px-2 text-xs font-semibold"
                                      title="Editar código en Constructor"
                                    >
                                      <Pencil className="h-3.5 w-3.5 mr-1" />
                                      Editar
                                    </Button>
                                  </>
                                )}
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setViewingTemplate(tpl)}
                                  className="h-7 px-2 text-xs font-semibold"
                                  title="Ver detalles"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleOpenTemplateHistory(tpl.id)}
                                  className="h-7 px-2 text-xs font-semibold text-primary"
                                  title="Historial de cambios"
                                >
                                  <History className="h-3.5 w-3.5 mr-1" />
                                  {changesCount > 0 ? changesCount : ''}
                                </Button>
                                {tpl._deleted ? (
                                  <>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() =>
                                        setRestoreTarget({
                                          template: tpl,
                                          title: '¿Restaurar plantilla en la nube?',
                                          description: `Se volverá a activar "${tpl.name}" en Supabase para que todos los usuarios la reciban al sincronizar.`,
                                        })
                                      }
                                      className="h-7 px-2 text-xs font-semibold text-emerald-700 border-emerald-500/30 hover:bg-emerald-500/10"
                                    >
                                      <RotateCcw className="h-3 w-3 mr-1" />
                                      Restaurar
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon-sm"
                                      onClick={() => setHardDeleteTarget(tpl)}
                                      className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                                      title="Eliminar permanentemente de la nube"
                                      aria-label="Eliminar permanentemente"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </>
                                ) : (
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                        aria-label="Más opciones"
                                      >
                                        <MoreVertical className="h-3.5 w-3.5" />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-48">
                                      <DropdownMenuItem
                                        className="cursor-pointer gap-2"
                                        onClick={() => handleToggleActive(tpl)}
                                      >
                                        <Power className="h-4 w-4 text-muted-foreground" />
                                        <span>{tpl.is_active ? 'Desactivar' : 'Activar'}</span>
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        className="cursor-pointer gap-2"
                                        onClick={() => handleDownloadTemplateTxt(tpl)}
                                      >
                                        <CloudDownload className="h-4 w-4 text-muted-foreground" />
                                        <span>Descargar (.txt)</span>
                                      </DropdownMenuItem>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        className="cursor-pointer gap-2 text-destructive focus:text-destructive focus:bg-destructive/10"
                                        onClick={() => setDeleteTarget(tpl)}
                                      >
                                        <Trash2 className="h-4 w-4" />
                                        <span>Eliminar de la nube</span>
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                )}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                ) : (
                  <div className="empty-state-container border rounded-xl bg-card max-w-xl mx-auto">
                    <div className="empty-state-icon-box">
                      <Cloud className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <h3 className="empty-state-title">Sin plantillas que mostrar</h3>
                    <p className="empty-state-desc">
                      No se encontraron plantillas en la nube con los filtros seleccionados.
                    </p>
                  </div>
                )}
            </div>
          </TabsContent>

          {/* TAB 2: HISTORIAL DE CAMBIOS */}
          <TabsContent
            value="changes"
            className="mt-0 space-y-4 data-[state=inactive]:hidden focus-visible:outline-none"
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <Input
                  placeholder="Buscar por plantilla o correo del usuario..."
                  value={searchLogs}
                  onChange={(e) => setSearchLogs(e.target.value)}
                  className="pl-9 h-9 text-xs sm:text-sm rounded-[8px] bg-background"
                />
              </div>

              <Select
                value={actionFilter}
                onValueChange={(v) => setActionFilter(v as 'all' | 'INSERT' | 'UPDATE' | 'DELETE')}
              >
                <SelectTrigger className="w-[170px] h-9 text-xs rounded-[8px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las acciones</SelectItem>
                  <SelectItem value="INSERT">Creaciones</SelectItem>
                  <SelectItem value="UPDATE">Modificaciones</SelectItem>
                  <SelectItem value="DELETE">Eliminaciones</SelectItem>
                </SelectContent>
              </Select>

              {selectedTemplateIdFilter && (
                <Badge
                  variant="secondary"
                  className="h-9 px-3 rounded-lg text-xs font-semibold gap-1.5 bg-primary/10 text-primary border border-primary/20"
                >
                  <span className="truncate max-w-[220px]">
                    Plantilla: {selectedTemplateFilterName}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedTemplateIdFilter(null)}
                    className="hover:text-foreground"
                    aria-label="Quitar filtro de plantilla"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </Badge>
              )}
            </div>

            <div className="space-y-2.5">
                {loading ? (
                  <div className="space-y-2.5">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="h-20 rounded-xl bg-muted/40 animate-pulse" />
                    ))}
                  </div>
                ) : filteredLogs.length > 0 ? (
                  filteredLogs.map((log) => {
                    const meta = ACTION_META[log.action] || ACTION_META.UPDATE;
                    const Icon = meta.icon;
                    const tplName =
                      log.new_data?.name || log.old_data?.name || log.record_id || 'Plantilla';
                    const summary = computeTemplateChanges(log.old_data, log.new_data);

                    return (
                      <button
                        key={log.id}
                        type="button"
                        onClick={() => {
                          setShowFullDiff(false);
                          setViewingLog(log);
                        }}
                        className="w-full text-left group rounded-xl border border-border/60 bg-card hover:border-primary/40 hover:bg-muted/20 p-4 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline" className={cn('text-[10px] font-bold gap-1', meta.badgeClass)}>
                              <Icon className="h-3 w-3" />
                              {meta.label}
                            </Badge>
                            <span className="font-bold text-sm text-foreground group-hover:text-primary transition-colors truncate">
                              {tplName}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                              <User className="h-3 w-3" />
                              {log.user_email || 'Administrador'}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatDateTime(log.created_at)}
                            </span>
                          </div>

                          {summary.changedSummaries.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {summary.changedSummaries.map((tag) => (
                                <Badge
                                  key={tag}
                                  variant="secondary"
                                  className="text-[10px] font-medium py-0.5"
                                >
                                  {tag}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 text-xs font-semibold text-primary shrink-0">
                          <GitCompare className="h-3.5 w-3.5" />
                          <span>Ver cambios</span>
                        </div>
                      </button>
                    );
                  })
                ) : (
                  <div className="empty-state-container border rounded-xl bg-card max-w-xl mx-auto">
                    <div className="empty-state-icon-box">
                      <History className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <h3 className="empty-state-title">Sin cambios registrados</h3>
                    <p className="empty-state-desc">
                      {selectedTemplateIdFilter || searchLogs || actionFilter !== 'all'
                        ? 'No hay registros de cambios que coincidan con el filtro actual.'
                        : 'A partir de ahora, cada creación, modificación o eliminación de plantillas en la nube quedará registrada aquí con su comparación detallada.'}
                    </p>
                  </div>
                )}
            </div>
          </TabsContent>
        </Tabs>
        </div>
      </div>

      <TemplateDetailModal
        template={viewingTemplate}
        logs={viewingTemplateLogs}
        copiedId={copiedId}
        actionMeta={ACTION_META}
        formatDateTime={formatDateTime}
        onClose={() => setViewingTemplate(null)}
        onCopyContent={handleCopyContent}
        onOpenTemplateHistory={handleOpenTemplateHistory}
        onSelectLog={(log) => {
          setShowFullDiff(false);
          setViewingLog(log);
        }}
        onRequestRestore={setRestoreTarget}
        onRequestHardDelete={setHardDeleteTarget}
        onEditBuilder={handleOpenEditBuilder}
        onEditConfig={handleOpenConfigure}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="¿Eliminar plantilla de la nube?"
        message={
          deleteTarget
            ? `La plantilla "${deleteTarget.name}" se marcará como eliminada (_deleted = true) y dejará de sincronizarse para los usuarios. Podrás restaurarla desde la pestaña de eliminadas.`
            : ''
        }
        confirmText={isMutating ? 'Eliminando...' : 'Sí, eliminar'}
        variant="destructive"
      />

      <ConfirmDialog
        open={!!hardDeleteTarget}
        onOpenChange={(o) => !o && setHardDeleteTarget(null)}
        onConfirm={handleConfirmHardDelete}
        title="¿Eliminar permanentemente de la nube?"
        message={
          hardDeleteTarget
            ? `Esta acción es irreversible. El registro de "${hardDeleteTarget.name}" se borrará definitivamente de la base de datos en Supabase.`
            : ''
        }
        confirmText={isMutating ? 'Eliminando...' : 'Sí, eliminar permanentemente'}
        variant="destructive"
      />

      <ConfirmDialog
        open={isConfirmBulkPurgeOpen}
        onOpenChange={setIsConfirmBulkPurgeOpen}
        onConfirm={handleConfirmBulkPurge}
        title="¿Vaciar todas las plantillas eliminadas?"
        message={`Esta acción es irreversible. Se borrarán definitivamente ${metrics.deletedCount} plantilla(s) marcada(s) como eliminadas de Supabase.`}
        confirmText={isMutating ? 'Vaciando...' : 'Sí, eliminar todas permanentemente'}
        variant="destructive"
      />

      <TemplateDiffModal
        log={viewingLog}
        details={viewingLogDetails}
        showFullDiff={showFullDiff}
        isRestoring={isRestoring}
        actionMeta={ACTION_META}
        formatDateTime={formatDateTime}
        onClose={() => setViewingLog(null)}
        onToggleFullDiff={() => setShowFullDiff((prev) => !prev)}
        onRequestRestore={setRestoreTarget}
      />

      <ConfirmDialog
        open={!!restoreTarget}
        onOpenChange={(o) => !o && setRestoreTarget(null)}
        onConfirm={handleConfirmRestore}
        title={restoreTarget?.title || '¿Restaurar plantilla?'}
        message={restoreTarget?.description || ''}
        confirmText={isRestoring ? 'Restaurando...' : 'Sí, restaurar'}
        variant="default"
      />

      <ConfirmDialog
        open={isConfirmBulkRestoreOpen}
        onOpenChange={setIsConfirmBulkRestoreOpen}
        onConfirm={handleConfirmBulkRestore}
        title="¿Restaurar todas las plantillas eliminadas?"
        message={`Se restaurarán ${metrics.deletedCount} plantilla(s) en la nube (_deleted = false) para que vuelvan a estar activas y disponibles para sincronización.`}
        confirmText={isRestoring ? 'Restaurando...' : 'Sí, restaurar todas'}
        variant="default"
      />
    </div>
  );
}
