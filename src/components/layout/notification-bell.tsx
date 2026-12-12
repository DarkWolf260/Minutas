'use client';

import React from 'react';
import {
  Bell,
  BellOff,
  CheckCheck,
  Trash2,
  Info,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { useNotifications } from '@/lib/notifications-provider';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';

interface NotificationBellProps {
  className?: string;
  showLabel?: boolean;
}

export function NotificationBell({ className, showLabel }: NotificationBellProps = {}) {
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    clearAll,
  } = useNotifications();

  const getIcon = (type: string) => {
    switch (type) {
      case 'success': return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case 'warning': return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
      case 'error':   return <AlertCircle className="h-4 w-4 text-red-500" />;
      default:        return <Info className="h-4 w-4 text-blue-500" />;
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="default"
          className={cn(
            "relative w-full h-9 p-0 rounded-xl transition-colors hover:bg-muted font-medium text-sm flex items-center justify-start",
            className
          )}
          title="Notificaciones"
        >
          <div className="flex h-9 w-10 shrink-0 items-center justify-center relative">
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <Badge
                variant="destructive"
                className="absolute right-1 top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full p-0 text-[8px] font-bold"
              >
                {unreadCount > 9 ? '+9' : unreadCount}
              </Badge>
            )}
          </div>
          {showLabel && <span className="truncate flex-1 text-left whitespace-nowrap animate-slide-down pr-2">Notificaciones</span>}
          {!showLabel && <span className="sr-only">Notificaciones</span>}
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-80 p-0" align="end" sideOffset={8}>
        <div className="flex items-center justify-between p-4">
          <div className="space-y-1">
            <h4 className="text-sm font-medium leading-none">Notificaciones</h4>
            <p className="text-xs text-muted-foreground">
              {unreadCount > 0
                ? `Tienes ${unreadCount} mensajes sin leer.`
                : 'No tienes mensajes nuevos.'}
            </p>
          </div>
          {notifications.length > 0 && (
            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => markAllAsRead()}
                title="Marcar todo como leído"
              >
                <CheckCheck className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive hover:text-destructive"
                onClick={() => clearAll()}
                title="Limpiar todo"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
        <Separator />

        <ScrollArea className="h-[300px]">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 text-center">
              <div className="empty-state-icon-box mb-2">
                <BellOff className="h-5 w-5 text-muted-foreground" />
              </div>
              <p className="text-xs text-muted-foreground font-medium">No hay notificaciones recientes.</p>
            </div>
          ) : (
            <div className="grid gap-1 p-2">
              {notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={cn(
                    'relative flex select-none items-start gap-3 rounded-md p-3 text-sm transition-colors hover:bg-accent cursor-default',
                    !notification.read && 'bg-accent/40'
                  )}
                  onClick={() => {
                    if (!notification.read) markAsRead(notification.id);
                  }}
                >
                  <div className="mt-0.5 shrink-0">{getIcon(notification.type)}</div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className={cn('font-medium leading-none truncate', !notification.read && 'text-foreground')}>
                        {notification.title}
                      </p>
                      <time className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
                        {formatDistanceToNow(new Date(notification.timestamp), {
                          addSuffix: true,
                          locale: es,
                        })}
                      </time>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {notification.message}
                    </p>
                  </div>

                  {!notification.read && (
                    <span className="absolute right-2 top-1/2 flex h-2 w-2 -translate-y-1/2 rounded-full bg-primary shrink-0" />
                  )}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
