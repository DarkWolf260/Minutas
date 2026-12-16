import { useRef, useState } from 'react';
import { Plus, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface WorkspaceControlsProps {
  onCreate: (name: string) => void;
  onImport: (file: File) => void;
}

export function WorkspaceControls({ onCreate, onImport }: WorkspaceControlsProps) {
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [mode, setMode] = useState<'none' | 'local'>('none');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCreateLocal = () => {
    if (!newWorkspaceName.trim()) return;
    onCreate(newWorkspaceName);
    setNewWorkspaceName('');
    setMode('none');
  };

  if (mode === 'local') {
    return (
      <div className="pt-2 space-y-2">
        <p className="text-xs font-medium text-muted-foreground">
          Nueva área local (offline)
        </p>
        <div className="flex items-center gap-2">
          <Input
            id="new-workspace-name"
            name="new-workspace-name"
            placeholder="Nombre del área..."
            value={newWorkspaceName}
            onChange={(e) => setNewWorkspaceName(e.target.value)}
            className="h-9 rounded-lg"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreateLocal();
              else if (e.key === 'Escape') setMode('none');
            }}
          />
          <Button
            size="sm"
            className="h-9 px-4 rounded-lg font-medium"
            disabled={!newWorkspaceName.trim()}
            onClick={handleCreateLocal}
          >
            Crear
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-9 rounded-lg"
            onClick={() => setMode('none')}
          >
            Cancelar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
      <Button
        variant="outline"
        className="h-10 rounded-lg border-border/80 hover:border-primary/50 hover:bg-primary/5 transition-colors font-medium"
        onClick={() => setMode('local')}
      >
        <Plus className="mr-2 h-4 w-4" />
        Área local
      </Button>

      <Button
        variant="outline"
        className="h-10 rounded-lg border-border/80 hover:bg-muted/50 transition-colors font-medium"
        onClick={() => fileInputRef.current?.click()}
      >
        <Upload className="mr-2 h-4 w-4" />
        Importar (.json)
      </Button>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImport(file);
          e.target.value = '';
        }}
      />
    </div>
  );
}
