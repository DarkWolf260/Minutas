import { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Users,
  Settings,
  Layers,
  ArrowRight,
  Activity,
  Globe,
  MessageSquare,
  FileText
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useNavigate } from 'react-router-dom';
import { useAdminUsers } from '@/hooks/admin';
import { useCloudWorkspaces } from '@/hooks/sync';
import { useGlobalConfig } from '@/hooks/configuracion';
import { APP_VERSION } from '@/pages/settings/about/data';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const { users, loading: loadingUsers } = useAdminUsers();
  const { workspaces, loading: loadingWorkspaces } = useCloudWorkspaces();
  const { config } = useGlobalConfig();

  // Sync and extra admin metrics
  const [syncReportsCount, setSyncReportsCount] = useState<number | null>(null);
  const [syncChannelsCount, setSyncChannelsCount] = useState<number | null>(null);
  const [feedbackCount, setFeedbackCount] = useState<number | null>(null);
  const [cloudTemplatesCount, setCloudTemplatesCount] = useState<number | null>(null);
  const [loadingExtra, setLoadingExtra] = useState(true);

  useEffect(() => {
    async function fetchExtraCounts() {
      try {
        setLoadingExtra(true);
        const [reportsRes, channelsRes, feedbackRes, templatesRes] = await Promise.all([
          supabase.from('sync_reports').select('*', { count: 'exact', head: true }),
          supabase.from('sync_channels').select('*', { count: 'exact', head: true }),
          supabase.from('feedback').select('*', { count: 'exact', head: true }),
          supabase.from('templates').select('*', { count: 'exact', head: true }),
        ]);
        setSyncReportsCount(reportsRes.count ?? 0);
        setSyncChannelsCount(channelsRes.count ?? 0);
        setFeedbackCount(feedbackRes.count ?? 0);
        setCloudTemplatesCount(templatesRes.count ?? 0);
      } catch (err) {
        console.error('Error fetching extra counts:', err);
      } finally {
        setLoadingExtra(false);
      }
    }
    fetchExtraCounts();
  }, []);

  const stats = [
    {
      label: 'Áreas en la Nube',
      value: loadingWorkspaces ? '...' : workspaces.length,
      icon: Globe,
      color: 'text-emerald-500',
      bg: 'bg-emerald-500/10'
    },
    {
      label: 'Personal Registrado',
      value: loadingUsers ? '...' : users.length,
      icon: Users,
      color: 'text-blue-500',
      bg: 'bg-blue-500/10'
    },
    {
      label: 'Reportes Sincronizados',
      value: loadingExtra ? '...' : syncReportsCount,
      icon: Layers,
      color: 'text-violet-500',
      bg: 'bg-violet-500/10'
    },
    {
      label: 'Canales Sincronizados',
      value: loadingExtra ? '...' : syncChannelsCount,
      icon: Activity,
      color: 'text-amber-500',
      bg: 'bg-amber-500/10'
    }
  ];

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-background relative overflow-hidden">
      {/* Subtle Background decoration */}
      <div className="absolute top-0 right-0 -mr-32 -mt-32 w-[500px] h-[500px] rounded-full bg-primary/5 blur-[100px] pointer-events-none" />

      <div className="flex-1 overflow-auto p-4 md:p-8 relative">
        <div className="max-w-[1600px] w-full mx-auto space-y-8">
          {/* Admin Status Banner */}
          <div className="flex items-center justify-between gap-4 bg-primary/5 border border-primary/20 px-6 py-4 rounded-2xl shadow-sm relative overflow-hidden">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-[10px] font-bold uppercase tracking-widest border border-primary/20">
              <ShieldCheck className="h-3.5 w-3.5" />
              Acceso de Administrador
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden sm:inline text-[10px] font-bold uppercase text-muted-foreground tracking-tighter">Versión del Sistema:</span>
              <span className="text-xs font-mono font-bold text-primary">v{APP_VERSION}</span>
            </div>
          </div>

          {/* Quick Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {stats.map((stat, i) => (
              <Card key={i} className="border-border/60 bg-card shadow-2xs rounded-xl overflow-hidden group hover:border-primary/30 transition-colors">
                <CardContent className="p-6 flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      {stat.label}
                    </p>
                    <div className="text-3xl font-black tracking-tight flex items-baseline gap-2">
                      {stat.value}
                    </div>
                  </div>
                  <div className={cn("h-12 w-12 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105", stat.bg, stat.color)}>
                    <stat.icon className="h-6 w-6" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Main Navigation Grid */}
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {/* Users Admin */}
            <NavCard
              title="Gestión de Usuarios"
              description="Controla accesos, aprueba nuevas cuentas y asigna roles administrativos a los perfiles del sistema."
              icon={Users}
              count={loadingUsers ? null : users.length}
              color="blue"
              onClick={() => navigate('/admin/users')}
            />

            {/* Config Admin */}
            <NavCard
              title="Configuración Global"
              description="Ajustes críticos que afectan a toda la plataforma: modo mantenimiento y políticas de registro."
              icon={Settings}
              label="Sistema"
              color="amber"
              onClick={() => navigate('/admin/config')}
            />

            {/* Workspace Admin */}
            <NavCard
              title="Áreas de Trabajo"
              description="Supervisa y crea nuevas áreas de trabajo en la nube, gestionando su ubicación y disponibilidad."
              icon={Layers}
              count={loadingWorkspaces ? null : workspaces.length}
              color="emerald"
              onClick={() => navigate('/admin/workspaces')}
            />

            {/* Templates Cloud Admin */}
            <NavCard
              title="Plantillas en la Nube"
              description="Consulta todas las plantillas almacenadas en la nube, revisa el historial de cambios y restaura versiones anteriores."
              icon={FileText}
              count={loadingExtra ? null : cloudTemplatesCount}
              color="violet"
              onClick={() => navigate('/admin/templates')}
            />

            {/* Feedback Admin */}
            <NavCard
              title="Bandeja de Feedback"
              description="Supervisa y responde a las sugerencias, errores y elogios enviados por los usuarios."
              icon={MessageSquare}
              count={loadingExtra ? null : feedbackCount}
              color="amber"
              onClick={() => navigate('/admin/feedback')}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

