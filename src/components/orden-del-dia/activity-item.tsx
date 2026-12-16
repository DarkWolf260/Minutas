import React from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { ManualNovedad } from '@/lib/types';

interface ActivityItemProps {
  activity: ManualNovedad;
  isEditing: boolean;
  onEdit: (activity: ManualNovedad) => void;
  onRemove: (id: string) => void;
}

export const ActivityItem: React.FC<ActivityItemProps> = React.memo(({ 
  activity, 
  isEditing, 
  onEdit, 
  onRemove 
}) => {
  return (
    <div
      className={cn(
        'flex items-start sm:items-center justify-between px-3 py-2 bg-card hover:bg-muted/25 transition-colors group gap-3 border-b border-border/50 last:border-0',
        isEditing && 'bg-primary/5'
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3 min-w-0 flex-1">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[11px] font-medium font-mono tabular-nums px-1.5 py-0.5 bg-primary/10 rounded text-primary whitespace-nowrap">
            {activity.time}
          </span>
          {isEditing && (
            <Badge variant="outline" className="text-[10px] h-4 px-1.5 bg-primary/5 text-primary border-primary/20 shrink-0">
              Editando
            </Badge>
          )}
        </div>
        <p className="text-xs sm:text-[13px] leading-snug text-foreground whitespace-pre-wrap min-w-0 flex-1">
          {activity.text}
        </p>
      </div>
      <div className="flex items-center gap-0.5 shrink-0">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-muted-foreground/75 hover:text-primary hover:bg-primary/10 rounded-md transition-colors"
          onClick={() => onEdit(activity)}
          aria-label="Editar actividad"
          title="Editar actividad"
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-muted-foreground/75 hover:text-destructive hover:bg-destructive/10 rounded-md transition-colors"
          onClick={() => onRemove(activity.id)}
          aria-label="Eliminar actividad"
          title="Eliminar actividad"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
});

ActivityItem.displayName = 'ActivityItem';
