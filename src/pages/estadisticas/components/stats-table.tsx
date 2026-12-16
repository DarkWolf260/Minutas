import React from 'react';
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import { STATISTICS_SECTIONS } from '@/lib/constants/statistics';
import type { UseEstadisticasReturn } from '@/hooks/estadisticas';
import { StatsSectionRow } from './stats-section-row';
import { StatsTotalRow } from './stats-total-row';

export interface StatsTableProps {
  hook: Pick<UseEstadisticasReturn, 'arregloDias' | 'estadisticas'>;
}

export const StatsTable = ({ hook }: StatsTableProps) => {
  const { arregloDias, estadisticas } = hook;

  return (
    <ScrollArea className="w-full" type="always">
      <div className="min-w-[1200px]">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              <TableHead className="w-[48px] font-medium sticky left-0 z-20 bg-background border-r text-center shadow-[inset_-1px_0_0_0_hsl(var(--border))]">
                No.
              </TableHead>
              <TableHead className="w-[288px] font-medium sticky left-[48px] z-20 bg-background border-r shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                Rubros / Categorías
              </TableHead>
              {arregloDias.map((dia: number) => (
                <TableHead
                  key={dia}
                  className="text-center w-[36px] min-w-[36px] p-0 font-medium text-xs text-muted-foreground tabular-nums border-r last:border-r-0"
                >
                  {dia}
                </TableHead>
              ))}
              <TableHead className="text-center font-medium bg-muted/20 w-[64px] border-l">
                Total
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {STATISTICS_SECTIONS.map((seccion) => (
              <StatsSectionRow 
                key={seccion.title} 
                seccion={seccion} 
                arregloDias={arregloDias} 
                estadisticas={estadisticas} 
              />
            ))}
            <StatsTotalRow hook={hook} />
          </TableBody>
        </Table>
      </div>
    </ScrollArea>
  );
};
