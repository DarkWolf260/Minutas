import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/custom/confirm-dialog';
import { useWorkspaceManager } from '@/lib/db/db-context';
import { useAuth } from '@/hooks/admin';
import { Layers, Lock } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

import { WorkspaceItem } from './workspaces/components/workspace-item';
import { WorkspaceControls } from './workspaces/components/workspace-controls';

export default function WorkspacesPage() {
  const { isAuthenticated } = useAuth();
  const [pendingDeleteWorkspace, setPendingDeleteWorkspace] = useState<string | null>(null);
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

  return (
    <div className="h-full w-full flex flex-col min-h-0 overflow-hidden bg-background">
      <ScrollArea className="flex-1 min-h-0" type="always">
        <div className="max-w-4xl mx-auto w-full p-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-32">
          <Card className="shadow-none border-border/80 rounded-xl">
            <CardHeader className="pb-4">
              <CardTitle className="text-base font-medium flex items-center gap-2">
                <Layers className="h-4 w-4 text-muted-foreground" />
                Entornos disponibles
              </CardTitle>
              <CardDescription className="text-xs">
                {isAuthenticated
                  ? 'Área de trabajo asignada a tu cuenta'
                  : 'Cambia entre áreas de trabajo o crea nuevas para organizar distintos equipos o bases operativas'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2.5">
                {workspaces.map((workspace: string) => {
                  const cloudInfo = cloudWorkspaces?.find((cw: any) => cw.id === workspace);
                  return (
                    <WorkspaceItem
                      key={workspace}
                      name={workspace}
                      isActive={currentWorkspace === workspace}
                      onSwitch={() => switchWorkspace(workspace)}
                      onExport={() => exportWorkspace(workspace)}
                      onDelete={() => setPendingDeleteWorkspace(workspace)}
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
                <WorkspaceControls
                  onCreate={createWorkspace}
                  onImport={importWorkspace}
                />
              )}
            </CardContent>
          </Card>
        </div>
      </ScrollArea>

      <ConfirmDialog
        open={!!pendingDeleteWorkspace}
        onOpenChange={(open) => !open && setPendingDeleteWorkspace(null)}
        onConfirm={() => {
          if (pendingDeleteWorkspace) {
            deleteWorkspace(pendingDeleteWorkspace);
            setPendingDeleteWorkspace(null);
          }
        }}
        title="¿Eliminar área local?"
        message={`Se eliminarán todos los datos locales del área "${pendingDeleteWorkspace?.replace(/-/g, ' ') || ''}". Esta acción no se puede deshacer.`}
        confirmText="Eliminar área"
        variant="destructive"
      />
    </div>
  );
}
