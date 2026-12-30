import type { FieldConfig, SectionConfig, TemplateConfig, TextModifier } from '@/lib/types';
import { parseTemplate } from './index';

/**
 * Builds a TemplateConfig in memory from template content and global field definitions.
 * Shared across useTemplates, snapshot fallback, and statistics resolution.
 */
export function buildTemplateConfigFromContent(
  content: string,
  globalDefinitions: Record<string, FieldConfig> = {}
): TemplateConfig {
  const parsed = parseTemplate(content || '');

  const finalConfig: TemplateConfig = {
    sections: parsed.sections.map((parsedSection: SectionConfig) => ({
      ...parsedSection,
      statistics_category: parsedSection.statistics_category,
    })),
    layout: parsed.layout,
    fields: {},
  };

  parsed.fieldNames.forEach((fieldName: string) => {
    const globalDef = globalDefinitions[fieldName];
    const typeFromTemplate = parsed.fieldTypes.get(fieldName);
    const optionsFromTemplate = parsed.templateOptions.get(fieldName);

    const baseConfig: FieldConfig = {
      type: 'text',
      label: fieldName,
      ...globalDef,
    };

    if (typeFromTemplate) {
      baseConfig.type = typeFromTemplate;
    } else if (globalDef?.type) {
      baseConfig.type = globalDef.type;
    }

    if (optionsFromTemplate) {
      baseConfig.snippet_options = optionsFromTemplate;
    }

    const modifiersFromTemplate = parsed.fieldModifiers.get(fieldName);
    if (modifiersFromTemplate) {
      baseConfig.modifiers = modifiersFromTemplate as TextModifier[];
    }

    finalConfig.fields[fieldName] = baseConfig;
  });

  return finalConfig;
}
