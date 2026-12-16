'use client';

import { Switch } from '@/components/ui/switch';
import { useSettings } from '@/hooks/configuracion';
import { useUser } from '@/components/providers/user-provider';
import { useGlobalConfig } from '@/hooks/configuracion';
import { useWorkspaceManager } from '@/lib/db/db-context';
import type { AppModuleId } from '@/lib/types';
import {
  LayoutGrid,
  Newspaper,
  ClipboardList,
  History,
  Users,
  BarChart2,
  FileText,
  Laptop,
  Smartphone,
  ShieldAlert,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

// ─── Module definitions ────────────────────────────────────────────────────────

export const MODULE_DEFS: {
  id: AppModuleId;
  label: string;
  description: string;
  icon: any;
  color: string;
}[] = [
  { id: 'novedades', label: 'Novedades', description: 'Registra reportes del turno activo', icon: Newspaper, color: 'text-muted-foreground bg-muted/60' },
  { id: 'orden-del-dia', label: 'Orden del Día', description: 'Distribuye personal y planifica actividades', icon: ClipboardList, color: 'text-muted-foreground bg-muted/60' },
  { id: 'reporte-final', label: 'Reporte Final', description: 'Genera y archiva el cierre de guardia', icon: History, color: 'text-muted-foreground bg-muted/60' },
  { id: 'personal', label: 'Personal', description: 'Gestiona efectivos y asignación de guardias', icon: Users, color: 'text-muted-foreground bg-muted/60' },
  { id: 'estadisticas', label: 'Estadísticas', description: 'Panel de métricas e indicadores históricos', icon: BarChart2, color: 'text-muted-foreground bg-muted/60' },
  { id: 'plantillas', label: 'Plantillas', description: 'Explora, carga y descarga plantillas de novedades', icon: FileText, color: 'text-muted-foreground bg-muted/60' },
];

// Modules disabled in each preset (novedades is always enabled)
const PRESET_DESKTOP: AppModuleId[] = [];
const PRESET_MOBILE: AppModuleId[] = ['estadisticas', 'plantillas'];

function matchesPreset(disabled: AppModuleId[], preset: AppModuleId[]) {
  return (
    disabled.length === preset.length &&
    [...disabled].sort().join(',') === [...preset].sort().join(',')
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function SettingsModulesPage() {
  const { settings, saveSettings, isLoaded } = useSettings();
  const { isAdmin } = useUser();
  const { isCloud } = useWorkspaceManager();
  const { config: globalConfig, loading: globalConfigLoading, updateConfig } = useGlobalConfig();

  const canEdit = !isCloud || isAdmin;

  // In cloud mode with admin, we configure globalConfig.disabled_modules_admins.
  // In local mode (or non-admin cloud), we configure/view settings.disabled_modules.
  const disabled_modules: AppModuleId[] = (isCloud && isAdmin)
    ? (globalConfig.disabled_modules_admins || [])
    : (settings.disabled_modules || []);

  const isEnabled = (id: AppModuleId) => !disabled_modules.includes(id);

  const toggle = (id: AppModuleId) => {
    if (!canEdit) return;
    const next = disabled_modules.includes(id)
      ? disabled_modules.filter((m) => m !== id)
      : [...disabled_modules, id];

    if (isCloud && isAdmin) {
      updateConfig('disabled_modules_admins', next);
    } else {
      saveSettings({ disabled_modules: next });
    }
  };

  const applyPreset = (preset: AppModuleId[]) => {
    if (!canEdit) return;
    if (isCloud && isAdmin) {
      updateConfig('disabled_modules_admins', preset);
    } else {
      saveSettings({ disabled_modules: preset });
    }
  };

  const isLoadedCombined = isLoaded && (!isCloud || !globalConfigLoading);

  return (
    <div className="h-full w-full flex flex-col min-h-0 overflow-hidden bg-background">
      <ScrollArea className="flex-1 min-h-0" type="always">
        <div className="max-w-4xl mx-auto w-full p-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-32">
          {/* Warning banner for non-admins in cloud mode */}
          {isCloud && !isAdmin && isLoaded && (
            <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-500/5 border border-amber-500/20 text-amber-600 dark:text-amber-400">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-sm">Vista de solo lectura (nube)</p>
                <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
                  La configuración de módulos en áreas sincronizadas con la nube es administrada centralmente. Comunícate con un administrador si necesitas habilitar o deshabilitar alguna herramienta.
                </p>
              </div>
            </div>
          )}

          {/* Presets (Visible when editing is allowed: local mode or cloud admin) */}
          {canEdit && (
            <Card className="shadow-none border-border/80 rounded-xl">
              <CardHeader className="pb-4">
                <CardTitle className="text-base font-medium flex items-center gap-2">
                  <Laptop className="h-4 w-4 text-muted-foreground" />
                  Configuración rápida
                </CardTitle>
                <CardDescription className="text-xs">
                  Aplica perfiles predefinidos según el tipo de dispositivo o modo de trabajo
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => applyPreset(PRESET_DESKTOP)}
                    className={cn(
                      'flex items-center gap-3.5 p-3.5 rounded-lg border transition-colors text-left',
                      matchesPreset(disabled_modules, PRESET_DESKTOP)
                        ? 'border-primary bg-primary/5'
                        : 'border-border/70 hover:border-border hover:bg-muted/30'
                    )}
                  >
                    <div className={cn(
                      'h-9 w-9 rounded-lg flex items-center justify-center shrink-0 transition-colors',
                      matchesPreset(disabled_modules, PRESET_DESKTOP)
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground'
                    )}>
                      <Laptop className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="font-medium text-sm">Escritorio</p>
                      <p className="text-xs text-muted-foreground leading-tight mt-0.5">Todos los módulos activos</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => applyPreset(PRESET_MOBILE)}
                    className={cn(
                      'flex items-center gap-3.5 p-3.5 rounded-lg border transition-colors text-left',
                      matchesPreset(disabled_modules, PRESET_MOBILE)
                        ? 'border-primary bg-primary/5'
                        : 'border-border/70 hover:border-border hover:bg-muted/30'
                    )}
                  >
                    <div className={cn(
                      'h-9 w-9 rounded-lg flex items-center justify-center shrink-0 transition-colors',
                      matchesPreset(disabled_modules, PRESET_MOBILE)
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground'
                    )}>
                      <Smartphone className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="font-medium text-sm">Móvil</p>
                      <p className="text-xs text-muted-foreground leading-tight mt-0.5">Sin Estadísticas ni Plantillas</p>
                    </div>
                  </button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Module list */}
          <Card className="shadow-none border-border/80 rounded-xl">
            <CardHeader className="pb-4">
              <CardTitle className="text-base font-medium flex items-center gap-2">
                <LayoutGrid className="h-4 w-4 text-muted-foreground" />
                Módulos individuales
              </CardTitle>
              <CardDescription className="text-xs">
                Activa o desactiva módulos de forma granular. Los módulos desactivados conservan sus datos.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-lg border border-border/80 overflow-hidden divide-y divide-border/60">
                {MODULE_DEFS.map(({ id, label, description, icon: Icon }) => {
                  const enabled = isEnabled(id);
                  const locked = id === 'novedades';
                  return (
                    <div
                      key={id}
                      className={cn(
                        'flex items-center justify-between gap-3 px-4 py-3 transition-colors',
                        enabled ? 'bg-card hover:bg-muted/20' : 'bg-muted/15'
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={cn(
                          'h-9 w-9 rounded-lg bg-muted/60 text-muted-foreground flex items-center justify-center shrink-0 transition-opacity',
                          !enabled && 'opacity-40'
                        )}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className={cn('min-w-0 transition-opacity', !enabled && 'opacity-40')}>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium leading-tight truncate">{label}</p>
                            {locked && (
                              <span className="text-[11px] font-medium bg-muted border border-border/60 px-1.5 py-0.5 rounded-md text-muted-foreground shrink-0">
                                Requerido
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground leading-tight mt-0.5 truncate">{description}</p>
                        </div>
                      </div>
                      <Switch
                        id={`module-${id}`}
                        checked={enabled}
                        onCheckedChange={() => toggle(id)}
                        disabled={locked || !isLoadedCombined || !canEdit}
                      />
                    </div>
                  );
                })}
              </div>

              <p className="text-xs text-muted-foreground text-center pt-1">
                Los módulos desactivados se ocultan de la navegación principal; sus datos permanecen seguros.
              </p>
            </CardContent>
          </Card>
        </div>
      </ScrollArea>
    </div>
  );
}

