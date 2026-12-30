import { Database, Download, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface WorkspaceItemProps {
  name: string;
  isActive: boolean;
  onSwitch: () => void;
  onExport: () => void;
  onDelete: () => void;
  cloudInfo?: any;
}

export function WorkspaceItem({ name, isActive, onSwitch, onExport, onDelete, cloudInfo }: WorkspaceItemProps) {
  const isCloud = !!cloudInfo;
  const displayName = isCloud ? cloudInfo.name : name === 'minutasdb' ? 'Área local' : name.replace(/-/g, ' ');

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 p-3 rounded-lg border transition-colors',
        isActive
          ? 'bg-primary/5 border-primary/40'
          : 'bg-card border-border/70 hover:bg-muted/25'
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className={cn(
          'h-9 w-9 rounded-lg flex items-center justify-center shrink-0',
          isActive ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
        )}>
          <Database className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-medium flex items-center gap-2 min-w-0">
            <span className="truncate">{displayName}</span>
            {name === 'minutasdb' && (
              <span className="text-[11px] font-medium bg-muted px-1.5 py-0.5 rounded-md text-muted-foreground shrink-0">
                Predeterminada
              </span>
            )}
            {isCloud && (
              <span className="text-[11px] font-medium bg-primary/10 text-primary px-1.5 py-0.5 rounded-md shrink-0">
                Nube
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {isActive ? 'Área activa' : isCloud ? 'Sincronizada con la nube' : 'Área local offline'}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        {!isActive && (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 rounded-lg text-xs font-medium"
            onClick={onSwitch}
          >
            Cambiar
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-lg text-muted-foreground hover:text-primary"
          onClick={onExport}
          aria-label="Descargar respaldo"
          title="Descargar respaldo"
        >
          <Download className="h-4 w-4" />
        </Button>
        {name !== 'minutasdb' && !isCloud && (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10"
            onClick={onDelete}
            aria-label="Eliminar área local"
            title="Eliminar área local"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
