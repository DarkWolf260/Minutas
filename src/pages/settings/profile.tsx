import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useProfile } from '@/hooks/configuracion';
import { Save, User } from 'lucide-react';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import { getInitials } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { AppBarActionPortal } from '@/components/layout/app-bar-action-portal';

export default function ProfilePage() {
  const { profile, saveProfile, isLoaded } = useProfile();
  const [form_data, setform_data] = useState({
    name: '',
    cedula: '',
    rank: '',
    department: '',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [profile.avatarUrl]);

  useEffect(() => {
    if (isLoaded) {
      setform_data({
        name: profile.name || '',
        cedula: profile.cedula || '',
        rank: profile.rank || '',
        department: profile.department || '',
      });
    }
  }, [profile, isLoaded]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setform_data((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await saveProfile(form_data);
      toast('Perfil guardado', {
        description: 'Tu información local ha sido actualizada exitosamente.',
      });
    } catch (error) {
      toast.error('Error al guardar', {
        description: 'Ocurrió un error al intentar guardar tu perfil.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (!isLoaded) {
    return (
      <div className="h-full w-full flex flex-col min-h-0 overflow-hidden bg-background">
        <AppBarActionPortal>
          <Skeleton className="h-9 w-28 rounded-xl" />
        </AppBarActionPortal>
        <div className="max-w-4xl mx-auto w-full p-4 sm:px-6 lg:px-8 py-6 space-y-6">
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  // Generate initials for the avatar placeholder
  const initials = getInitials(form_data.name || 'U');

  return (
    <div className="h-full w-full flex flex-col min-h-0 overflow-hidden bg-background">
      <AppBarActionPortal>
        <Button
          form="profile-form"
          type="submit"
          disabled={isSaving}
          size="sm"
          className="gap-2 shrink-0 font-medium h-9 rounded-lg"
        >
          <Save className="h-4 w-4" />
          <span className="hidden sm:inline">{isSaving ? 'Guardando...' : 'Guardar perfil'}</span>
          <span className="sm:hidden">{isSaving ? '...' : 'Guardar'}</span>
        </Button>
      </AppBarActionPortal>

      {/* Main Content Area */}
      <ScrollArea className="flex-1 min-h-0" type="always">
        <div className="max-w-4xl mx-auto w-full p-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-32">
          <Card className="shadow-none border-border/80 rounded-xl overflow-hidden">
            <CardHeader className="pb-4 border-b border-border/60">
              <div className="flex items-center gap-4">
                <div className="h-14 w-14 rounded-xl bg-primary/10 flex items-center justify-center text-xl font-medium text-primary overflow-hidden border border-primary/20 shrink-0">
                  {profile.avatarUrl && !avatarError ? (
                    <img
                      src={profile.avatarUrl}
                      alt="Avatar"
                      className="h-full w-full object-cover"
                      onError={() => setAvatarError(true)}
                    />
                  ) : (
                    initials
                  )}
                </div>
                <div className="min-w-0">
                  <CardTitle className="text-base font-medium truncate">
                    {form_data.name || 'Perfil local'}
                  </CardTitle>
                  <CardDescription className="text-xs mt-0.5">
                    Información del operador utilizada en tus reportes locales
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-5 sm:p-6">
              <form id="profile-form" onSubmit={handleSave} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                  <div className="space-y-1.5">
                    <Label htmlFor="name" className="text-xs font-medium text-muted-foreground">
                      Nombre y apellidos
                    </Label>
                    <div className="relative">
                      <div className="absolute left-3 top-2.5 text-muted-foreground pointer-events-none">
                        <User className="h-4 w-4" />
                      </div>
                      <Input
                        id="name"
                        name="name"
                        placeholder="Ej. Juan Pérez"
                        value={form_data.name}
                        onChange={handleChange}
                        className="pl-9 h-9 rounded-lg bg-background"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="cedula" className="text-xs font-medium text-muted-foreground">
                      Cédula de identidad
                    </Label>
                    <Input
                      id="cedula"
                      name="cedula"
                      placeholder="Ej. V-12345678"
                      value={form_data.cedula}
                      onChange={handleChange}
                      className="h-9 rounded-lg bg-background font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="rank" className="text-xs font-medium text-muted-foreground">
                      Cargo o jerarquía
                    </Label>
                    <Input
                      id="rank"
                      name="rank"
                      placeholder="Ej. Jefe de los Servicios, OPC I..."
                      value={form_data.rank}
                      onChange={handleChange}
                      className="h-9 rounded-lg bg-background"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="department" className="text-xs font-medium text-muted-foreground">
                      Departamento / área
                    </Label>
                    <Input
                      id="department"
                      name="department"
                      placeholder="Ej. Operaciones, Gestión de Riesgos..."
                      value={form_data.department}
                      onChange={handleChange}
                      className="h-9 rounded-lg bg-background"
                    />
                  </div>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </ScrollArea>
    </div>
  );
}
