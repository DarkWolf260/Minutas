import React, { useMemo } from 'react';
import { useFieldArray, Control } from 'react-hook-form';
import { PlusCircle, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
    SectionConfig,
    form_dataRecord,
} from '@/lib/types';
import { ReportFormField } from '../fields/report-form-field';
import { isAddressField } from '@/lib/constants/addresses';
import { shouldHidePredefinedField } from '@/lib/constants/predefined-fields';
import { SectionRenderer, SectionRendererProps } from '../section-renderer';

export function RepeatableSectionRenderer(props: SectionRendererProps) {
    const {
        section,
        config,
        control,
        disabled,
        roles,
        rolesLoaded,
        activeGuardStaff,
        predefinedValues,
        units,
        setValue,
        settings,
        isNested,
        pathPrefix = '',
    } = props;

    if (!control || !control.register) {
        return null;
    }

    const fieldNamePrefix = pathPrefix
        ? `${pathPrefix}.${section.id}`
        : section.id;

    const layoutItems = section.layout && section.layout.length > 0 ? section.layout : section.field_ids;
    if (layoutItems.length === 0 && !section.label && !section.is_separator) {
        return null;
    }

    const { fields, append, remove } = useFieldArray({
        control,
        name: fieldNamePrefix,
    });

    const defaultItem = useMemo(
        () =>
            section.field_ids.reduce(
                (acc: form_dataRecord, field_id: string) => ({
                    ...acc,
                    [field_id]: predefinedValues.hasOwnProperty(field_id)
                        ? JSON.parse(JSON.stringify(predefinedValues[field_id]))
                        : '',
                }),
                {}
            ),
        [section.field_ids, predefinedValues]
    );

    // Simplified UI for single-field repeatable sections
    if (section.field_ids.length === 1) {
        const field_id = section.field_ids[0];
        if (!field_id) return null;
        const fieldConfig = (config.fields || {})[field_id];
        if (!fieldConfig) return null;
        if (shouldHidePredefinedField(field_id, fieldConfig, settings, predefinedValues)) return null;

        const isFullWidth =
            fieldConfig.type === 'textarea' || fieldConfig.is_full_width;

        const defaultSingleFieldItem: form_dataRecord = { [field_id]: '' };

        return (
            <div
                className={cn(
                    'space-y-4',
                    !isNested && 'pt-4',
                    isNested && isFullWidth && 'report-form-full',
                    props.wrapperClassName
                )}
            >
                {section.label &&
                    (isNested ? (
                        <span className="text-sm font-semibold leading-none text-foreground block">
                            {section.label}
                            {fieldConfig.required && (
                                <span className="text-destructive ml-1">*</span>
                            )}
                        </span>
                    ) : (
                        <div className="flex items-center gap-2.5 pb-2.5 mb-1 border-b border-border/70">
                            <span className="w-1 h-4 bg-primary rounded-full shrink-0" />
                            <h3 className="text-base md:text-sm font-bold tracking-tight text-primary">
                                {section.label}
                                {fieldConfig.required && (
                                    <span className="text-destructive ml-1">*</span>
                                )}
                            </h3>
                        </div>
                    ))}
                <div className="space-y-2.5">
                    {fields.map((item, index) => (
                        <div key={item.id} className="flex items-start gap-2 w-full min-w-0">
                            <div className="flex-1 min-w-0">
                                <ReportFormField
                                    path={`${fieldNamePrefix}.${index}.${field_id}`}
                                    control={control}
                                    field_id={field_id}
                                    fieldConfig={fieldConfig}
                                    roles={roles}
                                    rolesLoaded={rolesLoaded}
                                    units={units}
                                    activeGuardStaff={activeGuardStaff}
                                    setValue={setValue}
                                    settings={settings}
                                    disabled={disabled}
                                />
                            </div>
                            {!disabled && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-11 w-11 md:h-9 md:w-9 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
                                    onClick={() => remove(index)}
                                >
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            )}
                        </div>
                    ))}
                </div>
                {!disabled && (
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => append(defaultSingleFieldItem)}
                        className="h-11 md:h-9 rounded-lg border-[hsl(214_24%_80%)] dark:border-border bg-white dark:bg-background px-3.5 text-sm font-medium text-foreground hover:border-primary/50 hover:bg-primary/5 hover:text-primary shadow-none"
                    >
                        <PlusCircle className="h-4 w-4 text-primary" />
                        <span>
                            Añadir {fieldConfig.label === fieldConfig.label.toUpperCase() ? fieldConfig.label.toLowerCase() : fieldConfig.label}
                        </span>
                    </Button>
                )}
            </div>
        );
    }

    const isFullWidth = section.field_ids.some((fid: string) => {
        const fc = config.fields[fid];
        return fc?.type === 'textarea' || fc?.is_full_width;
    });

    // Simplified UI for multi-field repeatable sections
    return (
        <div
            className={cn(
                'space-y-4',
                !isNested && 'pt-4',
                isNested && isFullWidth && 'report-form-full',
                props.wrapperClassName
            )}
        >
            {section.label && (
                <div className="flex items-center gap-2.5 pb-2.5 mb-1 border-b border-border/70">
                    <span className="w-1 h-4 bg-primary rounded-full shrink-0" />
                    <h3 className="text-base md:text-sm font-bold tracking-tight text-primary">
                        {section.label}
                    </h3>
                </div>
            )}
            <div className="space-y-3">
                {fields.map((field, index) => (
                    <div
                        key={field.id}
                        className="p-4 rounded-lg border border-border/80 bg-muted/20 flex flex-col gap-3"
                    >
                        <div className="flex items-center justify-between">
                            <h4 className="text-sm font-semibold text-foreground">
                                {section.repeatable_item_label &&
                                section.repeatable_item_label.toLowerCase() !== (section.label || '').toLowerCase() &&
                                section.repeatable_item_label.toLowerCase() !== (section.plural_title || '').toLowerCase()
                                    ? `${section.repeatable_item_label} #${String(
                                        index + 1
                                    ).padStart(2, '0')}`
                                    : `#${String(index + 1).padStart(2, '0')}`}
                            </h4>
                            {!disabled && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 -mr-1.5 -mt-1.5"
                                    onClick={() => remove(index)}
                                >
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            )}
                        </div>
                        <div className="report-form-grid">
                            {(section.layout && section.layout.length > 0 ? section.layout : section.field_ids).map(
                                (field_id: string, fIdx: number) => {
                                    if (
                                        field_id.startsWith('section_') ||
                                        field_id.startsWith('sec_') ||
                                        field_id.startsWith('cond_')
                                    ) {
                                        // This is a nested section, render it.
                                        const nestedSection = config.sections.find(
                                            (s: SectionConfig) => s.id === field_id
                                        );
                                        if (!nestedSection) return null;

                                        return (
                                            <div
                                                key={`${field_id}-${fIdx}`}
                                                className="report-form-full"
                                            >
                                                <SectionRenderer
                                                    section={nestedSection}
                                                    config={config}
                                                    control={control}
                                                    disabled={disabled}
                                                    roles={roles}
                                                    rolesLoaded={rolesLoaded}
                                                    activeGuardStaff={activeGuardStaff}
                                                    predefinedValues={predefinedValues}
                                                    units={units}
                                                    setValue={setValue}
                                                    settings={settings}
                                                    isNested={true}
                                                    pathPrefix={`${fieldNamePrefix}.${index}`}
                                                />
                                            </div>
                                        );
                                    }

                                    // Skip derived property fields (e.g. "Director.sex")
                                    if (field_id.includes('.')) return null;

                                    // Skip system/dynamic fields (enc, pie, usuario, estatus)
                                    const SYSTEM_TAGS = new Set(['enc', 'pie', 'usuario', 'estatus']);
                                    if (SYSTEM_TAGS.has(field_id.toLowerCase())) return null;

                                    const fieldConfig = (config.fields || {})[field_id];
                                    if (!fieldConfig) return null;
                                    if (shouldHidePredefinedField(field_id, fieldConfig, settings, predefinedValues)) return null;
                                    const isFullWidth =
                                        fieldConfig.type === 'textarea' || fieldConfig.is_full_width;
                                    const path = `${fieldNamePrefix}.${index}.${field_id}`;

                                    return (
                                        <div
                                            key={field_id}
                                            className={cn(
                                                'space-y-2 md:space-y-1.5',
                                                isFullWidth && 'report-form-full'
                                            )}
                                        >
                                            {(() => {
                                                const normalized = field_id.toLowerCase().replace(/_/g, ' ').trim();
                                                if (normalized === 'apoyo ins' || normalized === 'apoyo institucional') return false;
                                                if (isAddressField(fieldConfig, field_id)) return false;
                                                return true;
                                            })() && (
                                                <Label htmlFor={path}>
                                                    {fieldConfig?.label || field_id}
                                                    {fieldConfig.required && (
                                                        <span className="text-destructive ml-1">*</span>
                                                    )}
                                                </Label>
                                            )}
                                            <ReportFormField
                                                path={path}
                                                control={control}
                                                field_id={field_id}
                                                fieldConfig={fieldConfig}
                                                roles={roles}
                                                rolesLoaded={rolesLoaded}
                                                units={units}
                                                activeGuardStaff={activeGuardStaff}
                                                setValue={setValue}
                                                settings={settings}
                                                disabled={disabled}
                                            />
                                        </div>
                                    );
                                }
                            )}
                        </div>
                    </div>
                ))}
            </div>
            {!disabled && (
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => append(defaultItem)}
                    className="h-11 md:h-9 rounded-lg border-[hsl(214_24%_80%)] dark:border-border bg-white dark:bg-background px-3.5 text-sm font-medium text-foreground hover:border-primary/50 hover:bg-primary/5 hover:text-primary shadow-none"
                >
                    <PlusCircle className="h-4 w-4 text-primary" />
                    <span>
                        Añadir{' '}
                        {(() => {
                            const rawLabel =
                                section.repeatable_item_label &&
                                section.repeatable_item_label.toLowerCase() !== (section.label || '').toLowerCase() &&
                                section.repeatable_item_label.toLowerCase() !== (section.plural_title || '').toLowerCase()
                                    ? section.repeatable_item_label
                                    : 'registro';
                            return rawLabel === rawLabel.toUpperCase() ? rawLabel.toLowerCase() : rawLabel;
                        })()}
                    </span>
                </Button>
            )}
        </div>
    );
}
