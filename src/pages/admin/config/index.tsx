import { Link } from 'react-router-dom';
import { useGlobalConfig } from '@/hooks/configuracion';
import {
  ChevronLeft,
  ShieldAlert,
  UserPlus,
  Loader2,
  LayoutGrid
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AppBarActionPortal } from '@/components/layout/app-bar-action-portal';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { MODULE_DEFS } from '@/pages/settings/modules';

export default function AdminConfigPage() {
  const { config, loading, updateConfig } = useGlobalConfig();

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          <p className="text-xs font-medium text-muted-foreground">
            Cargando configuración...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background overflow-y-auto custom-scrollbar">
      <div className="p-4 sm:p-6 lg:p-8 w-full max-w-[1600px] mx-auto flex flex-col gap-6">
        <AppBarActionPortal>
          <Button variant="ghost" size="sm" asChild className="h-9 px-2.5 gap-1.5 rounded-lg">
            <Link to="/admin">
              <ChevronLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Panel Admin</span>
            </Link>
          </Button>
        </AppBarActionPortal>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Registro de Usuarios */}
          <Card className="border-border/80 bg-card rounded-xl shadow-none">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-muted/60 text-muted-foreground flex items-center justify-center shrink-0">
                  <UserPlus className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-base font-medium">Seguridad de acceso</CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    Controla quién puede unirse a la plataforma y cómo se gestionan los nuevos perfiles
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              <Separator className="bg-border/60" />

              <div className="flex items-center justify-between gap-4 p-4 rounded-lg bg-muted/20 border border-border/60">
                <div className="space-y-1">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    Permitir nuevos registros
                    {config.allow_registration ? (
                      <Badge variant="outline" className="text-[11px] font-medium h-5 px-2 bg-emerald-500/10 text-emerald-600 border-emerald-500/20">Abierto</Badge>
                    ) : (
                      <Badge variant="outline" className="text-[11px] font-medium h-5 px-2 bg-amber-500/10 text-amber-600 border-amber-500/20">Cerrado</Badge>
                    )}
                  </Label>
                  <p className="text-xs text-muted-foreground leading-relaxed max-w-sm">
                    Si se desactiva, solo los administradores podrán crear cuentas de usuario manualmente
                  </p>
                </div>
                <Switch
                  checked={config.allow_registration}
                  onCheckedChange={(val) => updateConfig('allow_registration', val)}
                  className="data-[state=checked]:bg-emerald-500"
                />
              </div>
            </CardContent>
          </Card>

          {/* Mantenimiento */}
          <Card className="border-border/80 bg-card rounded-xl shadow-none">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-muted/60 text-muted-foreground flex items-center justify-center shrink-0">
                  <ShieldAlert className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-base font-medium">Estado del sistema</CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    Acciones críticas de emergencia que afectan la disponibilidad inmediata del servicio
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              <Separator className="bg-border/60" />

              <div className={cn(
                'flex items-center justify-between gap-4 p-4 rounded-lg border transition-colors',
                config.maintenance_mode
                  ? 'bg-amber-500/5 border-amber-500/30'
                  : 'bg-muted/20 border-border/60'
              )}>
                <div className="space-y-1">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    Modo mantenimiento
                    {config.maintenance_mode && (
                      <Badge className="text-[11px] font-medium h-5 px-2 bg-amber-500 text-white border-none">Activo</Badge>
                    )}
                  </Label>
                  <p className="text-xs text-muted-foreground leading-relaxed max-w-sm">
                    Bloquea el acceso a usuarios no administrativos para realizar actualizaciones críticas
                  </p>
                </div>
                <Switch
                  checked={config.maintenance_mode}
                  onCheckedChange={(val) => updateConfig('maintenance_mode', val)}
                  className="data-[state=checked]:bg-amber-500"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Módulos para Administradores */}
        <Card className="border-border/80 bg-card rounded-xl shadow-none">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-muted/60 text-muted-foreground flex items-center justify-center shrink-0">
                <LayoutGrid className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-base font-medium">Módulos para administradores</CardTitle>
                <CardDescription className="text-xs mt-0.5">
                  Elige qué módulos están disponibles de forma global en la navegación de los administradores
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <Separator className="bg-border/60" />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {MODULE_DEFS.map(({ id, label, description, icon: Icon }) => {
                const disabled_modules_admins = config.disabled_modules_admins || [];
                const enabled = !disabled_modules_admins.includes(id);
                const locked = id === 'novedades';

                const toggleModule = () => {
                  const next = disabled_modules_admins.includes(id)
                    ? disabled_modules_admins.filter((m: string) => m !== id)
                    : [...disabled_modules_admins, id];
                  updateConfig('disabled_modules_admins', next);
                };

                return (
                  <div
                    key={id}
                    className={cn(
                      'flex items-center justify-between gap-3 p-3.5 rounded-lg border transition-colors',
                      enabled
                        ? 'bg-card border-border/70 hover:bg-muted/20'
                        : 'bg-muted/10 border-border/40'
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
                      checked={enabled}
                      onCheckedChange={toggleModule}
                      disabled={locked}
                    />
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
