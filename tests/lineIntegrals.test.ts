import { describe, expect, it } from 'vitest';
import {
  buildLineIntegralOverlay3D,
  evaluateLineIntegral,
  LINE_INTEGRAL_PRESETS,
} from '../src/domains/LineIntegrals';
import { parseExpression } from '../src/domains/MathParser';

describe('LineIntegrals & parametric t parser', () => {
  it('parses parameter t without colliding with tan, theta, atan, or sqrt', () => {
    const p1 = parseExpression('2t + cos(t)');
    expect(p1.evaluate({ t: 0 })).toBeCloseTo(1, 6);

    const p2 = parseExpression('t^2 + tan(t) + sqrt(t)');
    expect(p2.evaluate({ t: 1 })).toBeCloseTo(1 + Math.tan(1) + 1, 6);

    const p3 = parseExpression('theta + t');
    expect(p3.evaluate({ theta: 2, t: 3 })).toBeCloseTo(5, 6);
  });

  it('evaluates all 6 classic presets accurately against exact analytical values', () => {
    for (const preset of LINE_INTEGRAL_PRESETS) {
      const res = evaluateLineIntegral(preset.spec);
      expect(res.isValid).toBe(true);
      expect(Math.abs(res.value - preset.expectedValue)).toBeLessThan(1e-3);
      expect(res.steps).toHaveLength(5);
      expect(res.steps[0].visualCue).toBeTruthy();
      expect(res.steps[1].formula).toContain("r'");
      expect(res.arcLength).toBeGreaterThan(0);
      expect(res.metrics).toBeDefined();
      expect(res.metrics!.keyMarkers.length).toBeGreaterThanOrEqual(1);
      expect(res.metrics!.maxSpeed).toBeGreaterThan(0);
    }
  });

  it('computes arc length and closed-curve detection accurately', () => {
    const circleRes = evaluateLineIntegral(LINE_INTEGRAL_PRESETS[1].spec);
    expect(circleRes.isValid).toBe(true);
    expect(circleRes.isClosedCurve).toBe(true);
    expect(circleRes.arcLength).toBeCloseTo(4 * Math.PI, 3);

    const semiCircleRes = evaluateLineIntegral(LINE_INTEGRAL_PRESETS[2].spec);
    expect(semiCircleRes.isClosedCurve).toBe(false);
    expect(semiCircleRes.arcLength).toBeCloseTo(2 * Math.PI, 3);

    const cubicRes = evaluateLineIntegral(LINE_INTEGRAL_PRESETS[4].spec);
    expect(cubicRes.isClosedCurve).toBe(false);
  });

  it('builds 3D curve, orientation arrows, vector field arrows, and scalar curtain', () => {
    const vectorPreset = LINE_INTEGRAL_PRESETS[1];
    const vecOverlay = buildLineIntegralOverlay3D(vectorPreset.spec, 64);
    expect(vecOverlay.isEmpty).toBe(false);
    expect(vecOverlay.curveLines.length).toBeGreaterThan(0);
    expect(vecOverlay.arrowLines.length).toBeGreaterThan(0);
    expect(vecOverlay.vectorFieldLines.length).toBeGreaterThan(0);
    expect(vecOverlay.vectorFieldColors.length).toBe(vecOverlay.vectorFieldLines.length);
    expect(vecOverlay.curtainMesh.vertexCount).toBe(0);

    const scalarPreset = LINE_INTEGRAL_PRESETS[5];
    const scaOverlay = buildLineIntegralOverlay3D(scalarPreset.spec, 48);
    expect(scaOverlay.isEmpty).toBe(false);
    expect(scaOverlay.curveLines.length).toBeGreaterThan(0);
    expect(scaOverlay.arrowLines.length).toBeGreaterThan(0);
    expect(scaOverlay.curtainMesh.vertexCount).toBeGreaterThan(0);
    expect(scaOverlay.vectorFieldLines.length).toBe(0);
  });

  it('handles invalid expressions and bounds gracefully in Spanish', () => {
    const badExpr = evaluateLineIntegral({
      mode: 'scalar',
      curve: { xExpr: 'cos(t', yExpr: 'sin(t)', zExpr: '0', tMin: '0', tMax: 'pi' },
      scalarIntegrand: '1',
      vectorField: { pExpr: '0', qExpr: '0', rExpr: '0' },
    });
    expect(badExpr.isValid).toBe(false);
    expect(badExpr.error).toBeTruthy();

    const badBound = evaluateLineIntegral({
      mode: 'vector',
      curve: { xExpr: 't', yExpr: 't', zExpr: '0', tMin: '1/0', tMax: '1' },
      scalarIntegrand: '1',
      vectorField: { pExpr: 'x', qExpr: 'y', rExpr: '0' },
    });
    expect(badBound.isValid).toBe(false);
    expect(badBound.error).toContain('finitas');
  });
});
