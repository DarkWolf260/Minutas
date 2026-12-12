import { Hammer, RefreshCw, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';

export default function MaintenancePage() {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background relative p-6">
      <div className="absolute top-6 left-6 z-20">
        <Button
          variant="ghost"
          className="text-muted-foreground hover:text-foreground"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Volver
        </Button>
      </div>

      <div className="max-w-md w-full bg-card border border-border rounded-xl p-8 shadow-sm text-center space-y-6">
        <div className="mx-auto w-14 h-14 bg-amber-500/10 rounded-xl flex items-center justify-center text-amber-600 dark:text-amber-400 border border-amber-500/20">
          <Hammer className="h-6 w-6" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Mantenimiento programado
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Estamos realizando ajustes en la plataforma para mantener la continuidad del servicio.
            <span className="block mt-1.5 font-medium text-foreground">Volveremos en breve.</span>
          </p>
        </div>

        <div className="pt-4 border-t border-border space-y-4">
          <div className="flex items-center justify-center gap-2 text-xs font-medium text-muted-foreground">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            Actualizando servidores
          </div>

          <Button
            variant="outline"
            className="w-full rounded-lg font-medium h-10 border-border hover:bg-muted/60"
            onClick={() => window.location.reload()}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Verificar estado
          </Button>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => { window.location.href = '/login'; }}
              className="text-xs text-muted-foreground hover:text-primary font-medium transition-colors"
            >
              Acceso administrativo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
