import type { AppSettings, FieldConfig, SectionConfig, TemplateConfig } from '@/lib/types';
import { isMunicipiosField } from './venezuela';

const SYSTEM_TAGS = new Set(['enc', 'pie', 'usuario', 'estatus']);

/**
 * Etiquetas institucionales predefinidas desde Configuración > Valores Institucionales.
 */
export const PREDEFINED_CONFIG_TAGS = new Set([
  'municipio',
  'municipio_largo',
  'municipiolargo',
  'estado',
  'redan',
  'zoedan',
]);

/**
 * Etiquetas de cargos directivos auto-completados desde Personal / Orden del Día.
 */
export const LEADERSHIP_ROLE_TAGS = new Set([
  'director',
  'directora',
  'jefe de operaciones',
  'jefe de los servicios',
]);

/**
 * Determina si un campo debe ocultarse visualmente del formulario cuando el usuario
 * activó "Ocultar etiquetas predefinidas en formularios".
 *
 * - Nunca oculta selectores explícitos con `:municipios`.
 * - Para `{Municipio}`, `{Estado}`, `{REDAN}`, `{ZOEDAN}` solo oculta si tienen un valor
 *   predefinido configurado (no vacío), para no bloquear la edición manual si están vacíos.
 * - Para `{Director}`, `{Jefe de operaciones}` y `{Jefe de los servicios}` siempre los oculta
 *   cuando la opción está activa, manteniendo sus valores auto-completados en el reporte.
 */
export function shouldHidePredefinedField(
  fieldId: string,
  fieldConfig: FieldConfig | undefined,
  settings: AppSettings | null | undefined,
  predefinedValues?: Record<string, any>
): boolean {
  if (!settings?.hide_predefined_form_fields) return false;
  if (isMunicipiosField(fieldConfig)) return false;

  const lower = fieldId.trim().toLowerCase();

  if (LEADERSHIP_ROLE_TAGS.has(lower)) {
    return true;
  }

  if (PREDEFINED_CONFIG_TAGS.has(lower)) {
    if (!predefinedValues) return true;
    const matchKey = Object.keys(predefinedValues).find((k) => k.toLowerCase() === lower);
    if (!matchKey) return false;
    const val = predefinedValues[matchKey];
    return typeof val === 'string' ? val.trim() !== '' : Boolean(val);
  }

  return false;
}

/**
 * Verifica si una sección con campos aún tiene al menos un campo visible tras aplicar
 * el ocultamiento de etiquetas predefinidas. Evita dejar encabezados de sección vacíos.
 */
export function sectionHasVisibleFields(
  section: SectionConfig,
  config: TemplateConfig,
  settings: AppSettings | null | undefined,
  predefinedValues?: Record<string, any>,
  seen = new Set<string>()
): boolean {
  if (!settings?.hide_predefined_form_fields) return true;
  if (seen.has(section.id)) return false;
  seen.add(section.id);

  const items = section.layout && section.layout.length > 0 ? section.layout : section.field_ids;
  if (items.length === 0) return true;

  for (const itemId of items) {
    if (
      itemId.startsWith('section_') ||
      itemId.startsWith('sec_') ||
      itemId.startsWith('cond_')
    ) {
      const nested = config.sections.find((s) => s.id === itemId);
      if (nested && sectionHasVisibleFields(nested, config, settings, predefinedValues, seen)) {
        return true;
      }
      continue;
    }

    if (itemId.includes('.') || SYSTEM_TAGS.has(itemId.toLowerCase())) {
      continue;
    }

    const fieldConfig = config.fields?.[itemId];
    if (!fieldConfig) continue;

    if (!shouldHidePredefinedField(itemId, fieldConfig, settings, predefinedValues)) {
      return true;
    }
  }

  return false;
}
