'use client';

import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import {
  Settings,
  ShieldAlert,
  PanelLeftClose,
  PanelLeft,
  Search,
  ChevronsUpDown,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { NotificationBell } from '@/components/layout/notification-bell';
import { QuickChatSelector } from '@/components/layout/quick-chat-selector';
import { UserAccountMenu } from '@/components/layout/user-account-menu';
import { openCommandMenu } from '@/components/layout/command-menu';
import { useSidebarExpanded, useVisibleModules } from '@/hooks/ui';
import { useMobileNav } from './mobile-nav/use-mobile-nav';

export function SideNav() {
  const { pathname } = useLocation();
  const { visibleNavItems, isAdmin } = useVisibleModules();
  const { profile, analyst, displayName, displayDepartment, initials } = useMobileNav();
  const { isExpanded, toggleExpanded } = useSidebarExpanded();
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [profile.avatarUrl]);

  return (
    <TooltipProvider>
      <aside
        className={cn(
          'fixed top-16 bottom-0 left-0 z-20 hidden flex-col border-r border-border/80 bg-card text-card-foreground sm:flex shadow-xs transition-[width] duration-300 ease-out select-none overflow-x-hidden',
          isExpanded ? 'w-64' : 'w-16'
        )}
      >
        <div className="px-3 pt-3 pb-1.5 shrink-0 overflow-x-hidden">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={openCommandMenu}
                title="Buscar o comandos (Ctrl+K)"
                aria-label="Buscar o comandos (Ctrl+K)"
                className={cn(
                  'w-full flex items-center h-9 rounded-lg transition-colors duration-150 cursor-pointer group text-sm',
                  isExpanded
                    ? 'border border-border/80 bg-background/60 hover:bg-background hover:border-border text-muted-foreground hover:text-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/50 border border-transparent'
                )}
              >
                <div className="flex h-9 w-10 shrink-0 items-center justify-center">
                  <Search className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-foreground transition-colors" />
                </div>
                {isExpanded && (
                  <>
                    <span className="text-xs font-normal text-muted-foreground group-hover:text-foreground truncate flex-1 text-left">
                      Buscar...
                    </span>
                    <kbd className="mr-2.5 inline-flex items-center px-1.5 py-0.5 rounded-md border border-border/80 bg-muted/70 text-[10px] font-mono font-medium text-muted-foreground group-hover:text-foreground">
                      Ctrl+K
                    </kbd>
                  </>
                )}
              </button>
            </TooltipTrigger>
            {!isExpanded && <TooltipContent side="right">Buscar o comandos (Ctrl+K)</TooltipContent>}
          </Tooltip>
        </div>

        <nav className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar px-3 py-2 space-y-1">
          {visibleNavItems.map((item) => {
            const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
            return (
              <Tooltip key={item.href}>
                <TooltipTrigger asChild>
                  <Link
                    to={item.href}
                    className={cn(
                      'w-full flex items-center h-9 rounded-lg transition-colors text-sm font-medium cursor-pointer',
                      isActive
                        ? 'bg-muted text-foreground font-semibold shadow-2xs border border-border/50'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/50 border border-transparent'
                    )}
                  >
                    <div className="flex h-9 w-10 shrink-0 items-center justify-center">
                      <item.icon className={cn('h-4 w-4 shrink-0 transition-colors', isActive ? 'text-foreground' : 'text-muted-foreground')} />
                    </div>
                    {isExpanded && (
                      <span className="truncate flex-1 text-left whitespace-nowrap animate-slide-down pr-2">
                        {item.label}
                      </span>
                    )}
                  </Link>
                </TooltipTrigger>
                {!isExpanded && <TooltipContent side="right">{item.label}</TooltipContent>}
              </Tooltip>
            );
          })}

          {isAdmin && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  to="/admin"
                  className={cn(
                    'w-full flex items-center h-9 rounded-lg transition-colors text-sm font-medium cursor-pointer mt-1',
                    pathname.startsWith('/admin')
                      ? 'bg-muted text-foreground font-semibold shadow-2xs border border-border/50'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/50 border border-transparent'
                  )}
                >
                  <div className="flex h-9 w-10 shrink-0 items-center justify-center">
                    <ShieldAlert className={cn('h-4 w-4 shrink-0 transition-colors', pathname.startsWith('/admin') ? 'text-foreground' : 'text-muted-foreground')} />
                  </div>
                  {isExpanded && (
                    <span className="truncate flex-1 text-left whitespace-nowrap animate-slide-down pr-2">
                      Panel Admin
                    </span>
                  )}
                </Link>
              </TooltipTrigger>
              {!isExpanded && <TooltipContent side="right">Panel de Administrador</TooltipContent>}
            </Tooltip>
          )}
        </nav>

        <div className="mt-auto border-t border-border/60 px-3 py-3 space-y-1.5 shrink-0 overflow-x-hidden">
          <div className="w-full">
            <QuickChatSelector showLabel={isExpanded} />
          </div>

          <div className="w-full">
            <NotificationBell showLabel={isExpanded} />
          </div>

          <Tooltip>
            <TooltipTrigger asChild>
              <Link
                to="/settings"
                className={cn(
                  'w-full flex items-center h-9 rounded-lg transition-colors text-sm font-medium cursor-pointer',
                  pathname.startsWith('/settings')
                    ? 'bg-muted text-foreground font-semibold shadow-2xs border border-border/50'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/50 border border-transparent'
                )}
              >
                <div className="flex h-9 w-10 shrink-0 items-center justify-center">
                  <Settings className={cn('h-4 w-4 shrink-0 transition-colors', pathname.startsWith('/settings') ? 'text-foreground' : 'text-muted-foreground')} />
                </div>
                {isExpanded && (
                  <span className="truncate flex-1 text-left whitespace-nowrap animate-slide-down pr-2">
                    Configuración
                  </span>
                )}
              </Link>
            </TooltipTrigger>
            {!isExpanded && <TooltipContent side="right">Configuración</TooltipContent>}
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={toggleExpanded}
                title={isExpanded ? 'Colapsar barra lateral (Ctrl+B)' : 'Expandir barra lateral (Ctrl+B)'}
                aria-label={isExpanded ? 'Colapsar barra lateral' : 'Expandir barra lateral'}
                className="w-full flex items-center h-9 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors cursor-pointer text-sm font-medium border border-transparent"
              >
                <div className="flex h-9 w-10 shrink-0 items-center justify-center">
                  {isExpanded ? (
                    <PanelLeftClose className="h-4 w-4 shrink-0" />
                  ) : (
                    <PanelLeft className="h-4 w-4 shrink-0" />
                  )}
                </div>
                {isExpanded && (
                  <>
                    <span className="truncate flex-1 text-left whitespace-nowrap animate-slide-down">
                      Colapsar barra
                    </span>
                    <kbd className="mr-2 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-medium text-muted-foreground bg-muted/60 border border-border/60">
                      Ctrl+B
                    </kbd>
                  </>
                )}
              </button>
            </TooltipTrigger>
            {!isExpanded && <TooltipContent side="right">Expandir barra (Ctrl+B)</TooltipContent>}
          </Tooltip>

          <div className="pt-1.5">
            <UserAccountMenu
              variant="sidebar"
              side={isExpanded ? 'top' : 'right'}
              align="end"
              displayName={displayName}
              displayDepartment={displayDepartment}
              trigger={
                <button
                  type="button"
                  title={!isExpanded ? `${displayName} (${displayDepartment})` : undefined}
                  className="w-full flex items-center h-10 rounded-xl hover:bg-muted/60 transition-colors cursor-pointer text-left group focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary border border-transparent"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center">
                    <div className="h-8 w-8 rounded-full overflow-hidden border border-border/60 shadow-2xs flex items-center justify-center bg-primary/10 text-primary font-bold text-xs shrink-0">
                      {profile.avatarUrl && !avatarError && !analyst ? (
                        <img
                          src={profile.avatarUrl}
                          alt="Perfil"
                          className="h-full w-full object-cover"
                          onError={() => setAvatarError(true)}
                        />
                      ) : (
                        <div
                          className={cn(
                            'flex h-full w-full items-center justify-center text-[10px] font-semibold',
                            analyst ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary'
                          )}
                        >
                          {initials}
                        </div>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <>
                      <div className="flex flex-col text-left min-w-0 flex-1 pl-1">
                        <span className="text-xs font-semibold text-foreground truncate group-hover:text-primary transition-colors leading-tight">
                          {displayName}
                        </span>
                        <span className="text-[10px] text-muted-foreground truncate mt-0.5">
                          {displayDepartment}
                        </span>
                      </div>
                      <ChevronsUpDown className="h-4 w-4 text-muted-foreground shrink-0 group-hover:text-foreground transition-colors mr-2" />
                    </>
                  )}
                </button>
              }
            />
          </div>
        </div>
      </aside>
    </TooltipProvider>
  );
}
