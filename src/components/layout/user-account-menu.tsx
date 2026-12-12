'use client';

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Settings,
  Sun,
  Moon,
  Monitor,
  LogIn,
  LogOut,
  ShieldAlert,
  Eclipse,
  Briefcase,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '@/components/ui/dropdown-menu';
import { useTheme } from '@/components/providers/theme-provider';
import { useAuth } from '@/hooks/admin';
import { useUser } from '@/components/providers/user-provider';
import { useWorkspaceManager } from '@/lib/db/db-context';
import { ConfirmDialog } from '@/components/ui/custom/confirm-dialog';
import { APP_VERSION } from '@/pages/settings/about/data';

export interface UserAccountMenuProps {
  displayName: string;
  displayDepartment: string;
  trigger: React.ReactNode;
  variant: 'sidebar' | 'mobile';
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
}

export function UserAccountMenu({
  displayName,
  displayDepartment,
  trigger,
  variant,
  side,
  align = 'end',
}: UserAccountMenuProps) {
  const { theme, setTheme } = useTheme();
  const { isAuthenticated, signOut } = useAuth();
  const { isAdmin } = useUser();
  const { workspaces, cloudWorkspaces, currentWorkspace, switchWorkspace } = useWorkspaceManager();
  const navigate = useNavigate();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const isMobile = variant === 'mobile';

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>

        <DropdownMenuContent
          side={side}
          align={align}
          className={cn(
            isMobile ? 'w-64 mt-1 rounded-xl shadow-xl border-border' : 'w-56 mb-2'
          )}
        >
          <div className={cn('flex flex-col space-y-1', isMobile ? 'p-3' : 'p-2')}>
            <p className={cn('text-sm leading-none truncate', isMobile ? 'font-bold tracking-tight' : 'font-semibold')}>
              {displayName}
            </p>
            <p className="text-xs leading-none text-muted-foreground truncate mt-1">
              {displayDepartment}
            </p>
          </div>

          {isMobile && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem disabled className="cursor-not-allowed opacity-50 justify-between py-2.5">
                <div className="flex items-center">
                  <User className="mr-3 h-4 w-4" />
                  <span className="text-sm font-medium">Mi Perfil</span>
                </div>
                <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded font-medium text-muted-foreground">
                  Próximamente
                </span>
              </DropdownMenuItem>
              <DropdownMenuItem asChild className="py-2.5">
                <Link to="/settings" className="cursor-pointer flex w-full items-center">
                  <Settings className="mr-3 h-4 w-4" />
                  <span className="text-sm font-medium">Configuración</span>
                </Link>
              </DropdownMenuItem>
            </>
          )}

          {isAdmin && (
            <>
              {!isMobile && <DropdownMenuSeparator />}
              <DropdownMenuItem
                onClick={() => navigate('/admin')}
                className={cn(
                  'cursor-pointer font-medium text-primary focus:text-primary',
                  isMobile && 'py-2.5'
                )}
              >
                <ShieldAlert className={cn('h-4 w-4', isMobile ? 'mr-3' : 'mr-2')} />
                <span className={cn(isMobile && 'text-sm font-medium')}>Panel Admin</span>
              </DropdownMenuItem>

              {workspaces && workspaces.length > 1 && (
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger
                    className={cn(
                      'cursor-pointer font-medium text-orange-500 focus:text-orange-500 data-[state=open]:text-orange-500 data-[state=open]:bg-orange-500/10',
                      isMobile && 'py-2.5'
                    )}
                  >
                    <Briefcase className={cn('h-4 w-4', isMobile ? 'mr-3' : 'mr-2')} />
                    <span className={cn(isMobile && 'text-sm font-medium')}>Áreas de Trabajo</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className={cn(isMobile ? 'w-56 mb-2' : 'w-48 ml-1')}>
                    {workspaces.map((ws: string) => {
                      const cloudInfo = cloudWorkspaces?.find((cw: any) => cw.id === ws);
                      const label = cloudInfo?.name || ws;
                      return (
                        <DropdownMenuItem
                          key={ws}
                          onClick={() => switchWorkspace(ws)}
                          className={cn(
                            'cursor-pointer font-medium flex items-center justify-between',
                            isMobile && 'py-2.5',
                            currentWorkspace === ws
                              ? 'bg-primary/10 text-primary focus:bg-primary/20 focus:text-primary'
                              : ''
                          )}
                        >
                          <span className={cn('truncate', isMobile && 'text-sm')}>{label}</span>
                          {currentWorkspace === ws && <span className="flex h-2 w-2 rounded-full bg-primary" />}
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              )}
            </>
          )}

          <DropdownMenuSeparator />

          {isMobile ? (
            <div className="px-2 py-3">
              <div className="flex items-center justify-between px-2 mb-2">
                <span className="text-xs font-semibold text-muted-foreground">Apariencia</span>
              </div>
              <div className="grid grid-cols-4 gap-1 bg-muted/30 p-1 rounded-xl border">
                {(
                  [
                    { id: 'light', label: 'Claro', icon: Sun, activeClass: 'text-primary ring-primary/10' },
                    { id: 'facebook', label: 'Gris', icon: Eclipse, activeClass: 'text-[#2D88FF] ring-[#2D88FF]/10' },
                    { id: 'dark', label: 'OLED', icon: Moon, activeClass: 'text-primary ring-primary/10' },
                    { id: 'system', label: 'Auto', icon: Monitor, activeClass: 'text-primary ring-primary/10' },
                  ] as const
                ).map(({ id, label, icon: Icon, activeClass }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTheme(id)}
                    className={cn(
                      'flex flex-col items-center gap-1 py-2 rounded-lg transition-colors',
                      theme === id
                        ? `bg-background shadow-sm ring-1 ${activeClass}`
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="text-[11px] font-medium">{label}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {isAuthenticated ? (
                <DropdownMenuItem
                  onClick={() => setShowLogoutConfirm(true)}
                  className="cursor-pointer font-medium text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Cerrar Sesión</span>
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  onClick={() => navigate('/login')}
                  className="cursor-pointer font-medium text-primary focus:text-primary"
                >
                  <LogIn className="mr-2 h-4 w-4" />
                  <span>Iniciar Sesión</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <div className="flex items-center justify-between px-2 py-1.5 text-xs">
                <span className="text-muted-foreground font-medium">Tema</span>
                <div className="flex bg-muted/60 rounded-lg p-0.5 border border-border">
                  {(
                    [
                      { id: 'light', title: 'Claro', icon: Sun, activeClass: 'text-foreground' },
                      { id: 'facebook', title: 'Modo Gris', icon: Eclipse, activeClass: 'text-[#2D88FF]' },
                      { id: 'dark', title: 'Modo OLED', icon: Moon, activeClass: 'text-foreground' },
                      { id: 'system', title: 'Sistema', icon: Monitor, activeClass: 'text-foreground' },
                    ] as const
                  ).map(({ id, title, icon: Icon, activeClass }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTheme(id)}
                      className={cn(
                        'p-1 rounded-sm transition-colors',
                        theme === id
                          ? `bg-background shadow-xs font-bold ${activeClass}`
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                      title={title}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {isMobile && (
            <>
              <DropdownMenuSeparator />
              {isAuthenticated ? (
                <DropdownMenuItem
                  onClick={() => setShowLogoutConfirm(true)}
                  className="py-2.5 cursor-pointer text-destructive focus:text-destructive font-medium"
                >
                  <LogOut className="mr-3 h-4 w-4" />
                  <span className="text-sm font-medium">Cerrar Sesión</span>
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  onClick={() => navigate('/login')}
                  className="py-2.5 cursor-pointer font-medium"
                >
                  <LogIn className="mr-3 h-4 w-4" />
                  <span className="text-sm font-medium">Iniciar Sesión</span>
                </DropdownMenuItem>
              )}
            </>
          )}

          <DropdownMenuSeparator />
          <div className={cn('text-[10px] text-muted-foreground flex items-center justify-between', isMobile ? 'px-3 py-2' : 'px-2 py-1')}>
            <span>Versión</span>
            <span className="font-mono font-semibold">v{APP_VERSION}</span>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={showLogoutConfirm}
        onOpenChange={setShowLogoutConfirm}
        onConfirm={signOut}
        title="¿Cerrar Sesión?"
        message="¿Estás seguro de que deseas salir del sistema? Cualquier dato o borrador que no haya sido guardado podría perderse."
        confirmText="Cerrar Sesión"
        cancelText="Permanecer"
        variant="destructive"
      />
    </>
  );
}
