'use client';

import React from 'react';
import { Cloud, HardDrive, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { useWorkspaceManager } from '@/lib/db/db-context';
import { triggerCloudSync } from '@/lib/db/replication';
import { toast } from 'sonner';
import { SyncWhatsApp } from './sync/components/sync-whatsapp';

export default function SyncPage() {
  const { isCloud, currentWorkspace } = useWorkspaceManager();

  const handleManualSync = () => {
    triggerCloudSync();
    toast.success('Sincronización en la nube solicitada');
  };

  return (
    <div className="h-full w-full flex flex-col min-h-0 overflow-hidden bg-background">
      <ScrollArea className="flex-1 min-h-0" type="always">
        <div className="max-w-4xl mx-auto w-full p-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-32">
          <Card className="border shadow-2xs rounded-xl overflow-hidden bg-card">
            <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0">
                  {isCloud ? <Cloud className="h-5 w-5" /> : <HardDrive className="h-5 w-5" />}
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm font-bold tracking-tight">
                      {isCloud ? 'Sincronización en la Nube Activa' : 'Modo Local (Sin Nube)'}
                    </h2>
                    <Badge variant={isCloud ? 'default' : 'secondary'} className="text-[10px] font-mono">
                      {currentWorkspace}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {isCloud
                      ? 'Los reportes, personal, plantillas y guardias de tu área se sincronizan automáticamente en tiempo real.'
                      : 'Inicia sesión en una cuenta aprobada para sincronizar reportes y guardias entre dispositivos.'}
                  </p>
                </div>
              </div>

              {isCloud && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleManualSync}
                  className="shrink-0 h-9 rounded-xl gap-2 font-semibold"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Sincronizar ahora
                </Button>
              )}
            </CardContent>
          </Card>

          <div className="w-full">
            <SyncWhatsApp />
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
