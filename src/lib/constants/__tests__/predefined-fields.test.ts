import { describe, it, expect } from 'vitest';
import {
  shouldHidePredefinedField,
  sectionHasVisibleFields,
} from '../predefined-fields';
import type { AppSettings, FieldConfig, SectionConfig, TemplateConfig } from '@/lib/types';

const baseField: FieldConfig = { type: 'text', label: 'Test' };
const enabledSettings: AppSettings = { hide_predefined_form_fields: true };
const disabledSettings: AppSettings = { hide_predefined_form_fields: false };

const predefinedAnz = {
  Estado: 'Anzoátegui',
  Municipio: 'Urbaneja',
  REDAN: 'Oriente',
  ZOEDAN: 'Anzoátegui',
};

describe('Predefined & Leadership Form Field Hiding', () => {
  it('never hides fields when setting is disabled', () => {
    expect(shouldHidePredefinedField('Municipio', baseField, disabledSettings, predefinedAnz)).toBe(false);
    expect(shouldHidePredefinedField('Estado', baseField, disabledSettings, predefinedAnz)).toBe(false);
    expect(shouldHidePredefinedField('Director', baseField, disabledSettings, predefinedAnz)).toBe(false);
    expect(shouldHidePredefinedField('Jefe de operaciones', baseField, disabledSettings, predefinedAnz)).toBe(false);
  });

  it('hides configured institutional tags when setting is enabled and values exist', () => {
    expect(shouldHidePredefinedField('Municipio', baseField, enabledSettings, predefinedAnz)).toBe(true);
    expect(shouldHidePredefinedField('Estado', baseField, enabledSettings, predefinedAnz)).toBe(true);
    expect(shouldHidePredefinedField('REDAN', baseField, enabledSettings, predefinedAnz)).toBe(true);
    expect(shouldHidePredefinedField('ZOEDAN', baseField, enabledSettings, predefinedAnz)).toBe(true);
  });

  it('keeps institutional tag visible if its predefined value is empty', () => {
    const predefinedEmptyMunicipio = { ...predefinedAnz, Municipio: '' };
    expect(shouldHidePredefinedField('Municipio', baseField, enabledSettings, predefinedEmptyMunicipio)).toBe(false);
    expect(shouldHidePredefinedField('Estado', baseField, enabledSettings, predefinedEmptyMunicipio)).toBe(true);
  });

  it('never hides explicit :municipios selectors even when Municipio is predefined', () => {
    const municipiosField: FieldConfig = { type: 'text', label: 'Municipio', modifiers: ['municipios'] };
    expect(shouldHidePredefinedField('Municipio', municipiosField, enabledSettings, predefinedAnz)).toBe(false);
  });

  it('hides leadership role tags when setting is enabled', () => {
    expect(shouldHidePredefinedField('Director', baseField, enabledSettings, predefinedAnz)).toBe(true);
    expect(shouldHidePredefinedField('Jefe de operaciones', baseField, enabledSettings, predefinedAnz)).toBe(true);
    expect(shouldHidePredefinedField('Jefe de los servicios', baseField, enabledSettings, predefinedAnz)).toBe(true);
    expect(shouldHidePredefinedField('Conductor', baseField, enabledSettings, predefinedAnz)).toBe(false);
    expect(shouldHidePredefinedField('Lugar', baseField, enabledSettings, predefinedAnz)).toBe(false);
  });

  it('detects when a section has no visible fields remaining (including nested sections)', () => {
    const nestedCond: SectionConfig = {
      id: 'cond_director',
      label: '',
      is_repeatable: false,
      field_ids: ['Director'],
      layout: ['Director'],
    };
    const authoritiesSection: SectionConfig = {
      id: 'sec_autoridades',
      label: 'Autoridades',
      is_repeatable: false,
      field_ids: ['Director', 'Jefe de operaciones', 'Jefe de los servicios'],
      layout: ['cond_director', 'Jefe de operaciones', 'Jefe de los servicios'],
    };
    const mixedSection: SectionConfig = {
      id: 'sec_datos',
      label: 'Datos',
      is_repeatable: false,
      field_ids: ['Estado', 'Lugar'],
      layout: ['Estado', 'Lugar'],
    };
    const config: TemplateConfig = {
      fields: {
        Director: baseField,
        'Jefe de operaciones': baseField,
        'Jefe de los servicios': baseField,
        Estado: baseField,
        Lugar: baseField,
      },
      sections: [nestedCond, authoritiesSection, mixedSection],
      layout: ['sec_autoridades', 'sec_datos'],
    };

    expect(sectionHasVisibleFields(authoritiesSection, config, enabledSettings, predefinedAnz)).toBe(false);
    expect(sectionHasVisibleFields(authoritiesSection, config, disabledSettings, predefinedAnz)).toBe(true);
    expect(sectionHasVisibleFields(mixedSection, config, enabledSettings, predefinedAnz)).toBe(true);
  });
});
