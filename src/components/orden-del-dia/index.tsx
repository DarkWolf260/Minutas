'use client';

import { forwardRef, useImperativeHandle, useMemo, useState } from 'react';
import { CalendarSync, ChevronDown, ChevronRight, Clock, GripVertical, Plus, PlusCircle, RotateCcw, Shield } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  DndContext,
  DragOverlay,
  defaultDropAnimationSideEffects,
} from '@dnd-kit/core';
import { useIsMobile } from '@/hooks/ui';
import { normalizeString } from '@/lib/utils';
import type { Staff, StaffMember, StaffRole } from '@/lib/types';
import { StaffListEditor } from '@/components/guards/guard-staff-editor';

// Sub-componentes locales
import { ActivityItem } from './activity-item';
import { ResultDialog } from './result-dialog';
import { AddActivityForm } from './add-activity-form';
import { useOrdenDelDia, type UseOrdenDelDiaReturn } from '@/hooks/orden-del-dia';

interface OrdenDelDiaFormProps {
  selectedGuard: string;
  periodo: string;
  initialData?: Staff;
  isGuardOpen?: boolean;
  configCard?: React.ReactNode;
}

export interface OrdenDelDiaFormRef {
  generateOrder: () => void;
}

export const OrdenDelDiaForm = forwardRef<OrdenDelDiaFormRef, OrdenDelDiaFormProps>(
  ({ selectedGuard, periodo, initialData, isGuardOpen = false, configCard }, ref) => {
    const hook = useOrdenDelDia(selectedGuard, periodo, initialData, isGuardOpen);
    const isMobile = useIsMobile();

    useImperativeHandle(ref, () => ({
      generateOrder: hook.manejarGenerarOrden,
    }));

    return (
      <div className="md:h-full flex flex-col min-h-0">
        <div className="space-y-4 flex-1 md:flex md:flex-col min-h-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 md:flex-1 min-h-0">
            {/* Columna izquierda: Distribución de Personal */}
            <div className="lg:col-span-5 md:h-full min-h-0 flex flex-col">
              <SeccionDistribucionPersonal hook={hook} />
            </div>

            {/* Columna derecha: Configuración arriba + Actividades abajo */}
            <div className="lg:col-span-7 flex flex-col gap-4 md:h-full min-h-0">
              {configCard && <div className="shrink-0">{configCard}</div>}
              <div className="flex-1 min-h-0 flex flex-col">
                <SeccionActividadesDia hook={hook} />
              </div>
            </div>
          </div>
        </div>

        <ResultDialog
          isOpen={hook.esDialogOpenResultado}
          onOpenChange={hook.setEsDialogOpenResultado}
          isMobile={isMobile}
          generatedOrder={hook.ordenGenerada}
          copyButtonText={hook.textoBotonCopiar}
          onCopy={hook.manejarCopiadoAlPortapapeles}
        />
      </div>
    );
  }
);

interface SeccionDistribucionPersonalProps {
  hook: Pick<
    UseOrdenDelDiaReturn,
    | 'sensores'
    | 'collisionDetection'
    | 'manejarDragStart'
    | 'manejarDragEnd'
    | 'roles'
    | 'personalAsignado'
    | 'manejarUpdatePersonalRol'
    | 'esJefeEncargado'
    | 'setEsJefeEncargado'
    | 'idActivoDnd'
    | 'miembroActivoDnd'
  >;
}

function isFixedLeaderRole(roleName: string): boolean {
  const n = normalizeString(roleName);
  return (
    n === 'director' ||
    n === 'directora' ||
    n === 'jefe de operaciones' ||
    n === 'jefa de operaciones'
  );
}

function formatShortLeader(member?: StaffMember): string {
  if (!member) return 'Sin asignar';
  const parts = [
    member.rank && member.rank !== 'Sin jerarquía' ? member.rank : '',
    member.titulo || '',
    member.name,
  ].filter(Boolean);
  return parts.join(' ');
}

