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
          supabase
            .from('templates')
            .select('*', { count: 'exact', head: true })
            .or('_deleted.is.null,_deleted.eq.false'),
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
      label: 'Áreas en la nube',
      value: loadingWorkspaces ? '...' : workspaces.length,
      icon: Globe,
    },
    {
      label: 'Personal registrado',
      value: loadingUsers ? '...' : users.length,
      icon: Users,
    },
    {
      label: 'Reportes sincronizados',
      value: loadingExtra ? '...' : syncReportsCount,
      icon: Layers,
    },
    {
      label: 'Canales sincronizados',
      value: loadingExtra ? '...' : syncChannelsCount,
      icon: Activity,
    }
  ];

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-background relative overflow-hidden">
      <div className="flex-1 overflow-auto p-4 md:p-8 relative">
        <div className="max-w-[1600px] w-full mx-auto space-y-6">
          {/* Admin Status Banner */}
          <div className="flex items-center justify-between gap-4 bg-card border border-border px-5 py-3.5 rounded-xl shadow-2xs">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
              <ShieldCheck className="h-4 w-4" />
              Acceso de Administrador
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden sm:inline text-xs text-muted-foreground">Versión</span>
              <span className="text-xs font-mono font-medium text-foreground tabular-nums">v{APP_VERSION}</span>
            </div>
          </div>

          {/* Quick Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {stats.map((stat, i) => (
              <Card key={i} className="border-border bg-card shadow-2xs rounded-xl overflow-hidden hover:border-primary/30 transition-colors">
                <CardContent className="p-5 flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      {stat.label}
                    </p>
                    <div className="text-3xl font-semibold tracking-tight tabular-nums flex items-baseline gap-2">
                      {stat.value}
                    </div>
                  </div>
                  <div className="h-9 w-9 rounded-lg flex items-center justify-center bg-muted/60 text-muted-foreground">
                    <stat.icon className="h-4 w-4" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Main Navigation Grid */}
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {/* Users Admin */}
            <NavCard
              title="Gestión de usuarios"
              description="Controla accesos, aprueba cuentas y asigna roles administrativos"
              icon={Users}
              count={loadingUsers ? null : users.length}
              onClick={() => navigate('/admin/users')}
            />

            {/* Config Admin */}
            <NavCard
              title="Configuración global"
              description="Modo mantenimiento y políticas de registro para toda la plataforma"
              icon={Settings}
              label="Sistema"
              onClick={() => navigate('/admin/config')}
            />

            {/* Workspace Admin */}
            <NavCard
              title="Áreas de trabajo"
              description="Supervisa y crea áreas de trabajo en la nube con su ubicación"
              icon={Layers}
              count={loadingWorkspaces ? null : workspaces.length}
              onClick={() => navigate('/admin/workspaces')}
            />

            {/* Templates Cloud Admin */}
            <NavCard
              title="Plantillas en la nube"
              description="Crea, edita, configura y restaura las plantillas compartidas del sistema"
              icon={FileText}
              count={loadingExtra ? null : cloudTemplatesCount}
              onClick={() => navigate('/admin/templates')}
            />

            {/* Feedback Admin */}
            <NavCard
              title="Bandeja de feedback"
              description="Revisa sugerencias, reportes de errores y comentarios de los usuarios"
              icon={MessageSquare}
              count={loadingExtra ? null : feedbackCount}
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
  onClick: () => void;
}

function NavCard({ title, description, icon: Icon, count, label, onClick }: NavCardProps) {
  return (
    <Card
      className="group relative overflow-hidden transition-colors duration-150 cursor-pointer border border-border/80 hover:border-primary/40 rounded-xl shadow-2xs bg-card"
      onClick={onClick}
    >
      <CardHeader className="pb-2 relative">
        <div className="h-9 w-9 rounded-lg flex items-center justify-center mb-3 bg-muted/60 text-muted-foreground group-hover:text-primary transition-colors">
          <Icon className="h-4 w-4" />
        </div>
        <CardTitle className="text-base font-medium tracking-tight">{title}</CardTitle>
        <CardDescription className="text-xs leading-relaxed min-h-[32px]">
          {description}
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-3 relative">
        <div className="flex items-center justify-between">
          <div>
            {count !== undefined ? (
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-medium tracking-tight tabular-nums">
                  {count === null ? '...' : count}
                </span>
                <span className="text-xs text-muted-foreground">registros</span>
              </div>
            ) : (
              <span className="text-xs font-medium text-muted-foreground">
                {label}
              </span>
            )}
          </div>
          <div className="h-8 w-8 rounded-lg flex items-center justify-center text-muted-foreground group-hover:text-primary transition-transform duration-150 group-hover:translate-x-0.5">
            <ArrowRight className="h-4 w-4" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
