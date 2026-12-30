import { useMemo } from 'react';
import {
  Newspaper,
  ClipboardList,
  History,
  BarChart2,
  Users,
  FileText,
  type LucideIcon,
} from 'lucide-react';
import { useSettings, useGlobalConfig } from '@/hooks/configuracion';
import { useUser } from '@/components/providers/user-provider';
import type { AppModuleId } from '@/lib/types';

export interface NavModuleItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  moduleId: AppModuleId;
}

export const PRIMARY_NAV_ITEMS: NavModuleItem[] = [
  { href: '/', label: 'Novedades', shortLabel: 'Novedades', icon: Newspaper, moduleId: 'novedades' },
  { href: '/orden-del-dia', label: 'Orden del Día', shortLabel: 'Lista', icon: ClipboardList, moduleId: 'orden-del-dia' },
  { href: '/reporte-final', label: 'Reporte de Cierre', shortLabel: 'Reporte', icon: History, moduleId: 'reporte-final' },
  { href: '/estadisticas', label: 'Estadísticas', shortLabel: 'Estadísticas', icon: BarChart2, moduleId: 'estadisticas' },
  { href: '/personal', label: 'Personal', shortLabel: 'Personal', icon: Users, moduleId: 'personal' },
  { href: '/plantillas', label: 'Plantillas', shortLabel: 'Plantillas', icon: FileText, moduleId: 'plantillas' },
];

export function computeDisabledModules(
  settingsDisabled?: AppModuleId[],
  adminDisabled?: AppModuleId[],
  isAdmin?: boolean
): AppModuleId[] {
  return [
    ...(settingsDisabled || []),
    ...(isAdmin ? (adminDisabled || []) : []),
  ];
}

export function useVisibleModules() {
  const { settings } = useSettings();
  const { config: globalConfig } = useGlobalConfig();
  const { isAdmin } = useUser();

  const disabledModules = useMemo(
    () => computeDisabledModules(settings.disabled_modules, globalConfig.disabled_modules_admins, isAdmin),
    [settings.disabled_modules, globalConfig.disabled_modules_admins, isAdmin]
  );

  const visibleNavItems = useMemo(
    () => PRIMARY_NAV_ITEMS.filter((item) => !disabledModules.includes(item.moduleId)),
    [disabledModules]
  );

  const isModuleDisabled = (moduleId: AppModuleId) => disabledModules.includes(moduleId);

  return {
    disabledModules,
    visibleNavItems,
    isModuleDisabled,
    isAdmin,
  };
}