function SeccionDistribucionPersonal({ hook }: SeccionDistribucionPersonalProps) {
  const { 
    sensores, 
    collisionDetection, 
    manejarDragStart, 
    manejarDragEnd, 
    roles, 
    personalAsignado, 
    manejarUpdatePersonalRol, 
    esJefeEncargado, 
    setEsJefeEncargado,
    idActivoDnd,
    miembroActivoDnd
  } = hook;

  const sortedRoles = useMemo(
    () =>
      roles
        .filter((r: StaffRole) => !r.is_hidden)
        .sort(
          (a: StaffRole, b: StaffRole) =>
            (a.hierarchy_order ?? a.order ?? 0) - (b.hierarchy_order ?? b.order ?? 0)
        ),
    [roles]
  );

  const leaderRoles = useMemo(
    () => sortedRoles.filter((r) => isFixedLeaderRole(r.name)),
    [sortedRoles]
  );

  const operationalRoles = useMemo(
    () => sortedRoles.filter((r) => !isFixedLeaderRole(r.name)),
    [sortedRoles]
  );

  const hasMissingLeader = leaderRoles.some(
    (r) => !(personalAsignado[r.name] && personalAsignado[r.name]!.length > 0)
  );
  const [mandosOpen, setMandosOpen] = useState(false);
  const showMandosExpanded = mandosOpen || hasMissingLeader;

  const assignedRolesByPerson = useMemo(() => {
    const map = new Map<string, string[]>();
    Object.entries(personalAsignado).forEach(([roleName, members]) => {
      if (!Array.isArray(members)) return;
      members.forEach((m) => {
        const key = m.personnel_id || m.id;
        if (!key) return;
        const list = map.get(key) || [];
        if (!list.includes(roleName)) list.push(roleName);
        map.set(key, list);
      });
    });
    return map;
  }, [personalAsignado]);

  const totalAssigned = useMemo(() => {
    const ids = new Set<string>();
    Object.values(personalAsignado).forEach((members) => {
      if (!Array.isArray(members)) return;
      members.forEach((m) => ids.add(m.personnel_id || m.id));
    });
    return ids.size;
  }, [personalAsignado]);

  return (
    <Card className="border border-border/80 shadow-none bg-card flex flex-col md:flex-1 md:h-full overflow-hidden min-h-[360px] md:min-h-0 h-auto rounded-xl">
      <CardHeader className="py-2.5 px-4 border-b border-border/70 bg-muted/20 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-2">
            <GripVertical className="h-3.5 w-3.5 text-primary" />
            Distribución de personal
          </CardTitle>
          <span className="text-[11px] font-mono tabular-nums text-muted-foreground">
            {totalAssigned} asignados
          </span>
        </div>
      </CardHeader>
      <DndContext 
        sensors={sensores} 
        collisionDetection={collisionDetection} 
        onDragStart={manejarDragStart} 
        onDragEnd={manejarDragEnd}
      >
        <ScrollArea className="flex-1 min-h-0 p-3.5" type="always">
          <div className="grid grid-cols-1 gap-3.5 pb-4">
            {/* Compact collapsible header block for fixed command roles (Director / Jefe de Operaciones) */}
            {leaderRoles.length > 0 && (
              <div className="rounded-lg border border-border/70 bg-muted/15 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setMandosOpen((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-muted/30 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Shield className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <span className="text-xs font-medium text-foreground/90 shrink-0">
                      Mandos superiores
                    </span>
                    {!showMandosExpanded && (
                      <span className="text-xs text-muted-foreground truncate">
                        · {leaderRoles.map((r) => formatShortLeader(personalAsignado[r.name]?.[0])).join(' · ')}
                      </span>
                    )}
                  </div>
                  <span className="flex items-center gap-1 text-[11px] text-muted-foreground shrink-0">
                    {showMandosExpanded ? (
                      <>
                        Ocultar
                        <ChevronDown className="h-3.5 w-3.5" />
                      </>
                    ) : (
                      <>
                        Editar
                        <ChevronRight className="h-3.5 w-3.5" />
                      </>
                    )}
                  </span>
                </button>

                {showMandosExpanded && (
                  <div className="px-3 pb-3 pt-1.5 border-t border-border/60 space-y-3 bg-background/50">
                    {leaderRoles.map((role: StaffRole) => (
                      <StaffListEditor
                        key={role.name}
                        label={role.name}
                        staffMembers={personalAsignado[role.name] || []}
                        is_single={role.is_single}
                        onUpdate={(members: StaffMember[]) => manejarUpdatePersonalRol(role.name, members)}
                        showObservations={true}
                        assignedRolesByPerson={assignedRolesByPerson}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Operational roles directly accessible */}
            {operationalRoles.map((role: StaffRole) => {
              const isJefeServicios = role.name.toLowerCase() === 'jefe de los servicios';
              return (
                <StaffListEditor
                  key={role.name}
                  label={role.name}
                  staffMembers={personalAsignado[role.name] || []}
                  is_single={role.is_single}
                  onUpdate={(members: StaffMember[]) => manejarUpdatePersonalRol(role.name, members)}
                  showObservations={true}
                  assignedRolesByPerson={assignedRolesByPerson}
                  headerAction={
                    isJefeServicios ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <Label
                          htmlFor="jefe-encargado"
                          className="text-[11px] font-medium text-muted-foreground cursor-pointer select-none"
                        >
                          Encargado (E)
                        </Label>
                        <Switch
                          id="jefe-encargado"
                          checked={esJefeEncargado}
                          onCheckedChange={setEsJefeEncargado}
                          className="scale-90 origin-right"
                        />
                      </div>
                    ) : undefined
                  }
                />
              );
            })}
          </div>
        </ScrollArea>
        <DragOverlay 
          dropAnimation={{ sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: '0.4' } } }) }}
        >
          {idActivoDnd && miembroActivoDnd ? (
            <div className="flex items-center justify-between px-3 py-2 bg-background border border-border rounded-lg shadow-lg z-[500] pointer-events-none">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <GripVertical className="h-3.5 w-3.5 text-muted-foreground" />
                <div className="min-w-0 flex-1 flex items-baseline gap-2">
                  <p className="font-medium text-sm text-foreground truncate">
                    {miembroActivoDnd.rank && miembroActivoDnd.rank !== 'Sin jerarquía' && (
                      <span className="mr-1 text-muted-foreground font-normal">{miembroActivoDnd.rank}</span>
                    )}
                    {miembroActivoDnd.titulo && (
                      <span className="mr-1 text-muted-foreground font-normal">{miembroActivoDnd.titulo}</span>
                    )}
                    {miembroActivoDnd.name}
                  </p>
                  {miembroActivoDnd.cedula && (
                    <span className="text-[11px] font-mono tabular-nums text-muted-foreground shrink-0">
                      {miembroActivoDnd.cedula}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </Card>
  );
}

interface SeccionActividadesDiaProps {
  hook: Pick<
    UseOrdenDelDiaReturn,
    | 'manejarRestaurarActividades'
    | 'manejarSincronizarFechasPeriodo'
    | 'manejarAñadirActividad'
    | 'idActividadEditando'
    | 'actividades'
    | 'actividadesOrdenadas'
    | 'rangoPeriodo'
    | 'tieneFechasDesactualizadas'
    | 'manejarGuardarEdicionActividad'
    | 'manejarCancelarEdicionActividad'
    | 'manejarEditarActividad'
    | 'manejarEliminarActividad'
  >;
}

function SeccionActividadesDia({ hook }: SeccionActividadesDiaProps) {
  const {
    manejarRestaurarActividades,
    manejarSincronizarFechasPeriodo,
    manejarAñadirActividad,
    idActividadEditando,
    actividades,
    actividadesOrdenadas,
    rangoPeriodo,
    tieneFechasDesactualizadas,
    manejarGuardarEdicionActividad,
    manejarCancelarEdicionActividad,
    manejarEditarActividad,
    manejarEliminarActividad,
  } = hook;

  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const showForm = isComposerOpen || !!idActividadEditando;

  const groupedByDay = useMemo(() => {
    const groups: { key: string; label: string; items: typeof actividadesOrdenadas }[] = [];
    const map = new Map<string, { key: string; label: string; items: typeof actividadesOrdenadas }>();

    for (const act of actividadesOrdenadas) {
      const parsed = new Date(act.date);
      const isValid = !Number.isNaN(parsed.getTime());
      const key = isValid ? format(parsed, 'yyyy-MM-dd') : 'sin-fecha';
      const label = isValid ? format(parsed, "dd MMM yyyy", { locale: es }) : 'Sin fecha';

      let group = map.get(key);
      if (!group) {
        group = { key, label, items: [] };
        map.set(key, group);
        groups.push(group);
      }
      group.items.push(act);
    }

    return groups;
  }, [actividadesOrdenadas]);

  return (
    <Card className="border border-border/80 shadow-none bg-card flex flex-col md:flex-1 md:h-full overflow-hidden min-h-[360px] md:min-h-0 h-auto rounded-xl">
      <CardHeader className="py-2 px-4 border-b border-border/70 bg-muted/20 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Clock className="h-3.5 w-3.5 text-primary shrink-0" />
            <CardTitle className="text-xs font-medium text-muted-foreground truncate">
              Actividades del día
            </CardTitle>
            <span className="text-[11px] font-mono tabular-nums text-muted-foreground bg-muted/60 px-1.5 py-0.2 rounded">
              {actividades.length}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Button
              type="button"
              variant={showForm && !idActividadEditando ? 'secondary' : 'outline'}
              size="sm"
              className="h-7 px-2.5 text-xs font-medium gap-1 rounded-md"
              onClick={() => {
                if (idActividadEditando) {
                  manejarCancelarEdicionActividad();
                  setIsComposerOpen(false);
                } else {
                  setIsComposerOpen((v) => !v);
                }
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Nueva
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs font-medium text-muted-foreground hover:text-primary gap-1 rounded-md"
              onClick={manejarRestaurarActividades}
              title="Restaurar actividades por defecto del periodo"
            >
              <RotateCcw className="h-3 w-3" />
              <span className="hidden sm:inline">Restaurar</span>
            </Button>
          </div>
        </div>
      </CardHeader>

      {tieneFechasDesactualizadas && (
        <div className="px-4 py-2 border-b border-amber-500/20 bg-amber-500/5 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-xs text-amber-700 dark:text-amber-400">
            Hay actividades con fechas fuera del periodo activo
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2.5 text-xs font-medium gap-1.5 border-amber-500/30 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10 rounded-md"
            onClick={manejarSincronizarFechasPeriodo}
          >
            <CalendarSync className="h-3.5 w-3.5" />
            Ajustar fechas al periodo
          </Button>
        </div>
      )}

      {showForm && (
        <div className="shrink-0">
          <AddActivityForm
            onAdd={manejarAñadirActividad}
            editingActivity={idActividadEditando ? actividades.find((a: any) => a.id === idActividadEditando) || null : null}
            onSaveEdit={manejarGuardarEdicionActividad}
            onCancelEdit={manejarCancelarEdicionActividad}
            defaultDate={rangoPeriodo.start}
            onClose={() => setIsComposerOpen(false)}
          />
        </div>
      )}

      <ScrollArea className="flex-1 min-h-0" type="always">
        <div className="p-3.5 pb-6 space-y-4">
          {groupedByDay.length === 0 ? (
            <div className="empty-state-container py-10">
              <div className="empty-state-icon-box">
                <PlusCircle className="h-5 w-5 text-muted-foreground" />
              </div>
              <div className="empty-state-title">Sin actividades registradas</div>
              <div className="empty-state-description">Usa «Nueva» para añadir una actividad a la orden del día</div>
            </div>
          ) : (
            groupedByDay.map((group) => (
              <div key={group.key} className="space-y-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-medium text-muted-foreground capitalize">
                    {group.label}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-muted-foreground/80">
                    {group.items.length}
                  </span>
                </div>
                <div className="rounded-lg border border-border/80 bg-card overflow-hidden">
                  {group.items.map((actividad: any) => (
                    <ActivityItem
                      key={actividad.id}
                      activity={actividad}
                      isEditing={idActividadEditando === actividad.id}
                      onEdit={manejarEditarActividad}
                      onRemove={manejarEliminarActividad}
                    />
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </ScrollArea>
    </Card>
  );
}

