'use client';

import React, { useState } from 'react';
import type { Report } from '@/lib/types';
import { useIsMobile } from '@/hooks/ui';
import { ReportPreview } from './report-preview';
import { useWhatsAppBot } from '@/features/whatsapp';

import { toast } from 'sonner';

// Componentes extraídos (SOLID)
import { useWorkspaceManager } from '@/lib/db/db-context';
import { useReportViewer } from './viewer/use-report-viewer';
import { ViewerHeader } from './viewer/viewer-header';
import { ViewerContent } from './viewer/viewer-content';
import { ViewerEmpty, ViewerLoading, ViewerError } from './viewer/viewer-states';

export interface ReportViewerProps {
  report: Report | null;
  onSave: (report: Report) => void;
  onDelete: (id: string) => void;
  onClose?: () => void;
}

export function ReportViewer({ report, onSave, onDelete, onClose }: ReportViewerProps) {
  const isMobile = useIsMobile();
  const hook = useReportViewer({ report, onSave });

  const {
    formRef,
    status,
    saveButtonText,
    isPreviewOpen,
    setIsPreviewOpen,
    previewContent,
    copyButtonText,
    template,
    config,
    templateSource,
    canUpdateToLive,
    liveHasSyntaxError,
    handleAdoptUpdatedTemplate,
    isLoaded,
    isFinalizado,
    clonedInitialData,
    handleCopyToClipboard,
    handleSave,
    handleStatusChange,
    handlePreviewClick,
    handleDataChange,
    isSecondary,
    sendToSync,
    isSendingSyncReport,
    settings
  } = hook;

  const { isCloud } = useWorkspaceManager();
  const bot = useWhatsAppBot();
  const [isSendingWhatsApp, setIsSendingWhatsApp] = useState(false);

  const handleWhatsAppSend = async () => {
    const content = formRef.current ? formRef.current.getRenderedContent() : (report?.content || '');
    const photos = formRef.current ? (formRef.current.getPhotos() || []) : (report?.photos || []);
    if (!content.trim()) return;
    const rawChatIds = settings?.whatsapp_default_chat_ids || [];
    const chatIds = Array.from(new Set(rawChatIds));
    
    if (chatIds.length === 0) {
      toast.error('No has configurado grupos destino.', { 
        description: 'Ve a Configuración > Sincronización para seleccionar al menos un chat.' 
      });
      return;
    }

    setIsSendingWhatsApp(true);
    const loadingToast = toast.loading('Enviando reporte con imágenes a WhatsApp...');
    
    try {
      // Enviar a todos los chats configurados
      for (const chatId of chatIds) {
        await bot.sendMessage(chatId, content, photos);
      }
      toast.success(`Enviado a ${chatIds.length} chat(s) en WhatsApp`, { id: loadingToast });
    } catch (error: any) {
      toast.error('Error al enviar mensaje', { 
        id: loadingToast,
        description: error.message || 'El bot local falló al procesar el mensaje o los adjuntos'
      });
    } finally {
      setIsSendingWhatsApp(false);
    }
  };

  const handleWhatsAppSchedule = async (scheduledTime: Date, targetChatIds?: string[]) => {
    if (!report || !formRef.current) return;
    const content = formRef.current.getRenderedContent();
    const photos = formRef.current.getPhotos() || [];
    const rawChatIds = targetChatIds && targetChatIds.length > 0
      ? targetChatIds
      : (settings?.whatsapp_default_chat_ids || []);
    const chatIds = Array.from(new Set(rawChatIds));

    if (chatIds.length === 0) {
      toast.error('No has seleccionado destinatarios.', {
        description: 'Selecciona al menos un chat destinatario para programar el envío.'
      });
      return;
    }

    const diffMs = scheduledTime.getTime() - Date.now();
    const minMs = 10 * 60 * 1000;
    const maxMs = 14 * 24 * 60 * 60 * 1000;

    if (diffMs < minMs) {
      toast.error('Fecha u hora inválida', {
        description: 'Debes programar con al menos 10 minutos de anticipación.'
      });
      return;
    }

    if (diffMs > maxMs) {
      toast.error('Fecha u hora inválida', {
        description: 'El máximo permitido es de 14 días de anticipación.'
      });
      return;
    }

    const loadingToast = toast.loading('Programando mensaje...');
    try {
      let anyMediaSkipped = false;
      for (const chatId of chatIds) {
        const res = await bot.scheduleMessage(chatId, content, scheduledTime, photos);
        if (res.mediaSkipped) anyMediaSkipped = true;
      }
      toast.success(`Mensaje programado para ${scheduledTime.toLocaleString()}`, {
        id: loadingToast,
        description: anyMediaSkipped
          ? 'El texto se programó; algunos adjuntos no se pudieron programar.'
          : `${chatIds.length} chat(s)`
      });
    } catch (error: any) {
      toast.error('Error al programar mensaje', {
        id: loadingToast,
        description: error.message || 'No se pudo programar el mensaje'
      });
    }
  };

  // Estados de carga, vacío o respaldo solo lectura (si la plantilla no existe y no hay snapshot)
  if (!report) return <ViewerEmpty />;
  if (!isLoaded) return <ViewerLoading />;
  if (!template) {
    return (
      <ViewerError
        report={report}
        onDelete={onDelete}
        onClose={onClose}
        status={status}
        onStatusChange={handleStatusChange}
        liveHasSyntaxError={liveHasSyntaxError}
        onWhatsAppSend={handleWhatsAppSend}
        isWhatsAppAvailable={bot.isAvailable && bot.status.isReady}
        isSendingWhatsApp={isSendingWhatsApp}
      />
    );
  }

  return (
    <div className="flex flex-col h-full w-full overflow-hidden relative" id="report-viewer-root">
      {/* Cabezal de Acciones */}
      <ViewerHeader 
        status={status}
        onStatusChange={handleStatusChange}
        onDelete={() => onDelete(report.id)}
        onPreview={handlePreviewClick}
        onSave={handleSave}
        onClose={onClose}
        saveButtonText={saveButtonText}
        isFinalizado={isFinalizado}
        isSecondary={isSecondary}
        sendToSync={() => sendToSync(report)}
        isSendingSyncReport={isSendingSyncReport}
        onWhatsAppSend={handleWhatsAppSend}
        onWhatsAppSchedule={handleWhatsAppSchedule}
        isWhatsAppAvailable={bot.isAvailable && bot.status.isReady}
        isSendingWhatsApp={isSendingWhatsApp}
      />

      {/* Contenido Principal y Formulario */}
      <ViewerContent 
        report={report}
        template={template}
        config={config}
        formRef={formRef}
        clonedInitialData={clonedInitialData}
        isFinalizado={isFinalizado}
        onDataChange={handleDataChange}
        status={status}
        settings={settings}
        templateSource={templateSource}
        canUpdateToLive={canUpdateToLive}
        onAdoptUpdatedTemplate={handleAdoptUpdatedTemplate}
      />

      {/* Vista Previa Compartida */}
      <ReportPreview
        isOpen={isPreviewOpen}
        onOpenChange={setIsPreviewOpen}
        content={previewContent}
        copyButtonText={copyButtonText}
        onCopy={handleCopyToClipboard}
        isMobile={isMobile}
        title="Vista Previa"
      />
    </div>
  );
}
