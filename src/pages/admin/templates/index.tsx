import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  RefreshCw,
  FileText,
  History,
  Search,
  Cloud,
  CheckCircle2,
  Trash2,
  RotateCcw,
  Eye,
  ClipboardCheck,
  Clock,
  User,
  GitCompare,
  PlusCircle,
  Pencil,
  AlertTriangle,
  X,
  BarChart3,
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/custom/confirm-dialog';
import { cn, normalizeString } from '@/lib/utils';
import { validateSyntax } from '@/lib/template/validator';
import {
  fetchAdminCloudTemplates,
  fetchTemplateAuditLogs,
  restoreCloudTemplateVersion,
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

  // Modales
  const [viewingTemplate, setViewingTemplate] = useState<AdminCloudTemplate | null>(null);
  const [viewingLog, setViewingLog] = useState<TemplateAuditLog | null>(null);
  const [showFullDiff, setShowFullDiff] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<{
    template: Partial<AdminCloudTemplate> & { id: string; name: string; content: string };
    title: string;
    description: string;
  } | null>(null);
  const [isConfirmBulkRestoreOpen, setIsConfirmBulkRestoreOpen] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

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
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Activas en la Nube
                </p>
                <p className="text-2xl font-black mt-0.5 tabular-nums">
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
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Tipo Relevante
                </p>
                <p className="text-2xl font-black mt-0.5 tabular-nums">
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
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Eliminadas (Recuperables)
                </p>
                <p className="text-2xl font-black mt-0.5 tabular-nums">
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
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Cambios Registrados
                </p>
                <p className="text-2xl font-black mt-0.5 tabular-nums">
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

              {metrics.deletedCount > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isRestoring}
                  onClick={() => setIsConfirmBulkRestoreOpen(true)}
                  className="h-9 px-3 text-xs font-semibold rounded-[8px] text-emerald-700 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10"
                >
                  <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                  Restaurar eliminadas ({metrics.deletedCount})
                </Button>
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
                            'rounded-xl border transition-all hover:shadow-sm flex flex-col justify-between bg-card',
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
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setViewingTemplate(tpl)}
                                  className="h-7 px-2 text-xs font-semibold"
                                >
                                  <Eye className="h-3.5 w-3.5 mr-1" />
                                  Ver
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleOpenTemplateHistory(tpl.id)}
                                  className="h-7 px-2 text-xs font-semibold text-primary"
                                >
                                  <History className="h-3.5 w-3.5 mr-1" />
                                  {changesCount > 0 ? changesCount : 'Cambios'}
                                </Button>
                                {tpl._deleted && (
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
                        className="w-full text-left group rounded-xl border border-border/60 bg-card hover:border-primary/40 hover:bg-muted/20 p-4 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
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

      {/* Modal: Detalle de Plantilla en la Nube */}
      <Dialog open={!!viewingTemplate} onOpenChange={(o) => !o && setViewingTemplate(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col p-0 overflow-hidden rounded-2xl">
          {viewingTemplate && (
            <>
              <DialogHeader className="p-6 pb-4 bg-muted/20 border-b">
                <div className="flex flex-wrap items-center gap-2 pr-8">
                  <DialogTitle className="text-xl font-bold">{viewingTemplate.name}</DialogTitle>
                  {viewingTemplate._deleted ? (
                    <Badge variant="outline" className="bg-rose-500/10 text-rose-600 border-rose-500/30 text-xs">
                      Eliminada
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-xs">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      En la nube
                    </Badge>
                  )}
                </div>
                <DialogDescription className="flex flex-wrap items-center gap-3 mt-1 text-xs">
                  <span>ID: <code className="font-mono">{viewingTemplate.id}</code></span>
                  <span>Tipo: <strong className="capitalize">{viewingTemplate.type}</strong></span>
                  <span>Actualizada: {formatDateTime(viewingTemplate.modified)}</span>
                </DialogDescription>
              </DialogHeader>

              <ScrollArea className="flex-1 min-h-0" type="always">
                <div className="p-6 space-y-5">
                  {/* Configuración estadística */}
                  <div className="rounded-xl border bg-muted/20 p-4 space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <BarChart3 className="h-3.5 w-3.5 text-primary" />
                      Configuración de Estadísticas
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-muted-foreground">Categoría principal: </span>
                        <span className="font-semibold">
                          {viewingTemplate.statistics_category || 'Sin categoría'}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Reglas condicionales: </span>
                        <span className="font-semibold">
                          {Array.isArray(viewingTemplate.statistics_rules)
                            ? viewingTemplate.statistics_rules.filter((r) => r?.field_id !== '__meta__').length
                            : 0}
                        </span>
                      </div>
                    </div>
                    {Array.isArray(viewingTemplate.statistics_sub_categories) &&
                      viewingTemplate.statistics_sub_categories.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {viewingTemplate.statistics_sub_categories.map((sub) => (
                            <Badge key={sub} variant="secondary" className="text-[10px]">
                              {sub}
                            </Badge>
                          ))}
                        </div>
                      )}
                  </div>

                  {/* Contenido */}
                  <div className="rounded-xl border overflow-hidden">
                    <div className="px-4 py-2 border-b bg-muted/30 flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        Código / Contenido de la Plantilla
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCopyContent(viewingTemplate.id, viewingTemplate.content)}
                        className="h-7 px-2 text-xs"
                      >
                        <ClipboardCheck className="h-3.5 w-3.5 mr-1" />
                        {copiedId === viewingTemplate.id ? 'Copiado' : 'Copiar'}
                      </Button>
                    </div>
                    <pre className="p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words bg-muted/10 select-text">
                      {viewingTemplate.content}
                    </pre>
                  </div>

                  {/* Cambios recientes de esta plantilla */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        Cambios Recientes ({viewingTemplateLogs.length})
                      </span>
                      {viewingTemplateLogs.length > 0 && (
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          onClick={() => handleOpenTemplateHistory(viewingTemplate.id)}
                          className="h-auto p-0 text-xs"
                        >
                          Ver historial completo
                        </Button>
                      )}
                    </div>
                    {viewingTemplateLogs.length > 0 ? (
                      <div className="space-y-1.5">
                        {viewingTemplateLogs.map((log) => {
                          const meta = ACTION_META[log.action] || ACTION_META.UPDATE;
                          return (
                            <button
                              key={log.id}
                              type="button"
                              onClick={() => {
                                setShowFullDiff(false);
                                setViewingLog(log);
                              }}
                              className="w-full text-left rounded-lg border px-3 py-2 hover:border-primary/40 hover:bg-muted/20 transition-colors flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <Badge variant="outline" className={cn('text-[10px]', meta.badgeClass)}>
                                  {meta.label}
                                </Badge>
                                <span className="text-muted-foreground truncate">
                                  {log.user_email || 'Administrador'}
                                </span>
                              </div>
                              <span className="text-[11px] text-muted-foreground shrink-0">
                                {formatDateTime(log.created_at)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground italic">
                        Aún no hay cambios registrados para esta plantilla.
                      </p>
                    )}
                  </div>
                </div>
              </ScrollArea>

              <DialogFooter className="p-4 px-6 bg-muted/20 border-t flex items-center justify-end gap-2">
                {viewingTemplate._deleted && (
                  <Button
                    type="button"
                    onClick={() =>
                      setRestoreTarget({
                        template: viewingTemplate,
                        title: '¿Restaurar plantilla en la nube?',
                        description: `Se volverá a activar "${viewingTemplate.name}" en Supabase.`,
                      })
                    }
                    className="rounded-xl font-semibold"
                  >
                    <RotateCcw className="h-4 w-4 mr-1.5" />
                    Restaurar plantilla
                  </Button>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setViewingTemplate(null)}
                  className="rounded-xl font-semibold"
                >
                  Cerrar
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal: Comparación Visual de Cambios (Diff) */}
      <Dialog open={!!viewingLog} onOpenChange={(o) => !o && setViewingLog(null)}>
        <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col p-0 overflow-hidden rounded-2xl">
          {viewingLog && viewingLogDetails && (
            <>
              <DialogHeader className="p-6 pb-4 bg-muted/20 border-b">
                <div className="flex flex-wrap items-center gap-2 pr-8">
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-xs font-bold',
                      (ACTION_META[viewingLog.action] || ACTION_META.UPDATE).badgeClass
                    )}
                  >
                    {(ACTION_META[viewingLog.action] || ACTION_META.UPDATE).label}
                  </Badge>
                  <DialogTitle className="text-lg sm:text-xl font-bold">
                    {viewingLog.new_data?.name || viewingLog.old_data?.name || 'Plantilla'}
                  </DialogTitle>
                </div>
                <DialogDescription className="flex flex-wrap items-center gap-3 mt-1 text-xs">
                  <span className="inline-flex items-center gap-1">
                    <User className="h-3.5 w-3.5" />
                    {viewingLog.user_email || 'Administrador'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {formatDateTime(viewingLog.created_at)}
                  </span>
                  {viewingLogDetails.contentChanged && (
                    <span className="font-mono text-[11px]">
                      <span className="text-emerald-600 font-bold">+{viewingLogDetails.addedLines}</span>
                      {' / '}
                      <span className="text-rose-600 font-bold">-{viewingLogDetails.removedLines}</span>
                      {' líneas'}
                    </span>
                  )}
                </DialogDescription>
              </DialogHeader>

              <ScrollArea className="flex-1 min-h-0" type="always">
                <div className="p-6 space-y-5">
                  {/* Cambios de metadatos y estadísticas */}
                  {viewingLogDetails.fieldChanges.length > 0 && (
                    <div className="rounded-xl border overflow-hidden">
                      <div className="px-4 py-2 bg-muted/30 border-b text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        Cambios de Propiedades y Estadísticas
                      </div>
                      <div className="divide-y">
                        {viewingLogDetails.fieldChanges.map((fc) => (
                          <div
                            key={fc.field}
                            className="p-3 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs items-center"
                          >
                            <span className="font-semibold text-foreground">{fc.label}</span>
                            <div className="rounded-md bg-rose-500/10 text-rose-700 dark:text-rose-300 px-2.5 py-1 font-mono break-words">
                              − {fc.oldValue}
                            </div>
                            <div className="rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 font-mono break-words">
                              + {fc.newValue}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Diff línea por línea del contenido */}
                  {viewingLogDetails.contentChanged && (
                    <div className="rounded-xl border overflow-hidden">
                      <div className="px-4 py-2 bg-muted/30 border-b flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          Diferencias en el Contenido
                        </span>
                        {viewingLog.action === 'UPDATE' && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setShowFullDiff((prev) => !prev)}
                            className="h-7 px-2 text-xs"
                          >
                            {showFullDiff ? 'Ver solo cambios' : 'Ver plantilla completa'}
                          </Button>
                        )}
                      </div>

                      <div className="font-mono text-xs overflow-x-auto bg-background">
                        {(showFullDiff || viewingLog.action !== 'UPDATE'
                          ? viewingLogDetails.fullDiff
                          : viewingLogDetails.compactDiff
                        ).map((line, idx) => (
                          <div
                            key={idx}
                            className={cn(
                              'flex items-start px-3 py-0.5 leading-relaxed whitespace-pre-wrap break-words',
                              line.type === 'added' &&
                                'bg-emerald-500/15 text-emerald-900 dark:text-emerald-200',
                              line.type === 'removed' &&
                                'bg-rose-500/15 text-rose-900 dark:text-rose-200',
                              line.type === 'same' && 'text-muted-foreground'
                            )}
                          >
                            <span className="w-8 shrink-0 select-none text-[10px] opacity-60 text-right pr-2">
                              {line.oldLineNumber ?? ''}
                            </span>
                            <span className="w-8 shrink-0 select-none text-[10px] opacity-60 text-right pr-2">
                              {line.newLineNumber ?? ''}
                            </span>
                            <span className="w-4 shrink-0 select-none font-bold">
                              {line.type === 'added' ? '+' : line.type === 'removed' ? '−' : ' '}
                            </span>
                            <span className="flex-1">{line.text || ' '}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {!viewingLogDetails.contentChanged && viewingLogDetails.fieldChanges.length === 0 && (
                    <p className="text-xs text-muted-foreground text-center py-6">
                      No se detectaron diferencias entre el estado anterior y el nuevo.
                    </p>
                  )}
                </div>
              </ScrollArea>

              <DialogFooter className="p-4 px-6 bg-muted/20 border-t flex items-center justify-between gap-2">
                <div>
                  {viewingLog.old_data?.content &&
                    viewingLog.old_data?.name &&
                    viewingLog.record_id && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isRestoring}
                        onClick={() =>
                          setRestoreTarget({
                            template: {
                              ...viewingLog.old_data,
                              id: viewingLog.record_id!,
                              name: viewingLog.old_data!.name!,
                              content: viewingLog.old_data!.content!,
                            },
                            title: '¿Restaurar versión anterior?',
                            description: `Se restaurará "${viewingLog.old_data!.name}" al estado previo a este cambio (${formatDateTime(viewingLog.created_at)}).`,
                          })
                        }
                        className="rounded-xl font-semibold"
                      >
                        <RotateCcw className="h-4 w-4 mr-1.5" />
                        Restaurar versión anterior
                      </Button>
                    )}
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setViewingLog(null)}
                  className="rounded-xl font-semibold"
                >
                  Cerrar
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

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
