import React from 'react';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
    SectionConfig,
} from '@/lib/types';
import { ReportFormField } from '../fields/report-form-field';
import { isAddressField } from '@/lib/constants/addresses';
import { shouldHidePredefinedField, sectionHasVisibleFields } from '@/lib/constants/predefined-fields';
import { SectionRenderer, SectionRendererProps } from '../section-renderer';

export function SingleSectionRenderer(props: SectionRendererProps) {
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

    const fieldNamePrefix = pathPrefix;

    const layoutItems = section.layout && section.layout.length > 0 ? section.layout : section.field_ids;
    if (layoutItems.length === 0 && !section.label && !section.is_separator) {
        return null;
    }

    if (section.field_ids.length === 0 && section.label) {
        return (
            <div className={cn(!isNested && 'pt-5 md:pt-4', props.wrapperClassName)}>
                <div className="flex items-center gap-2.5 pb-2.5 mb-2 border-b border-border/70">
                    <span className="w-1 h-4 bg-primary rounded-full shrink-0" />
                    <h3 className="text-base md:text-sm font-bold tracking-tight text-primary">
                        {section.label}
                    </h3>
                </div>
            </div>
        );
    }

    if (section.is_separator) {
        return (
            <div className={cn("py-4 md:py-2 report-form-full", props.wrapperClassName)}>
                <Separator className="bg-border" />
            </div>
        );
    }

    if (!sectionHasVisibleFields(section, config, settings, predefinedValues)) {
        return null;
    }

    // Transparent conditional: nested section with a condition but no label.
    // Render its fields as Fragment children so they participate directly in the
    // parent's CSS grid — no inner grid wrapper and no col-span forcing.
    if (isNested && section.condition && !section.label) {
        return (
            <>
                {layoutItems
                    .filter((fid: string) => !fid.includes('.'))
                    .filter((fid: string) => !['enc', 'pie', 'usuario', 'estatus'].includes(fid.toLowerCase()))
                    .map((field_id: string, fIdx: number) => {
                        const fieldConfig = (config.fields || {})[field_id];
                        if (!fieldConfig) return null;
                        if (shouldHidePredefinedField(field_id, fieldConfig, settings, predefinedValues)) return null;
                        const isFullWidth = fieldConfig.type === 'textarea' || fieldConfig.is_full_width;
                        const path = fieldNamePrefix ? `${fieldNamePrefix}.${field_id}` : field_id;
                        return (
                            <div
                                key={`${field_id}-${fIdx}`}
                                className={cn('space-y-2 md:space-y-1.5', isFullWidth && 'report-form-full')}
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
                    })}
            </>
        );
    }

    return (
        <div className={cn('space-y-5 md:space-y-3.5', !isNested && 'pt-5 md:pt-4', props.wrapperClassName)}>
            {section.label && (
                <div className="flex items-center gap-2.5 pb-2.5 mb-1 border-b border-border/70">
                    <span className="w-1 h-4 bg-primary rounded-full shrink-0" />
                    <h3 className="text-base md:text-sm font-bold tracking-tight text-primary">
                        {section.label}
                    </h3>
                </div>
            )}
            <div className="report-form-grid">
                {(section.layout && section.layout.length > 0 ? section.layout : section.field_ids).map(
                    (field_id: string, fIdx: number) => {
                        if (
                            field_id.startsWith('section_') ||
                            field_id.startsWith('sec_') ||
                            field_id.startsWith('cond_')
                        ) {
                            // Nested section
                            const nestedSection = config.sections.find(
                                (s: SectionConfig) => s.id === field_id
                            );
                            if (!nestedSection) return null;
                            // Transparent conditionals (no label, with condition) render their
                            // fields directly as Fragment children of the parent grid — don't
                            // force full width on them.
                            const isTransparentConditional =
                                !!nestedSection.condition && !nestedSection.label;
                            return (
                                <SectionRenderer
                                    key={`${field_id}-${fIdx}`}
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
                                    pathPrefix={fieldNamePrefix}
                                    wrapperClassName={isTransparentConditional ? undefined : "report-form-full"}
                                />
                            );
                        }

                        // Skip derived property fields (e.g. "Director.sex") —
                        // they are read-only properties resolved at render time, not user form fields.
                        if (field_id.includes('.')) return null;

                        // Skip system/dynamic fields (enc, pie, usuario, estatus)
                        const SYSTEM_TAGS = new Set(['enc', 'pie', 'usuario', 'estatus']);
                        if (SYSTEM_TAGS.has(field_id.toLowerCase())) return null;

                        const fieldConfig = (config.fields || {})[field_id];
                        if (!fieldConfig) return null;
                        if (shouldHidePredefinedField(field_id, fieldConfig, settings, predefinedValues)) return null;
                        const isFullWidth =
                            fieldConfig.type === 'textarea' || fieldConfig.is_full_width;
                        const path = fieldNamePrefix ? `${fieldNamePrefix}.${field_id}` : field_id;

                        return (
                            <div
                                key={`${field_id}-${fIdx}`}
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
    );
}
