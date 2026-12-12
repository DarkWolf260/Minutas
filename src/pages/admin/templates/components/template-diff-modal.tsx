import React from 'react';
import { Clock, RotateCcw, User } from 'lucide-react';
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
import type { TemplateAuditLog, DiffLine } from '@/lib/template/cloud';
import type { ActionMetaMap, RestoreTargetPayload } from './template-detail-modal';

export interface LogDiffDetails {
  fieldChanges: { field: string; label: string; oldValue: string; newValue: string }[];
  contentChanged: boolean;
  addedLines: number;
  removedLines: number;
  fullDiff: DiffLine[];
  compactDiff: DiffLine[];
}

interface TemplateDiffModalProps {
  log: TemplateAuditLog | null;
  details: LogDiffDetails | null;
  showFullDiff: boolean;
  isRestoring: boolean;
  actionMeta: ActionMetaMap;
  formatDateTime: (iso?: string | null) => string;
  onClose: () => void;
  onToggleFullDiff: () => void;
  onRequestRestore: (target: RestoreTargetPayload) => void;
}

export function TemplateDiffModal({
  log,
  details,
  showFullDiff,
  isRestoring,
  actionMeta,
  formatDateTime,
  onClose,
  onToggleFullDiff,
  onRequestRestore,
}: TemplateDiffModalProps) {
  return (
    <Dialog open={!!log} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col p-0 overflow-hidden rounded-2xl">
        {log && details && (
          <>
            <DialogHeader className="p-6 pb-4 bg-muted/20 border-b">
              <div className="flex flex-wrap items-center gap-2 pr-8">
                <Badge
                  variant="outline"
                  className={cn(
                    'text-xs font-bold',
                    (actionMeta[log.action as keyof ActionMetaMap] ?? actionMeta.UPDATE).badgeClass
                  )}
                >
                  {(actionMeta[log.action as keyof ActionMetaMap] ?? actionMeta.UPDATE).label}
                </Badge>
                <DialogTitle className="text-lg sm:text-xl font-bold">
                  {log.new_data?.name || log.old_data?.name || 'Plantilla'}
                </DialogTitle>
              </div>
              <DialogDescription className="flex flex-wrap items-center gap-3 mt-1 text-xs">
                <span className="inline-flex items-center gap-1">
                  <User className="h-3.5 w-3.5" />
                  {log.user_email || 'Administrador'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {formatDateTime(log.created_at)}
                </span>
                {details.contentChanged && (
                  <span className="font-mono text-[11px]">
                    <span className="text-emerald-600 font-bold">+{details.addedLines}</span>
                    {' / '}
                    <span className="text-rose-600 font-bold">-{details.removedLines}</span>
                    {' líneas'}
                  </span>
                )}
              </DialogDescription>
            </DialogHeader>

            <ScrollArea className="flex-1 min-h-0" type="always">
              <div className="p-6 space-y-5">
                {details.fieldChanges.length > 0 && (
                  <div className="rounded-xl border overflow-hidden">
                    <div className="px-4 py-2 bg-muted/30 border-b text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Cambios de Propiedades y Estadísticas
                    </div>
                    <div className="divide-y">
                      {details.fieldChanges.map((fc) => (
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

                {details.contentChanged && (
                  <div className="rounded-xl border overflow-hidden">
                    <div className="px-4 py-2 bg-muted/30 border-b flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        Diferencias en el Contenido
                      </span>
                      {log.action === 'UPDATE' && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={onToggleFullDiff}
                          className="h-7 px-2 text-xs"
                        >
                          {showFullDiff ? 'Ver solo cambios' : 'Ver plantilla completa'}
                        </Button>
                      )}
                    </div>

                    <div className="font-mono text-xs overflow-x-auto bg-background">
                      {(showFullDiff || log.action !== 'UPDATE'
                        ? details.fullDiff
                        : details.compactDiff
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

                {!details.contentChanged && details.fieldChanges.length === 0 && (
                  <p className="text-xs text-muted-foreground text-center py-6">
                    No se detectaron diferencias entre el estado anterior y el nuevo.
                  </p>
                )}
              </div>
            </ScrollArea>

            <DialogFooter className="p-4 px-6 bg-muted/20 border-t flex items-center justify-between gap-2">
              <div>
                {log.old_data?.content &&
                  log.old_data?.name &&
                  log.record_id && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isRestoring}
                      onClick={() =>
                        onRequestRestore({
                          template: {
                            ...log.old_data,
                            id: log.record_id!,
                            name: log.old_data!.name!,
                            content: log.old_data!.content!,
                          },
                          title: '¿Restaurar versión anterior?',
                          description: `Se restaurará "${log.old_data!.name}" al estado previo a este cambio (${formatDateTime(log.created_at)}).`,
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
