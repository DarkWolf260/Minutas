import { useState } from 'react';
import { useAdminUsers, AdminUser } from '@/hooks/admin';
import {
  Search,
  Trash2,
  CheckCircle2,
  ShieldAlert,
  Filter,
  ChevronLeft,
  MoreVertical,
  RefreshCw,
  User,
  Mail,
  Fingerprint,
  Clock,
  ExternalLink,
  Shield,
  Loader2,
  Edit2,
  Building2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { AppBarActionPortal } from '@/components/layout/app-bar-action-portal';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/custom/confirm-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { cn, normalizeString } from '@/lib/utils';

type DeleteConfirmState =
  | { mode: 'single'; user: AdminUser }
  | { mode: 'bulk'; ids: string[] }
  | null;

export default function AdminUsersPage() {
  const { users, loading, toggleAdmin, toggleApproval, deleteUser, deleteUsers, refresh } = useAdminUsers();

  // States
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<DeleteConfirmState>(null);

  // Edit Name states
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editingUserName, setEditingUserName] = useState('');
  const [isSavingName, setIsSavingName] = useState(false);

  const handleSaveName = async () => {
    if (!editingUserId) return;
    const trimmed = editingUserName.trim();
    if (!trimmed) {
      toast.error('El nombre no puede estar vacío');
      return;
    }

    setIsSavingName(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ full_name: trimmed })
        .eq('id', editingUserId);

      if (error) throw error;

      toast.success('Nombre de usuario actualizado');
      setIsEditOpen(false);
      setEditingUserId(null);
      setEditingUserName('');
      refresh();
    } catch (err: any) {
      console.error(err);
      toast.error('Error al actualizar el nombre del usuario');
    } finally {
      setIsSavingName(false);
    }
  };

  // Filters
  const [filterStatus, setFilterStatus] = useState<string>('all'); // all, approved, pending
  const [filterRole, setFilterRole] = useState<string>('all'); // all, admin, standard

  // Filtering logic
  const searchNorm = normalizeString(search);
  const filteredUsers = users.filter(u => {
    const matchesSearch = !searchNorm ? true : (
      normalizeString(u.full_name || '').includes(searchNorm) ||
      normalizeString(u.email || '').includes(searchNorm) ||
      normalizeString(u.cedula_number || '').includes(searchNorm)
    );

    const matchesStatus =
      filterStatus === 'all' ? true :
      filterStatus === 'approved' ? u.is_approved : !u.is_approved;

    const matchesRole =
      filterRole === 'all' ? true :
      filterRole === 'admin' ? u.is_admin : !u.is_admin;

    return matchesSearch && matchesStatus && matchesRole;
  });

  // Bulk Actions
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedUserIds(filteredUsers.map(u => u.id));
    } else {
      setSelectedUserIds([]);
    }
  };

  const handleSelectUser = (userId: string, checked: boolean) => {
    if (checked) {
      setSelectedUserIds(prev => [...prev, userId]);
    } else {
      setSelectedUserIds(prev => prev.filter(id => id !== userId));
    }
  };

  const handleBulkApprove = async () => {
    if (selectedUserIds.length === 0) return;
    setBulkLoading(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ is_approved: true })
        .in('id', selectedUserIds);

      if (error) throw error;
      toast.success(`Se aprobaron ${selectedUserIds.length} cuentas`);
      setSelectedUserIds([]);
      refresh();
    } catch (err: any) {
      console.error(err);
      toast.error('Error al aprobar las cuentas seleccionadas');
    } finally {
      setBulkLoading(false);
    }
  };

  const handleBulkDisapprove = async () => {
    if (selectedUserIds.length === 0) return;
    setBulkLoading(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ is_approved: false })
        .in('id', selectedUserIds);

      if (error) throw error;
      toast.success(`Se revocó la aprobación de ${selectedUserIds.length} cuentas`);
      setSelectedUserIds([]);
      refresh();
    } catch (err: any) {
      console.error(err);
      toast.error('Error al revocar las cuentas seleccionadas');
    } finally {
      setBulkLoading(false);
    }
  };

  const executeConfirmedDelete = async () => {
    if (!deleteConfirm) return;
    const target = deleteConfirm;
    setDeleteConfirm(null);

    if (target.mode === 'single') {
      await deleteUser(target.user.id);
      setSelectedUserIds(prev => prev.filter(id => id !== target.user.id));
      if (selectedUser?.id === target.user.id) {
        setSelectedUser(null);
      }
      return;
    }

    setBulkLoading(true);
    try {
      await deleteUsers(target.ids);
      toast.success(`Se eliminaron ${target.ids.length} cuentas de usuario`);
      setSelectedUserIds([]);
      refresh();
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || 'Error al eliminar las cuentas seleccionadas');
    } finally {
      setBulkLoading(false);
    }
  };

  const isAllSelected = filteredUsers.length > 0 && selectedUserIds.length === filteredUsers.length;

  return (
    <div className="flex flex-col min-h-screen bg-background overflow-y-auto custom-scrollbar">
      <div className="p-4 sm:p-6 lg:p-8 w-full max-w-[1600px] mx-auto flex flex-col gap-6 pb-32">
        <AppBarActionPortal>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild className="h-9 px-2.5 gap-1.5 rounded-lg">
              <Link to="/admin">
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Panel Admin</span>
              </Link>
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-9 w-9 rounded-lg shrink-0 border-border/80 hover:bg-muted"
              onClick={() => refresh()}
              disabled={loading}
              aria-label="Actualizar lista de usuarios"
              title="Actualizar lista de usuarios"
            >
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            </Button>
          </div>
        </AppBarActionPortal>

        {/* BARRA DE BÚSQUEDA Y ESTADO */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shrink-0">
          <Badge variant="outline" className="h-8 px-3 rounded-lg border-border/80 bg-muted/20 font-mono font-medium tabular-nums text-xs text-muted-foreground w-fit">
            {filteredUsers.length} usuarios
          </Badge>

          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nombre o cédula..."
              className="pl-10 h-9 rounded-lg bg-background border-border/80 text-sm"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Filters Bar */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Filter className="h-3.5 w-3.5" />
            <span>Filtros</span>
          </div>

          <Select
            value={filterStatus}
            onValueChange={(value) => {
              setFilterStatus(value);
              setSelectedUserIds([]);
            }}
          >
            <SelectTrigger className="h-9 w-[200px] rounded-lg border-border/80 bg-background text-xs font-medium">
              <SelectValue placeholder="Estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los estados</SelectItem>
              <SelectItem value="approved">Aprobados</SelectItem>
              <SelectItem value="pending">Pendientes de aprobación</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={filterRole}
            onValueChange={(value) => {
              setFilterRole(value);
              setSelectedUserIds([]);
            }}
          >
            <SelectTrigger className="h-9 w-[180px] rounded-lg border-border/80 bg-background text-xs font-medium">
              <SelectValue placeholder="Rol" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los roles</SelectItem>
              <SelectItem value="admin">Administradores</SelectItem>
              <SelectItem value="standard">Personal estándar</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Content Table */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            <p className="text-xs font-medium text-muted-foreground">Cargando personal...</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="empty-state-container py-16 border rounded-xl border-border/60 bg-muted/20">
            <div className="empty-state-icon-box">
              <User className="h-6 w-6 text-muted-foreground" />
            </div>
            <h3 className="empty-state-title">Sin resultados</h3>
            <p className="empty-state-desc">Prueba cambiando tu búsqueda o filtros</p>
          </div>
        ) : (
          <div className="rounded-xl border border-border/80 bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-border/80 bg-muted/30 text-xs font-medium text-muted-foreground select-none">
                    <th className="px-5 py-3.5 w-12 text-center">
                      <Checkbox
                        checked={isAllSelected}
                        onCheckedChange={handleSelectAll}
                        aria-label="Seleccionar todos los usuarios"
                      />
                    </th>
                    <th className="px-5 py-3.5">Usuario</th>
                    <th className="px-5 py-3.5">Cédula</th>
                    <th className="px-5 py-3.5">Áreas asignadas</th>
                    <th className="px-5 py-3.5 text-center">Estado</th>
                    <th className="px-5 py-3.5 text-center">Admin</th>
                    <th className="px-5 py-3.5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filteredUsers.map((user) => (
                    <tr key={user.id} className={cn(
                      'hover:bg-muted/20 transition-colors group',
                      selectedUserIds.includes(user.id) && 'bg-primary/5 hover:bg-primary/5'
                    )}>
                      <td className="px-5 py-3.5 text-center">
                        <Checkbox
                          checked={selectedUserIds.includes(user.id)}
                          onCheckedChange={(checked) => handleSelectUser(user.id, !!checked)}
                          aria-label={`Seleccionar usuario ${user.full_name}`}
                        />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-col">
                          <span className="font-medium text-foreground">{user.full_name || 'Sin nombre'}</span>
                          <span className="text-xs text-muted-foreground">{user.email || 'Sin correo'}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant="outline" className="font-mono tabular-nums text-[11px] bg-muted/40 rounded-md border-border/70 px-2">
                          {user.cedula_type}-{user.cedula_number}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap gap-1 max-w-[220px]">
                          {(user.allowed_workspaces || []).filter((ws) => ws && ws !== 'minutasdb').length > 0 ? (
                            (user.allowed_workspaces || [])
                              .filter((ws) => ws && ws !== 'minutasdb')
                              .map((ws) => (
                                <Badge key={ws} variant="secondary" className="text-[11px] font-mono rounded-md px-1.5 py-0.5">
                                  {ws}
                                </Badge>
                              ))
                          ) : (
                            <span className="text-xs text-muted-foreground">Sin área</span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-center">
                          <button
                            onClick={() => toggleApproval(user.id)}
                            className="flex items-center gap-2"
                          >
                            {user.is_approved ? (
                              <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 hover:bg-emerald-500/15 transition-colors rounded-md flex items-center gap-1.5 px-2 font-medium">
                                <CheckCircle2 className="h-3 w-3" />
                                Aprobado
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-amber-600 border-amber-500/30 bg-amber-500/5 hover:bg-amber-500/10 transition-colors rounded-md flex items-center gap-1.5 px-2 font-medium">
                                <ShieldAlert className="h-3 w-3" />
                                Pendiente
                              </Badge>
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-center">
                          <Switch
                            checked={user.is_admin}
                            onCheckedChange={() => toggleAdmin(user.id)}
                            className="data-[state=checked]:bg-primary"
                          />
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="rounded-lg h-8 w-8" aria-label={`Opciones de ${user.full_name || 'usuario'}`}>
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="rounded-lg w-48 border-border">
                            <DropdownMenuLabel className="text-xs font-medium text-muted-foreground px-2.5 py-1.5">
                              Opciones de usuario
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="cursor-pointer py-2"
                              onClick={() => setSelectedUser(user)}
                            >
                              <ExternalLink className="mr-2 h-4 w-4" />
                              Ver detalles
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="cursor-pointer py-2"
                              onClick={() => {
                                setEditingUserId(user.id);
                                setEditingUserName(user.full_name || '');
                                setIsEditOpen(true);
                              }}
                            >
                              <Edit2 className="mr-2 h-4 w-4" />
                              Editar nombre
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="cursor-pointer py-2 text-destructive focus:text-destructive focus:bg-destructive/10"
                              onClick={() => setDeleteConfirm({ mode: 'single', user })}
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Eliminar usuario
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Floating Bulk Action Bar */}
      {selectedUserIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-primary border border-primary/20 text-primary-foreground px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-5 animate-in fade-in duration-150">
          <div className="flex flex-col">
            <span className="text-[11px] opacity-80">Acciones en lote</span>
            <span className="text-sm font-mono font-medium tabular-nums whitespace-nowrap">{selectedUserIds.length} seleccionados</span>
          </div>

          <div className="flex gap-2 items-center">
            {bulkLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-primary-foreground" />
            ) : (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  className="h-8 rounded-lg font-medium bg-background text-foreground hover:bg-background/90"
                  onClick={handleBulkApprove}
                >
                  Aprobar
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="h-8 rounded-lg font-medium bg-background text-foreground hover:bg-background/90"
                  onClick={handleBulkDisapprove}
                >
                  Revocar
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  className="h-8 rounded-lg font-medium"
                  onClick={() => setDeleteConfirm({ mode: 'bulk', ids: selectedUserIds })}
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                  Eliminar
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 rounded-lg text-primary-foreground hover:bg-primary-foreground/10"
                  onClick={() => setSelectedUserIds([])}
                >
                  Cancelar
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {/* User Details Modal */}
      <Dialog open={!!selectedUser} onOpenChange={(open) => !open && setSelectedUser(null)}>
        <DialogContent className="sm:max-w-md rounded-xl border-border shadow-lg">
          <DialogHeader>
            <DialogTitle className="text-lg font-medium tracking-tight flex items-center gap-2">
              <User className="h-4 w-4 text-primary" />
              Detalles del usuario
            </DialogTitle>
            <DialogDescription>
              Información completa del perfil registrado
            </DialogDescription>
          </DialogHeader>

          {selectedUser && (
            <div className="space-y-5 py-3">
              {/* Header Info */}
              <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-muted/30 border border-border/60">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary border border-primary/20 shrink-0">
                  <User className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-medium text-foreground text-base leading-tight truncate">
                    {selectedUser.full_name || 'Sin nombre'}
                  </h3>
                  <Badge variant={selectedUser.is_admin ? 'default' : 'secondary'} className="mt-1 text-[11px] font-medium">
                    {selectedUser.is_admin ? 'Administrador' : 'Usuario estándar'}
                  </Badge>
                </div>
              </div>

              {/* Grid Data */}
              <div className="grid gap-3.5">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 h-8 w-8 rounded-lg bg-muted/60 flex items-center justify-center text-muted-foreground shrink-0">
                    <Mail className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted-foreground">Correo electrónico</p>
                    <p className="text-sm truncate">{selectedUser.email || 'No disponible'}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="mt-0.5 h-8 w-8 rounded-lg bg-muted/60 flex items-center justify-center text-muted-foreground shrink-0">
                    <Fingerprint className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Documento de identidad</p>
                    <p className="text-sm font-mono tabular-nums">{selectedUser.cedula_type}-{selectedUser.cedula_number || 'N/A'}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="mt-0.5 h-8 w-8 rounded-lg bg-muted/60 flex items-center justify-center text-muted-foreground shrink-0">
                    <Clock className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Fecha de registro</p>
                    <p className="text-sm">
                      {new Date(selectedUser.created_at).toLocaleDateString('es-VE', {
                        day: '2-digit',
                        month: 'long',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="mt-0.5 h-8 w-8 rounded-lg bg-muted/60 flex items-center justify-center text-muted-foreground shrink-0">
                    <Shield className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Estado de cuenta</p>
                    <div className="mt-1">
                      {selectedUser.is_approved ? (
                        <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 rounded-md font-medium">
                          Cuenta verificada
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-amber-600 border-amber-500/30 bg-amber-500/5 rounded-md font-medium">
                          Pendiente de aprobación
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="mt-0.5 h-8 w-8 rounded-lg bg-muted/60 flex items-center justify-center text-muted-foreground shrink-0">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Áreas de trabajo asignadas</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {(selectedUser.allowed_workspaces || []).filter((ws) => ws && ws !== 'minutasdb').length > 0 ? (
                        (selectedUser.allowed_workspaces || [])
                          .filter((ws) => ws && ws !== 'minutasdb')
                          .map((ws) => (
                            <Badge key={ws} variant="secondary" className="font-mono text-xs rounded-md">
                              {ws}
                            </Badge>
                          ))
                      ) : (
                        <span className="text-xs text-muted-foreground">Sin área asignada (gestionar en Workspaces)</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-border/60 flex justify-end">
                <Button
                  variant="secondary"
                  className="rounded-lg font-medium"
                  onClick={() => setSelectedUser(null)}
                >
                  Cerrar
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Name Dialog */}
      <Dialog open={isEditOpen} onOpenChange={(open) => !open && setIsEditOpen(false)}>
        <DialogContent className="sm:max-w-md rounded-xl border-border shadow-lg">
          <DialogHeader>
            <DialogTitle className="text-lg font-medium tracking-tight flex items-center gap-2">
              <User className="h-4 w-4 text-primary" />
              Editar nombre de usuario
            </DialogTitle>
            <DialogDescription>
              Modifica el nombre completo del perfil seleccionado
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                Nombre completo
              </Label>
              <Input
                value={editingUserName}
                onChange={(e) => setEditingUserName(e.target.value)}
                placeholder="Ej. Juan Pérez"
                className="h-9 rounded-lg bg-background border-border/80"
                onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="ghost"
              className="rounded-lg font-medium"
              onClick={() => setIsEditOpen(false)}
              disabled={isSavingName}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSaveName}
              disabled={isSavingName || !editingUserName.trim()}
              className="font-medium rounded-lg"
            >
              {isSavingName ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : 'Guardar cambios'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteConfirm}
        onOpenChange={(open) => !open && setDeleteConfirm(null)}
        onConfirm={executeConfirmedDelete}
        title={
          deleteConfirm?.mode === 'bulk'
            ? `¿Eliminar ${deleteConfirm.ids.length} cuentas de usuario?`
            : '¿Eliminar cuenta de usuario?'
        }
        message={
          deleteConfirm?.mode === 'bulk'
            ? `Se eliminarán permanentemente ${deleteConfirm.ids.length} cuentas seleccionadas. Esta acción no se puede deshacer.`
            : `Se eliminará permanentemente la cuenta de "${deleteConfirm?.user.full_name || deleteConfirm?.user.email || 'este usuario'}". Esta acción no se puede deshacer.`
        }
        confirmText="Eliminar permanentemente"
        variant="destructive"
      />
    </div>
  );
}
