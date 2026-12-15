import { describe, expect, it } from 'vitest';
import {
  detectClosedFormHint,
  evaluateIntegral,
  IntegralSpec,
} from '../src/domains/IntegralCalculus';

describe('IntegralCalculus', () => {
  it('computes cylindrical paraboloid volume 8π accurately', () => {
    const spec: IntegralSpec = {
      dimension: 'triple',
      coordinateSystem: 'cylindrical',
      order: 'dz_dr_dtheta',
      integrand: '1',
      limits: {
        outerVar: 'theta',
        outerMin: '0',
        outerMax: '2*pi',
        middleVar: 'r',
        middleMin: '0',
        middleMax: '2',
        innerVar: 'z',
        innerMin: '0',
        innerMax: '4 - r^2',
      },
    };

    const res = evaluateIntegral(spec);
    expect(res.isValid).toBe(true);
    expect(res.value).toBeCloseTo(8 * Math.PI, 3);
    expect(res.formattedExactHint).toBe('≈ 8π');
    expect(res.steps).toHaveLength(5);
    expect(res.steps[0].visualCue).toBeTruthy();
    expect(res.steps[3].formula).toContain('A(θ)');
  });

  it('computes spherical ice-cream cone volume 8π(2 - √2)/3 accurately', () => {
    const spec: IntegralSpec = {
      dimension: 'triple',
      coordinateSystem: 'spherical',
      order: 'drho_dphi_dtheta',
      integrand: '1',
      limits: {
        outerVar: 'theta',
        outerMin: '0',
        outerMax: '2*pi',
        middleVar: 'phi',
        middleMin: '0',
        middleMax: 'pi/4',
        innerVar: 'rho',
        innerMin: '0',
        innerMax: '2',
      },
    };

    const res = evaluateIntegral(spec);
    expect(res.isValid).toBe(true);
    expect(res.value).toBeCloseTo((8 * Math.PI * (2 - Math.SQRT2)) / 3, 3);
  });

  it('computes cartesian tetrahedron and double integral accurately', () => {
    const tetra: IntegralSpec = {
      dimension: 'triple',
      coordinateSystem: 'cartesian',
      order: 'dz_dy_dx',
      integrand: '1',
      limits: {
        outerVar: 'x',
        outerMin: '0',
        outerMax: '3',
        middleVar: 'y',
        middleMin: '0',
        middleMax: '3 - x',
        innerVar: 'z',
        innerMin: '0',
        innerMax: '3 - x - y',
      },
    };
    const resTetra = evaluateIntegral(tetra);
    expect(resTetra.isValid).toBe(true);
    expect(resTetra.value).toBeCloseTo(4.5, 4);
    expect(resTetra.formattedExactHint).toBe('≈ 9/2');

    const dbl: IntegralSpec = {
      dimension: 'double',
      coordinateSystem: 'cartesian',
      order: 'dy_dx',
      integrand: '2',
      limits: {
        outerVar: 'x',
        outerMin: '-2',
        outerMax: '2',
        middleVar: 'y',
        middleMin: 'x^2',
        middleMax: '4',
      },
    };
    const resDbl = evaluateIntegral(dbl);
    expect(resDbl.isValid).toBe(true);
    expect(resDbl.value).toBeCloseTo(64 / 3, 3);
  });

  it('warns when integration limits are inverted', () => {
    const inverted: IntegralSpec = {
      dimension: 'double',
      coordinateSystem: 'cartesian',
      order: 'dy_dx',
      integrand: '1',
      limits: {
        outerVar: 'x',
        outerMin: '2',
        outerMax: '0',
        middleVar: 'y',
        middleMin: '0',
        middleMax: '3',
      },
    };
    const res = evaluateIntegral(inverted);
    expect(res.isValid).toBe(true);
    expect(res.value).toBeCloseTo(-6, 4);
    expect(res.warnings.length).toBeGreaterThan(0);
  });

  it('detects common closed-form hints', () => {
    expect(detectClosedFormHint((32 * Math.PI) / 3)).toBe('≈ 32π/3');
    expect(detectClosedFormHint(4.5)).toBe('≈ 9/2');
  });
});
