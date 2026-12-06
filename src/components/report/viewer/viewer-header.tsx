import { Trash2, Eye, Save, CheckIcon, Send, X, MoreVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface ViewerHeaderProps {
  status: 'En proceso' | 'Finalizado';
  onStatusChange: (status: 'En proceso' | 'Finalizado') => void;
  onDelete: () => void;
  onPreview: () => void;
  onSave: () => void;
  onClose?: () => void;
  saveButtonText: string;
  isFinalizado: boolean;
  isSecondary: boolean;
  sendToSync: () => void;
  isSendingSyncReport: boolean;
  onWhatsAppSend?: () => void;
  isWhatsAppAvailable?: boolean;
  isSendingWhatsApp?: boolean;
}

export const ViewerHeader = ({
  status,
  onStatusChange,
  onDelete,
  onPreview,
  onSave,
  onClose,
  saveButtonText,
  isFinalizado,
  isSecondary,
  sendToSync,
  isSendingSyncReport,
  onWhatsAppSend,
  isWhatsAppAvailable,
  isSendingWhatsApp
}: ViewerHeaderProps) => {
  return (
    <header className="app-toolbar-header">
      {/* Lado izquierdo: Navegación, Estatus y Previsualización */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {onClose && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground shrink-0"
            title="Cerrar reporte"
          >
            <X className="h-4 w-4" />
          </Button>
        )}

        <Select value={status} onValueChange={onStatusChange}>
          <SelectTrigger id="report-status" className="h-9 text-xs sm:text-sm w-[110px] sm:w-[130px] bg-background">
            <SelectValue placeholder="Estatus..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="En proceso">En proceso</SelectItem>
            <SelectItem value="Finalizado">Finalizado</SelectItem>
          </SelectContent>
        </Select>

        <Button
          variant="outline"
          size="sm"
          onClick={onPreview}
          className="bg-background shadow-2xs h-9 px-2.5 text-xs sm:text-sm"
        >
          <Eye className="h-4 w-4 sm:mr-1.5" />
          <span className="hidden sm:inline">Vista Previa</span>
        </Button>
      </div>

      {/* Lado derecho: Acciones principales y Menú de más opciones */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {isWhatsAppAvailable && (
          <Button
            variant="outline"
            size="sm"
            onClick={onWhatsAppSend}
            disabled={isSendingWhatsApp}
            className="bg-background shadow-2xs text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10 h-9 px-2.5 text-xs sm:text-sm font-medium"
            title="Enviar por WhatsApp"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4 sm:mr-1.5">
              <path d="M12.004 2C6.48 2 2 6.48 2 12c0 1.73.44 3.4 1.28 4.88L2.05 22l5.26-1.38C8.73 21.43 10.35 21.87 12 21.87c5.52 0 10-4.48 10-10S17.52 2 12.004 2zm0 18c-1.5 0-2.95-.38-4.23-1.1l-.3-.17-3.15.83.84-3.07-.19-.31c-.78-1.25-1.2-2.7-1.2-4.18 0-4.41 3.59-8 8-8s8 3.59 8 8-3.59 8-8 8zm4.56-6.32c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.78.97-.15.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.15-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.23.25-.39.08-.15.04-.29-.02-.41-.06-.12-.56-1.35-.77-1.85-.2-.5-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.88.86-.88 2.1s.9 2.43 1.02 2.6c.12.17 1.77 2.7 4.29 3.79.6.26 1.07.41 1.44.53.6.19 1.15.16 1.59.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.14-1.18-.06-.1-.23-.16-.48-.29z" />
            </svg>
            <span className="hidden sm:inline">Enviar</span>
          </Button>
        )}

        <Button
          variant="secondary"
          size="sm"
          onClick={onSave}
          disabled={isFinalizado || saveButtonText === 'Guardado'}
          className="h-9 px-3.5 text-xs sm:text-sm shadow-xs font-semibold"
        >
          {saveButtonText === 'Guardado' ? (
            <CheckIcon className="h-4 w-4 sm:mr-1.5 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <Save className="h-4 w-4 sm:mr-1.5" />
          )}
          <span className="hidden sm:inline">{saveButtonText}</span>
        </Button>

        {/* Menú de Más Opciones (Opciones secundarias y destructivas) */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground hover:text-foreground relative"
              title="Más opciones"
            >
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {isSecondary && (
              <>
                <DropdownMenuItem onClick={sendToSync} disabled={isSendingSyncReport}>
                  <Send className="mr-2 h-4 w-4 text-violet-600" />
                  <span>Enviar al Principal</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}

            <DropdownMenuItem
              onClick={onDelete}
              className="text-destructive focus:text-destructive focus:bg-destructive/10"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              <span>Eliminar reporte</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
};
