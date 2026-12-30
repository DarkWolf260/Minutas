import React, { useState } from 'react';
import { PlusCircle, Save, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { DatePicker } from '@/components/ui/custom/date-picker';
import { TimeHlvInput } from '@/components/ui/custom/time-hlv-input';
import { format } from 'date-fns';
import type { ManualNovedad } from '@/lib/types';

interface AddActivityFormProps {
  onAdd: (activity: Omit<ManualNovedad, 'id'>) => void;
  editingActivity: ManualNovedad | null;
  onSaveEdit: (activity: ManualNovedad) => void;
  onCancelEdit: () => void;
  defaultDate?: string;
  onClose?: () => void;
}

export const AddActivityForm: React.FC<AddActivityFormProps> = ({
  onAdd,
  editingActivity,
  onSaveEdit,
  onCancelEdit,
  defaultDate,
  onClose,
}) => {
  const [text, setText] = useState('');
  const [time, setTime] = useState('');
  const [date, setDate] = useState(() => (defaultDate ? new Date(defaultDate) : new Date()));

  // Sync default date from guard period when not editing
  React.useEffect(() => {
    if (!editingActivity && defaultDate) {
      const parsed = new Date(defaultDate);
      if (!Number.isNaN(parsed.getTime())) {
        setDate(parsed);
      }
    }
  }, [defaultDate, editingActivity]);

  // Update local state when editingActivity changes
  React.useEffect(() => {
    if (editingActivity) {
      setText(editingActivity.text);
      setTime(editingActivity.time);
      setDate(new Date(editingActivity.date));
    } else {
      setText('');
    }
  }, [editingActivity]);

  const handleSubmit = () => {
    if (!text.trim() || !time) return;

    if (editingActivity) {
      onSaveEdit({
        ...editingActivity,
        text: text.trim(),
        time,
        date: date.toISOString(),
      });
      onClose?.();
    } else {
      onAdd({
        text: text.trim(),
        time,
        date: date.toISOString(),
      });
      setText('');
    }
  };

  const handleCancel = () => {
    if (editingActivity) {
      onCancelEdit();
    }
    onClose?.();
  };

  return (
    <div className="p-3.5 border-b border-border/70 bg-muted/20 space-y-2.5">
      <div className="flex flex-wrap items-end gap-2.5">
        <div className="w-full sm:w-[190px] shrink-0 space-y-1">
          <Label className="text-[11px] font-medium text-muted-foreground">Fecha</Label>
          <DatePicker
            value={format(date, 'yyyy-MM-dd')}
            onChange={(val) => setDate(new Date(val + 'T00:00:00'))}
            className="w-full h-9 rounded-lg"
          />
        </div>
        <div className="w-full sm:w-[145px] shrink-0 space-y-1">
          <Label className="text-[11px] font-medium text-muted-foreground">Hora</Label>
          <TimeHlvInput value={time} onChange={setTime} />
        </div>
        <div className="flex w-full sm:w-auto sm:ml-auto gap-1.5 items-end shrink-0">
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={!text.trim() || !time}
            className="flex-1 sm:flex-none h-9 px-3.5 rounded-lg font-medium gap-1.5 text-xs"
          >
            {editingActivity ? <Save className="h-3.5 w-3.5" /> : <PlusCircle className="h-3.5 w-3.5" />}
            {editingActivity ? 'Guardar' : 'Añadir'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={handleCancel}
            className="h-9 px-2.5 rounded-lg font-medium gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
            Cerrar
          </Button>
        </div>
      </div>
      <Textarea
        placeholder="Descripción de la actividad... (Ctrl+Enter para guardar)"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            handleSubmit();
          }
        }}
        autoSize={false}
        className="h-16 text-xs sm:text-sm bg-background"
      />
    </div>
  );
};
