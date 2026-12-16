import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Settings,
  User,
  UserPlus,
  UserMinus,
  ShieldCheck,
  ChevronLeft,
  Layers,
  Plus,
  Search,
  Trash2,
  Loader2,
  Database,
  Save,
  ChevronUp,
  ChevronDown
} from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { AjustesGeneralesForm } from '@/components/shared/ajustes-generales-form';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { AppBarActionPortal } from '@/components/layout/app-bar-action-portal';
import { ScrollArea } from '@/components/ui/scroll-area';
import { DbKeys } from '@/lib/repositories';
import { useCloudWorkspaces } from '@/hooks/sync';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { cn, normalizeString } from '@/lib/utils';
import { Switch } from '@/components/ui/switch';
import { MODULE_DEFS } from '@/pages/settings/modules';
import {
  VENEZUELA_STATES,
  getMunicipalitiesByState
} from '@/lib/constants/venezuela';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';

export default function AdminWorkspacesPage() {
  const {
    workspaces,
    loading: fetchLoading,
    createCloudWorkspace,
    deleteCloudWorkspace
  } = useCloudWorkspaces();
  const states = VENEZUELA_STATES;
  const [selectedState, setSelectedState] = useState('');
  const municipalities = useMemo(() => {
    return selectedState ? getMunicipalitiesByState(selectedState) : [];
  }, [selectedState]);
  const [selectedMunicipality, setSelectedMunicipality] = useState('');
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [lastAutoName, setLastAutoName] = useState('');
  const [customId, setCustomId] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const [configWorkspace, setConfigWorkspace] = useState<any>(null);
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [isUpdatingUser, setIsUpdatingUser] = useState<string | null>(null);

  // Settings management state
  const [activeTab, setActiveTab] = useState('personal');
  const [wsDefinitions, setWsDefinitions] = useState<Record<string, any>>({});
  const [wsConfig, setWsConfig] = useState<any>({ reportarole_ids: [] });
  const [allRoles, setAllRoles] = useState<any[]>([]);
  const [isLoadingSettings, setIsLoadingSettings] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  // Delete confirmation state
  const [wsToDelete, setWsToDelete] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    const loadMetadata = async () => {
      try {
        const [usersData, rolesData] = await Promise.all([
          supabase.from('profiles').select('id, full_name, email, allowed_workspaces, is_admin').order('full_name'),
          supabase.from('roles').select('*').order('order')
        ]);
        if (usersData.data) setAllUsers(usersData.data);
        if (rolesData.data) setAllRoles(rolesData.data);
      } catch (err) {
        console.error('Error cargando metadatos:', err);
      }
    };
    loadMetadata();
  }, []);

  // Fetch workspace settings when config dialog opens
  useEffect(() => {
    if (isConfigOpen && configWorkspace) {
      const loadSettings = async () => {
        setIsLoadingSettings(true);
        try {
          const [defData, confData] = await Promise.all([
            supabase.from('configs').select('*').eq('workspace_id', configWorkspace.id).eq('type', 'field_definition'),
            supabase.from('configs').select('data').eq('id', DbKeys.settings(configWorkspace.id)).maybeSingle()
          ]);

          const defs: Record<string, any> = {};
          if (defData.data && defData.data.length > 0) {
            defData.data.forEach(d => {
              defs[d.name] = d.data;
            });
          } else {
            // Default initial values
            defs['Municipio'] = { label: 'Municipio', type: 'predefined', value: configWorkspace.municipio || '', section_id: 'default' };
            defs['Estado'] = { label: 'Estado', type: 'predefined', value: configWorkspace.estado || 'Anzoátegui', section_id: 'default' };
            defs['REDAN'] = { label: 'REDAN', type: 'predefined', value: 'Oriente', section_id: 'default' };
            defs['ZOEDAN'] = { label: 'ZOEDAN', type: 'predefined', value: 'Anzoátegui', section_id: 'default' };
          }
          setWsDefinitions(defs);

          if (confData.data && confData.data.data) {
            const rawData = confData.data.data;
            const reportarole_ids = rawData.reportarole_ids || rawData.reportaroleIds || [];
            const disabled_modules = rawData.disabled_modules || rawData.disabledModules || [];
            setWsConfig({ ...rawData, reportarole_ids, disabled_modules });
          } else {
            setWsConfig({ reportarole_ids: [], disabled_modules: [] });
          }
        } catch (err) {
          console.error('Error loading settings:', err);
        } finally {
          setIsLoadingSettings(false);
        }
      };
      loadSettings();
    } else {
      setActiveTab('personal');
    }
  }, [isConfigOpen, configWorkspace]);

  const handleSaveSettings = async () => {
    if (!configWorkspace) return;
    setIsSavingSettings(true);
    try {
      // 1. Save definitions
      const defPromises = Object.entries(wsDefinitions).map(([name, data]) =>
        supabase.from('configs').upsert({
          id: DbKeys.fieldDefinition(configWorkspace.id, name),
          workspace_id: configWorkspace.id,
          type: 'field_definition',
          name,
          data
        }, { onConflict: 'id' })
      );

      // 2. Save config
      const configPromise = supabase.from('configs').upsert({
        id: DbKeys.settings(configWorkspace.id),
        workspace_id: configWorkspace.id,
        type: 'settings',
        data: wsConfig
      }, { onConflict: 'id' });

      const results = await Promise.all([...defPromises, configPromise]);
      const failedResult = results.find((r) => r.error);
      if (failedResult?.error) throw failedResult.error;

      // 3. Sync with workspaces table for Name/Estado/Municipio
      const muni = wsDefinitions['Municipio']?.value;
      const estado = wsDefinitions['Estado']?.value;

      const { error: wsError } = await supabase.from('workspaces').update({
        name: configWorkspace.name, // In case it was edited in local state
        municipio: muni || configWorkspace.municipio,
        estado: estado || configWorkspace.estado
      }).eq('id', configWorkspace.id);
      if (wsError) throw wsError;

      toast.success('Configuración y tabla maestra actualizadas');
    } catch (err: any) {
      toast.error('Error al guardar: ' + err.message);
    } finally {
      setIsSavingSettings(false);
    }
  };

  useEffect(() => {
    setSelectedMunicipality('');
    setCustomId(selectedState ? selectedState + '-' : '');
  }, [selectedState]);

  useEffect(() => {
    if (selectedMunicipality) {
      const muniObj = municipalities.find(m => m.id === selectedMunicipality);
      const stateObj = states.find(s => s.id === selectedState);
      if (muniObj) {
        setCustomId(muniObj.id);
        if (!newWorkspaceName || newWorkspaceName === lastAutoName) {
          const autoName = stateObj ? `${muniObj.name}, ${stateObj.name}` : muniObj.name;
          setNewWorkspaceName(autoName);
          setLastAutoName(autoName);
        }
      }
    }
  }, [selectedMunicipality, selectedState, municipalities, states, lastAutoName, newWorkspaceName]);

  const handleCreate = async () => {
    if (!newWorkspaceName.trim() || !selectedMunicipality || !customId.trim()) {
      toast.error('Todos los campos son obligatorios');
      return;
    }

    const stateObj = states.find((s: any) => s.id === selectedState);
    const muniObj = municipalities.find((m: any) => m.id === selectedMunicipality);
    const stateName = stateObj?.name || selectedState;
    const muniName = muniObj?.name || selectedMunicipality;

    setIsCreating(true);
    const success = await createCloudWorkspace(
      newWorkspaceName.trim(),
      stateName,
      muniName,
      customId.toUpperCase().trim()
    );

    if (success) {
      setNewWorkspaceName('');
      setLastAutoName('');
      setCustomId('');
      setSelectedState('');
      setSelectedMunicipality('');
      setIsOpen(false);
    }
    setIsCreating(false);
  };

  const handleDelete = async () => {
    if (!wsToDelete) return;
    await deleteCloudWorkspace(wsToDelete.id, wsToDelete.name);
    setWsToDelete(null);
  };

  const toggleUserAccess = async (user: any, workspace_id: string) => {
    setIsUpdatingUser(user.id);
    const currentAllowed = user.allowed_workspaces || [];
    const isAdding = !currentAllowed.includes(workspace_id);
    const newAllowed = isAdding
      ? [...currentAllowed, workspace_id]
      : currentAllowed.filter((id: string) => id !== workspace_id);

    try {
      const { error } = await supabase
        .from('profiles')
        .update({ allowed_workspaces: newAllowed })
        .eq('id', user.id);
      if (error) throw error;
      toast.success(isAdding ? `Acceso concedido a ${user.full_name}` : `Acceso revocado a ${user.full_name}`);
      setAllUsers((prev: any[]) => prev.map((u: any) => u.id === user.id ? { ...u, allowed_workspaces: newAllowed } : u));
    } catch (err: any) {
      toast.error('Error al actualizar acceso: ' + err.message);
    } finally {
      setIsUpdatingUser(null);
    }
  };

  const usersByWorkspace = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const user of allUsers) {
      for (const wsId of user.allowed_workspaces || []) {
        const list = map.get(wsId);
        if (list) {
          list.push(user);
        } else {
          map.set(wsId, [user]);
        }
      }
    }
    return map;
  }, [allUsers]);

  const searchNorm = normalizeString(search);
  const filtered = workspaces.filter((ws: any) => {
    if (!searchNorm) return true;
    return (
      normalizeString(ws.name || '').includes(searchNorm) ||
      normalizeString(ws.id || '').includes(searchNorm)
    );
  });

  return (
    <div className="flex flex-col min-h-screen bg-background overflow-y-auto custom-scrollbar">
      <div className="p-4 sm:p-6 lg:p-8 w-full max-w-[1600px] mx-auto flex flex-col gap-6">
        <AppBarActionPortal>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild className="h-9 px-2.5 gap-1.5 rounded-lg">
              <Link to="/admin">
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Panel Admin</span>
              </Link>
            </Button>
            <Dialog open={isOpen} onOpenChange={(open) => {
              setIsOpen(open);
              if (!open) {
                setSelectedState('');
                setSelectedMunicipality('');
                setNewWorkspaceName('');
                setLastAutoName('');
                setCustomId('');
              }
            }}>
              <DialogTrigger asChild>
                <Button className="h-9 px-3.5 rounded-lg font-medium gap-2">
                  <Plus className="h-4 w-4" /> Nueva área
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[500px] rounded-xl border-border shadow-lg">
                <DialogHeader>
                  <DialogTitle className="text-lg font-medium">Crear área en la nube</DialogTitle>
                  <DialogDescription>
                    Define la ubicación y el identificador único para el área de trabajo
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-5 py-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-muted-foreground">
                        Estado
                      </Label>
                      <Select value={selectedState} onValueChange={setSelectedState}>
                        <SelectTrigger className="h-9 rounded-lg border-border/80">
                          <SelectValue placeholder="Seleccionar estado..." />
                        </SelectTrigger>
                        <SelectContent className="max-h-[280px] rounded-lg border-border z-[100]">
                          {states.map((s: any) => (
                            <SelectItem key={s.id} value={s.id} className="rounded-md">
                              {s.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-muted-foreground">
                        Municipio
                      </Label>
                      <Select
                        value={selectedMunicipality}
                        onValueChange={setSelectedMunicipality}
                        disabled={!selectedState}
                      >
                        <SelectTrigger className="h-9 rounded-lg border-border/80">
                          <SelectValue placeholder={selectedState ? 'Seleccionar municipio...' : 'Elige un estado primero'} />
                        </SelectTrigger>
                        <SelectContent className="max-h-[280px] rounded-lg border-border z-[100]">
                          {municipalities.map((m: any) => (
                            <SelectItem key={m.id} value={m.id} className="rounded-md">
                              {m.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-4 pt-3 border-t border-border/60">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-muted-foreground">
                        Nombre del área (visible)
                      </Label>
                      <Input
                        placeholder="Ej: Diego Bautista Urbaneja, Anzoátegui"
                        value={newWorkspaceName}
                        onChange={(e) => setNewWorkspaceName(e.target.value)}
                        className="h-9 rounded-lg border-border/80"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs font-medium text-muted-foreground">
                          ID del área (identificador)
                        </Label>
                        <span className="text-[11px] text-muted-foreground font-mono">Único en mayúsculas</span>
                      </div>
                      <Input
                        value={customId}
                        onChange={(e) => setCustomId(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                        placeholder="Ej: ANZ-URBANEJA"
                        className="h-9 rounded-lg bg-muted/40 font-mono font-medium text-primary border-border/80"
                      />
                    </div>
                  </div>
                </div>

                <DialogFooter>
                  <Button
                    variant="ghost"
                    className="rounded-lg font-medium"
                    onClick={() => setIsOpen(false)}
                  >
                    Cancelar
                  </Button>
                  <Button
                    onClick={handleCreate}
                    disabled={isCreating || !newWorkspaceName.trim() || !selectedMunicipality || !customId.trim()}
                    className="rounded-lg font-medium"
                  >
                    {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Crear área de trabajo'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </AppBarActionPortal>

        {/* BUSCADOR Y CONTROLES */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nombre o ID..."
              className="pl-10 h-9 rounded-lg bg-background border-border/80"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Badge variant="outline" className="h-8 px-3 rounded-lg border-border/80 bg-muted/20 font-medium text-xs text-muted-foreground font-mono tabular-nums w-fit">
            {filtered.length} áreas de trabajo
          </Badge>
        </div>

        {/* GRILLA DE ÁREAS */}
        {fetchLoading ? (
          <div className="empty-state-container py-20">
            <div className="empty-state-icon-box">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
            <div className="empty-state-title">Sincronizando con la nube...</div>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((ws: any) => {
              const wsUsers = usersByWorkspace.get(ws.id) || [];
              return (
                <Card key={ws.id} className="group border-border/80 hover:border-border bg-card transition-colors duration-150 rounded-xl shadow-none">
                  <CardHeader className="p-4 pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-9 w-9 rounded-lg bg-muted/60 flex items-center justify-center text-muted-foreground group-hover:text-primary transition-colors shrink-0">
                          <Database className="h-4 w-4" />
                        </div>
                        <CardTitle className="text-base font-medium tracking-tight truncate">{ws.name}</CardTitle>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted"
                          aria-label={`Configurar ${ws.name}`}
                          title="Configurar área"
                          onClick={() => {
                            setConfigWorkspace(ws);
                            setIsConfigOpen(true);
                          }}
                        >
                          <Settings className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          aria-label={`Eliminar ${ws.name}`}
                          title="Eliminar área"
                          onClick={() => setWsToDelete({ id: ws.id, name: ws.name })}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="px-4 pb-4 space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-[11px] font-medium text-muted-foreground">ID área</p>
                        <p className="font-mono text-xs font-medium text-primary truncate">{ws.id}</p>
                      </div>
                      <div className="text-right space-y-0.5 min-w-0">
                        <p className="text-[11px] font-medium text-muted-foreground">Ubicación</p>
                        <p className="text-xs font-medium truncate">{ws.estado} · {ws.municipio}</p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-border/60 flex items-center justify-between">
                      <div className="flex -space-x-1.5">
                        {wsUsers.slice(0, 4).map((u: any) => (
                          <div key={u.id} className="h-6 w-6 rounded-full border-2 border-card bg-muted flex items-center justify-center text-[11px] font-medium text-muted-foreground">
                            {u.full_name?.charAt(0) || '?'}
                          </div>
                        ))}
                        {wsUsers.length > 4 && (
                          <div className="h-6 w-6 rounded-full border-2 border-card bg-primary/10 text-primary flex items-center justify-center text-[10px] font-mono font-medium tabular-nums">
                            +{wsUsers.length - 4}
                          </div>
                        )}
                      </div>
                      <Badge variant="secondary" className="h-5 px-2 text-[11px] font-mono font-medium tabular-nums bg-muted/60 text-muted-foreground border-none rounded-md">
                        {wsUsers.length} personal
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              );
            })}

            {filtered.length === 0 && (
              <div className="col-span-full empty-state-container py-16 border rounded-xl border-border/60 bg-muted/20">
                <div className="empty-state-icon-box">
                  <Layers className="h-6 w-6 text-muted-foreground" />
                </div>
                <h3 className="empty-state-title">No se encontraron áreas de trabajo</h3>
                <p className="empty-state-desc">Prueba ajustando tu búsqueda o crea una nueva área</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* DIÁLOGO DE CONFIGURACIÓN DE ÁREA VIRTUAL (PATRÓN APP) */}
      <Dialog open={isConfigOpen} onOpenChange={setIsConfigOpen}>
        <DialogContent className="sm:max-w-[560px] rounded-xl border-border shadow-lg">
          <DialogHeader>
            <DialogTitle className="text-lg font-medium tracking-tight">Configurar área de trabajo</DialogTitle>
            <DialogDescription className="text-sm">Gestión de accesos y personal autorizado</DialogDescription>
          </DialogHeader>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-2 rounded-lg h-9 p-1 bg-muted/50 border border-border/60">
              <TabsTrigger value="personal" className="rounded-md font-medium text-xs">
                Personal autorizado
              </TabsTrigger>
              <TabsTrigger value="ajustes" className="rounded-md font-medium text-xs">
                Ajustes generales
              </TabsTrigger>
            </TabsList>

            <div className="py-5 min-h-[400px]">
              <TabsContent value="personal" className="space-y-4 mt-0">
                {/* Listado de Usuarios */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-xs font-medium text-muted-foreground">
                      Gestionar accesos
                    </h3>
                    <Badge variant="outline" className="text-[11px] font-mono font-medium tabular-nums">
                      {(configWorkspace ? usersByWorkspace.get(configWorkspace.id) || [] : []).length} autorizados
                    </Badge>
                  </div>

                  <div className="grid gap-2 max-h-[40vh] overflow-y-auto pr-2 custom-scrollbar">
                    {allUsers.map((user: any) => {
                      const hasAccess = user.allowed_workspaces?.includes(configWorkspace?.id);
                      const isLoading = isUpdatingUser === user.id;

                      return (
                        <div
                          key={user.id}
                          className={cn(
                            'flex items-center justify-between p-3 rounded-lg border transition-colors',
                            hasAccess
                              ? 'bg-primary/5 border-primary/25'
                              : 'bg-background border-border/70'
                          )}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className={cn(
                              'h-8 w-8 rounded-lg flex items-center justify-center transition-colors border shrink-0',
                              hasAccess ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted text-muted-foreground border-border/60'
                            )}>
                              {user.is_admin ? <ShieldCheck className="h-4 w-4" /> : <User className="h-4 w-4" />}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium leading-none truncate">{user.full_name}</p>
                              <p className="text-xs text-muted-foreground mt-1 truncate">{user.email}</p>
                            </div>
                          </div>

                          <Button
                            size="sm"
                            variant={hasAccess ? 'destructive' : 'secondary'}
                            className="h-8 w-8 rounded-lg p-0 shrink-0"
                            disabled={isLoading || user.is_admin}
                            aria-label={hasAccess ? `Revocar acceso a ${user.full_name}` : `Conceder acceso a ${user.full_name}`}
                            onClick={() => toggleUserAccess(user, configWorkspace.id)}
                          >
                            {isLoading ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : hasAccess ? (
                              <UserMinus className="h-4 w-4" />
                            ) : (
                              <UserPlus className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="ajustes" className="space-y-0 mt-0">
                {isLoadingSettings ? (
                  <div className="flex flex-col items-center justify-center py-20 gap-3">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    <p className="text-xs font-medium text-muted-foreground">Cargando ajustes...</p>
                  </div>
                ) : (
                  <ScrollArea className="h-[50vh]" type="always">
                    <div className="p-1 space-y-6 pb-8">
                      {/* Valores Institucionales */}
                      <div className="space-y-3">
                        <div>
                          <h3 className="text-base font-medium tracking-tight">Valores institucionales</h3>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Define los valores que se utilizarán automáticamente en los reportes de esta área
                          </p>
                        </div>

                        <AjustesGeneralesForm
                          values={Object.fromEntries(Object.entries(wsDefinitions).map(([k, v]) => [k, v.value]))}
                          onChange={(key, val) => setWsDefinitions(prev => ({
                            ...prev,
                            [key]: { ...(prev[key] || { label: key, type: 'predefined', section_id: 'default' }), value: val }
                          }))}
                          definitions={wsDefinitions}
                          fieldKeys={['Municipio', 'Estado', 'REDAN', 'ZOEDAN']}
                          columns={2}
                        />

                        <div className="flex items-center justify-between gap-3 rounded-lg border border-border/70 p-3 bg-muted/15">
                          <div className="space-y-0.5">
                            <Label className="text-xs font-medium">Duración fija de guardia</Label>
                            <p className="text-[11px] text-muted-foreground">
                              Turnos operativos estándar de esta área
                            </p>
                          </div>
                          <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg border border-border/70 bg-background w-[160px] shrink-0">
                            {([24, 48] as const).map((hours) => {
                              const current = wsConfig.guard_shift_duration === 48 ? 48 : 24;
                              const isActive = current === hours;
                              return (
                                <Button
                                  key={hours}
                                  type="button"
                                  variant={isActive ? 'default' : 'ghost'}
                                  size="sm"
                                  onClick={() => setWsConfig((prev: any) => ({ ...prev, guard_shift_duration: hours }))}
                                  className="h-7 text-xs font-mono tabular-nums rounded-md"
                                >
                                  {hours}h
                                </Button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <Separator />

                      {/* Personal que Reporta */}
                      <div className="space-y-4">
                        <div className="space-y-0.5">
                          <h4 className="text-sm font-medium">Personal que reporta</h4>
                          <p className="text-xs text-muted-foreground">
                            Gestiona los cargos usados para rellenar la etiqueta [Reporta] en esta área
                          </p>
                        </div>

                        <div className="space-y-4">
                          <div className="space-y-1.5 max-w-sm">
                            <Label className="text-xs font-medium text-muted-foreground">
                              Añadir cargo
                            </Label>
                            <Select onValueChange={(roleName) => {
                              if (roleName && !wsConfig.reportarole_ids?.includes(roleName)) {
                                setWsConfig((prev: any) => ({
                                  ...prev,
                                  reportarole_ids: [...(prev.reportarole_ids || []), roleName]
                                }));
                              }
                            }}>
                              <SelectTrigger className="h-9 rounded-lg">
                                <SelectValue placeholder="Selecciona un cargo..." />
                              </SelectTrigger>
                              <SelectContent className="max-h-[300px] z-[200]">
                                {allRoles.filter(r => !wsConfig.reportarole_ids?.includes(r.name)).map(role => (
                                  <SelectItem key={role.id} value={role.name}>{role.name}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="space-y-1.5">
                            <Label className="text-xs font-medium text-muted-foreground">
                              Cargos seleccionados (prioridad)
                            </Label>
                            <div className="space-y-2 rounded-xl border border-border/70 p-3 bg-muted/10 min-h-[100px]">
                              {wsConfig.reportarole_ids && wsConfig.reportarole_ids.length > 0 ? (
                                wsConfig.reportarole_ids.map((roleName: string, index: number) => (
                                  <div key={roleName} className="flex items-center justify-between p-2 rounded-lg bg-background border border-border/70">
                                    <div className="flex items-center gap-3">
                                      <span className="flex h-5 w-5 items-center justify-center rounded-md bg-primary/10 text-[11px] font-mono font-medium tabular-nums text-primary">
                                        {index + 1}
                                      </span>
                                      <span className="text-xs font-medium">{roleName}</span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        disabled={index === 0}
                                        onClick={() => {
                                          const newRoles = [...wsConfig.reportarole_ids];
                                          [newRoles[index], newRoles[index - 1]] = [newRoles[index - 1], newRoles[index]];
                                          setWsConfig((prev: any) => ({ ...prev, reportarole_ids: newRoles }));
                                        }}
                                        aria-label="Subir prioridad"
                                      >
                                        <ChevronUp className="h-4 w-4" />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        disabled={index === wsConfig.reportarole_ids.length - 1}
                                        onClick={() => {
                                          const newRoles = [...wsConfig.reportarole_ids];
                                          [newRoles[index], newRoles[index + 1]] = [newRoles[index + 1], newRoles[index]];
                                          setWsConfig((prev: any) => ({ ...prev, reportarole_ids: newRoles }));
                                        }}
                                        aria-label="Bajar prioridad"
                                      >
                                        <ChevronDown className="h-4 w-4" />
                                      </Button>
                                      <Separator orientation="vertical" className="h-4 mx-1" />
                                      <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        className="text-destructive hover:bg-destructive/10"
                                        onClick={() => {
                                          setWsConfig((prev: any) => ({
                                            ...prev,
                                            reportarole_ids: prev.reportarole_ids.filter((r: string) => r !== roleName)
                                          }));
                                        }}
                                        aria-label="Eliminar cargo"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    </div>
                                  </div>
                                ))
                              ) : (
                                <div className="empty-state-container py-6">
                                  <div className="empty-state-title">No hay cargos seleccionados</div>
                                  <div className="empty-state-description">Añade cargos desde la lista desplegable superior</div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      <Separator />

                      {/* Configuración de Módulos */}
                      <div className="space-y-4">
                        <div className="space-y-0.5">
                          <h4 className="text-sm font-medium">Configuración de módulos</h4>
                          <p className="text-xs text-muted-foreground">
                            Elige qué módulos estarán visibles para los usuarios generales en esta área
                          </p>
                        </div>

                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-muted-foreground">
                            Módulos para usuarios generales
                          </Label>
                          <div className="rounded-xl border border-border/80 overflow-hidden divide-y divide-border/60 bg-background">
                            {MODULE_DEFS.map(({ id, label, description, icon: Icon }) => {
                              const disabled_modules = wsConfig.disabled_modules || [];
                              const enabled = !disabled_modules.includes(id);
                              const locked = id === 'novedades';

                              const toggleModule = () => {
                                const next = disabled_modules.includes(id)
                                  ? disabled_modules.filter((m: string) => m !== id)
                                  : [...disabled_modules, id];
                                setWsConfig((prev: any) => ({ ...prev, disabled_modules: next }));
                              };

                              return (
                                <div
                                  key={id}
                                  className={cn(
                                    'flex items-center justify-between px-4 py-3 transition-colors',
                                    enabled ? 'bg-card hover:bg-muted/20' : 'bg-muted/10'
                                  )}
                                >
                                  <div className="flex items-center gap-3">
                                    <div className={cn(
                                      'h-8 w-8 rounded-lg bg-muted/60 text-muted-foreground flex items-center justify-center shrink-0 transition-opacity',
                                      !enabled && 'opacity-40'
                                    )}>
                                      <Icon className="h-4 w-4" />
                                    </div>
                                    <div className={cn('transition-opacity', !enabled && 'opacity-40')}>
                                      <p className="text-xs font-medium leading-tight">{label}</p>
                                      <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">{description}</p>
                                    </div>
                                    {locked && (
                                      <span className="text-[11px] font-medium bg-muted border border-border/60 px-1.5 py-0.5 rounded-md text-muted-foreground ml-1">
                                        Requerido
                                      </span>
                                    )}
                                  </div>
                                  <Switch
                                    checked={enabled}
                                    onCheckedChange={toggleModule}
                                    disabled={locked}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  </ScrollArea>
                )}
              </TabsContent>
            </div>
          </Tabs>

          <DialogFooter className="border-t pt-4 mt-2">
            <Button
              variant="outline"
              className="font-medium rounded-lg"
              onClick={() => setIsConfigOpen(false)}
            >
              Cerrar
            </Button>
            {activeTab === 'ajustes' && (
              <Button
                className="font-medium rounded-lg gap-2"
                onClick={handleSaveSettings}
                disabled={isSavingSettings || isLoadingSettings}
              >
                {isSavingSettings ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Guardar ajustes
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIÁLOGO DE ELIMINACIÓN */}
      <AlertDialog open={!!wsToDelete} onOpenChange={(open) => !open && setWsToDelete(null)}>
        <AlertDialogContent className="rounded-xl border-border shadow-lg">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-medium flex items-center gap-3 text-destructive">
              <div className="h-9 w-9 rounded-lg bg-destructive/10 flex items-center justify-center shrink-0">
                <Trash2 className="h-4 w-4" />
              </div>
              ¿Eliminar área de trabajo?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm pt-1">
              Estás a punto de eliminar <span className="font-medium text-foreground">"{wsToDelete?.name}"</span>.
              Esta acción es irreversible y eliminará toda la configuración asociada en la nube.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 gap-2">
            <AlertDialogCancel className="rounded-lg font-medium border-border">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="rounded-lg font-medium bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Confirmar eliminación
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}



