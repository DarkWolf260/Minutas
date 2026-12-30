'use client';

import * as React from 'react';
import { useState, useMemo, useEffect, useCallback } from 'react';
import type {
  Template,
  TemplateConfig,
  FieldConfig,
  TextModifier,
  StatisticRule,
} from '@/lib/types';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { parseTemplate } from '@/lib/template-parser';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { STATISTICS_SECTIONS } from '@/lib/constants/statistics';
import { useFieldDefinitions } from '@/hooks/configuracion';
import {
  findVenezuelaState,
  formatMunicipalityOption,
  getMunicipalitiesForState,
  isLongMunicipioField,
  isMunicipiosField,
} from '@/lib/constants/venezuela';
import {
  BarChart3,
  Settings2,
  Plus,
  Trash2,
  ChevronDown,
  ChevronRight,
  Save,
  Search,
  Check,
  X,
  Copy,
  FileText,
  ArrowRight,
  Loader2,
  ChevronsUpDown,
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ConfirmDialog } from '@/components/ui/custom/confirm-dialog';
import { cn, normalizeString } from '@/lib/utils';
import { Switch } from '@/components/ui/switch';

const initialConfig: TemplateConfig = {
  fields: {},
  sections: [],
  layout: [],
};

const OPERATORS = [
  { value: '=', label: 'Es igual a (=)', shortLabel: '=' },
  { value: '!=', label: 'Es distinto de (!=)', shortLabel: '≠' },
  { value: 'filled', label: 'Está lleno', shortLabel: 'está lleno' },
  { value: 'empty', label: 'Está vacío', shortLabel: 'está vacío' },
  { value: 'not_empty', label: 'No está vacío', shortLabel: 'no está vacío' },
  { value: 'contains', label: 'Contiene', shortLabel: 'contiene' },
  { value: 'not_contains', label: 'No contiene', shortLabel: 'no contiene' },
  { value: 'starts_with', label: 'Empieza con', shortLabel: 'empieza con' },
  { value: 'ends_with', label: 'Termina con', shortLabel: 'termina con' },
  { value: 'extract_value', label: 'Extraer número', shortLabel: 'extraer núm.' },
  { value: '>', label: 'Mayor que (>)', shortLabel: '>' },
  { value: '<', label: 'Menor que (<)', shortLabel: '<' },
  { value: '>=', label: 'Mayor o igual (>=)', shortLabel: '≥' },
  { value: '<=', label: 'Menor o igual (<=)', shortLabel: '≤' },
] as const;

const VALUELESS_OPERATORS = new Set(['filled', 'empty', 'not_empty', 'extract_value']);

function operatorNeedsValue(operator?: string | null): boolean {
  return !VALUELESS_OPERATORS.has(operator || '=');
}

function getOperatorShortLabel(operator?: string | null): string {
  const op = OPERATORS.find((o) => o.value === (operator || '='));
  return op?.shortLabel ?? (operator || '=');
}

function splitCategoryLabel(fullLabel: string): { code: string; name: string } {
  const match = fullLabel.trim().match(/^([\d.]+)\s+(.+)$/);
  if (match && match[1] && match[2]) {
    return { code: match[1], name: match[2] };
  }
  return { code: '', name: fullLabel };
}

