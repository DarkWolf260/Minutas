import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Settings2,
  LayoutGrid,
  FileText,
  MapPin,
  Layers,
  Wifi,
  AlertTriangle,
  MessageSquarePlus,
  Info,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  Sliders,
  ShieldCheck,
  FolderTree,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { cn, normalizeString } from '@/lib/utils';
import { APP_VERSION } from '@/pages/settings/about/data';

export interface SettingsSidebarProps {
  activeSection: string;
  onSelectSection: (sectionId: string) => void;
  isDataRestricted?: boolean;
  mobileView: 'sidebar' | 'detail';
}

interface SettingsItemDef {
  id: string;
  title: string;
  description: string;
  icon: React.ElementType;
  path?: string;
  badge?: string;
  isRestricted?: boolean;
}

interface SettingsGroupDef {
  title: string;
  icon: React.ElementType;
  items: SettingsItemDef[];
}

export const SettingsSidebar: React.FC<SettingsSidebarProps> = React.memo(({
  activeSection,
  onSelectSection,
  isDataRestricted = false,
  mobileView,
}) => {
  const [search, setSearch] = useState('');

  const groups: SettingsGroupDef[] = useMemo(
    () => [
      {
        title: 'Principal',
        icon: Sliders,
        items: [
          {
            id: 'general',
            title: 'Ajustes Generales',
            description: 'Valores institucionales, personal que reporta y opciones de visualización',
            icon: Settings2,
            path: '/settings/general',
          },
        ],
      },
      {
        title: 'Personalización y Operativa',
        icon: FolderTree,
        items: [
          {
            id: 'modules',
            title: 'Módulos',
            description: 'Activa o desactiva secciones del sistema',
            icon: LayoutGrid,
            path: '/settings/modules',
          },
          {
            id: 'templates',
            title: 'Plantillas de reporte',
            description: 'Explorar, cargar y descargar formatos de novedades',
            icon: FileText,
            path: '/plantillas',
          },
          {
            id: 'direcciones',
            title: 'Gestor de Direcciones',
            description: 'Administrar ubicaciones y cuadrantes frecuentes',
            icon: MapPin,
            path: '/settings/direcciones',
          },
        ],
      },
      {
        title: 'Espacios y Datos',
        icon: Layers,
        items: [
          {
            id: 'workspaces',
            title: 'Áreas de Trabajo',
            description: 'Gestiona entornos locales o remotos independientes',
            icon: Layers,
            path: '/settings/workspaces',
          },
          {
            id: 'sync',
            title: 'Sincronización',
            description: 'Transferencia de datos entre dispositivos en tiempo real',
            icon: Wifi,
            path: '/settings/sync',
          },
          {
            id: 'borrar-datos',
            title: 'Borrar datos de la app',
            description: 'Limpieza de caché y restablecimiento de datos locales',
            icon: AlertTriangle,
            path: '/settings/borrar-datos',
            isRestricted: isDataRestricted,
            badge: isDataRestricted ? 'Bloqueado' : undefined,
          },
        ],
      },
      {
        title: 'Sistema y Soporte',
        icon: ShieldCheck,
        items: [
          {
            id: 'feedback',
            title: 'Enviar Comentarios',
            description: 'Sugerencias, reporte de errores o retroalimentación',
            icon: MessageSquarePlus,
            path: '/settings/feedback',
          },
          {
            id: 'about',
            title: 'Acerca de',
            description: 'Información del sistema, créditos y novedades',
            icon: Info,
            path: '/settings/about',
            badge: `v${APP_VERSION}`,
          },
        ],
      },
    ],
    [isDataRestricted]
  );

  const filteredGroups = useMemo(() => {
    const query = normalizeString(search);
    if (!query) return groups;

    return groups
      .map((group) => {
        const matchingItems = group.items.filter(
          (item) =>
            normalizeString(item.title).includes(query) ||
            normalizeString(item.description).includes(query) ||
            normalizeString(item.id).includes(query)
        );
        return {
          ...group,
          items: matchingItems,
        };
      })
      .filter((group) => group.items.length > 0);
  }, [groups, search]);

  return (
    <aside
      id="settings-sidebar"
      className={cn(
        'h-full w-full sm:w-80 lg:w-96 flex-col border-r bg-card flex gap-0 animate-in fade-in slide-in-from-left-4 duration-300 sm:animate-none shrink-0 select-none',
        mobileView === 'detail' ? 'hidden sm:flex' : 'flex'
      )}
    >
      {/* Header matching NovedadSidebar */}
      <div className="flex items-center justify-between border-b border-border/80 p-3 sm:p-4 min-h-[60px] sm:min-h-[72px]">
        <div className="flex items-center gap-2.5">
          <Button
            variant="ghost"
            size="icon"
            asChild
            className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg text-muted-foreground hover:text-foreground"
            title="Volver al inicio"
          >
            <Link to="/" aria-label="Volver al inicio">
              <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </Link>
          </Button>
          <div>
            <h2 className="text-base sm:text-lg font-medium tracking-tight">Configuración</h2>
            <p className="text-xs text-muted-foreground hidden sm:block">
              Preferencias del sistema y entorno activo
            </p>
          </div>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div className="p-3 border-b border-border/70 bg-card/60">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Buscar ajuste..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 pr-8 h-9 text-xs bg-muted/30 border-border/70 rounded-lg focus-visible:ring-1"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6 flex items-center justify-center text-muted-foreground hover:text-foreground rounded-md"
              aria-label="Limpiar búsqueda"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable list */}
      <div className="flex-1 min-h-0">
        <ScrollArea className="h-full w-full" type="always">
          <div className="p-3 space-y-5 pb-24 sm:pb-8">
            {filteredGroups.length === 0 ? (
              <div className="py-12 px-4 text-center">
                <div className="empty-state-icon-box">
                  <Search className="h-5 w-5 text-muted-foreground" />
                </div>
                <h3 className="empty-state-title">Sin resultados</h3>
                <p className="empty-state-desc">
                  No se encontraron opciones para &quot;{search}&quot;
                </p>
              </div>
            ) : (
              filteredGroups.map((group) => (
                <div key={group.title} className="space-y-1.5">
                  <div className="flex items-center gap-2 px-1.5 mb-1.5">
                    <group.icon className="h-3.5 w-3.5 text-muted-foreground/80 shrink-0" />
                    <span className="text-xs font-medium text-muted-foreground truncate">
                      {group.title}
                    </span>
                    <div className="flex-1 h-px bg-border/60" />
                    <span className="text-[11px] font-mono tabular-nums text-muted-foreground px-1.5 py-0.2 rounded bg-muted/60 shrink-0">
                      {group.items.length}
                    </span>
                  </div>

                  {/* Group items */}
                  <div className="space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isSelected = activeSection === item.id;

                      if (item.isRestricted) {
                        return (
                          <div
                            key={item.id}
                            className="w-full rounded-lg p-2.5 text-left opacity-55 cursor-not-allowed border border-dashed border-border/60 bg-muted/20"
                            title="Acción bloqueada para usuarios en la nube"
                          >
                            <div className="flex w-full items-start gap-3">
                              <div className="p-2 rounded-lg bg-destructive/10 text-destructive shrink-0">
                                <Icon className="h-4 w-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-1 mb-0.5">
                                  <span className="text-xs font-medium text-destructive truncate">
                                    {item.title}
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className="text-[11px] font-medium text-muted-foreground border-border/80 h-5 px-1.5"
                                  >
                                    Bloqueado
                                  </Badge>
                                </div>
                                <p className="text-[11px] text-muted-foreground line-clamp-1">
                                  {item.description}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <Link
                          key={item.id}
                          to={item.path || '/settings/general'}
                          onClick={() => onSelectSection(item.id)}
                          className="block w-full group rounded-lg transition-colors duration-150 outline-none"
                        >
                          <div
                            className={cn(
                              'w-full rounded-lg p-2.5 text-left transition-colors duration-150 border outline-none',
                              isSelected
                                ? 'bg-primary/5 border-primary/25'
                                : 'border-transparent hover:bg-muted/40 hover:border-border/50'
                            )}
                          >
                            <div className="flex w-full items-start gap-3">
                              <div
                                className={cn(
                                  'p-2 rounded-lg shrink-0 transition-colors',
                                  isSelected
                                    ? 'bg-primary text-primary-foreground'
                                    : 'bg-muted/70 text-muted-foreground group-hover:text-foreground'
                                )}
                              >
                                <Icon className="h-4 w-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-1 mb-0.5">
                                  <span
                                    className={cn(
                                      'text-xs font-medium truncate',
                                      isSelected
                                        ? 'text-primary'
                                        : 'text-foreground group-hover:text-foreground transition-colors'
                                    )}
                                  >
                                    {item.title}
                                  </span>
                                  {item.badge ? (
                                    <Badge
                                      variant="secondary"
                                      className="text-[11px] font-mono tabular-nums font-medium h-5 px-1.5"
                                    >
                                      {item.badge}
                                    </Badge>
                                  ) : (
                                    <ChevronRight
                                      className={cn(
                                        'h-3.5 w-3.5 shrink-0 transition-colors',
                                        isSelected
                                          ? 'text-primary'
                                          : 'text-muted-foreground/70 group-hover:text-foreground'
                                      )}
                                    />
                                  )}
                                </div>
                                <p className="text-[11px] text-muted-foreground line-clamp-2 leading-snug">
                                  {item.description}
                                </p>
                              </div>
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </div>
    </aside>
  );
});

SettingsSidebar.displayName = 'SettingsSidebar';
