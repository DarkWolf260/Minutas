import { useState, useRef, useCallback } from 'react';
import { useAuth } from '@/hooks/admin';
import { useUser } from '@/components/providers/user-provider';
import { useTemplates } from '@/hooks/plantillas';
import { TemplateCloudService } from '@/lib/template/cloud';
import type { Template } from '@/lib/types';
import { generateId } from '@/lib/utils/id';
import { downloadTextFile } from '@/lib/utils';
import { useDatabase, useWorkspaceManager } from '@/lib/db/db-context';
import { toast } from 'sonner';

export function usePlantillas() {
  const {
    templates,
    addTemplate,
    removeTemplate,
    updateTemplate: hookUpdateTemplate,
    configs,
    clearAllTemplates,
  } = useTemplates();
  const db = useDatabase();
  const { currentWorkspace, isCloud } = useWorkspaceManager();

  const [idPlantillaSeleccionada, setIdPlantillaSeleccionada] = useState<string | null>(null);
  const [plantillaAEliminar, setPlantillaAEliminar] = useState<string | null>(null);
  const [esDialogOpenNube, setEsDialogOpenNube] = useState(false);
  const [estaSincronizando, setEstaSincronizando] = useState(false);
  const inputArchivoRef = useRef<HTMLInputElement>(null);

  const { isAuthenticated: estaAutenticado, user: usuario, signOut: cerrarSesion } = useAuth();
  const { isAdmin } = useUser();

  const updateTemplate = useCallback(async (updatedTemplate: Template) => {
    const nextId = await hookUpdateTemplate(updatedTemplate);
    if (nextId && nextId !== updatedTemplate.id) {
      setIdPlantillaSeleccionada(nextId);
    }
  }, [hookUpdateTemplate]);

  const sincronizarDesdeNube = useCallback(async () => {
    if (!db) return;
    setEstaSincronizando(true);
    try {
      const res = await TemplateCloudService.syncAll(db, currentWorkspace);
      if (!res.success) {
        toast.error(res.error || 'Error al sincronizar plantillas');
      } else if (res.count === 0) {
        toast.info('No se encontraron plantillas nuevas en la nube.');
      } else {
        toast.success(`Se sincronizaron ${res.count} plantillas correctamente.`);
      }
    } finally {
      setEstaSincronizando(false);
    }
  }, [db, currentWorkspace]);

  const manejarCambioArchivo = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const archivos = event.target.files;
    if (!archivos || archivos.length === 0) return;

    const byName = new Map(templates.map((t) => [t.name.toLowerCase(), t]));

    for (let i = 0; i < archivos.length; i++) {
      const archivo = archivos[i];
      if (!archivo) continue;

      const contenido = await archivo.text();

      if (archivo.name.toLowerCase().endsWith('.json')) {
        try {
          const parsed = JSON.parse(contenido);
          const plantillasAAgregar = Array.isArray(parsed) ? parsed : [parsed];

          for (const p of plantillasAAgregar) {
            if (!p || typeof p !== 'object' || !p.name || !p.content) continue;
            const key = String(p.name).trim().toLowerCase();
            const existente = byName.get(key);
            if (existente) {
              const updated: Template = {
                ...existente,
                content: p.content,
                type: p.type || existente.type || 'normal',
              };
              await updateTemplate(updated);
              byName.set(key, updated);
            } else {
              const nuevaPlantilla: Template = {
                id: generateId('template'),
                workspace_id: currentWorkspace,
                name: String(p.name).trim(),
                content: p.content,
                type: p.type || 'normal',
              };
              await addTemplate(nuevaPlantilla);
              byName.set(key, nuevaPlantilla);
            }
          }
        } catch (err) {
          console.error('Error al parsear el archivo JSON de copia de seguridad', err);
          toast.error(`No se pudo leer "${archivo.name}" como JSON válido.`);
        }
      } else {
        const nombre = archivo.name.replace(/\.txt$/i, '').trim();
        if (!nombre || !contenido.trim()) continue;
        const key = nombre.toLowerCase();
        const existente = byName.get(key);

        if (existente) {
          const updated: Template = { ...existente, content: contenido };
          await updateTemplate(updated);
          byName.set(key, updated);
        } else {
          const nuevaPlantilla: Template = {
            id: generateId('template'),
            workspace_id: currentWorkspace,
            name: nombre,
            content: contenido,
            type: 'normal',
          };
          await addTemplate(nuevaPlantilla);
          byName.set(key, nuevaPlantilla);
        }
      }
    }

    event.target.value = '';
  };

  const manejarClickSubirLocal = () => {
    inputArchivoRef.current?.click();
  };

  const manejarClickEliminar = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setPlantillaAEliminar(id);
  };

  const manejarDescargarPlantilla = (e: React.MouseEvent, plantilla: Template) => {
    e.stopPropagation();
    downloadTextFile(`${plantilla.name}.txt`, plantilla.content, 'text/plain;charset=utf-8');
  };

  const manejarDescargarTodasTXT = () => {
    templates.forEach((plantilla) => {
      downloadTextFile(`${plantilla.name}.txt`, plantilla.content, 'text/plain;charset=utf-8');
    });
  };

  const manejarDescargarBackupJSON = () => {
    if (templates.length === 0) return;
    const dataToExport = templates.map((plantilla) => ({
      name: plantilla.name,
      content: plantilla.content,
      type: plantilla.type,
      config: configs[plantilla.id] || null,
    }));
    downloadTextFile(
      'copia-seguridad-plantillas.json',
      JSON.stringify(dataToExport, null, 2),
      'application/json;charset=utf-8'
    );
  };

  const manejarConfirmarEliminacion = () => {
    if (!plantillaAEliminar) return;

    if (plantillaAEliminar === 'ALL') {
      clearAllTemplates();
      setIdPlantillaSeleccionada(null);
    } else {
      if (idPlantillaSeleccionada === plantillaAEliminar) {
        setIdPlantillaSeleccionada(null);
      }
      removeTemplate(plantillaAEliminar);
    }
    setPlantillaAEliminar(null);
  };

  const plantillaSeleccionada = templates.find((t) => t.id === idPlantillaSeleccionada) || null;

  return {
    templates,
    configs,
    idPlantillaSeleccionada,
    setIdPlantillaSeleccionada,
    plantillaAEliminar,
    setPlantillaAEliminar,
    esDialogOpenNube,
    setEsDialogOpenNube,
    inputArchivoRef,
    estaAutenticado,
    isAdmin,
    isCloud,
    usuario,
    plantillaSeleccionada,
    manejarCambioArchivo,
    manejarClickSubirLocal,
    manejarClickEliminar,
    manejarDescargarPlantilla,
    manejarDescargarTodasTXT,
    manejarDescargarBackupJSON,
    manejarConfirmarEliminacion,
    cerrarSesion,
    sincronizarDesdeNube,
    estaSincronizando,
  };
}

export type UsePlantillasReturn = ReturnType<typeof usePlantillas>;