// Searchable Category Selector Component
const SearchableCategorySelector = React.memo(
  ({
    value,
    onSelect,
    placeholder = 'Selecciona una categoría...',
    className = '',
    customTrigger,
    disabled = false,
    allowNone = true,
  }: {
    value: string;
    onSelect: (val: string) => void;
    placeholder?: string;
    className?: string;
    customTrigger?: React.ReactNode;
    disabled?: boolean;
    allowNone?: boolean;
  }) => {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');

    useEffect(() => {
      if (!open) setSearch('');
    }, [open]);

    const filteredOptions = useMemo(() => {
      const lowerSearch = normalizeString(search);
      if (!lowerSearch) return STATISTICS_SECTIONS;

      return STATISTICS_SECTIONS.map((section) => ({
        ...section,
        items: section.items.filter(
          (item) =>
            normalizeString(item.label).includes(lowerSearch) ||
            normalizeString(item.code).includes(lowerSearch) ||
            normalizeString(section.title).includes(lowerSearch)
        ),
      })).filter((section) => section.items.length > 0);
    }, [search]);

    return (
      <Popover open={open} onOpenChange={disabled ? undefined : setOpen}>
        <PopoverTrigger asChild>
          {customTrigger || (
            <Button
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={open}
              disabled={disabled}
              className={cn(
                'w-full justify-between text-left font-normal h-9 text-xs rounded-lg bg-background',
                className,
                value === 'none' && 'text-muted-foreground'
              )}
            >
              <span className="truncate">{value === 'none' ? placeholder : value}</span>
              <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
            </Button>
          )}
        </PopoverTrigger>
        <PopoverContent className="w-[320px] sm:w-[400px] p-0" align="start">
          <div className="flex items-center border-b px-3">
            <Search className="mr-2 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <input
              className="flex h-9 w-full bg-transparent py-2 text-xs outline-none placeholder:text-muted-foreground"
              placeholder="Buscar categoría por código o nombre..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-5 w-5 rounded-full"
                onClick={() => setSearch('')}
                aria-label="Limpiar búsqueda"
              >
                <X className="h-3 w-3" />
              </Button>
            )}
          </div>
          <div className="max-h-[300px] overflow-y-auto overscroll-contain">
            <div className="p-1.5 space-y-2">
              {allowNone && (
                <button
                  type="button"
                  className={cn(
                    'relative flex w-full cursor-pointer select-none items-center rounded-md py-1.5 pl-7 pr-2 text-xs text-left outline-none hover:bg-accent hover:text-accent-foreground',
                    value === 'none' && 'bg-accent/60 text-accent-foreground font-medium'
                  )}
                  onClick={() => {
                    onSelect('none');
                    setOpen(false);
                  }}
                >
                  {value === 'none' && (
                    <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                  Ninguna (sin categoría por defecto)
                </button>
              )}

              {filteredOptions.length === 0 ? (
                <div className="py-6 text-center text-xs text-muted-foreground">
                  No se encontraron categorías.
                </div>
              ) : (
                filteredOptions.map((section) => (
                  <div key={section.title} className="space-y-0.5">
                    <div className="px-2 py-1 text-[11px] font-medium text-muted-foreground bg-muted/40 rounded-md">
                      {section.title}
                    </div>
                    {section.items.map((item) => {
                      const fullLabel = `${item.code} ${item.label}`;
                      const isSelected = value === fullLabel;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          className={cn(
                            'relative flex w-full cursor-pointer select-none items-center rounded-md py-1.5 pl-7 pr-2 text-xs text-left outline-none hover:bg-accent hover:text-accent-foreground',
                            isSelected && 'bg-accent text-accent-foreground font-medium'
                          )}
                          onClick={() => {
                            onSelect(fullLabel);
                            setOpen(false);
                          }}
                        >
                          {isSelected && (
                            <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
                              <Check className="h-3.5 w-3.5" />
                            </span>
                          )}
                          <span className="font-mono text-[11px] text-muted-foreground mr-2 shrink-0">
                            {item.code}
                          </span>
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </div>
        </PopoverContent>
      </Popover>
    );
  }
);
SearchableCategorySelector.displayName = 'SearchableCategorySelector';

// Searchable Field Selector Component
const SearchableFieldSelector = React.memo(
  ({
    value,
    fields,
    onSelect,
    disabled = false,
  }: {
    value: string;
    fields: string[];
    onSelect: (val: string) => void;
    disabled?: boolean;
  }) => {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');

    useEffect(() => {
      if (!open) setSearch('');
    }, [open]);

    const filteredFields = useMemo(() => {
      const q = normalizeString(search);
      if (!q) return fields;
      return fields.filter((f) => normalizeString(f).includes(q));
    }, [fields, search]);

    return (
      <Popover open={open} onOpenChange={disabled ? undefined : setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className={cn(
              'h-8 w-full justify-between text-left text-xs font-normal rounded-lg bg-background px-2.5',
              !value && 'text-muted-foreground'
            )}
          >
            <span className="truncate">{value || 'Campo...'}</span>
            <ChevronDown className="ml-1.5 h-3.5 w-3.5 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[280px] sm:w-[340px] p-0" align="start">
          <div className="flex items-center border-b px-3">
            <Search className="mr-2 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <input
              className="flex h-9 w-full bg-transparent py-2 text-xs outline-none placeholder:text-muted-foreground"
              placeholder="Buscar campo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-5 w-5 rounded-full"
                onClick={() => setSearch('')}
                aria-label="Limpiar búsqueda"
              >
                <X className="h-3 w-3" />
              </Button>
            )}
          </div>
          <div className="max-h-[260px] overflow-y-auto overscroll-contain">
            <div className="p-1.5 space-y-0.5">
              {filteredFields.length === 0 ? (
                <div className="py-5 text-center text-xs text-muted-foreground">
                  No hay campos que coincidan.
                </div>
              ) : (
                filteredFields.map((field) => {
                  const isSelected = value === field;
                  return (
                    <button
                      key={field}
                      type="button"
                      className={cn(
                        'relative flex w-full cursor-pointer select-none items-center rounded-md py-1.5 pl-7 pr-2 text-xs text-left hover:bg-accent hover:text-accent-foreground',
                        isSelected && 'bg-accent text-accent-foreground font-medium'
                      )}
                      onClick={() => {
                        onSelect(field);
                        setOpen(false);
                      }}
                    >
                      {isSelected && (
                        <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                      <span className="truncate">{field}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </PopoverContent>
      </Popover>
    );
  }
);
SearchableFieldSelector.displayName = 'SearchableFieldSelector';

// Compact Collapsible Rule Card
const RuleEditorCard = React.memo(
  ({
    id,
    rule,
    index,
    isExpanded,
    onToggleExpand,
    availableFields,
    localConfig,
    selectedState,
    isReadOnly,
    onUpdate,
    onDuplicate,
    onDelete,
  }: {
    id: string;
    rule: StatisticRule;
    index: number;
    isExpanded: boolean;
    onToggleExpand: (id: string) => void;
    availableFields: string[];
    localConfig: TemplateConfig;
    selectedState: string;
    isReadOnly: boolean;
    onUpdate: (id: string, updatedFields: Partial<StatisticRule>) => void;
    onDuplicate: (id: string) => void;
    onDelete: (id: string) => void;
  }) => {
    const currentCategories = rule.categories || (rule.category ? [rule.category] : []);
    const extraConditionsCount =
      (rule.conditions?.length || 0) + (rule.or_conditions?.length || 0);
    const needsVal = operatorNeedsValue(rule.operator);
    const isIncomplete = !rule.field_id || currentCategories.length === 0;

    const renderConditionRow = (
      cond: { field_id?: string | null; operator?: string | null; condition?: string | null },
      onChange: (field: string, val: string) => void,
      prefix: React.ReactNode,
      onRemove?: () => void
    ) => {
      const showValue = operatorNeedsValue(cond.operator);
      const baseFieldId = cond.field_id ? cond.field_id.replace(/\*$|\s*\(\d+\)$/, '') : '';
      const fieldConfig = cond.field_id
        ? localConfig.fields[cond.field_id] || localConfig.fields[baseFieldId]
        : undefined;
      const isDropdown = fieldConfig?.type === 'dropdown';
      const isMunicipios = isMunicipiosField(fieldConfig);
      const dropdownOptions = fieldConfig?.snippet_options || [];
      const municipioOptions = isMunicipios
        ? (() => {
            const useLong = isLongMunicipioField(fieldConfig);
            const list = getMunicipalitiesForState(selectedState).map((m) => ({
              id: m.id,
              label: formatMunicipalityOption(m.name, useLong),
            }));
            if (cond.condition && !list.some((o) => o.label === cond.condition)) {
              list.unshift({ id: '__current__', label: cond.condition });
            }
            return list;
          })()
        : [];
      const selectOptions =
        isDropdown && dropdownOptions.length > 0
          ? dropdownOptions.map((opt) => ({ id: opt.id, label: opt.label || '' }))
          : municipioOptions;

      return (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="flex items-center justify-between sm:w-14 shrink-0">
            {prefix}
            {onRemove && !isReadOnly && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="sm:hidden h-6 w-6 text-muted-foreground hover:text-destructive"
                onClick={onRemove}
                aria-label="Eliminar condición"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>

          <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center min-w-0">
            <div className={cn(showValue ? 'sm:col-span-5' : 'sm:col-span-7')}>
              <SearchableFieldSelector
                value={cond.field_id || ''}
                fields={availableFields}
                onSelect={(val) => onChange('field_id', val)}
                disabled={isReadOnly}
              />
            </div>

            <div className={cn(showValue ? 'sm:col-span-3' : 'sm:col-span-5')}>
              <Select
                value={cond.operator || '='}
                onValueChange={(val) => onChange('operator', val)}
                disabled={isReadOnly}
              >
                <SelectTrigger
                  className="h-8 w-full text-xs px-2.5 bg-background rounded-lg"
                  disabled={isReadOnly}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OPERATORS.map((op) => (
                    <SelectItem key={op.value} value={op.value} className="text-xs">
                      {op.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {showValue && (
              <div className="sm:col-span-4">
                {selectOptions.length > 0 ? (
                  <Select
                    value={cond.condition || ''}
                    onValueChange={(val) => onChange('condition', val)}
                    disabled={isReadOnly}
                  >
                    <SelectTrigger
                      className="h-8 text-xs w-full bg-background rounded-lg"
                      disabled={isReadOnly}
                    >
                      <SelectValue
                        placeholder={isMunicipios ? 'Selecciona municipio...' : 'Valor...'}
                      />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      {selectOptions.map((opt) => (
                        <SelectItem key={opt.id} value={opt.label} className="text-xs">
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    className="h-8 text-xs w-full bg-background rounded-lg"
                    placeholder="Valor..."
                    value={cond.condition || ''}
                    onChange={(e) => onChange('condition', e.target.value)}
                    disabled={isReadOnly}
                  />
                )}
              </div>
            )}
          </div>

          {onRemove && !isReadOnly ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="hidden sm:inline-flex h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
              onClick={onRemove}
              aria-label="Eliminar condición"
              title="Eliminar condición"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          ) : (
            !isReadOnly && extraConditionsCount > 0 && <div className="hidden sm:block w-7 shrink-0" />
          )}
        </div>
      );
    };

    return (
      <div
        className={cn(
          'rounded-xl border bg-card transition-colors',
          isExpanded ? 'border-primary/40 shadow-2xs' : 'border-border/75 hover:border-border'
        )}
      >
        {/* Summary Header Row */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onToggleExpand(id)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onToggleExpand(id);
            }
          }}
          className="flex items-center gap-2 px-3 py-2 cursor-pointer select-none"
        >
          <span className="text-muted-foreground shrink-0">
            {isExpanded ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </span>

          <span className="text-xs font-mono tabular-nums text-muted-foreground shrink-0 w-6">
            #{index + 1}
          </span>

          <div className="flex-1 min-w-0 flex flex-wrap items-center gap-1.5 text-xs">
            {rule.field_id ? (
              <>
                <span className="text-muted-foreground">Si</span>
                <span className="font-medium text-foreground bg-muted/60 px-1.5 py-0.5 rounded-md truncate max-w-[200px]">
                  {rule.field_id}
                </span>
                <span className="font-mono text-muted-foreground">
                  {getOperatorShortLabel(rule.operator)}
                </span>
                {needsVal && (
                  <span className="font-medium text-foreground truncate max-w-[160px]">
                    {rule.condition ? `«${rule.condition}»` : '(vacío)'}
                  </span>
                )}
                {extraConditionsCount > 0 && (
                  <Badge variant="secondary" className="text-[11px] font-mono tabular-nums px-1.5 py-0">
                    +{extraConditionsCount}
                  </Badge>
                )}
              </>
            ) : (
              <span className="text-muted-foreground">Condición sin configurar</span>
            )}

            <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0 mx-0.5" />

            {currentCategories.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1 min-w-0">
                {currentCategories.slice(0, 2).map((cat) => {
                  const { code, name } = splitCategoryLabel(cat);
                  return (
                    <Badge
                      key={cat}
                      variant="outline"
                      className="text-[11px] font-normal py-0 px-2 border-primary/25 bg-primary/5 text-foreground max-w-[240px]"
                    >
                      {code && (
                        <span className="font-mono text-primary mr-1 shrink-0">{code}</span>
                      )}
                      <span className="truncate">{name}</span>
                    </Badge>
                  );
                })}
                {currentCategories.length > 2 && (
                  <Badge variant="secondary" className="text-[11px] font-mono tabular-nums py-0 px-1.5">
                    +{currentCategories.length - 2}
                  </Badge>
                )}
              </div>
            ) : (
              <Badge
                variant="outline"
                className="text-[11px] font-normal py-0 px-2 text-amber-700 dark:text-amber-400 border-amber-500/30 bg-amber-500/5"
              >
                Sin categoría
              </Badge>
            )}

            {rule.disable_on_apoyo && (
              <Badge variant="secondary" className="text-[11px] font-normal py-0 px-1.5 text-muted-foreground">
                Omitir apoyo
              </Badge>
            )}

            {isIncomplete && !isExpanded && (
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" title="Regla incompleta" />
            )}
          </div>

          {!isReadOnly && (
            <div
              className="flex items-center gap-0.5 shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground hover:text-foreground"
                onClick={() => onDuplicate(id)}
                title="Duplicar regla"
                aria-label="Duplicar regla"
              >
                <Copy className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                onClick={() => onDelete(id)}
                title="Eliminar regla"
                aria-label="Eliminar regla"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>

        {/* Compact Expanded Editor */}
        {isExpanded && (
          <div className="border-t border-border/60 px-3.5 py-3 space-y-2.5 bg-muted/15">
            {/* Primary + secondary conditions aligned on a single grid */}
            <div className="space-y-2">
              {renderConditionRow(
                rule,
                (field, val) => onUpdate(id, { [field]: val }),
                <span className="text-xs font-medium text-primary">Si</span>
              )}

              {rule.conditions?.map((secCond, cIdx) => (
                <React.Fragment key={`and-${cIdx}`}>
                  {renderConditionRow(
                    secCond,
                    (field, val) => {
                      const next = [...(rule.conditions || [])];
                      next[cIdx] = { ...next[cIdx], [field]: val };
                      onUpdate(id, { conditions: next });
                    },
                    <span className="text-xs font-medium text-primary/80">Y</span>,
                    () => {
                      const next = [...(rule.conditions || [])];
                      next.splice(cIdx, 1);
                      onUpdate(id, { conditions: next });
                    }
                  )}
                </React.Fragment>
              ))}

              {rule.or_conditions?.map((orCond, cIdx) => (
                <React.Fragment key={`or-${cIdx}`}>
                  {renderConditionRow(
                    orCond,
                    (field, val) => {
                      const next = [...(rule.or_conditions || [])];
                      next[cIdx] = { ...next[cIdx], [field]: val };
                      onUpdate(id, { or_conditions: next });
                    },
                    <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                      O
                    </span>,
                    () => {
                      const next = [...(rule.or_conditions || [])];
                      next.splice(cIdx, 1);
                      onUpdate(id, { or_conditions: next });
                    }
                  )}
                </React.Fragment>
              ))}

              {!isReadOnly && (
                <div className="flex items-center gap-1.5 sm:pl-16 pt-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground rounded-md border border-border/60 bg-background/60"
                    onClick={() => {
                      const next = [
                        ...(rule.conditions || []),
                        { field_id: '', operator: '=' as const, condition: '' },
                      ];
                      onUpdate(id, { conditions: next as any });
                    }}
                  >
                    <Plus className="h-3 w-3 mr-1" />Y (AND)
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground rounded-md border border-border/60 bg-background/60"
                    onClick={() => {
                      const next = [
                        ...(rule.or_conditions || []),
                        { field_id: '', operator: '=' as const, condition: '' },
                      ];
                      onUpdate(id, { or_conditions: next as any });
                    }}
                  >
                    <Plus className="h-3 w-3 mr-1" />O (OR)
                  </Button>
                </div>
              )}
            </div>

            {/* Sumar (Categories) inline row */}
            <div className="flex flex-col sm:flex-row sm:items-start gap-2 pt-2 border-t border-border/50">
              <span className="text-xs font-medium text-muted-foreground sm:w-14 shrink-0 sm:pt-1">
                Sumar
              </span>

              <div className="flex-1 flex flex-wrap items-center gap-1.5 min-w-0">
                {currentCategories.map((cat) => {
                  const { code, name } = splitCategoryLabel(cat);
                  return (
                    <Badge
                      key={cat}
                      variant="secondary"
                      className="bg-background border border-border/80 text-foreground text-xs font-normal py-0.5 pl-2 pr-1 rounded-md flex items-center gap-1.5 max-w-full"
                    >
                      {code && (
                        <span className="font-mono text-primary text-[11px] shrink-0">{code}</span>
                      )}
                      <span className="truncate max-w-[260px]">{name}</span>
                      {!isReadOnly && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = currentCategories.filter((c) => c !== cat);
                            onUpdate(id, { categories: next });
                          }}
                          className="p-0.5 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
                          aria-label={`Quitar categoría ${cat}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </Badge>
                  );
                })}

                {!isReadOnly ? (
                  <SearchableCategorySelector
                    value="none"
                    allowNone={false}
                    onSelect={(val) => {
                      if (val !== 'none' && !currentCategories.includes(val)) {
                        onUpdate(id, { categories: [...currentCategories, val] });
                      }
                    }}
                    disabled={isReadOnly}
                    customTrigger={
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2.5 text-xs font-medium rounded-md bg-background"
                      >
                        <Plus className="h-3 w-3 mr-1" />
                        Añadir categoría
                      </Button>
                    }
                  />
                ) : (
                  currentCategories.length === 0 && (
                    <span className="text-xs text-muted-foreground">Sin categorías asignadas</span>
                  )
                )}
              </div>
            </div>

            {/* Compact Apoyo toggle */}
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-border/50 sm:pl-16">
              <Label
                htmlFor={`disable-rule-apoyo-${id}`}
                className="text-xs font-normal text-muted-foreground cursor-pointer"
              >
                Omitir esta regla si el reporte es «Apoyo institucional»
              </Label>
              <Switch
                id={`disable-rule-apoyo-${id}`}
                checked={!!rule.disable_on_apoyo}
                onCheckedChange={(checked) => onUpdate(id, { disable_on_apoyo: checked })}
                disabled={isReadOnly}
              />
            </div>
          </div>
        )}
      </div>
    );
  },
  (prevProps, nextProps) => {
    return (
      prevProps.rule === nextProps.rule &&
      prevProps.index === nextProps.index &&
      prevProps.isExpanded === nextProps.isExpanded &&
      prevProps.isReadOnly === nextProps.isReadOnly &&
      prevProps.availableFields === nextProps.availableFields &&
      prevProps.localConfig === nextProps.localConfig &&
      prevProps.selectedState === nextProps.selectedState
    );
  }
);
RuleEditorCard.displayName = 'RuleEditorCard';

export function TemplateEditor({
  template,
  config,
  onTemplateChange,
  isReadOnly = false,
  onOpenBuilder,
  onOpenVisualCreator,
}: {
  template: Template;
  config: TemplateConfig;
  onTemplateChange: (template: Template) => void | boolean | Promise<void | boolean>;
  isReadOnly?: boolean;
  onOpenBuilder?: () => void;
  onOpenVisualCreator?: () => void;
}) {
  const handleOpenBuilder = onOpenBuilder || onOpenVisualCreator;
  const { definitions } = useFieldDefinitions();

  const [localTemplate, setLocalTemplate] = useState<Template>(() => {
    const rules = template.statistics_rules || [];
    const metaRule = rules.find((r) => r.field_id === '__meta__');
    const disableMain = metaRule
      ? (metaRule as any).disable_main_stat_on_apoyo
      : template.disable_main_stat_on_apoyo;
    const disabledSubs = metaRule
      ? (metaRule as any).disabled_sub_categories_on_apoyo
      : template.disabled_sub_categories_on_apoyo;
    return {
      ...template,
      disable_main_stat_on_apoyo: disableMain ?? false,
      disabled_sub_categories_on_apoyo: disabledSubs ?? [],
      statistics_rules: rules.filter((r) => r.field_id !== '__meta__'),
    };
  });

  const [localRules, setLocalRules] = useState<{ id: string; rule: StatisticRule }[]>(() => {
    const rules = template.statistics_rules || [];
    return rules
      .filter((r) => r.field_id !== '__meta__')
      .map((r, i) => ({
        id: `rule-${template.id}-${i}-${Math.random()}`,
        rule: r,
      }));
  });

  const [expandedRuleIds, setExpandedRuleIds] = useState<Set<string>>(() => new Set());
  const [ruleSearch, setRuleSearch] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isConfirmBuilderOpen, setIsConfirmBuilderOpen] = useState(false);

  const [localConfig, setLocalConfig] = useState<TemplateConfig>(() => {
    return JSON.parse(JSON.stringify({ ...initialConfig, ...(config || {}) }));
  });
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    const result = parseTemplate(template.content);
    const {
      fieldNames,
      fieldTypes,
      templateOptions,
      fieldModifiers,
      fieldWidths,
      requiredFields,
      defaultValues,
      predefinedValues,
      sections: parsedSections,
    } = result;

    const parsedFields: Record<string, FieldConfig> = {};
    fieldNames.forEach((name) => {
      const parsedOptions = templateOptions.get(name);
      parsedFields[name] = {
        label: name,
        type: fieldTypes.get(name) || 'text',
        required: requiredFields.has(name),
        default_value: defaultValues.get(name),
        value: predefinedValues.get(name),
        modifiers: (fieldModifiers.get(name) || []) as TextModifier[],
        is_full_width: fieldWidths.get(name) || false,
        ...(parsedOptions ? { snippet_options: parsedOptions } : {}),
      };
    });

    setLocalConfig((prev) => {
      const mergedFields = { ...prev.fields };

      Object.keys(parsedFields).forEach((id) => {
        const existingField = mergedFields[id];
        const newField = parsedFields[id]!;

        mergedFields[id] = {
          ...(existingField || { type: 'text', label: id }),
          ...newField,
          label:
            existingField?.label && existingField.label !== id
              ? existingField.label
              : newField.label,
        };
      });

      return {
        ...prev,
        fields: mergedFields,
        sections: prev.sections?.length > 0 ? prev.sections : parsedSections,
      };
    });

    const rules = template.statistics_rules || [];
    const metaRule = rules.find((r) => r.field_id === '__meta__');
    const disableMain = metaRule
      ? (metaRule as any).disable_main_stat_on_apoyo
      : template.disable_main_stat_on_apoyo;
    const disabledSubs = metaRule
      ? (metaRule as any).disabled_sub_categories_on_apoyo
      : template.disabled_sub_categories_on_apoyo;

    setLocalTemplate({
      ...template,
      disable_main_stat_on_apoyo: disableMain ?? false,
      disabled_sub_categories_on_apoyo: disabledSubs ?? [],
      statistics_rules: rules.filter((r) => r.field_id !== '__meta__'),
    });

    const filteredRules = rules.filter((r) => r.field_id !== '__meta__');
    setLocalRules((prev) => {
      const firstItem = prev[0];
      const isSameTemplate = !!firstItem && firstItem.id.startsWith(`rule-${template.id}-`);
      return filteredRules.map((r, i) => {
        const existing = prev[i];
        if (isSameTemplate && existing) {
          return { id: existing.id, rule: r };
        }
        return {
          id: `rule-${template.id}-${i}-${Math.random()}`,
          rule: r,
        };
      });
    });

    setRuleSearch('');
    setHasChanges(false);
  }, [template]);

  const handleToggleRuleExpand = useCallback((id: string) => {
    setExpandedRuleIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleUpdateRule = useCallback((id: string, updatedFields: Partial<StatisticRule>) => {
    setLocalRules((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, rule: { ...item.rule, ...updatedFields } } : item
      )
    );
    setHasChanges(true);
  }, []);

  const handleDeleteRule = useCallback((id: string) => {
    setLocalRules((prev) => prev.filter((item) => item.id !== id));
    setExpandedRuleIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    setHasChanges(true);
  }, []);

  const handleDuplicateRule = useCallback((id: string) => {
    const newId = `rule-dup-${Date.now()}-${Math.random()}`;
    setLocalRules((prev) => {
      const idx = prev.findIndex((item) => item.id === id);
      if (idx === -1) return prev;
      const targetItem = prev[idx];
      if (!targetItem) return prev;
      const ruleToDuplicate = JSON.parse(JSON.stringify(targetItem.rule));
      const newRules = [...prev];
      newRules.splice(idx + 1, 0, { id: newId, rule: ruleToDuplicate });
      return newRules;
    });
    setExpandedRuleIds((prev) => new Set(prev).add(newId));
    setHasChanges(true);
    toast.success('Regla duplicada');
  }, []);

  const handleAddRule = useCallback(() => {
    const newId = `rule-new-${Date.now()}-${Math.random()}`;
    setLocalRules((prev) => [
      ...prev,
      {
        id: newId,
        rule: { field_id: '', operator: '=', condition: '', categories: [] },
      },
    ]);
    setExpandedRuleIds((prev) => new Set(prev).add(newId));
    setRuleSearch('');
    setHasChanges(true);
  }, []);

  const handleSaveChanges = async (): Promise<boolean> => {
    if (isReadOnly || isSaving) return false;

    const cleanSubCategories = (localTemplate.statistics_sub_categories || []).filter(
      (s) => s.trim().length > 0
    );
    const subSet = new Set(cleanSubCategories);
    const cleanDisabledSubs = (localTemplate.disabled_sub_categories_on_apoyo || []).filter((s) =>
      subSet.has(s)
    );
    const cleanDisableMain = localTemplate.statistics_category
      ? !!localTemplate.disable_main_stat_on_apoyo
      : false;

    const cleanRules = localRules.map(({ rule }) => {
      const { category: _legacy, ...rest } = rule;
      return rest;
    });

    const metaRule = {
      field_id: '__meta__',
      disable_main_stat_on_apoyo: cleanDisableMain,
      disabled_sub_categories_on_apoyo: cleanDisabledSubs,
    };

    const finalTemplate: Template = {
      ...localTemplate,
      statistics_sub_categories: cleanSubCategories,
      disable_main_stat_on_apoyo: cleanDisableMain,
      disabled_sub_categories_on_apoyo: cleanDisabledSubs,
      statistics_rules: [...cleanRules, metaRule] as StatisticRule[],
    };

    setIsSaving(true);
    try {
      const result = onTemplateChange(finalTemplate);
      if (result && typeof (result as Promise<void | boolean>).then === 'function') {
        const ok = await result;
        if (ok === false) return false;
      } else if (result === false) {
        return false;
      } else {
        toast.success('Cambios guardados correctamente');
      }
      setHasChanges(false);
      return true;
    } catch (error) {
      console.error('Error guardando configuración de plantilla:', error);
      toast.error('No se pudieron guardar los cambios.');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleClickOpenBuilder = () => {
    if (!handleOpenBuilder) return;
    if (hasChanges && !isReadOnly) {
      setIsConfirmBuilderOpen(true);
      return;
    }
    handleOpenBuilder();
  };

  const selectedState = useMemo(() => {
    const templateCandidates = [
      localConfig.fields['Estado']?.value,
      localConfig.fields['estado']?.value,
      localConfig.fields['ZOEDAN']?.value,
      definitions?.Estado?.value,
      definitions?.ZOEDAN?.value,
    ];
    for (const candidate of templateCandidates) {
      if (typeof candidate === 'string' && candidate.trim() && findVenezuelaState(candidate)) {
        return candidate.trim();
      }
    }
    return 'Anzoátegui';
  }, [localConfig.fields, definitions]);

  const availableFields = useMemo(() => {
    const fields = Object.keys(localConfig.fields);
    const repeatableFields = new Set<string>();

    (localConfig.sections || []).forEach((sec) => {
      if (sec.is_repeatable && sec.field_ids) {
        sec.field_ids.forEach((id) => repeatableFields.add(id));
      }
    });

    const result = [...fields];
    repeatableFields.forEach((id) => {
      result.push(`${id}*`);
      result.push(`${id} (1)`);
    });

    return result.sort();
  }, [localConfig.fields, localConfig.sections]);

  const filteredRules = useMemo(() => {
    const q = normalizeString(ruleSearch);
    if (!q) return localRules;
    return localRules.filter(({ rule }) => {
      const cats = (rule.categories || (rule.category ? [rule.category] : [])).join(' ');
      const extraConds = [...(rule.conditions || []), ...(rule.or_conditions || [])]
        .map((c) => `${c.field_id || ''} ${c.condition || ''}`)
        .join(' ');
      const haystack = `${rule.field_id || ''} ${rule.condition || ''} ${cats} ${extraConds}`;
      return normalizeString(haystack).includes(q);
    });
  }, [localRules, ruleSearch]);

  const subCategories = (localTemplate.statistics_sub_categories || []).filter(
    (s) => s.trim().length > 0
  );
  const allExpanded =
    localRules.length > 0 && localRules.every((r) => expandedRuleIds.has(r.id));

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-hidden pb-16 sm:pb-0">
      <Card className="border-border/80 shadow-xs overflow-hidden flex-1 flex flex-col min-h-0 rounded-xl bg-card">
        {/* Compact Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-border/70 bg-card shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Settings2 className="h-4 w-4" />
            </div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 min-w-0">
              <h2 className="text-sm font-semibold text-foreground">Editor de plantilla</h2>
              <span className="text-xs text-muted-foreground font-mono tabular-nums">
                {Object.keys(localConfig.fields).length} campos · {localRules.length}{' '}
                {localRules.length === 1 ? 'regla' : 'reglas'}
              </span>
              {hasChanges && !isReadOnly && (
                <Badge
                  variant="outline"
                  className="text-[11px] font-medium py-0 px-2 border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                >
                  Sin guardar
                </Badge>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {handleOpenBuilder && !isReadOnly && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleClickOpenBuilder}
                disabled={isSaving}
                className="h-8 px-3 text-xs font-medium rounded-lg gap-1.5"
                title="Abrir esta plantilla en el Constructor"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Editar en constructor</span>
              </Button>
            )}

            <Button
              type="button"
              size="sm"
              variant={hasChanges && !isReadOnly ? 'default' : 'secondary'}
              onClick={() => void handleSaveChanges()}
              disabled={!hasChanges || isReadOnly || isSaving}
              className="h-8 px-3.5 text-xs font-medium rounded-lg gap-1.5"
            >
              {isSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>
                {isReadOnly
                  ? 'Solo lectura'
                  : isSaving
                    ? 'Guardando...'
                    : hasChanges
                      ? 'Guardar cambios'
                      : 'Guardado'}
              </span>
            </Button>
          </div>
        </div>

        {/* Full-Width 2-Panel Split */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
          {/* Left Inspector Panel: Datos generales y estadísticas base */}
          <aside className="lg:w-[360px] xl:w-[400px] shrink-0 border-b lg:border-b-0 lg:border-r border-border/70 bg-muted/20 lg:overflow-y-auto overscroll-contain p-5 space-y-5">
            {/* Nombre */}
            <div className="space-y-1.5">
              <Label htmlFor="template-name" className="text-xs font-medium text-foreground">
                Nombre de la plantilla
              </Label>
              <Textarea
                id="template-name"
                rows={2}
                value={localTemplate.name}
                onChange={(e) => {
                  setLocalTemplate((p) => ({ ...p, name: e.target.value }));
                  setHasChanges(true);
                }}
                disabled={isReadOnly}
                placeholder="Ej: Atención prehospitalaria y traslado"
                className="min-h-[60px] py-2 text-sm leading-snug resize-none bg-background rounded-lg"
              />
            </div>

            {/* Categoría principal */}
            <div className="space-y-2 pt-4 border-t border-border/60">
              <Label htmlFor="stats-category" className="text-xs font-medium text-foreground">
                Categoría estadística principal
              </Label>
              <SearchableCategorySelector
                value={localTemplate.statistics_category || 'none'}
                onSelect={(val) => {
                  const nextCategory = val === 'none' ? '' : val;
                  setLocalTemplate((p) => ({
                    ...p,
                    statistics_category: nextCategory,
                    disable_main_stat_on_apoyo: nextCategory ? p.disable_main_stat_on_apoyo : false,
                  }));
                  setHasChanges(true);
                }}
                disabled={isReadOnly}
              />

              {Boolean(localTemplate.statistics_category) && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <Label
                    htmlFor="disable-main-stat-on-apoyo"
                    className="text-xs font-normal text-muted-foreground cursor-pointer"
                  >
                    Omitir si es «Apoyo institucional»
                  </Label>
                  <Switch
                    id="disable-main-stat-on-apoyo"
                    checked={!!localTemplate.disable_main_stat_on_apoyo}
                    onCheckedChange={(checked) => {
                      setLocalTemplate((p) => ({
                        ...p,
                        disable_main_stat_on_apoyo: checked,
                      }));
                      setHasChanges(true);
                    }}
                    disabled={isReadOnly}
                  />
                </div>
              )}
            </div>

            {/* Sub-categorías adicionales */}
            <div className="space-y-2.5 pt-4 border-t border-border/60">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Label className="text-xs font-medium text-foreground">Sub-categorías</Label>
                  {subCategories.length > 0 && (
                    <Badge variant="secondary" className="text-[11px] font-mono tabular-nums px-1.5 py-0">
                      {subCategories.length}
                    </Badge>
                  )}
                </div>

                {!isReadOnly && (
                  <SearchableCategorySelector
                    value="none"
                    allowNone={false}
                    onSelect={(val) => {
                      if (val === 'none') return;
                      if (subCategories.includes(val)) {
                        toast.info('Esa sub-categoría ya está agregada.');
                        return;
                      }
                      setLocalTemplate((p) => ({
                        ...p,
                        statistics_sub_categories: [...subCategories, val],
                      }));
                      setHasChanges(true);
                    }}
                    disabled={isReadOnly}
                    customTrigger={
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2.5 text-xs font-medium rounded-lg gap-1 bg-background"
                      >
                        <Plus className="h-3 w-3" />
                        Añadir
                      </Button>
                    }
                  />
                )}
              </div>

              {subCategories.length > 0 ? (
                <div className="space-y-2">
                  {subCategories.map((sub) => {
                    const { code, name } = splitCategoryLabel(sub);
                    const isDisabledOnApoyo = (
                      localTemplate.disabled_sub_categories_on_apoyo || []
                    ).includes(sub);

                    return (
                      <div
                        key={sub}
                        className="rounded-lg border border-border/70 bg-background px-2.5 py-2 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-xs leading-snug min-w-0">
                            {code && (
                              <span className="font-mono text-primary font-medium mr-1.5">
                                {code}
                              </span>
                            )}
                            <span className="text-foreground">{name}</span>
                          </div>
                          {!isReadOnly && (
                            <Button
                              type="button"
                              size="icon-sm"
                              variant="ghost"
                              className="h-6 w-6 text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0 -mr-1 -mt-0.5"
                              onClick={() => {
                                setLocalTemplate((p) => ({
                                  ...p,
                                  statistics_sub_categories: subCategories.filter(
                                    (item) => item !== sub
                                  ),
                                  disabled_sub_categories_on_apoyo: (
                                    p.disabled_sub_categories_on_apoyo || []
                                  ).filter((item) => item !== sub),
                                }));
                                setHasChanges(true);
                              }}
                              aria-label={`Eliminar sub-categoría ${sub}`}
                              title="Eliminar sub-categoría"
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/50">
                          <span className="text-[11px] text-muted-foreground">
                            Omitir en apoyo
                          </span>
                          <Switch
                            checked={isDisabledOnApoyo}
                            onCheckedChange={(checked) => {
                              const current = localTemplate.disabled_sub_categories_on_apoyo || [];
                              const next = checked
                                ? current.includes(sub)
                                  ? current
                                  : [...current, sub]
                                : current.filter((c) => c !== sub);
                              setLocalTemplate((p) => ({
                                ...p,
                                disabled_sub_categories_on_apoyo: next,
                              }));
                              setHasChanges(true);
                            }}
                            disabled={isReadOnly}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Ninguna adicional por defecto.</p>
              )}
            </div>
          </aside>

          {/* Right Panel: Reglas condicionales */}
          <section className="flex-1 min-w-0 flex flex-col min-h-0 bg-background lg:overflow-hidden">
            {/* Rules Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-3 border-b border-border/60 shrink-0">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-primary shrink-0" />
                <h3 className="text-sm font-semibold text-foreground">Reglas condicionales</h3>
                {localRules.length > 0 && (
                  <Badge variant="secondary" className="text-[11px] font-mono tabular-nums px-1.5 py-0">
                    {localRules.length}
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {localRules.length > 3 && (
                  <div className="relative w-44 sm:w-52">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      value={ruleSearch}
                      onChange={(e) => setRuleSearch(e.target.value)}
                      placeholder="Filtrar reglas..."
                      className="pl-8 h-8 text-xs rounded-lg bg-background"
                    />
                  </div>
                )}

                {localRules.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground rounded-lg gap-1"
                    onClick={() => {
                      if (allExpanded) {
                        setExpandedRuleIds(new Set());
                      } else {
                        setExpandedRuleIds(new Set(localRules.map((r) => r.id)));
                      }
                    }}
                  >
                    <ChevronsUpDown className="h-3.5 w-3.5" />
                    <span>{allExpanded ? 'Colapsar' : 'Expandir'}</span>
                  </Button>
                )}

                {!isReadOnly && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 px-3 text-xs font-medium rounded-lg gap-1"
                    onClick={handleAddRule}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Nueva regla
                  </Button>
                )}
              </div>
            </div>

            {/* Rules List */}
            <div className="flex-1 min-h-0 lg:overflow-y-auto overscroll-contain p-5">
              {localRules.length === 0 ? (
                <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center gap-3 px-6">
                  <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center text-muted-foreground">
                    <BarChart3 className="h-5 w-5" />
                  </div>
                  <div className="space-y-1 max-w-sm">
                    <p className="text-sm font-medium text-foreground">Sin reglas condicionales</p>
                    <p className="text-xs text-muted-foreground">
                      Asigna categorías estadísticas automáticamente según las respuestas del formulario.
                    </p>
                  </div>
                  {!isReadOnly && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 px-3.5 text-xs font-medium rounded-lg gap-1.5 mt-1"
                      onClick={handleAddRule}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Crear primera regla
                    </Button>
                  )}
                </div>
              ) : filteredRules.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-xs text-muted-foreground">
                    No se encontraron reglas para «{ruleSearch}».
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 pb-4">
                  {filteredRules.map((item) => {
                    const originalIdx = localRules.findIndex((r) => r.id === item.id);
                    return (
                      <RuleEditorCard
                        key={item.id}
                        id={item.id}
                        rule={item.rule}
                        index={originalIdx === -1 ? 0 : originalIdx}
                        isExpanded={expandedRuleIds.has(item.id)}
                        onToggleExpand={handleToggleRuleExpand}
                        availableFields={availableFields}
                        localConfig={localConfig}
                        selectedState={selectedState}
                        isReadOnly={isReadOnly}
                        onUpdate={handleUpdateRule}
                        onDuplicate={handleDuplicateRule}
                        onDelete={handleDeleteRule}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      </Card>

      <ConfirmDialog
        open={isConfirmBuilderOpen}
        onOpenChange={setIsConfirmBuilderOpen}
        title="Tienes cambios sin guardar"
        message="¿Quieres guardar los cambios de configuración antes de abrir el Constructor de plantilla?"
        confirmText="Guardar y abrir constructor"
        cancelText="Seguir editando"
        onConfirm={() => {
          void handleSaveChanges().then((saved) => {
            if (saved && handleOpenBuilder) {
              handleOpenBuilder();
            }
          });
        }}
      />
    </div>
  );
}
