import React from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Info, RefreshCw } from 'lucide-react';
import { ReportForm } from '../report-form';
import type { Report, Template, TemplateConfig } from '@/lib/types';
import type { ResolvedTemplateSource } from '@/lib/reports/template-snapshot';

interface ViewerContentProps {
  report: Report;
  template: Template;
  config: TemplateConfig;
  formRef: any;
  clonedInitialData: any;
  isFinalizado: boolean;
  onDataChange: (data: any, photos?: any[]) => void;
  status: string;
  settings: any;
  templateSource?: ResolvedTemplateSource;
  canUpdateToLive?: boolean;
  onAdoptUpdatedTemplate?: () => void;
}

export const ViewerContent = ({
  report,
  template,
  config,
  formRef,
  clonedInitialData,
  isFinalizado: _isFinalizado,
  onDataChange,
  status,
  settings,
  templateSource = 'live',
  canUpdateToLive = false,
  onAdoptUpdatedTemplate,
}: ViewerContentProps) => {
  const showBanner =
    templateSource === 'snapshot_deleted' ||
    templateSource === 'snapshot_modified' ||
    templateSource === 'snapshot_broken_live';

  const bannerMessage =
    templateSource === 'snapshot_deleted'
      ? 'La plantilla original fue eliminada. Se está usando el respaldo guardado en este reporte.'
      : templateSource === 'snapshot_broken_live'
        ? 'La plantilla actual tiene errores de sintaxis. Se está usando el respaldo guardado en este reporte.'
        : 'La plantilla fue modificada después de crear este reporte. Estás trabajando con el respaldo original para proteger tus datos.';

  return (
    <ScrollArea 
      className="flex-1 min-h-0 w-full bg-background sm:bg-muted/30 pointer-events-auto relative" 
      id="report-scroll-area"
      type="always"
    >
      <div className="w-full max-w-4xl mx-auto p-0 sm:p-5 lg:p-6 pb-32 space-y-3">
        {showBanner && (
          <div className="mx-3 mt-3 sm:mx-0 sm:mt-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-start sm:items-center gap-2">
              <Info className="h-4 w-4 shrink-0 mt-0.5 sm:mt-0 text-amber-600 dark:text-amber-400" />
              <span>{bannerMessage}</span>
            </div>
            {canUpdateToLive && onAdoptUpdatedTemplate && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onAdoptUpdatedTemplate}
                className="h-7 px-2.5 text-xs font-semibold shrink-0 border-amber-500/40 bg-background hover:bg-amber-500/10"
              >
                <RefreshCw className="h-3 w-3 mr-1.5" />
                Aplicar nueva plantilla
              </Button>
            )}
          </div>
        )}

        <Card className="border-0 sm:border rounded-none sm:rounded-2xl bg-card shadow-none sm:shadow-xs overflow-hidden">
          <CardHeader className="hidden sm:block border-b py-4 px-6 sm:px-10 lg:px-12 bg-card">
            <CardTitle className="text-lg font-bold text-foreground">{report.title}</CardTitle>
          </CardHeader>
          <CardContent className="pt-6 sm:pt-8 px-6 sm:px-10 lg:px-12 pb-10 sm:pb-12">
            <ReportForm
              ref={formRef}
              key={`${report.id}-${template.id}-${templateSource}`}
              reportId={report.id}
              template={template}
              config={config}
              initialData={clonedInitialData}
              onSubmit={() => { }} 
              disabled={false}
              onDataChange={onDataChange}
              controlledValues={{ 
                Estatus: status,
                Enc: settings.orden_del_dia_draft?.es_jefe_encargado ? '(E)' : '',
              }}
              initialPhotos={report.photos}
            />
          </CardContent>
        </Card>
      </div>
    </ScrollArea>
  );
};
