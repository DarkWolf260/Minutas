import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Settings, Sun, Moon, Monitor, LogIn, LogOut, ShieldAlert, Eclipse } from 'lucide-react';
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
import { useAuth, useAdmin } from '@/hooks/admin';
import { useWorkspaceManager } from '@/lib/db/db-context';
import { Briefcase } from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/custom/confirm-dialog';
import { APP_VERSION } from '@/pages/settings/about/data';

interface NavUserMenuProps {
  profile: any;
  analyst: any;
  displayName: string;
  displayDepartment: string;
  initials: string;
}

export const NavUserMenu = ({ profile, analyst, displayName, displayDepartment, initials }: NavUserMenuProps) => {
  const { theme, setTheme } = useTheme();
  const { isAuthenticated, signOut } = useAuth();
  const { isAdmin } = useAdmin();
  const { workspaces, cloudWorkspaces, currentWorkspace, switchWorkspace } = useWorkspaceManager();
  const navigate = useNavigate();
  const [showLogoutConfirm, setShowLogoutConfirm] = React.useState(false);
  const [avatarError, setAvatarError] = React.useState(false);

  React.useEffect(() => {
    setAvatarError(false);
  }, [profile?.avatarUrl]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title={`Cuenta: ${displayName}`}
          aria-label="Menú de usuario"
          className="relative flex h-9 w-9 shrink-0 aspect-square items-center justify-center rounded-full border border-primary/25 bg-primary/10 hover:bg-primary/20 active:scale-95 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary shadow-xs group cursor-pointer overflow-hidden"
        >
          {profile?.avatarUrl && !avatarError && !analyst ? (
            <img 
              src={profile.avatarUrl} 
              alt={displayName} 
              className="h-full w-full object-cover rounded-full" 
              onError={() => setAvatarError(true)}
            />
          ) : (
            <div className={cn(
              "flex h-full w-full items-center justify-center rounded-full transition-colors",
              analyst 
                ? "bg-primary text-primary-foreground" 
                : "text-primary group-hover:text-primary/90"
            )}>
              <User className="h-3.5 w-3.5" strokeWidth={1.9} />
            </div>
          )}
          {analyst && (
            <span className="absolute top-0 right-0 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-background animate-pulse" />
          )}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-64 mt-1 rounded-xl shadow-xl border-border">
        <div className="flex flex-col space-y-1 p-3">
          <p className="text-sm font-bold leading-none truncate tracking-tight">{displayName}</p>
          <p className="text-xs leading-none text-muted-foreground truncate mt-1">
            {displayDepartment}
          </p>
        </div>
        <DropdownMenuSeparator />

        <DropdownMenuItem disabled className="cursor-not-allowed opacity-50 justify-between py-2.5">
          <div className="flex items-center">
            <User className="mr-3 h-4 w-4" />
            <span className="text-sm font-medium">Mi Perfil</span>
          </div>
          <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded font-medium text-muted-foreground">Próximamente</span>
        </DropdownMenuItem>

        <DropdownMenuItem asChild className="py-2.5">
          <Link to="/settings" className="cursor-pointer flex w-full items-center">
            <Settings className="mr-3 h-4 w-4" />
            <span className="text-sm font-medium">Configuración</span>
          </Link>
        </DropdownMenuItem>

        {isAdmin && (
          <>
            <DropdownMenuItem asChild className="py-2.5">
              <Link to="/admin" className="cursor-pointer flex w-full items-center text-primary focus:text-primary">
                <ShieldAlert className="mr-3 h-4 w-4" />
                <span className="text-sm font-medium">Panel Admin</span>
              </Link>
            </DropdownMenuItem>
            
            {workspaces && workspaces.length > 1 && (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="py-2.5 cursor-pointer flex w-full items-center text-orange-500 focus:text-orange-500 data-[state=open]:text-orange-500 data-[state=open]:bg-orange-500/10">
                  <Briefcase className="mr-3 h-4 w-4" />
                  <span className="text-sm font-medium">Áreas de Trabajo</span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-56 mb-2">
                  {workspaces.map((ws: string) => {
                    const cloudInfo = cloudWorkspaces?.find((cw: any) => cw.id === ws);
                    const label = cloudInfo?.name || ws;
                    return (
                      <DropdownMenuItem
                        key={ws}
                        onClick={() => switchWorkspace(ws)}
                        className={cn(
                          "cursor-pointer py-2.5 flex items-center justify-between",
                          currentWorkspace === ws ? "bg-primary/10 text-primary focus:bg-primary/20 focus:text-primary" : ""
                        )}
                      >
                        <span className="text-sm font-medium truncate">{label}</span>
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

        <div className="px-2 py-3">
          <div className="flex items-center justify-between px-2 mb-2">
            <span className="text-xs font-semibold text-muted-foreground">Apariencia</span>
          </div>
          <div className="grid grid-cols-4 gap-1 bg-muted/30 p-1 rounded-xl border">
            <button
              onClick={() => setTheme('light')}
              className={cn(
                "flex flex-col items-center gap-1 py-2 rounded-lg transition-all",
                theme === 'light' ? 'bg-background shadow-sm text-primary ring-1 ring-primary/10' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Sun className="h-4 w-4" />
              <span className="text-[11px] font-medium">Claro</span>
            </button>
            <button
              onClick={() => setTheme('facebook')}
              className={cn(
                "flex flex-col items-center gap-1 py-2 rounded-lg transition-all",
                theme === 'facebook' ? 'bg-background shadow-sm text-[#2D88FF] ring-1 ring-[#2D88FF]/10' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Eclipse className="h-4 w-4" />
              <span className="text-[11px] font-medium">Gris</span>
            </button>
            <button
              onClick={() => setTheme('dark')}
              className={cn(
                "flex flex-col items-center gap-1 py-2 rounded-lg transition-all",
                theme === 'dark' ? 'bg-background shadow-sm text-primary ring-1 ring-primary/10' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Moon className="h-4 w-4" />
              <span className="text-[11px] font-medium">OLED</span>
            </button>
            <button
              onClick={() => setTheme('system')}
              className={cn(
                "flex flex-col items-center gap-1 py-2 rounded-lg transition-all",
                theme === 'system' ? 'bg-background shadow-sm text-primary ring-1 ring-primary/10' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Monitor className="h-4 w-4" />
              <span className="text-[11px] font-medium">Auto</span>
            </button>
          </div>
        </div>

        <DropdownMenuSeparator />
        
        {isAuthenticated ? (
          <DropdownMenuItem onClick={() => setShowLogoutConfirm(true)} className="py-2.5 cursor-pointer text-destructive focus:text-destructive font-medium">
            <LogOut className="mr-3 h-4 w-4" />
            <span className="text-sm font-medium">Cerrar Sesión</span>
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onClick={() => navigate('/login')} className="py-2.5 cursor-pointer font-medium">
            <LogIn className="mr-3 h-4 w-4" />
            <span className="text-sm font-medium">Iniciar Sesión</span>
          </DropdownMenuItem>
        )}

        <DropdownMenuSeparator />
        <div className="px-3 py-2 text-[10px] text-muted-foreground flex items-center justify-between">
          <span>Versión</span>
          <span className="font-mono font-semibold">v{APP_VERSION}</span>
        </div>
      </DropdownMenuContent>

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
    </DropdownMenu>
  );
};
