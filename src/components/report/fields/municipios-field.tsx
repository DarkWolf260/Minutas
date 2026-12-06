import React, { useMemo } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { cn } from '@/lib/utils';
import type { FieldConfig, form_dataValue } from '@/lib/types';
import { useFieldDefinitions } from '@/hooks/configuracion';
import {
  findVenezuelaState,
  formatMunicipalityOption,
  getMunicipalitiesForState,
  isLongMunicipioField,
} from '@/lib/constants/venezuela';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface MunicipiosFieldProps {
  name: string;
  fieldConfig: FieldConfig;
  value: form_dataValue;
  onChange: (value: form_dataValue) => void;
  onBlur?: () => void;
  disabled?: boolean;
  className?: string;
}

export const MunicipiosField = React.forwardRef<HTMLButtonElement, MunicipiosFieldProps>(
  ({ name, fieldConfig, value, onChange, onBlur, disabled, className }, ref) => {
    const { definitions } = useFieldDefinitions();
    const formContext = useFormContext();

    const watchedStates = useWatch({
      control: formContext?.control,
      name: ['Estado', 'estado', 'ZOEDAN', 'zoedan'],
    });

    const selectedState = useMemo(() => {
      if (Array.isArray(watchedStates)) {
        for (const candidate of watchedStates) {
          if (typeof candidate === 'string' && candidate.trim() && findVenezuelaState(candidate)) {
            return candidate.trim();
          }
        }
      }

      const defEstado = definitions?.Estado?.value;
      if (typeof defEstado === 'string' && defEstado.trim() && findVenezuelaState(defEstado)) {
        return defEstado.trim();
      }

      const defZoedan = definitions?.ZOEDAN?.value;
      if (typeof defZoedan === 'string' && defZoedan.trim() && findVenezuelaState(defZoedan)) {
        return defZoedan.trim();
      }

      return 'Anzoátegui';
    }, [watchedStates, definitions]);

    const useLong = isLongMunicipioField(fieldConfig);
    const stringValue = typeof value === 'string' ? value : '';

    const options = useMemo(() => {
      const stateMunicipalities = getMunicipalitiesForState(selectedState);
      const list = stateMunicipalities.map((m) => {
        const formatted = formatMunicipalityOption(m.name, useLong);
        return {
          id: m.id,
          value: formatted,
          label: formatted,
        };
      });

      if (stringValue && !list.some((opt) => opt.value === stringValue)) {
        list.unshift({
          id: '__current__',
          value: stringValue,
          label: stringValue,
        });
      }

      return list;
    }, [selectedState, useLong, stringValue]);

    return (
      <Select
        name={name}
        value={stringValue}
        onValueChange={onChange}
        disabled={disabled}
      >
        <SelectTrigger
          className={cn('w-full min-w-0 [&>span]:truncate', className)}
          ref={ref}
          onBlur={onBlur}
          id={name}
        >
          <SelectValue placeholder="Selecciona un municipio" />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          {options.length > 0 ? (
            options.map((opt) => (
              <SelectItem key={opt.id} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))
          ) : (
            <div className="p-2 text-xs text-muted-foreground text-center">
              No se encontraron municipios para el estado seleccionado.
            </div>
          )}
        </SelectContent>
      </Select>
    );
  }
);
MunicipiosField.displayName = 'MunicipiosField';
