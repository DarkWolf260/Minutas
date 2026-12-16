import React from 'react';
import { ConfirmDialog } from '@/components/ui/custom/confirm-dialog';
import { CloudTemplatesDialog } from '@/components/template/cloud-templates-dialog';
import type { UsePlantillasReturn } from '@/hooks/plantillas';

export interface PlantillasModalsProps {
  hook: Pick<
    UsePlantillasReturn,
    | 'plantillaAEliminar'
    | 'setPlantillaAEliminar'
    | 'manejarConfirmarEliminacion'
    | 'esDialogOpenNube'
    | 'setEsDialogOpenNube'
  >;
}

export const PlantillasModals = ({ hook }: PlantillasModalsProps) => {
  const {
    plantillaAEliminar,
    setPlantillaAEliminar,
    manejarConfirmarEliminacion,
    esDialogOpenNube,
    setEsDialogOpenNube,
  } = hook;

  return (
    <>
      <ConfirmDialog
        open={!!plantillaAEliminar}
        onOpenChange={(open) => !open && setPlantillaAEliminar(null)}
        onConfirm={manejarConfirmarEliminacion}
        title="¿Quitar plantilla local?"
        message={
          plantillaAEliminar === 'ALL'
            ? 'Esta acción quitará todas las plantillas almacenadas en este dispositivo.'
            : 'La plantilla se quitará de este dispositivo.'
        }
        confirmText="Sí, quitar"
        variant="destructive"
      />

      <CloudTemplatesDialog
        open={esDialogOpenNube}
        onOpenChange={setEsDialogOpenNube}
      />
    </>
  );
};
