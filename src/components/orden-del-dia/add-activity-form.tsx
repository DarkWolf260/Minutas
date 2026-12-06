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
}

export const AddActivityForm: React.FC<AddActivityFormProps> = ({
  onAdd,
  editingActivity,
  onSaveEdit,
  onCancelEdit,
}) => {
  const [text, setText] = useState('');
  const [time, setTime] = useState('');
  const [date, setDate] = useState(new Date());

  // Update local state when editingActivity changes
  React.useEffect(() => {
    if (editingActivity) {
      setText(editingActivity.text);
      setTime(editingActivity.time);
      setDate(new Date(editingActivity.date));
    } else {
      setText('');
      // Keep previous time/date as defaults for convenience when adding multiple
    }
  }, [editingActivity]);

  const handleSubmit = () => {
    if (!text || !time) return;

    if (editingActivity) {
      onSaveEdit({
        ...editingActivity,
        text,
        time,
        date: date.toISOString(),
      });
    } else {
      onAdd({
        text,
        time,
        date: date.toISOString(),
      });
      setText(''); // Only clear text to allow adding next one with same date/time
    }
  };

  return (
    <div className="p-4 border-b bg-muted/10">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-[215px] shrink-0 space-y-1">
          <Label className="text-[10px] font-semibold uppercase text-muted-foreground ml-1">Fecha</Label>
          <DatePicker 
            value={format(date, 'yyyy-MM-dd')} 
            onChange={(val) => setDate(new Date(val + 'T00:00:00'))}
            className="w-full"
          />
        </div>
        <div className="w-full sm:w-[155px] shrink-0 space-y-1">
          <Label className="text-[10px] font-semibold uppercase text-muted-foreground ml-1">Hora</Label>
          <TimeHlvInput value={time} onChange={setTime} />
        </div>
        <div className="flex w-full sm:w-auto sm:ml-auto gap-2 items-end shrink-0">
          <Button 
            onClick={handleSubmit} 
            disabled={!text || !time} 
            className="flex-1 sm:flex-none h-11 md:h-9 px-4 rounded-[8px] font-bold gap-1.5 text-xs"
          >
            {editingActivity ? <Save className="h-3.5 w-3.5" /> : <PlusCircle className="h-3.5 w-3.5" />}
            {editingActivity ? 'Guardar' : 'Añadir'}
          </Button>
          {editingActivity && (
            <Button 
              variant="outline" 
              onClick={onCancelEdit} 
              className="h-11 md:h-9 px-3 rounded-[8px] font-bold gap-1.5 text-xs"
            >
              <X className="h-3.5 w-3.5" />Cancelar
            </Button>
          )}
        </div>
      </div>
      <div className="mt-3">
        <Textarea 
          placeholder="Descripción de la actividad..." 
          value={text} 
          onChange={(e) => setText(e.target.value)} 
          autoSize={false}
          className="h-20 text-sm" 
        />
      </div>
    </div>
  );
};
