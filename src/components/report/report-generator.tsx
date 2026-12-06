'use client';

import { forwardRef, useImperativeHandle } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Eye, Save } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useIsMobile } from '@/hooks/ui';
import { cleanTemplateName } from '@/lib/template-parser';
import { ReportForm } from './report-form';
import { ReportPreview } from './report-preview';

// Componentes y Hooks extraídos (SOLID)
import { useReportGenerator } from './generator/use-report-generator';
import { GeneratorHeader } from './generator/generator-header';

export interface ReportGeneratorRef {
  submit: () => void;
  cancel: () => void;
}

interface ReportGeneratorProps {
  template: any;
  config: any;
  initialData?: Record<string, any>;
  onCancel: () => void;
  onSave: (report: any) => void;
  hideHeader?: boolean;
}

export const ReportGenerator = forwardRef<ReportGeneratorRef, ReportGeneratorProps>(
  ({ template, config, initialData, onCancel, onSave, hideHeader = false }, ref) => {
    const isMobile = useIsMobile();
    const hook = useReportGenerator({ template, initialData, onSave });

    const {
      formRef,
      sessionKey,
      finalInitialData,
      isPreviewOpen,
      setIsPreviewOpen,
      previewContent,
      copyButtonText,
      handleDataChange,
      handleCreateReport,
      handleCopyToClipboard,
      handlePreviewClick,
      hasCompleted,
      debouncedSaveDraft,
      settings,
      cloudDraft
    } = hook;

    // Compute Enc the same way as the rest of the app:
    // prioritize cloudDraft if it matches the active guard, otherwise fall back to local draft.
    const encBorrador = (cloudDraft && cloudDraft.guard_id === settings?.active_guard_id)
      ? cloudDraft
      : ((settings?.orden_del_dia_draft as any) || (settings as any)?.ordenDelDiaDraft);
    const encValue = encBorrador?.es_jefe_encargado ?? encBorrador?.esJefeEncargado
      ? '(E)'
      : '';

    useImperativeHandle(ref, () => ({
      submit: () => {
        formRef.current?.submit();
      },
      cancel: () => {
        hasCompleted.current = true;
        debouncedSaveDraft.cancel();
      }
    }));

    const handleSaveClick = () => {
      formRef.current?.save();
    };

    const formContent = (
      <div className={cn("w-full max-w-4xl mx-auto", !hideHeader && "p-0 sm:p-5 lg:p-6 pb-32")}>
        <Card className={cn("border-0 sm:border rounded-none sm:rounded-2xl bg-card shadow-none sm:shadow-xs overflow-hidden font-inherit", hideHeader && "border-none shadow-none bg-transparent")}>
          {!hideHeader && (
            <CardHeader className="hidden sm:block border-b py-4 px-6 sm:px-10 lg:px-12 bg-card">
              <CardTitle className="text-lg font-bold text-foreground">{cleanTemplateName(template.name)}</CardTitle>
            </CardHeader>
          )}
          <CardContent className={cn("pt-6 sm:pt-8 px-6 sm:px-10 lg:px-12 pb-10 sm:pb-12", hideHeader && "pt-0 p-0")}>
            <ReportForm
              ref={formRef}
              reportId={sessionKey}
              template={template}
              config={config}
              initialData={finalInitialData}
              onSubmit={handleCreateReport}
              onDataChange={handleDataChange}
              controlledValues={{
                Estatus: 'En proceso',
                Enc: encValue,
              }}
            />
          </CardContent>
        </Card>
      </div>
    );

    return (
      <div className="flex flex-col h-full w-full overflow-hidden relative" id="report-generator-root">
        {!hideHeader && (
          <GeneratorHeader 
            templateName={cleanTemplateName(template.name)}
            onPreview={handlePreviewClick} 
            onSave={handleSaveClick} 
            onDiscard={onCancel}
          />
        )}

        {!hideHeader ? (
          <ScrollArea className="flex-1 min-h-0 w-full bg-muted/30 pointer-events-auto" id="generator-scroll-area" type="always">
            {formContent}
          </ScrollArea>
        ) : (
          <div className="flex-1 w-full bg-transparent">
            {formContent}
            <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 mt-8 pt-6 border-t border-border/40">
              <Button variant="ghost" onClick={onCancel} className="text-muted-foreground hover:text-destructive">
                Descartar
              </Button>
              <Button variant="outline" onClick={handlePreviewClick} className="shadow-2xs">
                <Eye className="h-4 w-4 mr-2" />
                Vista Previa
              </Button>
              <Button onClick={handleSaveClick} className="shadow-xs px-6 font-semibold">
                <Save className="h-4 w-4 mr-2" />
                Guardar Reporte
              </Button>
            </div>
          </div>
        )}

        <ReportPreview
          isOpen={isPreviewOpen}
          onOpenChange={setIsPreviewOpen}
          content={previewContent}
          copyButtonText={copyButtonText}
          onCopy={handleCopyToClipboard}
          isMobile={isMobile}
          title="Vista Previa del Reporte"
        />
      </div>
    );
  }
);

ReportGenerator.displayName = 'ReportGenerator';
