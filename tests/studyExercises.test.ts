import { describe, expect, it } from 'vitest';
import { evaluateIntegral } from '../src/domains/IntegralCalculus';
import { parseConstraint } from '../src/domains/MathParser';
import { buildSolidFromConstraints } from '../src/domains/SolidGeometry';
import {
  SOLID_EXERCISES_CATALOG,
  verifyStudentIntegral,
} from '../src/domains/StudyExercises';

describe('StudyExercises catalog & verifier', () => {
  it('validates all 12 classic solid exercises: equations parse, solid builds, integral matches expectedValue', () => {
    expect(SOLID_EXERCISES_CATALOG).toHaveLength(12);

    for (const ex of SOLID_EXERCISES_CATALOG) {
      const constraints = ex.equations.map((eq, i) =>
        parseConstraint(eq.expr, { id: `${ex.id}-${i}`, color: eq.color })
      );
      const solid = buildSolidFromConstraints(constraints, {
        bounds: ex.bounds,
        resolution: 18,
        firstOctant: ex.firstOctant,
      });
      expect(solid.isEmpty, `${ex.id} solid should not be empty`).toBe(false);

      const res = evaluateIntegral(ex.solutionIntegral);
      expect(res.isValid, `${ex.id} integral should be valid`).toBe(true);
      const relErr =
        Math.abs(res.value - ex.expectedValue) / Math.max(1e-6, ex.expectedValue);
      expect(relErr, `${ex.id} integral relative error`).toBeLessThan(0.02);
    }
  });

  it('gives diagnostic feedback for correct, inverted, and half-domain student integrals', () => {
    const paraboloid = SOLID_EXERCISES_CATALOG[0];

    const ok = verifyStudentIntegral(paraboloid, paraboloid.solutionIntegral);
    expect(ok.isCorrect).toBe(true);
    expect(ok.score).toBe(100);

    const halfDomain = verifyStudentIntegral(paraboloid, {
      ...paraboloid.solutionIntegral,
      limits: {
        ...paraboloid.solutionIntegral.limits,
        outerMax: 'pi',
      },
    });
    expect(halfDomain.isCorrect).toBe(false);
    expect(halfDomain.diagnosticTips.some((t) => t.includes('mitad'))).toBe(true);

    const inverted = verifyStudentIntegral(paraboloid, {
      ...paraboloid.solutionIntegral,
      limits: {
        ...paraboloid.solutionIntegral.limits,
        outerMin: '2*pi',
        outerMax: '0',
      },
    });
    expect(inverted.isCorrect).toBe(false);
    expect(inverted.diagnosticTips.some((t) => t.includes('negativo'))).toBe(true);
  });
});
