'use client';

import React from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { OrdenDelDiaForm } from '@/components/orden-del-dia/index';
import { useOrdenDelDiaPagina } from '@/hooks/orden-del-dia';

// Componentes extraídos (SOLID)
import { OrdenHeader } from './orden-del-dia/components/orden-header';
import { GuardConfigCard } from './orden-del-dia/components/guard-config-card';
import { OrdenEmptyState } from './orden-del-dia/components/orden-empty-state';

export default function OrdenDelDiaPage() {
  const hook = useOrdenDelDiaPagina();
  const {
    estaCargado,
    idGuardiaSeleccionada,
    setIdGuardiaSeleccionada,
    formRef,
    manejarGenerarOrden,
    guardiaAbierta,
    guardias,
    periodo,
    setPeriodo,
    duracion,
    setDuracion,
    manejarAbrirGuardia,
    guardiaSeleccionadaParaForm
  } = hook;

  if (!estaCargado) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 space-y-6">
        <Skeleton className="h-10 w-full max-w-sm mx-auto mb-4" />
        <Skeleton className="h-96 w-full max-w-4xl mx-auto" />
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-full md:h-full md:min-h-0 bg-background overflow-y-auto md:overflow-hidden relative">
      <div className="flex-1 flex flex-col min-h-0 md:h-full md:overflow-hidden">
        <div className="pt-4 sm:pt-6 pb-24 md:pb-5 px-4 sm:px-6 lg:px-8 w-full max-w-7xl mx-auto md:h-full flex flex-col gap-4 sm:gap-5 min-h-0">
          {/* Cabecera */}
          <OrdenHeader
            guardiaAbierta={guardiaAbierta}
            idGuardiaSeleccionada={idGuardiaSeleccionada}
            manejarGenerarOrden={manejarGenerarOrden}
          />

          {/* Área Principal (Formulario con Configuración Integrada, o Estado Vacío) */}
          <div className="flex-1 min-h-0 flex flex-col">
            {idGuardiaSeleccionada ? (
              <div className="flex-1 min-h-0 h-full">
                <OrdenDelDiaForm
                  ref={formRef}
                  selectedGuard={idGuardiaSeleccionada}
                  initialData={guardiaSeleccionadaParaForm?.staff}
                  periodo={periodo}
                  isGuardOpen={guardiaAbierta}
                  configCard={
                    <GuardConfigCard
                      idGuardiaSeleccionada={idGuardiaSeleccionada}
                      setIdGuardiaSeleccionada={setIdGuardiaSeleccionada}
                      guardiaAbierta={guardiaAbierta}
                      guardias={guardias}
                      periodo={periodo}
                      setPeriodo={setPeriodo}
                      duracion={duracion}
                      setDuracion={setDuracion}
                      manejarAbrirGuardia={manejarAbrirGuardia}
                    />
                  }
                />
              </div>
            ) : (
              <div className="flex flex-col gap-6 h-full min-h-0">
                <div className="w-full shrink-0">
                  <GuardConfigCard
                    idGuardiaSeleccionada={idGuardiaSeleccionada}
                    setIdGuardiaSeleccionada={setIdGuardiaSeleccionada}
                    guardiaAbierta={guardiaAbierta}
                    guardias={guardias}
                    periodo={periodo}
                    setPeriodo={setPeriodo}
                    duracion={duracion}
                    setDuracion={setDuracion}
                    manejarAbrirGuardia={manejarAbrirGuardia}
                  />
                </div>
                <div className="flex-1 min-h-0">
                  <OrdenEmptyState guardias={guardias} />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Botón Flotante Móvil */}
      <div className="sm:hidden fixed bottom-24 right-6 z-50 animate-in fade-in zoom-in duration-300 ease-out">
        <Button
          onClick={manejarGenerarOrden}
          disabled={!idGuardiaSeleccionada}
          size="icon"
          className="h-14 w-14 rounded-2xl bg-primary text-primary-foreground shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-primary-foreground/10 hover:scale-105 active:scale-95 transition-all duration-300"
          title="Generar Orden del Día"
        >
          <FileText className="h-7 w-7" />
        </Button>
      </div>
    </div>
  );
}
