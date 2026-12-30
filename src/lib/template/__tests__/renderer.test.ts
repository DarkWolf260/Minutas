import { describe, it, expect } from 'vitest';
import { parseTemplate, renderFinalReport } from '../index';
import { tokenize } from '../lexer';
import { parse } from '../parser';
import type { TemplateConfig, SnippetOption, FieldType, SectionConfig } from '@/lib/types';

// ─── Helpers ────────────────────────────────────────────────────────────────

function buildConfig(templateContent: string): TemplateConfig {
    const parsed = parseTemplate(templateContent);
    const config: TemplateConfig = {
        sections: parsed.sections,
        layout: parsed.layout,
        fields: {},
    };
    parsed.fieldNames.forEach((name: string) => {
        config.fields[name] = {
            type: parsed.fieldTypes.get(name) || 'text',
            label: name,
        };
        const opts = parsed.templateOptions.get(name);
        if (opts) config.fields[name].snippet_options = opts;
    });
    return config;
}

function render(template: string, data: Record<string, unknown>, predefined: Record<string, string> = {}): string {
    const config = buildConfig(template);
    return renderFinalReport(template, data as never, config, predefined);
}

function generateMockData(
    sections: import('@/lib/types').SectionConfig[],
    fieldNames: Set<string>,
    fieldTypes: Map<string, FieldType>,
    templateOptions: Map<string, SnippetOption[]>
) {
    const data: Record<string, unknown> = {};
    fieldNames.forEach((fieldName: string) => {
        const fieldType = fieldTypes.get(fieldName);
        switch (fieldType) {
            case 'date':
                data[fieldName] = new Date().toISOString().split('T')[0];
                break;
            case 'time-hlv':
                data[fieldName] = '14:30';
                break;
            case 'dropdown':
                data[fieldName] = templateOptions.get(fieldName)?.[0]?.label || 'Opción 1';
                break;
            case 'textarea':
                data[fieldName] = 'Descripción de ejemplo.';
                break;
            default:
                data[fieldName] = `Ejemplo ${fieldName}`;
        }
    });
    sections.forEach((section: SectionConfig) => {
        if (section.is_repeatable) {
            const itemData: Record<string, string> = {};
            section.field_ids.forEach((field_id: string) => {
                itemData[field_id] = `Dato ${field_id}`;
            });
            data[section.id] = [{ ...itemData }, { ...itemData }];
        }
    });
    return data;
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('Template Renderer - Secciones Repetibles', () => {
    it('should render a simple repeatable field {campo}*', () => {
        const template = 'NOVEDADES:\n{novedad}*';
        const parsed = parseTemplate(template);

        const data = generateMockData(parsed.sections, parsed.fieldNames, parsed.fieldTypes, parsed.templateOptions);

        const config = buildConfig(template);
        const result = renderFinalReport(template, data as never, config, {});

        expect(result).toContain('Dato novedad');
    });

    it('should render a repeatable section with ::: section Label* :::', () => {
        const template = '::: section Novedades* :::\n{descripcion}\n:::';
        const parsed = parseTemplate(template);

        const data = generateMockData(parsed.sections, parsed.fieldNames, parsed.fieldTypes, parsed.templateOptions);

        const config = buildConfig(template);
        const result = renderFinalReport(template, data as never, config, {});

        expect(result).toContain('Dato descripcion');
    });

    it('should render a repeatable section with singular/plural attributes', () => {
        const template = '::: section Novedades | Novedad* :::\n{descripcion}\n:::';
        const parsed = parseTemplate(template);

        const data = generateMockData(parsed.sections, parsed.fieldNames, parsed.fieldTypes, parsed.templateOptions);

        const config = buildConfig(template);
        const result = renderFinalReport(template, data as never, config, {});

        expect(result).toContain('Dato descripcion');
    });

    it('should correctly parse and render the Destino repeatable textarea field', () => {
        const template = '::: INFORMACIÓN GEOGRÁFICA :::\n- *UBICACIÓN:* {Ubicación:textarea:req}\n- *DESTINO:* {Destino:textarea:req}*\n:::';
        const parsed = parseTemplate(template);
        
        expect(parsed.fieldNames.has('Ubicación')).toBe(true);
        expect(parsed.fieldNames.has('Destino')).toBe(true);
        expect(parsed.fieldTypes.get('Ubicación')).toBe('textarea');
        expect(parsed.fieldTypes.get('Destino')).toBe('textarea');
        
        const destinoSection = parsed.sections.find((s: SectionConfig) => s.field_ids.includes('Destino') && s.is_repeatable);
        expect(destinoSection).toBeDefined();
        
        const data: Record<string, unknown> = {
            'Ubicación': 'Av. Principal',
            [destinoSection!.id]: [
                { 'Destino': 'Hospital Central' },
                { 'Destino': 'Clínica Sucre' }
            ]
        };

        const config = buildConfig(template);
        const result = renderFinalReport(template, data as never, config, {});
        
        expect(result).toContain('Av. Principal');
        expect(result).toContain('Hospital Central');
        expect(result).toContain('Clínica Sucre');
    });
});

describe('Template Renderer - Secciones Auto-Contenidas', () => {
    it('should render a self-contained section', () => {
        const template = 'Texto antes\n::: Título de sección :::\n{campo}\n:::\nTexto después';
        const data = { campo: 'valor de prueba' };

        const result = render(template, data);
        expect(result).toContain('valor de prueba');
    });

    it('should render multiple fields in a self-contained section', () => {
        const template = '::: Info :::\n{nombre} - {cargo}\n:::';
        const data = { nombre: 'Juan Pérez', cargo: 'Inspector' };

        const result = render(template, data);

        expect(result).toContain('Juan Pérez');
        expect(result).toContain('Inspector');
    });

    it('should render repeatable self-contained section without leaving a trailing asterix', () => {
        const template = '::: section Título de ejemplo* :::\n{campo1} {campo2}\n:::';
        const parsed = parseTemplate(template);

        const data: Record<string, unknown> = {
            [parsed.sections[0]!.id]: [
                { campo1: 'respuesta1', campo2: 'respuesta2' },
                { campo1: 'respuesta3', campo2: 'respuesta4' }
            ]
        };

        const config = buildConfig(template);
        const result = renderFinalReport(template, data as never, config, {});

        expect(result).toContain('respuesta1 respuesta2');
        expect(result).toContain('respuesta3 respuesta4');
        expect(result).not.toContain('respuesta4*'); // Should not leave trailing *
    });
});

describe('Template Renderer - Condicionales con Campos', () => {
    it('should render field inside a top-level conditional section', () => {
        const template = 'Tipo: {tipo}\n::: if tipo == "Robo" :::\nMonto: {monto}\n:::';
        const data = { tipo: 'Robo', monto: '500 USD' };
        const result = render(template, data);
        expect(result).toContain('500 USD');
    });

    it('should NOT render content when condition is false', () => {
        const template = 'Tipo: {tipo}\n::: if tipo == "Robo" :::\nMonto: {monto}\n:::';
        const data = { tipo: 'Accidente', monto: '500 USD' };
        const result = render(template, data);
        expect(result).not.toContain('500 USD');
        expect(result).not.toContain('Monto:');
    });

    it('DIAGNOSTIC: sections for nested conditional dropdown', () => {
        const template = [
            '{Vía de información}',
            '::: map ¿Quien informó? :::',
            'Personal=el personal de la institución',
            'Funcionario=el funcionario externo',
            ':::',
            '::: if Vía de información == "Llamada" :::',
            '{¿Quien informó?}',
            ':::',
        ].join('\n');

        const parsed = parseTemplate(template);

        expect(parsed.fieldNames.has('¿Quien informó?')).toBe(true);
        expect(parsed.templateOptions.get('¿Quien informó?')).toBeDefined();

        const condSection = parsed.sections.find((s: any) => s.condition?.value === 'Llamada');
        expect(condSection).toBeDefined();
        expect(condSection?.field_ids).toContain('¿Quien informó?');
    });
});

describe('Template Renderer - Modifiers', () => {
    it('should not render hidden fields in the report', () => {
        const template = 'Nombre: {nombre}\nCódigo: {codigo:hidden}\nCargo: {cargo:upper}';
        const data = { nombre: 'Juan', codigo: '12345', cargo: 'director' };
        const result = render(template, data);
        
        expect(result).toContain('Nombre: Juan');
        expect(result).toContain('Cargo: DIRECTOR');
        expect(result).not.toContain('12345');
        expect(result).not.toContain('Código: 12345');
    });

    it('should apply hidden modifier to date fields', () => {
        const template = 'Inicio: {fecha_inicio:date:hidden}\nFin: {fecha_fin:date}';
        const data = { fecha_inicio: '2026-05-31', fecha_fin: '2026-06-01' };
        
        const result = render(template, data);
        
        expect(result).toContain('Fin: 01/Junio/2026');
        expect(result).toContain('Inicio: \n');
        expect(result).not.toContain('31/Mayo/2026');
        expect(result).not.toContain('2026-05-31');
    });

    it('should unescape \\* to * without treating {Field} as repeatable', () => {
        const template = '*MUNICIPIO {Municipio:upper}, ESTADO {Estado:upper}\\*';
        const data = {};
        const predefined = { Municipio: 'Guanta', Estado: 'Anzoátegui' };
        const result = render(template, data, predefined);

        expect(result).toBe('*MUNICIPIO GUANTA, ESTADO ANZOÁTEGUI*');
    });

    it('should choose between short and long municipality name in template using constants', () => {
        const templateShort = 'Municipio corto: {Municipio} ({Estado})';
        const templateShortUpper = 'MUNICIPIO {Municipio:upper}';
        const templateLargoModifier = 'Oficial: {Municipio:largo:upper}';
        const templateLargoTag = '*{Municipio_Largo:upper}\\*';
        const templateLargoTitle = 'Jurisdicción: {Municipio:largo}';

        const data = {};
        // Note: NO Municipio_Largo field in predefined! Only the base standard Municipio
        const predefined = {
            Municipio: 'Urbaneja',
            Estado: 'Anzoátegui'
        };

        // Short format
        expect(render(templateShort, data, predefined)).toBe('Municipio corto: Urbaneja (Anzoátegui)');
        expect(render(templateShortUpper, data, predefined)).toBe('MUNICIPIO URBANEJA');

        // Long format (chosen in the template via :largo or {Municipio_Largo})
        expect(render(templateLargoModifier, data, predefined)).toBe(
            'Oficial: MUNICIPIO TURÍSTICO "EL MORRO" LICENCIADO DIEGO BAUTISTA URBANEJA'
        );
        expect(render(templateLargoTag, data, predefined)).toBe(
            '*MUNICIPIO TURÍSTICO "EL MORRO" LICENCIADO DIEGO BAUTISTA URBANEJA*'
        );
        expect(render(templateLargoTitle, data, predefined)).toBe(
            'Jurisdicción: Municipio Turístico "El Morro" Licenciado Diego Bautista Urbaneja'
        );
    });

    it('should resolve long municipality when data comes from form data (not predefined)', () => {
        const templateLargoModifier = 'Oficial: {Municipio:largo:upper}';
        const templateLargoTag = '*{Municipio_Largo:upper}\\*';

        const data = {
            Municipio: 'Guanta'
        };
        const predefined = {};

        expect(render(templateLargoModifier, data, predefined)).toBe(
            'Oficial: MUNICIPIO AUTÓNOMO GUANTA'
        );
        expect(render(templateLargoTag, data, predefined)).toBe(
            '*MUNICIPIO AUTÓNOMO GUANTA*'
        );
    });

    it('should render custom field with :municipios modifier in short or long format according to template', () => {
        const shortTemplate = 'Lugar: {Municipio del incidente:municipios}';
        const longTemplate = 'Lugar: {Municipio del incidente:municipios:largo}';
        const longUpperTemplate = 'LUGAR: {Municipio del incidente:municipios:largo:upper}';

        const dataShort = { 'Municipio del incidente': 'Guanta' };
        const dataLong = { 'Municipio del incidente': 'Municipio Autónomo Guanta' };

        expect(render(shortTemplate, dataShort)).toBe('Lugar: Guanta');
        expect(render(longTemplate, dataShort)).toBe('Lugar: Municipio Autónomo Guanta');
        expect(render(longTemplate, dataLong)).toBe('Lugar: Municipio Autónomo Guanta');
        expect(render(longUpperTemplate, dataShort)).toBe('LUGAR: MUNICIPIO AUTÓNOMO GUANTA');
    });
});

describe('Template Renderer - Two Field Conditionals', () => {
    it('should render block conditional when two fields match', () => {
        const template = `Origen: {Origen}
Destino: {Destino}
::: if {Origen} == {Destino} :::
Traslado dentro de la misma localidad.
:::`;
        const dataMatching = { Origen: 'Caracas', Destino: 'Caracas' };
        const resultMatching = render(template, dataMatching);
        expect(resultMatching).toContain('Traslado dentro de la misma localidad.');

        const dataDifferent = { Origen: 'Caracas', Destino: 'Maracay' };
        const resultDifferent = render(template, dataDifferent);
        expect(resultDifferent).not.toContain('Traslado dentro de la misma localidad.');
    });

    it('should be case-insensitive when comparing text of two fields', () => {
        const template = `::: if {Origen} == {Destino} :::
Misma ciudad
:::`;
        const data = { Origen: 'CARACAS', Destino: 'caracas' };
        const result = render(template, data);
        expect(result).toContain('Misma ciudad');
    });

    it('should not render when both fields are empty strings', () => {
        const template = `::: if {Origen} == {Destino} :::
Misma ciudad
:::`;
        const data = { Origen: '', Destino: '' };
        const result = render(template, data);
        expect(result.trim()).toBe('');
    });

    it('should handle inequality operator != between two fields', () => {
        const template = `::: if {Origen} != {Destino} :::
Traslado foráneo
:::`;
        const dataDifferent = { Origen: 'Caracas', Destino: 'Valencia' };
        const resultDifferent = render(template, dataDifferent);
        expect(resultDifferent).toContain('Traslado foráneo');

        const dataSame = { Origen: 'Caracas', Destino: 'Caracas' };
        const resultSame = render(template, dataSame);
        expect(resultSame).not.toContain('Traslado foráneo');
    });

    it('should support inline conditionals comparing two fields', () => {
        const template = `Estado: ::: if {Salida} == {Llegada}: En Base :::`;
        const result = render(template, { Salida: 'Estación 1', Llegada: 'Estación 1' });
        expect(result).toContain('Estado: En Base');
    });
});

describe('Template Lexer/Parser - Consecutive Triple Colons (::: ::: and ::::::)', () => {
    it('should correctly close multiple nested blocks on the same line with ::: :::', () => {
        const template = `::: section Principal :::
{Nombre}
::: if {Tipo} == "Urgente" :::
PRIORIDAD ALTA
::: :::
Fin`;
        const data = { Nombre: 'Reporte 1', Tipo: 'Urgente' };
        const result = render(template, data);
        expect(result).toContain('PRIORIDAD ALTA');
        expect(result).toContain('Fin');
    });

    it('should correctly close multiple nested blocks with continuous ::::::', () => {
        const template = `::: section Principal :::
{Nombre}
::: if {Tipo} == "Urgente" :::
PRIORIDAD ALTA
::::::
Fin`;
        const data = { Nombre: 'Reporte 1', Tipo: 'Urgente' };
        const result = render(template, data);
        expect(result).toContain('PRIORIDAD ALTA');
        expect(result).toContain('Fin');
    });

    it('should correctly close previous section and open conditional on same line with ::: ::: if', () => {
        const template = `::: section Uno :::
{Dato1}
::: ::: if {Dato2} == "Si" :::
Dato 2 es Si
:::`;
        const data = { Dato1: 'Valor 1', Dato2: 'Si' };
        const result = render(template, data);
        expect(result).toContain('Valor 1');
        expect(result).toContain('Dato 2 es Si');
    });

    it('should correctly close previous section and open conditional attached with :::::: if', () => {
        const template = `::: section Uno :::
{Dato1}
:::::: if {Dato2} == "Si" :::
Dato 2 es Si
:::`;
        const data = { Dato1: 'Valor 1', Dato2: 'Si' };
        const result = render(template, data);
        expect(result).toContain('Valor 1');
        expect(result).toContain('Dato 2 es Si');
    });

    it('Way 1: block conditional with inline conditionals inside', () => {
        const template = `*TIPO DE NOVEDAD:* ::: if Estatus == "En proceso": Posible accidente de tránsito :::
::: if Estatus == "Finalizado":show :::
{Tipo de accidente de tránsito:dropdown} ::: if {Municipio} == {Municipio del incidente}: (Urbano)::: ::: if {Municipio} != {Municipio del incidente}: (Extra-urbano):::
:::`;
        const dataFinalizado = {
            Estatus: 'Finalizado',
            'Tipo de accidente de tránsito': 'Colisión',
            Municipio: 'Bolívar',
            'Municipio del incidente': 'Bolívar'
        };
        const resultFinalizado = render(template, dataFinalizado);
        expect(resultFinalizado).toBe('*TIPO DE NOVEDAD:* \nColisión (Urbano)');

        const dataEnProceso = {
            Estatus: 'En proceso',
            'Tipo de accidente de tránsito': 'Colisión',
            Municipio: 'Bolívar',
            'Municipio del incidente': 'Bolívar'
        };
        const resultEnProceso = render(template, dataEnProceso);
        expect(resultEnProceso).toBe('*TIPO DE NOVEDAD:* Posible accidente de tránsito');
    });

    it('Way 2: single-line with space separated ::: ::: at the end', () => {
        const template = `*TIPO DE NOVEDAD:* :::if Estatus == "En proceso":::Posible accidente de tránsito::: :::if Estatus == "Finalizado":show:::{Tipo de accidente de tránsito:dropdown} ::: if {Municipio} == {Municipio del incidente}: (Urbano)::: ::: if {Municipio} != {Municipio del incidente}: (Extra-urbano)::: :::`;
        const dataFinalizado = {
            Estatus: 'Finalizado',
            'Tipo de accidente de tránsito': 'Colisión',
            Municipio: 'Bolívar',
            'Municipio del incidente': 'Bolívar'
        };
        const resultFinalizado = render(template, dataFinalizado);
        expect(resultFinalizado).toBe('*TIPO DE NOVEDAD:* Colisión (Urbano)');

        const dataEnProceso = {
            Estatus: 'En proceso',
            'Tipo de accidente de tránsito': 'Colisión',
            Municipio: 'Bolívar',
            'Municipio del incidente': 'Bolívar'
        };
        const resultEnProceso = render(template, dataEnProceso);
        expect(resultEnProceso).toBe('*TIPO DE NOVEDAD:* Posible accidente de tránsito');
    });

    it('Way 3: single-line with continuous :::::: at the end', () => {
        const template = `*TIPO DE NOVEDAD:* :::if Estatus == "En proceso":::Posible accidente de tránsito::: :::if Estatus == "Finalizado":show:::{Tipo de accidente de tránsito:dropdown} ::: if {Municipio} == {Municipio del incidente}: (Urbano)::: ::: if {Municipio} != {Municipio del incidente}: (Extra-urbano)::::::`;
        const dataFinalizado = {
            Estatus: 'Finalizado',
            'Tipo de accidente de tránsito': 'Colisión',
            Municipio: 'Bolívar',
            'Municipio del incidente': 'Bolívar'
        };
        const resultFinalizado = render(template, dataFinalizado);
        expect(resultFinalizado).toBe('*TIPO DE NOVEDAD:* Colisión (Urbano)');

        const dataEnProceso = {
            Estatus: 'En proceso',
            'Tipo de accidente de tránsito': 'Colisión',
            Municipio: 'Bolívar',
            'Municipio del incidente': 'Bolívar'
        };
        const resultEnProceso = render(template, dataEnProceso);
        expect(resultEnProceso).toBe('*TIPO DE NOVEDAD:* Posible accidente de tránsito');
    });

    it('Investigating user problem: sticking ::: with :::', () => {
        const t1 = `*TIPO DE NOVEDAD:* :::if Estatus == "En proceso":::Posible accidente de tránsito:::
:::if Estatus == "Finalizado":show:::{Tipo de accidente de tránsito:dropdown}::: ::: if {Municipio} == {Municipio del incidente}: (Urbano)::: ::: if {Municipio} != {Municipio del incidente}: (Extra-urbano):::`;
        console.log('TOKENS t1:', JSON.stringify(tokenize(t1), null, 2));
        console.log('SECTIONS t1:', JSON.stringify(parse(tokenize(t1)).sections, null, 2));
    });
});


