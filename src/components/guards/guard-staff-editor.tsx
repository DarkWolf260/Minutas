'use client';

import React, { useState, useMemo, useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Guard, Staff, StaffRole, Department, StaffMember } from '@/lib/types';
import {
  Trash2,
  Check,
  GripVertical,
  MessageSquarePlus,
  MessageSquareText,
  ArrowLeftRight,
  X,
} from 'lucide-react';
import { cn, normalizeString } from '@/lib/utils';
import { usePersonnel } from '@/hooks/personal';
import { usePersonnelHistory } from '@/hooks/personal';
import { autoFillGuardLeaders } from '@/lib/constants/roles';

import { format } from 'date-fns';
import { Popover, PopoverContent, PopoverAnchor } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  closestCenter,
  DragOverlay,
  defaultDropAnimationSideEffects,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from '@dnd-kit/sortable';
import { useDroppable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';

interface StaffListEditorProps {
  label: string;
  staffMembers: StaffMember[];
  is_single: boolean;
  onUpdate: (newMembers: StaffMember[]) => void;
  showObservations?: boolean;
  assignedRolesByPerson?: Map<string, string[]>;
  headerAction?: React.ReactNode;
}

function SortableStaffItem({
  member,
  isSingle,
  onRemove,
  onReplace,
  onUpdateMember,
}: {
  member: StaffMember;
  isSingle?: boolean;
  onRemove: (id: string) => void;
  onReplace?: () => void;
  onUpdateMember?: (updated: StaffMember) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: member.id,
  });
  const [obsOpen, setObsOpen] = useState(() => Boolean(member.observation?.trim()));
  const obsInputRef = useRef<HTMLInputElement>(null);

  const hasObservation = Boolean(member.observation?.trim());

  useEffect(() => {
    if (hasObservation && !obsOpen) {
      setObsOpen(true);
    }
  }, [hasObservation]);

  const toggleObservation = () => {
    setObsOpen((prev) => {
      const next = !prev;
      if (next) {
        requestAnimationFrame(() => obsInputRef.current?.focus());
      }
      return next;
    });
  };

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'flex flex-col px-2.5 py-2 hover:bg-muted/30 transition-colors group bg-card border-b border-border/50 last:border-0',
        isDragging && 'opacity-50 border-primary/50 bg-muted/40 z-[100]'
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div
            {...attributes}
            {...listeners}
            className="cursor-grab p-1 text-muted-foreground/50 hover:text-foreground shrink-0 touch-none active:cursor-grabbing rounded hover:bg-muted transition-colors"
            title="Arrastrar para mover"
          >
            <GripVertical className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0 flex-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <p className="font-medium text-sm text-foreground truncate leading-snug">
              {member.rank && member.rank !== 'Sin jerarquía' && (
                <span className="mr-1 text-muted-foreground font-normal">{member.rank}</span>
              )}
              {member.titulo && (
                <span className="mr-1 text-muted-foreground font-normal">{member.titulo}</span>
              )}
              {member.name}
            </p>
            {member.cedula && (
              <span className="text-[11px] font-mono tabular-nums text-muted-foreground/80 shrink-0">
                {member.cedula}
              </span>
            )}
          </div>
        </div>

        {/* Compact always-accessible actions */}
        <div className="flex items-center gap-0.5 shrink-0">
          {isSingle && onReplace && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground/75 hover:text-primary hover:bg-primary/10 rounded-md"
              onClick={onReplace}
              aria-label="Cambiar persona"
              title="Cambiar persona"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </Button>
          )}
          {onUpdateMember && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn(
                'h-7 w-7 rounded-md transition-colors',
                hasObservation || obsOpen
                  ? 'text-primary bg-primary/10 hover:bg-primary/15'
                  : 'text-muted-foreground/75 hover:text-foreground hover:bg-muted'
              )}
              onClick={toggleObservation}
              aria-label={hasObservation ? 'Editar observación' : 'Añadir observación'}
              title={hasObservation ? 'Editar observación' : 'Añadir observación'}
            >
              {hasObservation ? (
                <MessageSquareText className="h-3.5 w-3.5" />
              ) : (
                <MessageSquarePlus className="h-3.5 w-3.5" />
              )}
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground/75 hover:text-destructive hover:bg-destructive/10 rounded-md"
            onClick={() => onRemove(member.id)}
            aria-label={`Quitar a ${member.name}`}
            title="Quitar"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* On-demand Observation Input */}
      {onUpdateMember && obsOpen && (
        <div className="mt-1.5 pl-7 pr-1 flex items-center gap-1.5">
          <Input
            ref={obsInputRef}
            placeholder="Añadir observación..."
            value={member.observation || ''}
            onChange={(e) => onUpdateMember({ ...member, observation: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && !member.observation?.trim()) {
                setObsOpen(false);
              }
            }}
            onBlur={() => {
              if (!member.observation?.trim()) {
                setObsOpen(false);
              }
            }}
            className="h-7 text-xs bg-muted/30 border-border/70 focus-visible:bg-background"
          />
          {hasObservation && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground rounded-md"
              onClick={() => {
                onUpdateMember({ ...member, observation: '' });
                setObsOpen(false);
              }}
              aria-label="Limpiar observación"
              title="Limpiar observación"
            >
              <X className="h-3 w-3" />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export const StaffListEditor = React.memo(({
  label,
  staffMembers,
  is_single,
  onUpdate,
  showObservations,
  assignedRolesByPerson,
  headerAction,
}: StaffListEditorProps) => {
  const { setNodeRef } = useDroppable({
    id: label,
  });
  const { personnel } = usePersonnel();
  const [searchQuery, setSearchQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [isReplacing, setIsReplacing] = useState(false);

  // Internal ref to manage focus and click-outside logic safely
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleAdd = (p: StaffMember) => {
    if (is_single) {
      onUpdate([p]);
    } else {
      // Multi-select logic
      if (!staffMembers.some((m) => m.id === p.id || m.personnel_id === p.id)) {
        onUpdate([...staffMembers, { ...p, personnel_id: p.id }]);
      }
    }
    setOpen(false);
    setIsReplacing(false);
    setSearchQuery('');
  };

  const handleRemove = (memberId: string) => {
    onUpdate(staffMembers.filter((m) => m.id !== memberId));
  };

  const handleUpdateMember = (updated: StaffMember) => {
    onUpdate(staffMembers.map((m) => (m.id === updated.id ? updated : m)));
  };

  const handleStartReplace = () => {
    setIsReplacing(true);
    setOpen(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  // Prioritize personnel whose institutional role/cargo matches this role label
  const filteredPersonnel = useMemo(() => {
    const query = normalizeString(searchQuery.trim());
    const roleNorm = normalizeString(label);
    const activePersonnel = personnel.filter((p) => p.status === 'activo' || !p.status);

    const matches = query
      ? activePersonnel.filter(
          (p) =>
            normalizeString(p.name).includes(query) ||
            (p.cedula && p.cedula.includes(query)) ||
            normalizeString(p.role_id || p.cargo || '').includes(query)
        )
      : activePersonnel;

    const scored = [...matches].sort((a, b) => {
      const aRole = normalizeString(a.role_id || a.cargo || '');
      const bRole = normalizeString(b.role_id || b.cargo || '');
      const aMatch = aRole === roleNorm ? 0 : aRole.includes(roleNorm) || roleNorm.includes(aRole) && aRole.length > 3 ? 1 : 2;
      const bMatch = bRole === roleNorm ? 0 : bRole.includes(roleNorm) || roleNorm.includes(bRole) && bRole.length > 3 ? 1 : 2;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return a.name.localeCompare(b.name, 'es');
    });

    return scored.slice(0, 60);
  }, [personnel, searchQuery, label]);

  const showSearchInput = !is_single || staffMembers.length === 0 || isReplacing;

  return (
    <div className="space-y-1.5 w-full min-w-0">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2 min-w-0">
          <Label className="text-xs font-medium text-foreground/90 truncate">
            {label}
          </Label>
          {!is_single && staffMembers.length > 0 && (
            <span className="text-[11px] font-mono tabular-nums text-muted-foreground bg-muted/60 px-1.5 py-0.2 rounded">
              {staffMembers.length}
            </span>
          )}
        </div>
        {headerAction ? (
          headerAction
        ) : is_single ? (
          <span className="text-[11px] text-muted-foreground/70 shrink-0">
            1 persona
          </span>
        ) : null}
      </div>

      <div className="rounded-lg border border-border/80 bg-card overflow-hidden" ref={containerRef}>
        {showSearchInput && (
          <div className={cn(staffMembers.length > 0 && 'border-b border-border/60')}>
            <Popover
              open={open}
              onOpenChange={(next) => {
                setOpen(next);
                if (!next) {
                  setIsReplacing(false);
                  setSearchQuery('');
                }
              }}
            >
              <PopoverAnchor asChild>
                <div className="relative flex items-center">
                  <Input
                    ref={inputRef}
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (!open) setOpen(true);
                    }}
                    onFocus={() => setOpen(true)}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!open) setOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setOpen(false);
                        setIsReplacing(false);
                        setSearchQuery('');
                      }
                    }}
                    placeholder={isReplacing ? `Cambiar ${label}...` : `Añadir ${label}...`}
                    className="h-8 text-xs border-0 shadow-none rounded-none focus-visible:ring-0 focus-visible:border-transparent placeholder:text-muted-foreground/60 bg-transparent"
                  />
                  {isReplacing && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 mr-1 text-muted-foreground hover:text-foreground shrink-0"
                      onClick={() => {
                        setIsReplacing(false);
                        setOpen(false);
                        setSearchQuery('');
                      }}
                      aria-label="Cancelar cambio"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </PopoverAnchor>
              <PopoverContent
                className="p-0 border shadow-md rounded-lg w-[calc(100vw-2rem)] sm:w-80"
                align="start"
                sideOffset={4}
                onOpenAutoFocus={(e) => e.preventDefault()}
                onInteractOutside={(e) => {
                  if (containerRef.current?.contains(e.target as Node)) {
                    e.preventDefault();
                  }
                }}
              >
                <div className="bg-popover rounded-lg overflow-hidden">
                  <div className="px-3 py-1.5 text-[11px] font-medium text-muted-foreground bg-muted/40 border-b border-border/60 flex items-center justify-between">
                    <span>Personal disponible</span>
                    <span className="font-mono tabular-nums">{filteredPersonnel.length}</span>
                  </div>
                  <ScrollArea className="max-h-[320px] p-1" type="always">
                    {searchQuery.trim() && (
                      <div className="p-1 border-b border-border/60 bg-primary/5 mb-1">
                        <Button
                          variant="ghost"
                          className="w-full justify-start text-xs h-auto py-1.5 px-2.5 rounded-md hover:bg-primary/10 text-primary font-medium"
                          onClick={() => {
                            const customName = searchQuery.trim();
                            const pseudoMember: StaffMember = {
                              id: `custom-${Date.now()}-${customName.replace(/\s+/g, '-').toLowerCase()}`,
                              workspace_id: '',
                              name: customName,
                            };
                            handleAdd(pseudoMember);
                          }}
                        >
                          <div className="flex flex-col items-start min-w-0 flex-1">
                            <span>Usar "{searchQuery}" como texto libre</span>
                            <span className="text-[11px] opacity-70 font-normal">Añadir sin registro en base de datos</span>
                          </div>
                        </Button>
                      </div>
                    )}

                    {filteredPersonnel.length > 0 ? (
                      <div className="space-y-0.5">
                        {filteredPersonnel.map((p) => {
                          const isSelectedInThisRole = staffMembers.some(
                            (m) => m.id === p.id || m.personnel_id === p.id
                          );
                          const otherRoles = (assignedRolesByPerson?.get(p.id) || []).filter(
                            (r) => r !== label
                          );
                          const roleNorm = normalizeString(label);
                          const pRoleNorm = normalizeString(p.role_id || p.cargo || '');
                          const isRoleMatch = Boolean(pRoleNorm) && pRoleNorm === roleNorm;

                          return (
                            <Button
                              key={p.id}
                              variant="ghost"
                              disabled={isSelectedInThisRole}
                              className={cn(
                                'w-full justify-start text-left text-xs h-auto py-1.5 px-2.5 rounded-md transition-colors',
                                isSelectedInThisRole
                                  ? 'opacity-50'
                                  : 'hover:bg-muted/70'
                              )}
                              onClick={() => handleAdd(p)}
                            >
                              <div className="flex flex-col items-start min-w-0 flex-1 gap-0.5">
                                <div className="flex items-center gap-1.5 w-full min-w-0">
                                  <span className="font-medium text-foreground truncate">
                                    {p.rank && p.rank !== 'Sin jerarquía' && (
                                      <span className="mr-1 text-muted-foreground font-normal">{p.rank}</span>
                                    )}
                                    {p.titulo && (
                                      <span className="mr-1 text-muted-foreground font-normal">{p.titulo}</span>
                                    )}
                                    {p.name}
                                  </span>
                                  {isRoleMatch && !isSelectedInThisRole && otherRoles.length === 0 && (
                                    <span className="text-[10px] font-medium px-1.5 py-0 rounded bg-primary/10 text-primary shrink-0">
                                      Cargo
                                    </span>
                                  )}
                                </div>
                                {(p.cedula || otherRoles.length > 0) && (
                                  <div className="flex items-center gap-2 text-[11px] text-muted-foreground min-w-0 w-full">
                                    {p.cedula && (
                                      <span className="font-mono tabular-nums shrink-0">{p.cedula}</span>
                                    )}
                                    {otherRoles.length > 0 && (
                                      <span className="text-amber-600 dark:text-amber-400 truncate">
                                        En {otherRoles[0]}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                              {isSelectedInThisRole && <Check className="h-3.5 w-3.5 ml-2 opacity-60 shrink-0" />}
                            </Button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="p-4 text-center">
                        <p className="text-xs text-muted-foreground">
                          No se encontraron resultados
                        </p>
                      </div>
                    )}
                  </ScrollArea>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        )}

        <div
          ref={setNodeRef}
          className={cn(
            'min-h-[36px]',
            staffMembers.length === 0 && showSearchInput && 'hidden'
          )}
        >
          {staffMembers.length > 0 ? (
            <SortableContext
              id={label}
              items={staffMembers.map((m) => m.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="max-h-60 overflow-y-auto">
                {staffMembers.map((member) => (
                  <SortableStaffItem
                    key={member.id}
                    member={member}
                    isSingle={is_single}
                    onRemove={handleRemove}
                    onReplace={is_single ? handleStartReplace : undefined}
                    onUpdateMember={showObservations ? handleUpdateMember : undefined}
                  />
                ))}
              </div>
            </SortableContext>
          ) : (
            !showSearchInput && (
              <div className="p-3 text-center text-xs text-muted-foreground">
                Cargo sin asignar
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
});

StaffListEditor.displayName = 'StaffListEditor';

interface GuardStaffEditorProps {
  guard: Guard | Department;
  roles: StaffRole[];
  onUpdate: (updatedGuard: Guard | Department) => void;
  onSave: () => void;
  personnel?: StaffMember[];
}

export const GuardStaffEditor = forwardRef<any, GuardStaffEditorProps>(({
  guard,
  roles,
  onUpdate,
  onSave,
  personnel: propPersonnel,
}, ref) => {
  const { personnel: hookPersonnel } = usePersonnel();
  const effectivePersonnel = (propPersonnel && propPersonnel.length > 0) ? propPersonnel : hookPersonnel;

  const [staff, setStaff] = useState<Staff>(() => {
    const base = guard.staff || {};
    return autoFillGuardLeaders(base, effectivePersonnel, roles).updatedStaff;
  });
  const staffRef = useRef<Staff>(staff);
  const initialStaffRef = useRef<Staff>(staff);
  const { recordAssignments } = usePersonnelHistory();
  const [activeId, setActiveId] = useState<string | null>(null);

  // Keep ref in sync with state
  useEffect(() => {
    staffRef.current = staff;
  }, [staff]);

  // When guard changes or personnel loads, ensure Director and Jefe de Operaciones are auto-filled
  useEffect(() => {
    const baseStaff = guard.staff || {};
    const { updatedStaff, changed } = autoFillGuardLeaders(baseStaff, effectivePersonnel, roles);
    setStaff(updatedStaff);
    staffRef.current = updatedStaff;
    initialStaffRef.current = updatedStaff;
    if (changed) {
      onUpdate({ ...guard, staff: updatedStaff });
    }
  }, [guard.id, effectivePersonnel, roles]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const activeMember = useMemo(() => {
    if (!activeId) return null;
    for (const roleMembers of Object.values(staff)) {
      const found = roleMembers.find((m) => m.id === activeId);
      if (found) return found;
    }
    return null;
  }, [staff, activeId]);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    // Find source container
    let activeContainer: string | null = null;
    for (const [roleName, members] of Object.entries(staff)) {
      if (members.some((m) => m.id === activeId)) {
        activeContainer = roleName;
        break;
      }
    }

    // Find destination container
    let overContainer: string | null = null;
    if (staff[overId]) {
      overContainer = overId;
    } else {
      for (const [roleName, members] of Object.entries(staff)) {
        if (members.some((m) => m.id === overId)) {
          overContainer = roleName;
          break;
        }
      }
    }

    if (!activeContainer || !overContainer) return;

    if (activeContainer === overContainer) {
      const containerMembers = staff[activeContainer];
      if (!containerMembers) return;

      const oldIndex = containerMembers.findIndex((m) => m.id === activeId);
      const newIndex = containerMembers.findIndex((m) => m.id === overId);
      if (oldIndex !== -1 && newIndex !== -1) {
        handleListUpdate(activeContainer, arrayMove(containerMembers, oldIndex, newIndex));
      }
    } else {
      const sourceMembers = staff[activeContainer];
      if (!sourceMembers) return;

      const activeIndex = sourceMembers.findIndex((m) => m.id === activeId);
      const activeItem = sourceMembers[activeIndex];
      if (!activeItem) return;

      const destMembers = staff[overContainer] || [];
      const overIndex = destMembers.findIndex((m) => m.id === overId);

      const targetRole = roles.find((r) => r.name === overContainer);

      setStaff((prev) => {
        const newStaff = { ...prev };
        if (activeContainer) {
          newStaff[activeContainer] = (prev[activeContainer] || []).filter((m) => m.id !== activeId);
        }

        if (overContainer) {
          const currentDestMembers = prev[overContainer] || [];
          if (targetRole?.is_single) {
            newStaff[overContainer] = [activeItem];
          } else {
            const updatedDestMembers = [...currentDestMembers];
            if (overIndex === -1) {
              updatedDestMembers.push(activeItem);
            } else {
              updatedDestMembers.splice(overIndex, 0, activeItem);
            }
            newStaff[overContainer] = updatedDestMembers;
          }
        }
        return newStaff;
      });
    }
  };

  const performSave = async (showNotification = true) => {
    const currentStaff = staffRef.current;
    // Final auto-fill assurance before saving to definitive guard
    const { updatedStaff: finalStaff } = autoFillGuardLeaders(currentStaff, effectivePersonnel, roles);

    // Check if changes exist compared to initial state
    const hasChanges = JSON.stringify(finalStaff) !== JSON.stringify(initialStaffRef.current);

    if (!hasChanges) return;

    onUpdate({ ...guard, staff: finalStaff });
    // Record history for the current date
    const today = format(new Date(), 'yyyy-MM-dd');
    await recordAssignments(guard.id, finalStaff, today);

    // Update initialStaffRef to current state after saving
    initialStaffRef.current = finalStaff;
    setStaff(finalStaff);

    if (showNotification) {
      onSave();
    }
  };

  const handleSave = () => performSave(true);

  // Auto-save on visibility change (tab switch) or unmount (navigation)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        performSave(false);
      }
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      // Silent save on unmount
      performSave(false);
    };
  }, []);

  const handleListUpdate = (roleName: string, newMembers: StaffMember[]) => {
    setStaff((prev) => ({
      ...prev,
      [roleName]: newMembers,
    }));
  };

  const availableRoles = useMemo(() => {
    return [...roles]
      .filter((role) => !role.is_hidden)
      .sort((a, b) => (a.hierarchy_order ?? a.order ?? 0) - (b.hierarchy_order ?? b.order ?? 0));
  }, [roles]);

  const assignedRolesByPerson = useMemo(() => {
    const map = new Map<string, string[]>();
    Object.entries(staff).forEach(([roleName, members]) => {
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
  }, [staff]);

  useImperativeHandle(ref, () => ({
    save: handleSave
  }));

  return (
    <div className="flex-1 flex flex-col min-h-0 h-full p-1 relative">

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <ScrollArea className="flex-1 h-full" type="always">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-4 p-4 sm:p-5 items-start">
            {availableRoles.map((role) => (
              <StaffListEditor
                key={role.name}
                label={role.name}
                staffMembers={staff[role.name] || []}
                is_single={role.is_single}
                onUpdate={(members) => handleListUpdate(role.name, members)}
                assignedRolesByPerson={assignedRolesByPerson}
              />
            ))}
            {availableRoles.length === 0 && (
              <div className="col-span-full p-8 text-center border rounded-xl bg-muted/20">
                <p className="text-sm font-semibold text-muted-foreground">
                  No hay cargos definidos para este departamento. Puedes definirlos en "Gestión de Personal".
                </p>
              </div>
            )}
          </div>
        </ScrollArea>
        <DragOverlay
          dropAnimation={{
            sideEffects: defaultDropAnimationSideEffects({
              styles: {
                active: {
                  opacity: '0.4',
                },
              },
            }),
          }}
        >
          {activeId && activeMember ? (
            <div className="flex items-center justify-between px-3 py-2 bg-background border border-border rounded-lg shadow-lg z-[900] pointer-events-none w-[360px]">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div className="text-muted-foreground shrink-0 cursor-grabbing p-1">
                  <GripVertical className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1 flex items-baseline gap-2">
                  <p className="font-medium text-sm text-foreground truncate">
                    {activeMember?.rank && activeMember.rank !== 'Sin jerarquía' && (
                      <span className="mr-1 text-muted-foreground font-normal">{activeMember.rank}</span>
                    )}
                    {activeMember?.titulo && (
                      <span className="mr-1 text-muted-foreground font-normal">{activeMember.titulo}</span>
                    )}
                    {activeMember?.name}
                  </p>
                  {activeMember?.cedula && (
                    <span className="text-[11px] font-mono tabular-nums text-muted-foreground shrink-0">
                      {activeMember.cedula}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
});

GuardStaffEditor.displayName = 'GuardStaffEditor';



