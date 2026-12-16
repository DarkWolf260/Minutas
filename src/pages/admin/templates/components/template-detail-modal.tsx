import React from 'react';
import {
  CheckCircle2,
  RotateCcw,
  ClipboardCheck,
  BarChart3,
  Pencil,
  Settings2,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { AdminCloudTemplate, TemplateAuditLog } from '@/lib/template/cloud';

export interface ActionMetaEntry {
  label: string;
  badgeClass: string;
}

export type ActionMetaMap = Record<'INSERT' | 'UPDATE' | 'DELETE', ActionMetaEntry>;

export interface RestoreTargetPayload {
  template: Partial<AdminCloudTemplate> & { id: string; name: string; content: string };
  title: string;
  description: string;
}

interface TemplateDetailModalProps {
  template: AdminCloudTemplate | null;
  logs: TemplateAuditLog[];
  copiedId: string | null;
  actionMeta: ActionMetaMap;
  formatDateTime: (iso?: string | null) => string;
  onClose: () => void;
  onCopyContent: (id: string, content: string) => void;
  onOpenTemplateHistory: (templateId: string) => void;
  onSelectLog: (log: TemplateAuditLog) => void;
  onRequestRestore: (target: RestoreTargetPayload) => void;
  onRequestHardDelete?: (template: AdminCloudTemplate) => void;
  onEditBuilder?: (template: AdminCloudTemplate) => void;
  onEditConfig?: (template: AdminCloudTemplate) => void;
}

export function TemplateDetailModal({
  template,
  logs,
  copiedId,
  actionMeta,
  formatDateTime,
  onClose,
  onCopyContent,
  onOpenTemplateHistory,
  onSelectLog,
  onRequestRestore,
  onRequestHardDelete,
  onEditBuilder,
  onEditConfig,
}: TemplateDetailModalProps) {
  return (
    <Dialog open={!!template} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col p-0 overflow-hidden rounded-2xl">
        {template && (
          <>
            <DialogHeader className="p-6 pb-4 bg-muted/20 border-b">
              <div className="flex flex-wrap items-center gap-2 pr-8">
                <DialogTitle className="text-xl font-bold">{template.name}</DialogTitle>
                {template._deleted ? (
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
                <span>ID: <code className="font-mono">{template.id}</code></span>
                <span>Tipo: <strong className="capitalize">{template.type}</strong></span>
                <span>Actualizada: {formatDateTime(template.modified)}</span>
              </DialogDescription>
            </DialogHeader>

            <ScrollArea className="flex-1 min-h-0" type="always">
              <div className="p-6 space-y-5">
                <div className="rounded-xl border bg-muted/20 p-4 space-y-2">
                  <div className="text-[11px] font-bold uppercase text-muted-foreground flex items-center gap-1.5">
                    <BarChart3 className="h-3.5 w-3.5 text-primary" />
                    Configuración de Estadísticas
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-muted-foreground">Categoría principal: </span>
                      <span className="font-semibold">
                        {template.statistics_category || 'Sin categoría'}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Reglas condicionales: </span>
                      <span className="font-semibold">
                        {Array.isArray(template.statistics_rules)
                          ? template.statistics_rules.filter((r) => r?.field_id !== '__meta__').length
                          : 0}
                      </span>
                    </div>
                  </div>
                  {Array.isArray(template.statistics_sub_categories) &&
                    template.statistics_sub_categories.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {template.statistics_sub_categories.map((sub) => (
                          <Badge key={sub} variant="secondary" className="text-[10px]">
                            {sub}
                          </Badge>
                        ))}
                      </div>
                    )}
                </div>

                <div className="rounded-xl border overflow-hidden">
                  <div className="px-4 py-2 border-b bg-muted/30 flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase text-muted-foreground">
                      Código / Contenido de la Plantilla
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onCopyContent(template.id, template.content)}
                      className="h-7 px-2 text-xs"
                    >
                      <ClipboardCheck className="h-3.5 w-3.5 mr-1" />
                      {copiedId === template.id ? 'Copiado' : 'Copiar'}
                    </Button>
                  </div>
                  <pre className="p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words bg-muted/10 select-text">
                    {template.content}
                  </pre>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase text-muted-foreground">
                      Cambios Recientes ({logs.length})
                    </span>
                    {logs.length > 0 && (
                      <Button
                        type="button"
                        variant="link"
                        size="sm"
                        onClick={() => onOpenTemplateHistory(template.id)}
                        className="h-auto p-0 text-xs"
                      >
                        Ver historial completo
                      </Button>
                    )}
                  </div>
                  {logs.length > 0 ? (
                    <div className="space-y-1.5">
                      {logs.map((log) => {
                        const meta = actionMeta[log.action as keyof ActionMetaMap] ?? actionMeta.UPDATE;
                        return (
                          <button
                            key={log.id}
                            type="button"
                            onClick={() => onSelectLog(log)}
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

            <DialogFooter className="p-4 px-6 bg-muted/20 border-t flex flex-wrap items-center justify-end gap-2">
              {!template._deleted && onEditConfig && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onEditConfig(template)}
                  className="rounded-xl font-semibold"
                >
                  <Settings2 className="h-4 w-4 mr-1.5" />
                  Configurar
                </Button>
              )}
              {!template._deleted && onEditBuilder && (
                <Button
                  type="button"
                  onClick={() => onEditBuilder(template)}
                  className="rounded-xl font-semibold"
                >
                  <Pencil className="h-4 w-4 mr-1.5" />
                  Editar código
                </Button>
              )}
              {template._deleted && onRequestHardDelete && (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => onRequestHardDelete(template)}
                  className="rounded-xl font-semibold"
                >
                  <Trash2 className="h-4 w-4 mr-1.5" />
                  Eliminar permanentemente
                </Button>
              )}
              {template._deleted && (
                <Button
                  type="button"
                  onClick={() =>
                    onRequestRestore({
                      template,
                      title: '¿Restaurar plantilla en la nube?',
                      description: `Se volverá a activar "${template.name}" en Supabase.`,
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
                onClick={onClose}
                className="rounded-xl font-semibold"
              >
                Cerrar
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
