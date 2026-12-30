import { describe, it, expect } from 'vitest';
import {
  generateDepartmentId,
  generateUniqueDepartmentId,
  DEPARTMENT_NAMES,
  DEPARTMENT_IDS,
  resolveDepartment,
  resolveDepartmentId,
  resolveDepartmentName,
  matchesDepartmentId,
} from '../departments';

describe('Department ID Generator', () => {
  it('generates clean slug IDs removing common prefixes and accents', () => {
    expect(generateDepartmentId('Departamento de Operaciones')).toBe('operaciones');
    expect(generateDepartmentId('Sala de Monitoreo')).toBe('sala-de-monitoreo');
    expect(generateDepartmentId('CEMUPRAD')).toBe('cemuprad');
    expect(generateDepartmentId('Departamento de Educación')).toBe('educacion');
    expect(generateDepartmentId('Departamento de Gestión de Riesgos')).toBe('gestion-de-riesgos');
    expect(generateDepartmentId('Departamento de Informática')).toBe('informatica');
    expect(generateDepartmentId('Departamento de Logística')).toBe('logistica');
  });

  it('handles variations like Dpto., Depto., or without prefix', () => {
    expect(generateDepartmentId('Dpto. de Mantenimiento')).toBe('mantenimiento');
    expect(generateDepartmentId('Depto. de Seguridad')).toBe('seguridad');
    expect(generateDepartmentId('Recursos Humanos')).toBe('recursos-humanos');
    expect(generateDepartmentId('Área Técnica')).toBe('area-tecnica');
  });

  it('handles edge cases gracefully', () => {
    expect(generateDepartmentId('')).toBe('dept');
    expect(generateDepartmentId('   ')).toBe('dept');
    expect(generateDepartmentId('Departamento')).toBe('departamento');
    expect(generateDepartmentId('---')).toBe('dept');
  });

  it('ensures uniqueness when collisions exist', () => {
    const existing = [
      { id: 'operaciones' },
      { id: 'operaciones-2' },
      { id: 'logistica' },
    ];

    expect(generateUniqueDepartmentId('Departamento de Operaciones', existing)).toBe('operaciones-3');
    expect(generateUniqueDepartmentId('Departamento de Educación', existing)).toBe('educacion');
    expect(generateUniqueDepartmentId('Departamento de Logística', ['logistica'])).toBe('logistica-2');
  });

  it('matches DEPARTMENT_IDS to generated slugs from DEPARTMENT_NAMES', () => {
    expect(DEPARTMENT_IDS.OPERATIONS).toBe('operaciones');
    expect(DEPARTMENT_IDS.SALA_MONITOREO).toBe('sala-de-monitoreo');
    expect(DEPARTMENT_IDS.EDUCATION).toBe('educacion');
    expect(DEPARTMENT_IDS.RISKS).toBe('gestion-de-riesgos');
    expect(DEPARTMENT_IDS.IT).toBe('informatica');
    expect(DEPARTMENT_IDS.LOGISTICS).toBe('logistica');
  });

  describe('Legacy and orphaned department resolution', () => {
    const slugDepartments = [
      { id: 'operaciones', name: 'Departamento de Operaciones' },
      { id: 'gestion-de-riesgos', name: 'Departamento de Gestión de Riesgos' },
      { id: 'simatur', name: 'SIMATUR' },
    ];

    const roles = [
      { name: 'Analista de SIMATUR', department_scope: ['simatur'] },
      { name: 'Técnico', department_scope: ['ops'] },
    ];

    it('resolves legacy IDs (ops, riesgos, educ, log, it, cemuprad) to slug departments', () => {
      expect(resolveDepartment('ops', slugDepartments)?.id).toBe('operaciones');
      expect(resolveDepartmentName('ops', slugDepartments)).toBe('Departamento de Operaciones');
      expect(resolveDepartmentName('riesgos', slugDepartments)).toBe('Departamento de Gestión de Riesgos');
      // Even if a legacy department isn't in the list, shows human-readable name instead of raw slug
      expect(resolveDepartmentName('educ', slugDepartments)).toBe('Departamento de Educación');
      expect(resolveDepartmentName('log', slugDepartments)).toBe('Departamento de Logística');
    });

    it('preserves exact IDs when legacy or custom UUID departments still exist', () => {
      const legacyDepartments = [
        { id: 'ops', name: 'Operaciones Especiales' },
        { id: 'dept_30667f0a-1df3-4a70-b301-f6f7215cd682', name: 'SIMATUR' },
      ];
      expect(resolveDepartmentName('ops', legacyDepartments)).toBe('Operaciones Especiales');
      expect(
        resolveDepartmentName('dept_30667f0a-1df3-4a70-b301-f6f7215cd682', legacyDepartments)
      ).toBe('SIMATUR');
    });

    it('recovers orphaned dept_<uuid> via role department_scope and hides raw UUID otherwise', () => {
      const orphanedUuid = 'dept_30667f0a-1df3-4a70-b301-f6f7215cd682';
      expect(
        resolveDepartmentName(orphanedUuid, slugDepartments, {
          roleName: 'Analista de SIMATUR',
          roles,
        })
      ).toBe('SIMATUR');
      expect(
        resolveDepartmentId(orphanedUuid, slugDepartments, {
          roleName: 'Analista de SIMATUR',
          roles,
        })
      ).toBe('simatur');
      expect(resolveDepartmentName(orphanedUuid, slugDepartments)).toBeNull();
    });

    it('matches legacy and slug IDs bidirectionally', () => {
      expect(matchesDepartmentId('ops', 'operaciones', slugDepartments)).toBe(true);
      expect(matchesDepartmentId('riesgos', 'gestion-de-riesgos', slugDepartments)).toBe(true);
      expect(matchesDepartmentId('operaciones', 'ops')).toBe(true);
      expect(matchesDepartmentId('ops', 'simatur', slugDepartments)).toBe(false);
    });
  });
});
