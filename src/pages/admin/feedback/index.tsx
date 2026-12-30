import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';
import {
  ChevronLeft,
  MessageSquare,
  Trash2,
  Bug,
  Lightbulb,
  ThumbsUp,
  Clock,
  RefreshCw,
  Info,
  Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AppBarActionPortal } from '@/components/layout/app-bar-action-portal';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/custom/confirm-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

interface FeedbackItem {
  id: string;
  type: 'sugerencia' | 'error' | 'elogio' | 'otro';
  message: string;
  app_version: string;
  created_at: string;
}

const TYPE_CONFIG = {
  sugerencia: {
    label: 'Sugerencia',
    icon: Lightbulb,
    badgeClass: 'bg-amber-500/10 text-amber-600 border-amber-500/20'
  },
  error: {
    label: 'Error / Bug',
    icon: Bug,
    badgeClass: 'bg-rose-500/10 text-rose-600 border-rose-500/20'
  },
  elogio: {
    label: 'Elogio',
    icon: ThumbsUp,
    badgeClass: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
  },
  otro: {
    label: 'Otro',
    icon: MessageSquare,
    badgeClass: 'bg-muted text-muted-foreground border-border/60'
  }
};

export default function AdminFeedbackPage() {
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<FeedbackItem | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<string>('all');

  const fetchFeedback = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('feedback')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setFeedback(data || []);
    } catch (err: any) {
      console.error('Error fetching feedback:', err);
      toast.error('Error al cargar la bandeja de comentarios');
    } finally {
      setLoading(false);
    }
  };

  const requestDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPendingDeleteId(id);
  };

  const confirmDelete = async () => {
    if (!pendingDeleteId) return;
    const id = pendingDeleteId;

    try {
      const { error } = await supabase
        .from('feedback')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setFeedback(prev => prev.filter(item => item.id !== id));
      toast.success('Comentario eliminado');
      if (selectedItem?.id === id) {
        setSelectedItem(null);
      }
    } catch {
      toast.error('No se pudo eliminar el comentario');
    } finally {
      setPendingDeleteId(null);
    }
  };

  useEffect(() => {
    fetchFeedback();
  }, []);

  const filteredFeedback = feedback.filter(item =>
    filterType === 'all' ? true : item.type === filterType
  );

  return (
    <div className="flex flex-col min-h-screen bg-background overflow-y-auto custom-scrollbar">
      <div className="p-4 sm:p-6 lg:p-8 w-full max-w-[1600px] mx-auto flex flex-col gap-6">
        <AppBarActionPortal>
          <div className="flex items-center gap-2 shrink-0">
            <Button variant="ghost" size="sm" asChild className="h-9 px-2.5 gap-1.5 rounded-lg">
              <Link to="/admin">
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Panel Admin</span>
              </Link>
            </Button>

            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="h-9 w-[160px] rounded-lg border-border/80 bg-background text-xs font-medium">
                <SelectValue placeholder="Filtrar por tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los tipos</SelectItem>
                <SelectItem value="sugerencia">Sugerencias</SelectItem>
                <SelectItem value="error">Errores / Bugs</SelectItem>
                <SelectItem value="elogio">Elogios</SelectItem>
                <SelectItem value="otro">Otros</SelectItem>
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              size="icon"
              className="h-9 w-9 rounded-lg shrink-0 border-border/80 hover:bg-muted"
              onClick={fetchFeedback}
              disabled={loading}
              aria-label="Actualizar comentarios"
              title="Actualizar comentarios"
            >
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            </Button>
          </div>
        </AppBarActionPortal>

        <div className="flex items-center justify-between shrink-0">
          <Badge variant="outline" className="h-8 px-3 rounded-lg border-border/80 bg-muted/20 font-mono font-medium tabular-nums text-xs text-muted-foreground w-fit">
            {filteredFeedback.length} comentarios
          </Badge>
        </div>

        {/* Content */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            <p className="text-xs font-medium text-muted-foreground">Cargando bandeja...</p>
          </div>
        ) : filteredFeedback.length === 0 ? (
          <div className="empty-state-container py-16 border rounded-xl border-border/60 bg-muted/20">
            <div className="empty-state-icon-box">
              <MessageSquare className="h-6 w-6 text-muted-foreground" />
            </div>
            <h3 className="empty-state-title">Bandeja vacía</h3>
            <p className="empty-state-desc">No hay comentarios en esta categoría</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredFeedback.map((item) => {
              const cfg = TYPE_CONFIG[item.type] || TYPE_CONFIG.otro;
              const Icon = cfg.icon;

              return (
                <Card
                  key={item.id}
                  className="group rounded-xl border border-border/80 hover:border-border bg-card shadow-none transition-colors duration-150 cursor-pointer"
                  onClick={() => setSelectedItem(item)}
                >
                  <CardHeader className="p-4 pb-3 flex flex-row items-center justify-between space-y-0">
                    <div className="flex items-center gap-2.5">
                      <div className={cn('h-8 w-8 rounded-lg flex items-center justify-center border', cfg.badgeClass)}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <Badge variant="outline" className={cn('rounded-md text-[11px] font-medium px-2 py-0.5', cfg.badgeClass)}>
                        {cfg.label}
                      </Badge>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      aria-label="Eliminar comentario"
                      title="Eliminar comentario"
                      onClick={(e) => requestDelete(item.id, e)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </CardHeader>
                  <CardContent className="px-4 pb-4 space-y-4">
                    <p className="text-sm text-foreground line-clamp-4 leading-relaxed min-h-[80px]">
                      {item.message}
                    </p>
                    <div className="pt-3 border-t border-border/60 flex items-center justify-between text-xs text-muted-foreground">
                      <span className="flex items-center gap-1.5 font-mono tabular-nums">
                        <Clock className="h-3 w-3" />
                        {new Date(item.created_at).toLocaleDateString('es-VE', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                      <Badge variant="outline" className="font-mono tabular-nums text-[11px] rounded-md px-1.5 py-0 border-border/70">
                        v{item.app_version || '1.0.0'}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Details Dialog */}
      <Dialog open={!!selectedItem} onOpenChange={(open) => !open && setSelectedItem(null)}>
        <DialogContent className="sm:max-w-lg rounded-xl border-border shadow-lg">
          {selectedItem && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <div className={cn('h-9 w-9 rounded-lg flex items-center justify-center border shrink-0', TYPE_CONFIG[selectedItem.type]?.badgeClass)}>
                    {React.createElement(TYPE_CONFIG[selectedItem.type]?.icon || MessageSquare, { className: 'h-4 w-4' })}
                  </div>
                  <div>
                    <DialogTitle className="text-lg font-medium tracking-tight">
                      Detalle del comentario
                    </DialogTitle>
                    <DialogDescription className="text-xs">
                      Enviado el {new Date(selectedItem.created_at).toLocaleDateString('es-VE', {
                        day: '2-digit',
                        month: 'long',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="py-4 space-y-4">
                <div className="p-4 rounded-lg bg-muted/20 border border-border/60 max-h-[40vh] overflow-y-auto custom-scrollbar">
                  <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                    {selectedItem.message}
                  </p>
                </div>

                <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
                  <span className="flex items-center gap-1.5">
                    <Info className="h-4 w-4 text-muted-foreground" />
                    Versión del cliente
                  </span>
                  <Badge variant="secondary" className="font-mono tabular-nums text-xs rounded-md px-2">
                    v{selectedItem.app_version || '1.0.0'}
                  </Badge>
                </div>
              </div>

              <DialogFooter className="gap-2">
                <Button
                  variant="destructive"
                  className="rounded-lg font-medium"
                  onClick={(e) => selectedItem && requestDelete(selectedItem.id, e)}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Eliminar
                </Button>
                <Button
                  variant="secondary"
                  className="rounded-lg font-medium"
                  onClick={() => setSelectedItem(null)}
                >
                  Cerrar
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!pendingDeleteId}
        onOpenChange={(open) => !open && setPendingDeleteId(null)}
        onConfirm={confirmDelete}
        title="¿Eliminar comentario?"
        message="Esta acción eliminará el comentario de la bandeja de forma permanente."
        confirmText="Eliminar"
        variant="destructive"
      />
    </div>
  );
}
