import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useWorkspaceManager } from '@/lib/db/db-context';
import { useAuth } from '@/hooks/admin';
import { Layers, Lock } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

// Componentes extraídos (SOLID) - DISEÑO PRESERVADO AL 100%
import { WorkspaceItem } from './workspaces/components/workspace-item';
import { WorkspaceControls } from './workspaces/components/workspace-controls';

export default function WorkspacesPage() {
  const { isAuthenticated } = useAuth();
  const {
    currentWorkspace,
    workspaces,
    cloudWorkspaces,
    switchWorkspace,
    deleteWorkspace,
    createWorkspace,
    exportWorkspace,
    importWorkspace
  } = useWorkspaceManager();

  const handleDelete = (name: string) => {
    if (confirm('¿Estás seguro de eliminar esta área? Se perderán todos sus datos locales.')) {
      deleteWorkspace(name);
    }
  };

  return (
    <div className="h-full w-full flex flex-col min-h-0 overflow-hidden bg-background">
      <ScrollArea className="flex-1 min-h-0" type="always">
        <div className="max-w-4xl mx-auto w-full p-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-32">
          <Card className="shadow-xs border-muted/60">
            <CardHeader className="pb-4">
              <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                <Layers className="h-5 w-5 text-primary" />
                Entornos Disponibles
              </CardTitle>
              <CardDescription>
                {isAuthenticated
                  ? 'Área de trabajo asignada a tu cuenta.'
                  : 'Cambia entre áreas de trabajo o crea nuevas para organizar distintos equipos o bases operativas.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3">
                {workspaces.map((workspace: string) => {
                  const cloudInfo = cloudWorkspaces?.find((cw: any) => cw.id === workspace);
                  return (
                    <WorkspaceItem
                      key={workspace}
                      name={workspace}
                      isActive={currentWorkspace === workspace}
                      onSwitch={() => switchWorkspace(workspace)}
                      onExport={() => exportWorkspace(workspace)}
                      onDelete={() => handleDelete(workspace)}
                      cloudInfo={cloudInfo}
                    />
                  );
                })}
              </div>

              {isAuthenticated ? (
                <div className="flex items-start gap-2.5 rounded-lg border border-border/70 bg-muted/20 p-3 text-xs text-muted-foreground">
                  <Lock className="h-4 w-4 shrink-0 mt-0.5 text-muted-foreground/80" />
                  <span>
                    Mientras tengas la sesión iniciada solo puedes usar tus áreas de trabajo asignadas. Cierra sesión si necesitas entrar al área local (offline).
                  </span>
                </div>
              ) : (
                /* Controles de Creación e Importación (solo en modo offline) */
                <WorkspaceControls 
                  onCreate={createWorkspace} 
                  onImport={importWorkspace} 
                />
              )}
            </CardContent>
          </Card>
        </div>
      </ScrollArea>
    </div>
  );
}
