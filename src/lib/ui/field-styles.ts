/**
 * Estilos centralizados para todos los campos de formulario de la aplicación
 * (Novedades, Orden del Día, Reporte de Cierre, Personal, Configuración, etc.).
 *
 * Los colores de fondo y borde provienen de las variables CSS `--field-bg` y
 * `--field-border` definidas en `src/index.css` para cada tema (light, dark, facebook).
 */

export const FIELD_RADIUS = 'rounded-[8px]';

export const FIELD_SURFACE =
  'rounded-[8px] border border-[hsl(var(--field-border))] bg-[hsl(var(--field-bg))] transition-[border-color,box-shadow] duration-150';

export const FIELD_FOCUS =
  'focus-visible:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:ring-offset-0';

export const FIELD_FOCUS_SIMPLE =
  'focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 focus:ring-offset-0';

export const FIELD_FOCUS_WITHIN =
  'focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20';

export const FIELD_CONTROL_SIZE =
  'h-11 md:h-9 px-3.5 md:px-3 text-[15px] md:text-sm';

export const FIELD_COMBOBOX_SIZE =
  'min-h-11 md:min-h-9 px-3.5 md:px-3 py-1.5 md:py-1 gap-1.5 md:gap-1 text-[15px] md:text-sm';

export const FIELD_CONTROL_BASE = `${FIELD_SURFACE} ${FIELD_CONTROL_SIZE} ${FIELD_FOCUS}`;

export const FIELD_SELECT_BASE = `${FIELD_SURFACE} ${FIELD_CONTROL_SIZE} ${FIELD_FOCUS_SIMPLE}`;

export const FIELD_ACTION_BUTTON =
  'h-11 md:h-9 rounded-[8px] border-[hsl(var(--field-border))] bg-[hsl(var(--field-bg))] px-3.5 text-sm font-medium text-foreground hover:border-primary/50 hover:bg-primary/5 hover:text-primary shadow-none';