interface NavCardProps {
  title: string;
  description: string;
  icon: any;
  count?: number | null;
  label?: string;
  color: 'blue' | 'amber' | 'emerald' | 'violet';
  onClick: () => void;
}

function NavCard({ title, description, icon: Icon, count, label, color, onClick }: NavCardProps) {
  const colorMap = {
    blue: "border-blue-500/20 hover:border-blue-500/50 bg-blue-500/5",
    amber: "border-amber-500/20 hover:border-amber-500/50 bg-amber-500/5",
    emerald: "border-emerald-500/20 hover:border-emerald-500/50 bg-emerald-500/5",
    violet: "border-violet-500/20 hover:border-violet-500/50 bg-violet-500/5"
  };

  const iconColorMap = {
    blue: "text-blue-500",
    amber: "text-amber-500",
    emerald: "text-emerald-500",
    violet: "text-violet-500"
  };

  return (
    <Card
      className={cn(
        "group relative overflow-hidden transition-all duration-200 cursor-pointer border rounded-xl shadow-2xs hover:shadow-xs active:scale-[0.99] bg-card",
        colorMap[color]
      )}
      onClick={onClick}
    >
      <div className="absolute top-0 right-0 p-6 opacity-[0.03] group-hover:opacity-[0.07] transition-opacity duration-300">
        <Icon className="h-32 w-32 rotate-12" />
      </div>

      <CardHeader className="pb-2 relative">
        <div className={cn("h-12 w-12 rounded-xl flex items-center justify-center mb-4 bg-muted/50", iconColorMap[color])}>
          <Icon className="h-6 w-6" />
        </div>
        <CardTitle className="text-xl font-bold tracking-tight">{title}</CardTitle>
        <CardDescription className="text-xs leading-relaxed min-h-[40px]">
          {description}
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-4 relative">
        <div className="flex items-center justify-between">
          <div>
            {count !== undefined ? (
              <div className="flex items-baseline gap-1">
                <span className="text-2xl font-black tracking-tighter">
                  {count === null ? '...' : count}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Registros</span>
              </div>
            ) : (
              <div className="px-2 py-1 rounded-lg bg-background/50 border border-muted/50 text-[10px] font-bold uppercase tracking-widest">
                {label}
              </div>
            )}
          </div>
          <div className={cn("h-8 w-8 rounded-full flex items-center justify-center transition-all duration-200 group-hover:translate-x-1", iconColorMap[color])}>
            <ArrowRight className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
