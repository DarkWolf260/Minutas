'use client';

import React, { useState, KeyboardEvent, useRef, forwardRef } from 'react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { X } from 'lucide-react';
import { cn, normalizeString } from '@/lib/utils';
import { FIELD_SURFACE, FIELD_COMBOBOX_SIZE, FIELD_FOCUS_WITHIN } from '@/lib/ui/field-styles';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';

interface MultiInputProps {
  value: string[];
  onChange: (value: string[] | string) => void;
  options?: string[];
  placeholder?: string;
  disabled?: boolean;
  is_single?: boolean;
  className?: string;
  onBlur?: () => void;
  name?: string;
  id?: string;
}

export const MultiInput = forwardRef<HTMLInputElement, MultiInputProps>(
  (
    {
      value = [],
      onChange,
      options = [],
      placeholder,
      disabled,
      is_single = false,
      className,
      onBlur,
      name,
      id,
    },
    ref
  ) => {
    const [inputValue, setInputValue] = useState('');
    const [open, setOpen] = useState(false);
    const internalInputRef = useRef<HTMLInputElement | null>(null);

    const handleAddValue = (newValue: string) => {
      const trimmed = newValue.trim();
      if (is_single) {
        onChange(trimmed);
      } else {
        if (trimmed && !value.includes(trimmed)) {
          onChange([...value, trimmed]);
        }
      }
      setInputValue('');
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (is_single) {
          // For single-value mode, typing updates the value directly via onChange.
          // inputValue state is never set in is_single, so calling handleAddValue('')
          // would clear the field. Just close the popover.
          setOpen(false);
        } else {
          handleAddValue(inputValue);
          setOpen(false);
        }
      } else if (e.key === 'Backspace' && inputValue === '' && value.length > 0 && !is_single) {
        const lastValue = value[value.length - 1];
        if (lastValue) handleRemoveValue(lastValue);
      }
    };

    const handleRemoveValue = (valueToRemove: string) => {
      onChange(value.filter((v) => v !== valueToRemove));
    };

    const handleSelectOption = (option: string) => {
      handleAddValue(option);
      setOpen(false);
      internalInputRef.current?.focus();
    };

    const displayValue = is_single ? (Array.isArray(value) ? value[0] || '' : value) : inputValue;

    const currentValuesSet = new Set(value);

    const filteredOptions = options.filter(
      (option) =>
        !currentValuesSet.has(option) &&
        normalizeString(option).includes(normalizeString(displayValue))
    );

    return (
      <Popover open={open} onOpenChange={(newOpen) => !disabled && setOpen(newOpen)}>
        <PopoverTrigger asChild>
          <div
            role="combobox"
            aria-expanded={open}
            aria-haspopup="listbox"
            aria-controls="multi-input-options"
            className={cn(
              'flex flex-wrap items-center relative',
              FIELD_SURFACE,
              FIELD_COMBOBOX_SIZE,
              FIELD_FOCUS_WITHIN,
              disabled && 'cursor-not-allowed opacity-50 bg-muted',
              className // Apply className to container
            )}
            onClick={() => !disabled && internalInputRef.current?.focus()}
          >
            {!is_single &&
              value.map((item) => (
                <Badge key={item} variant="secondary" className="gap-1.5 pr-1 text-sm">
                  {item}
                  {!disabled && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveValue(item);
                      }}
                      className="rounded-full hover:bg-muted-foreground/20"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </Badge>
              ))}
            <Input
              ref={(node: HTMLInputElement | null) => {
                internalInputRef.current = node;
                if (typeof ref === 'function') ref(node);
                else if (ref) (ref as React.MutableRefObject<HTMLInputElement | null>).current = node;
              }}
              value={is_single ? (Array.isArray(value) ? value[0] || '' : value || '') : inputValue}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                if (is_single) {
                  onChange(e.target.value);
                } else {
                  setInputValue(e.target.value);
                }
              }}
              onBlur={onBlur} // Pass onBlur
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              disabled={disabled}
              className="flex-1 border-0 shadow-none rounded-none focus-visible:ring-0 focus-visible:border-transparent p-0 h-[1.875rem] md:h-[1.625rem] bg-transparent min-w-[100px]"
              name={name}
              id={id}
            />
          </div>
        </PopoverTrigger>
        <PopoverContent
          id="multi-input-options"
          className="w-[var(--radix-popover-trigger-width)] p-0"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <ScrollArea 
            className="w-full" 
            style={{ 
              height: filteredOptions.length > 5 ? '240px' : 'auto',
              maxHeight: '240px'
            }} 
            type="always"
          >
            <div role="listbox" className="p-1">
              {filteredOptions.length > 0 ? (
                filteredOptions.map((option) => (
                  <Button
                    key={option}
                    variant="ghost"
                    className="w-full justify-start h-auto min-h-9 py-2 px-3 font-normal text-left whitespace-normal break-words"
                    role="option"
                    onClick={() => handleSelectOption(option)}
                  >
                    {option}
                  </Button>
                ))

              ) : (
                <p className="p-2 text-center text-xs text-muted-foreground">
                  {options.length > 0 && currentValuesSet.size === options.length
                    ? 'Todas las opciones seleccionadas.'
                    : 'No hay opciones disponibles.'}
                </p>
              )}
              {displayValue &&
                !options.includes(displayValue) &&
                !currentValuesSet.has(displayValue) && (
                  <Button
                    variant="ghost"
                    className="w-full justify-start h-auto min-h-9 py-2 px-3 font-normal text-primary text-left whitespace-normal break-words"
                    role="option"
                    onClick={() => handleSelectOption(displayValue)}
                  >
                    Añadir &quot;{displayValue}&quot;
                  </Button>
                )}
            </div>
          </ScrollArea>
        </PopoverContent>
      </Popover>
    );
  }
);
MultiInput.displayName = 'MultiInput';


