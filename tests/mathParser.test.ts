import { describe, expect, it } from 'vitest';
import {
  MathParseError,
  parseConstraint,
  parseExpression,
} from '../src/domains/MathParser';

describe('MathParser', () => {
  it('evaluates arithmetic with standard precedence and right-associative powers', () => {
    const expr = parseExpression('2 + 3 * 4 - 2^3^2 / 64');
    expect(expr.evaluate({})).toBeCloseTo(2 + 12 - 512 / 64, 6);
  });

  it('supports implicit multiplication and unicode aliases', () => {
    const expr = parseExpression('2x + 3y - 2π');
    expect(expr.evaluate({ x: 3, y: 4 })).toBeCloseTo(6 + 12 - 2 * Math.PI, 6);

    const trig = parseExpression('r cos(θ)');
    expect(trig.evaluate({ r: 2, theta: Math.PI / 3 })).toBeCloseTo(1, 6);
  });

  it('computes cylindrical and spherical coordinates automatically in constraints', () => {
    const cyl = parseConstraint('z <= 4 - r^2');
    expect(cyl.evaluateSigned(1, 1, 1)).toBeCloseTo(1 - (4 - 2), 6); // -1 <= 0 (inside)
    expect(cyl.evaluateSigned(2, 2, 1)).toBeGreaterThan(0); // outside

    const sph = parseConstraint('rho <= 2');
    expect(sph.evaluateSigned(1, 1, 1)).toBeLessThan(0); // sqrt(3) <= 2
    expect(sph.evaluateSigned(2, 2, 2)).toBeGreaterThan(0);

    const cone = parseConstraint('phi <= pi/4');
    expect(cone.evaluateSigned(0, 0, 2)).toBeLessThan(0); // phi = 0
    expect(cone.evaluateSigned(2, 0, 0)).toBeGreaterThan(0); // phi = pi/2
  });

  it('handles >= and = constraints properly', () => {
    const gte = parseConstraint('z >= x^2 + y^2');
    expect(gte.evaluateSigned(1, 0, 2)).toBeLessThan(0); // 2 >= 1 -> inside
    expect(gte.evaluateSigned(2, 0, 1)).toBeGreaterThan(0); // 1 >= 4 -> outside

    const ref = parseConstraint('z = 2', { defaultSide: '=' });
    expect(ref.isReferenceOnly).toBe(true);
    expect(ref.evaluateEqualityResidual(0, 0, 2)).toBeCloseTo(0, 6);
  });

  it('throws descriptive Spanish errors on invalid expressions', () => {
    expect(() => parseExpression('')).toThrowError(MathParseError);
    expect(() => parseConstraint('x^2 + y^2')).toThrowError(/operador de relación/i);
    expect(() => parseConstraint('0 <= z <= 4')).toThrowError(/una sola relación/i);
    expect(() => parseExpression('sin(x')).toThrowError(/paréntesis/i);
  });
});
