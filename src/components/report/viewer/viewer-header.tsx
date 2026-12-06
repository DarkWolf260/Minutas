import {
  Trash2,
  Eye,
  Save,
  CheckIcon,
  Send,
  X,
  Clock,
  MoreVertical,
  Users,
  User,
  Check,
  Layers,
  Calendar,
  Loader2,
  RefreshCw,
  Image as ImageIcon,
  Video as VideoIcon
} from 'lucide-react';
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { DatePicker } from '@/components/ui/custom/date-picker';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { useWhatsAppBot, type NativeScheduledMessage } from '@/features/whatsapp';
import { useSettings } from '@/hooks/configuracion';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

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
  onWhatsAppSchedule?: (date: Date, targetChatIds?: string[]) => Promise<void> | void;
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
  onWhatsAppSchedule,
  isWhatsAppAvailable,
  isSendingWhatsApp
}: ViewerHeaderProps) => {
  const [isScheduleDialogOpen, setIsScheduleDialogOpen] = useState(false);
  const [isListDialogOpen, setIsListDialogOpen] = useState(false);
  const [scheduledList, setScheduledList] = useState<NativeScheduledMessage[]>([]);
  const [isLoadingScheduled, setIsLoadingScheduled] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const getDefaultScheduleDateTime = () => {
    const d = new Date(Date.now() + 15 * 60 * 1000);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return { dateStr: `${year}-${month}-${day}`, timeStr: `${hours}:${minutes}` };
  };

  const [selectedDateStr, setSelectedDateStr] = useState<string>(() => getDefaultScheduleDateTime().dateStr);
  const [selectedTime, setSelectedTime] = useState<string>(() => getDefaultScheduleDateTime().timeStr);

  const { settings } = useSettings();
  const bot = useWhatsAppBot();
  const defaultChatIds = useMemo(() => settings?.whatsapp_default_chat_ids || [], [settings?.whatsapp_default_chat_ids]);
  const recipientGroups = useMemo(() => settings?.whatsapp_recipient_groups || [], [settings?.whatsapp_recipient_groups]);

  const [selectedChatIdsForSchedule, setSelectedChatIdsForSchedule] = useState<string[]>([]);

  useEffect(() => {
    if (isScheduleDialogOpen) {
      const def = getDefaultScheduleDateTime();
      setSelectedDateStr(def.dateStr);
      setSelectedTime(def.timeStr);

      if (defaultChatIds.length > 0) {
        setSelectedChatIdsForSchedule([...defaultChatIds]);
      } else if (recipientGroups.length > 0 && recipientGroups[0]?.chatIds) {
        setSelectedChatIdsForSchedule([...recipientGroups[0].chatIds]);
      } else {
        setSelectedChatIdsForSchedule([]);
      }
    }
  }, [isScheduleDialogOpen, defaultChatIds, recipientGroups]);

  const fetchNativeScheduled = useCallback(async () => {
    setIsLoadingScheduled(true);
    try {
      const items = await bot.getScheduledMessages();
      setScheduledList(items);
    } catch (err: any) {
      toast.error(err?.message || 'Error cargando mensajes programados');
    } finally {
      setIsLoadingScheduled(false);
    }
  }, [bot]);

  useEffect(() => {
    if (isListDialogOpen && isWhatsAppAvailable) {
      fetchNativeScheduled();
    }
  }, [isListDialogOpen, isWhatsAppAvailable, fetchNativeScheduled]);

  const allCandidateChats = useMemo(() => {
    const idSet = new Set<string>([...defaultChatIds, ...recipientGroups.flatMap(g => g.chatIds)]);
    return Array.from(idSet).map(chatId => {
      const found = (bot.chats || []).find(c => c.id === chatId);
      return {
        id: chatId,
        name: found?.name || chatId.replace(/@.*$/, ''),
        isGroup: found?.isGroup ?? chatId.endsWith('@g.us')
      };
    });
  }, [defaultChatIds, recipientGroups, bot.chats]);

  const handleToggleGroup = (groupChatIds: string[]) => {
    if (groupChatIds.length === 0) return;
    const isAllIncluded = groupChatIds.every((id) => selectedChatIdsForSchedule.includes(id));
    if (isAllIncluded) {
      setSelectedChatIdsForSchedule((prev) => prev.filter((id) => !groupChatIds.includes(id)));
    } else {
      setSelectedChatIdsForSchedule((prev) => Array.from(new Set([...prev, ...groupChatIds])));
    }
  };

  const resolveChatName = (chatId: string) => {
    const found = (bot.chats || []).find((c) => c.id === chatId);
    if (found?.name) return found.name;
    return chatId.replace(/@.*$/, '');
  };

  const MIN_SCHEDULE_MS = 10 * 60 * 1000;
  const MAX_SCHEDULE_MS = 14 * 24 * 60 * 60 * 1000;

  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!isScheduleDialogOpen) return;
    setNowTick(Date.now());
    const interval = setInterval(() => setNowTick(Date.now()), 15000);
    return () => clearInterval(interval);
  }, [isScheduleDialogOpen]);

  const minScheduleDate = useMemo(() => new Date(nowTick + MIN_SCHEDULE_MS), [nowTick]);
  const maxScheduleDate = useMemo(() => new Date(nowTick + MAX_SCHEDULE_MS), [nowTick]);

  const scheduleValidation = useMemo(() => {
    if (!selectedDateStr) {
      return { valid: false, date: null as Date | null, error: 'Selecciona una fecha de envío.' };
    }
    const timeMatch = selectedTime.match(/^(\d{1,2}):(\d{2})$/);
    if (!timeMatch) {
      return { valid: false, date: null as Date | null, error: 'Ingresa una hora válida en formato HH:MM.' };
    }
    const hours = parseInt(timeMatch[1]!, 10);
    const minutes = parseInt(timeMatch[2]!, 10);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return { valid: false, date: null as Date | null, error: 'La hora debe estar entre 00:00 y 23:59.' };
    }
    const [year, month, day] = selectedDateStr.split('-').map(Number);
    if (year === undefined || month === undefined || day === undefined) {
      return { valid: false, date: null as Date | null, error: 'Fecha de envío inválida.' };
    }

    const candidate = new Date(year, month - 1, day, hours, minutes, 0, 0);
    const diffMs = candidate.getTime() - nowTick;

    if (diffMs < MIN_SCHEDULE_MS) {
      return {
        valid: false,
        date: candidate,
        error: 'Debe programarse con al menos 10 minutos de anticipación.'
      };
    }
    if (diffMs > MAX_SCHEDULE_MS) {
      return {
        valid: false,
        date: candidate,
        error: 'No puede exceder los 14 días de anticipación.'
      };
    }
    return { valid: true, date: candidate, error: null as string | null };
  }, [selectedDateStr, selectedTime, nowTick]);

  const handleScheduleConfirm = () => {
    if (!onWhatsAppSchedule || selectedChatIdsForSchedule.length === 0) return;

    const currentNow = Date.now();
    setNowTick(currentNow);

    const timeMatch = selectedTime.match(/^(\d{1,2}):(\d{2})$/);
    if (!selectedDateStr || !timeMatch) {
      toast.error('Ingresa una fecha y hora válidas.');
      return;
    }

    const hours = parseInt(timeMatch[1]!, 10);
    const minutes = parseInt(timeMatch[2]!, 10);
    const [year, month, day] = selectedDateStr.split('-').map(Number);

    if (
      year === undefined ||
      month === undefined ||
      day === undefined ||
      hours < 0 ||
      hours > 23 ||
      minutes < 0 ||
      minutes > 59
    ) {
      toast.error('La fecha u hora seleccionada no es válida.');
      return;
    }

    const dateToSchedule = new Date(year, month - 1, day, hours, minutes, 0, 0);
    const diffMs = dateToSchedule.getTime() - currentNow;

    if (diffMs < MIN_SCHEDULE_MS) {
      toast.error('Debe programarse con al menos 10 minutos de anticipación.');
      return;
    }
    if (diffMs > MAX_SCHEDULE_MS) {
      toast.error('No puede exceder los 14 días de anticipación.');
      return;
    }

    onWhatsAppSchedule(dateToSchedule, selectedChatIdsForSchedule);
    setIsScheduleDialogOpen(false);
  };

  const handleCancelNative = async (msg: NativeScheduledMessage) => {
    setCancellingId(msg.id);
    try {
      await bot.cancelScheduledMessage(msg.chatId, msg.id);
      setScheduledList((prev) => prev.filter((item) => item.id !== msg.id));
      toast.success('Mensaje programado cancelado en WhatsApp');
    } catch (err: any) {
      toast.error(err?.message || 'Error al cancelar el mensaje programado');
    } finally {
      setCancellingId(null);
    }
  };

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
            {isWhatsAppAvailable && (
              <>
                <DropdownMenuItem onClick={() => setIsScheduleDialogOpen(true)}>
                  <Clock className="mr-2 h-4 w-4 text-emerald-600" />
                  <span>Programar Envío WhatsApp</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setIsListDialogOpen(true)}>
                  <Calendar className="mr-2 h-4 w-4 text-muted-foreground" />
                  <span>Ver Programados</span>
                </DropdownMenuItem>
              </>
            )}

            {isSecondary && (
              <DropdownMenuItem onClick={sendToSync} disabled={isSendingSyncReport}>
                <Send className="mr-2 h-4 w-4 text-violet-600" />
                <span>Enviar al Principal</span>
              </DropdownMenuItem>
            )}

            {(isWhatsAppAvailable || isSecondary) && <DropdownMenuSeparator />}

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

      {/* Diálogo para Programar */}
      <Dialog open={isScheduleDialogOpen} onOpenChange={setIsScheduleDialogOpen}>
        <DialogContent className="sm:max-w-md max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-emerald-600" />
              <span>Programar Envío</span>
            </DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-3 py-2 flex-1 min-h-0 overflow-y-auto pr-1 custom-scrollbar">
            <p className="text-[11px] text-muted-foreground bg-muted/50 border border-border/60 rounded-lg px-2.5 py-1.5">
              Mínimo 10 minutos y máximo 14 días de anticipación.
            </p>

            {/* Fecha y Hora */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold">Fecha de envío</label>
                <DatePicker
                  value={selectedDateStr}
                  onChange={(val) => setSelectedDateStr(val)}
                  minDate={minScheduleDate}
                  maxDate={maxScheduleDate}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold">Hora (24h)</label>
                <input
                  type="text"
                  placeholder="--:--"
                  value={selectedTime}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                    let formatted = digits;
                    if (digits.length > 2) {
                      formatted = `${digits.slice(0, 2)}:${digits.slice(2, 4)}`;
                    }
                    setSelectedTime(formatted);
                  }}
                  onBlur={() => {
                    const digits = selectedTime.replace(/\D/g, '');
                    if (!digits) return;
                    let hours = parseInt(digits.slice(0, 2), 10);
                    let minutes = parseInt(digits.slice(2, 4), 10);
                    if (isNaN(hours)) hours = 12;
                    if (hours > 23) hours = 23;
                    if (isNaN(minutes)) minutes = 0;
                    if (minutes > 59) minutes = 59;
                    setSelectedTime(`${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`);
                  }}
                  className={cn(
                    "flex h-10 w-full rounded-md border bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring font-mono",
                    scheduleValidation.error ? "border-destructive focus-visible:ring-destructive" : "border-input"
                  )}
                />
              </div>
            </div>

            {scheduleValidation.error && (
              <p className="text-[11px] font-medium text-destructive">
                {scheduleValidation.error}
              </p>
            )}

            {/* Selección de destinatarios */}
            <div className="flex flex-col gap-2 pt-2 border-t">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold flex items-center gap-1.5">
                  <Send className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Destinatarios</span>
                </label>
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  {selectedChatIdsForSchedule.length} chat(s) seleccionado(s)
                </span>
              </div>

              <div className="max-h-60 overflow-y-auto space-y-3 pr-1 custom-scrollbar">
                {recipientGroups.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1 px-0.5">
                      <Layers className="h-3 w-3 text-primary" />
                      Grupos de Envío ({recipientGroups.length})
                    </span>
                    <div className="space-y-1.5">
                      {recipientGroups.map(group => {
                        const isGroupSelected =
                          group.chatIds.length > 0 &&
                          group.chatIds.every(id => selectedChatIdsForSchedule.includes(id));
                        const isPartiallySelected =
                          !isGroupSelected &&
                          group.chatIds.some(id => selectedChatIdsForSchedule.includes(id));

                        return (
                          <div
                            key={group.id}
                            onClick={() => handleToggleGroup(group.chatIds)}
                            className={cn(
                              "p-2.5 rounded-xl border transition-all cursor-pointer space-y-1.5 select-none",
                              isGroupSelected
                                ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-950 dark:text-emerald-50 shadow-2xs"
                                : isPartiallySelected
                                  ? "border-emerald-500/30 bg-emerald-500/5 text-foreground"
                                  : "border-border/80 bg-card hover:border-primary/40 hover:bg-muted/30"
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <div className={cn(
                                  "h-6 w-6 rounded-lg flex items-center justify-center shrink-0 transition-colors",
                                  isGroupSelected
                                    ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                                    : "bg-muted text-muted-foreground"
                                )}>
                                  <Layers className="h-3.5 w-3.5" />
                                </div>
                                <span className="text-xs font-bold truncate">{group.name}</span>
                                <span className="text-[10px] text-muted-foreground bg-muted/80 px-1.5 py-0.2 rounded font-medium shrink-0">
                                  {group.chatIds.length} chats
                                </span>
                              </div>
                              <div className={cn(
                                "h-4 w-4 rounded-full border flex items-center justify-center transition-all shrink-0",
                                isGroupSelected
                                  ? "bg-emerald-600 border-emerald-600 text-white shadow-2xs"
                                  : isPartiallySelected
                                    ? "border-emerald-600 bg-emerald-50 text-emerald-600"
                                    : "border-border/80 bg-background"
                              )}>
                                {isGroupSelected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                                {isPartiallySelected && <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />}
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {group.chatIds.map(chatId => (
                                <span
                                  key={chatId}
                                  className={cn(
                                    "inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-md font-medium truncate max-w-[150px]",
                                    isGroupSelected
                                      ? "bg-emerald-500/15 text-emerald-900 dark:text-emerald-200"
                                      : "bg-muted text-muted-foreground"
                                  )}
                                >
                                  {chatId.endsWith('@g.us') ? (
                                    <Users className="h-2.5 w-2.5 text-teal-600 dark:text-teal-400 shrink-0" />
                                  ) : (
                                    <User className="h-2.5 w-2.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                  )}
                                  <span className="truncate">{resolveChatName(chatId)}</span>
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1 px-0.5">
                    <User className="h-3 w-3 text-emerald-600" />
                    Destinatarios individuales ({allCandidateChats.length})
                  </span>
                  <div className="divide-y divide-border/40 border rounded-xl p-1 bg-muted/20">
                    {allCandidateChats.length === 0 ? (
                      <p className="text-xs text-muted-foreground p-3 text-center">
                        No hay destinatarios configurados.
                      </p>
                    ) : (
                      allCandidateChats.map(chat => {
                        const isChecked = selectedChatIdsForSchedule.includes(chat.id);
                        return (
                          <div
                            key={chat.id}
                            onClick={() => {
                              setSelectedChatIdsForSchedule(prev =>
                                isChecked ? prev.filter(id => id !== chat.id) : [...prev, chat.id]
                              );
                            }}
                            className={cn(
                              "flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors text-xs select-none",
                              isChecked
                                ? "bg-emerald-500/10 text-emerald-950 dark:text-emerald-100 font-semibold"
                                : "hover:bg-muted/70 text-foreground"
                            )}
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              {chat.isGroup ? (
                                <Users className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                              ) : (
                                <User className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                              )}
                              <span className="truncate flex-1">{chat.name}</span>
                            </div>
                            <div className={cn(
                              "h-4 w-4 rounded-full border flex items-center justify-center shrink-0 ml-2 transition-all",
                              isChecked ? "bg-emerald-600 border-emerald-600 text-white shadow-2xs" : "border-border/80 bg-background"
                            )}>
                              {isChecked && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2 border-t">
            <Button variant="outline" size="sm" onClick={() => setIsScheduleDialogOpen(false)}>
              Cancelar
            </Button>
            <Button
              size="sm"
              onClick={handleScheduleConfirm}
              disabled={!scheduleValidation.valid || selectedChatIdsForSchedule.length === 0}
            >
              Confirmar Programación
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Diálogo para Ver y Quitar Mensajes Programados Nativos */}
      <Dialog open={isListDialogOpen} onOpenChange={setIsListDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] flex flex-col">
          <DialogHeader>
            <div className="flex items-center justify-between pr-6">
              <DialogTitle className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-emerald-600" />
                <span>Mensajes Programados en WhatsApp</span>
              </DialogTitle>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground"
                onClick={fetchNativeScheduled}
                disabled={isLoadingScheduled}
                title="Actualizar lista"
              >
                <RefreshCw className={cn('h-3.5 w-3.5', isLoadingScheduled && 'animate-spin')} />
              </Button>
            </div>
          </DialogHeader>
          <div className="py-2 flex-1 min-h-0 overflow-y-auto custom-scrollbar">
            {isLoadingScheduled ? (
              <div className="flex flex-col items-center justify-center py-8 gap-2 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
                <span className="text-xs">Consultando mensajes programados...</span>
              </div>
            ) : scheduledList.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                No hay mensajes programados actualmente en WhatsApp.
              </p>
            ) : (
              <div className="space-y-2.5">
                {scheduledList.map((msg) => (
                  <div key={msg.id} className="p-3 border rounded-xl bg-card space-y-2 shadow-2xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-col gap-1 min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                          {msg.isGroup ? (
                            <Users className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                          ) : (
                            <User className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          )}
                          <span className="truncate">{msg.chatName}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <Calendar className="h-3 w-3 text-emerald-600 shrink-0" />
                          <span>
                            {new Date(msg.scheduledTime).toLocaleDateString([], { day: '2-digit', month: 'short' })}{' '}
                            a las {new Date(msg.scheduledTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>

                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:bg-destructive/10 rounded-lg shrink-0"
                        onClick={() => handleCancelNative(msg)}
                        disabled={cancellingId === msg.id}
                        title="Quitar mensaje programado"
                      >
                        {cancellingId === msg.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>

                    <div className="text-xs text-muted-foreground bg-muted/40 rounded-lg px-2.5 py-2 border border-border/40 line-clamp-3 whitespace-pre-wrap break-words">
                      {msg.hasMedia && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 mr-1.5">
                          {msg.mediaType === 'video' ? (
                            <VideoIcon className="h-3 w-3" />
                          ) : (
                            <ImageIcon className="h-3 w-3" />
                          )}
                          {msg.mediaType === 'video' ? 'Video' : 'Foto'}
                        </span>
                      )}
                      {msg.body}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button size="sm" onClick={() => setIsListDialogOpen(false)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
  );
};
