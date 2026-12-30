import { describe, it, expect } from 'vitest';
import { tokenize } from '../lexer';
import { parseTemplate } from '../parser';
import { evaluateCondition } from '../evaluator';
import { renderFinalReport } from '../renderer';
import { validateSyntax } from '../validator';

describe('Template engine audit hardening', () => {
  it('does not crash when repeatable section singular label contains regex metacharacters', () => {
    const tpl = `::: section DATOS DE LOS VEHICULOS (A) | VEHICULO (A)* :::
- *PLACA:* {Placa}
:::`;

    const parsed = parseTemplate(tpl);
    expect(parsed.errors).toHaveLength(0);
    expect(parsed.sections[0]?.is_repeatable).toBe(true);
    expect(parsed.sections[0]?.singular_title).toBe('DATOS DEL VEHICULOS (A)');
  });

  it('treats escaped double braces {{Literal}} as plain text, not a field token', () => {
    const tokens = tokenize('Prefijo {{NoEsCampo}} y {SiEsCampo}');
    const fieldIds = tokens.filter((t) => t.type === 'field').map((t) => t.id);
    expect(fieldIds).toEqual(['SiEsCampo']);
  });

  it('does not coerce empty/unset strings to 0 in numeric range comparisons', () => {
    expect(evaluateCondition('', '<', '18')).toBe(false);
    expect(evaluateCondition(undefined, '<=', '0')).toBe(false);
    expect(evaluateCondition(null, '>', '-5')).toBe(false);
    expect(evaluateCondition('abc', '<', '10')).toBe(false);
    expect(evaluateCondition('17', '<', '18')).toBe(true);
    expect(evaluateCondition(18, '>=', '18')).toBe(true);
  });

  it('does not serve stale values from case-insensitive lookup cache when data object mutates', () => {
    const tpl = 'Lugar: {LUGAR}';
    const sharedData: Record<string, any> = { lugar: 'Lechería' };
    const config = { fields: {}, sections: [], layout: [] };

    expect(renderFinalReport(tpl, sharedData, config, {})).toBe('Lugar: Lechería');
    sharedData.lugar = 'Barcelona';
    expect(renderFinalReport(tpl, sharedData, config, {})).toBe('Lugar: Barcelona');
  });

  it('flags orphan closing ::: even when followed by an opening block later', () => {
    const broken = `:::
::: SECCION :::
Contenido`;
    const errors = validateSyntax(broken);
    expect(errors.length).toBeGreaterThan(0);
  });
});
