'use client';

import React from 'react';
import { Building2, Save, CheckCircle2, ArrowUpDown } from 'lucide-react';
import { RoleSorter } from './role-sorter';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { generateUniqueDepartmentId, matchesDepartmentId } from '@/lib/constants/departments';
import { Department, StaffRole, StaffMember } from '@/lib/types';
import { StructureTree } from '@/components/structure/structure-tree';

interface StructureManagerProps {
  roles: StaffRole[];
  departments: Department[];
  onRolesChange: (roles: StaffRole[]) => void;
  onDepartmentsChange: (departments: Department[]) => void;
  onSave: () => void;
  rolesLoaded?: boolean;
  deptsLoaded?: boolean;
  personnel?: StaffMember[];
  onUpdatePersonnel?: (personnel: StaffMember[]) => void;
  compact?: boolean;
  initialTab?: 'tree' | 'sorter' | 'departments' | 'roles';
}

export function StructureManager({
  roles,
  departments,
  onRolesChange,
  onDepartmentsChange,
  onSave,
  rolesLoaded = true,
  deptsLoaded = true,
  personnel = [],
  onUpdatePersonnel,
  compact = false,
  initialTab,
}: StructureManagerProps) {


  const STATUS_ROLE_NAMES = ['vacaciones', 'reposo', 'permiso', 'ausente', 'apoyo'];

  const patchRoles = (rs: StaffRole[]) => {
    return rs.map(r => {
      const nameLower = (r.name || '').toLowerCase().trim();
      if (STATUS_ROLE_NAMES.includes(nameLower) && !r.is_status) {
        return { ...r, is_status: true };
      }
      return r;
    });
  };

  const processedRoles = React.useMemo(() => patchRoles(roles), [roles]);

  const handleAddDept = React.useCallback((name: string) => {
    if (departments.some((d) => d.name.toLowerCase() === name.toLowerCase())) {
      toast.error('Ya existe un departamento con ese nombre');
      return;
    }
    const newDept: Department = {
      id: generateUniqueDepartmentId(name, departments),
      name: name,
      staff: {},
    };
    onDepartmentsChange([...departments, newDept]);
    toast.success('Departamento añadido');
  }, [departments, onDepartmentsChange]);

  const handleRemoveDepartment = React.useCallback((id: string) => {
    const updatedDepts = departments.filter((d) => d.id !== id);
    onDepartmentsChange(updatedDepts);
    
    // Also update roles that reference this department
    const updatedRoles = roles.map((r) => {
      if (!r.department_scope) return r;
      return {
        ...r,
        department_scope: r.department_scope.filter(
          (scopeId: string) => !matchesDepartmentId(scopeId, id, departments)
        ),
      };
    });
    onRolesChange(updatedRoles);

    // Clear deleted department from assigned personnel so orphaned IDs aren't left behind
    if (onUpdatePersonnel && personnel.length > 0) {
      const hasAffected = personnel.some((p) => matchesDepartmentId(p.department, id, departments));
      if (hasAffected) {
        onUpdatePersonnel(
          personnel.map((p) =>
            matchesDepartmentId(p.department, id, departments)
              ? { ...p, department: undefined }
              : p
          )
        );
      }
    }

    toast.success('Departamento eliminado');
  }, [departments, roles, personnel, onDepartmentsChange, onRolesChange, onUpdatePersonnel]);

  const handleAddRole = React.useCallback((name: string, deptId?: string) => {
    if (roles.some((r) => r.name.toLowerCase() === name.toLowerCase())) {
      toast.error('Ya existe un cargo con ese nombre');
      return;
    }
    const newRole: StaffRole = {
      name: name,
      is_single: false,
      is_hidden: true,
      department_scope: deptId ? [deptId] : [],
      order: roles.length,
    };
    onRolesChange([...roles, newRole]);
    toast.success('Cargo añadido');
  }, [roles, onRolesChange]);

  const handleRemoveRole = React.useCallback((name: string) => {
    const updatedRoles = roles.filter((r) => r.name !== name);
    onRolesChange(updatedRoles);
    toast.success('Cargo eliminado');
  }, [roles, onRolesChange]);

  const handleUpdateRole = React.useCallback((roleName: string, updates: Partial<StaffRole>) => {
    const updatedRoles = roles.map((r) => (r.name === roleName ? { ...r, ...updates } : r));
    onRolesChange(updatedRoles);
  }, [roles, onRolesChange]);

    // Auto-saved handled by handlers
;

  return (
    <div className="md:flex-1 md:flex md:flex-col md:min-h-0 bg-transparent">
      {/* Compact view: No tabs, just direct content */}
      {compact ? (
        <div className="flex flex-col flex-1 min-h-0">
          {initialTab === 'roles' ? (
            <RoleSorter 
              roles={processedRoles}
              departments={departments}
              onReorder={onRolesChange}
              onUpdate={handleUpdateRole}
              onRemove={handleRemoveRole}
              compact={true}
            />
          ) : (
            <StructureTree 
              departments={departments}
              roles={processedRoles}
              onAddDept={handleAddDept}
              onRemoveDept={handleRemoveDepartment}
              onAddRole={handleAddRole}
              onRemoveRole={handleRemoveRole}
              onUpdateRole={handleUpdateRole}
              onReorderDepts={onDepartmentsChange}
              onReorderRoles={onRolesChange}
              onUpdatePersonnel={onUpdatePersonnel || (() => {})}
              personnel={personnel}
              showPersonnel={true}
              compact={true}
            />
          )}
        </div>
      ) : (
        <>
          {/* Mobile view: Tabbed interface */}
          <div className="flex flex-col lg:hidden">
            <Tabs defaultValue={initialTab || "departments"} className="w-full bg-transparent">
              <TabsList className="grid w-full grid-cols-2 mb-2 shrink-0 bg-muted/80 dark:bg-muted/60 p-1 rounded-xl border border-border shadow-xs">
                <TabsTrigger value="departments" className="text-xs font-bold uppercase transition-colors rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xs">Organigrama</TabsTrigger>
                <TabsTrigger value="roles" className="text-xs font-bold uppercase transition-colors rounded-lg data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xs">Jerarquía</TabsTrigger>
              </TabsList>
              
              <TabsContent 
                value="departments" 
                className="mt-0 focus-visible:outline-none data-[state=active]:flex data-[state=active]:flex-col animate-in fade-in duration-300"
              >
                <StructureTree 
                  departments={departments}
                  roles={processedRoles}
                  onAddDept={handleAddDept}
                  onRemoveDept={handleRemoveDepartment}
                  onAddRole={handleAddRole}
                  onRemoveRole={handleRemoveRole}
                  onUpdateRole={handleUpdateRole}
                  onReorderDepts={onDepartmentsChange}
                  onReorderRoles={onRolesChange}
                  onUpdatePersonnel={onUpdatePersonnel || (() => {})}
                  personnel={personnel}
                  showPersonnel={true}
                  compact={false}
                />
              </TabsContent>
              
              <TabsContent 
                value="roles" 
                className="mt-0 focus-visible:outline-none data-[state=active]:flex data-[state=active]:flex-col animate-in fade-in duration-300"
              >
                <RoleSorter 
                  roles={processedRoles}
                  departments={departments}
                  onReorder={onRolesChange}
                  onUpdate={handleUpdateRole}
                  onRemove={handleRemoveRole}
                  compact={false}
                />
              </TabsContent>
            </Tabs>
          </div>

          {/* Desktop view: Classic side-by-side grid */}
          <div className="hidden lg:grid grid-cols-12 gap-8 items-stretch md:flex-1 md:min-h-0">
            <div className="lg:col-span-8 flex flex-col min-h-0">
              <StructureTree 
                departments={departments}
                roles={processedRoles}
                onAddDept={handleAddDept}
                onRemoveDept={handleRemoveDepartment}
                onAddRole={handleAddRole}
                onRemoveRole={handleRemoveRole}
                onUpdateRole={handleUpdateRole}
                onReorderDepts={onDepartmentsChange}
                onReorderRoles={onRolesChange}
                onUpdatePersonnel={onUpdatePersonnel || (() => {})}
                personnel={personnel}
                showPersonnel={false}
                compact={false}
              />
            </div>
            <div className="lg:col-span-4 flex flex-col min-h-0">
              <RoleSorter 
                roles={processedRoles}
                departments={departments}
                onReorder={onRolesChange}
                onUpdate={handleUpdateRole}
                onRemove={handleRemoveRole}
                compact={false}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

