import { describe, expect, it } from 'vitest';
import {
  buildSurfaceIntegralVisual3D,
  evaluateSurfaceIntegral,
  SURFACE_INTEGRAL_PRESETS,
} from '../src/domains/SurfaceIntegrals';

describe('SurfaceIntegrals domain', () => {
  it('evaluates all 6 classic surface & flux presets within 1.5% relative error', () => {
    for (const preset of SURFACE_INTEGRAL_PRESETS) {
      const res = evaluateSurfaceIntegral(preset.spec);
      expect(res.isValid).toBe(true);
      expect(res.steps).toHaveLength(5);
      expect(res.surfaceArea).toBeGreaterThan(0);

      const relErr =
        Math.abs(res.value - preset.expectedValue) / Math.max(1, Math.abs(preset.expectedValue));
      expect(relErr).toBeLessThan(0.015);
    }
  });

  it('reverses flux sign while preserving surface area when orientation flips', () => {
    const baseSpec = SURFACE_INTEGRAL_PRESETS[0].spec;
    const pos = evaluateSurfaceIntegral({ ...baseSpec, orientation: 'positive' });
    const neg = evaluateSurfaceIntegral({ ...baseSpec, orientation: 'negative' });

    expect(pos.isValid).toBe(true);
    expect(neg.isValid).toBe(true);
    expect(neg.value).toBeCloseTo(-pos.value, 4);
    expect(neg.surfaceArea).toBeCloseTo(pos.surfaceArea, 4);
  });

  it('detects closed-form pi hints for sphere, cylinder, and paraboloid presets', () => {
    const sphere = evaluateSurfaceIntegral(SURFACE_INTEGRAL_PRESETS[0].spec);
    const cylinder = evaluateSurfaceIntegral(SURFACE_INTEGRAL_PRESETS[1].spec);
    const paraboloid = evaluateSurfaceIntegral(SURFACE_INTEGRAL_PRESETS[2].spec);

    expect(sphere.formattedExactHint).toContain('32π');
    expect(cylinder.formattedExactHint).toContain('24π');
    expect(paraboloid.formattedExactHint).toContain('8π');
  });

  it('returns invalid result cleanly for non-finite or malformed expressions', () => {
    const res = evaluateSurfaceIntegral({
      ...SURFACE_INTEGRAL_PRESETS[0].spec,
      surface: {
        ...SURFACE_INTEGRAL_PRESETS[0].spec.surface,
        uMax: 'foo(',
      },
    });
    expect(res.isValid).toBe(false);
    expect(res.error).toBeTruthy();
  });

  it('builds non-empty 3D surface mesh, isoparametric curves, normal arrows, and flux field', () => {
    const fluxVisual = buildSurfaceIntegralVisual3D(SURFACE_INTEGRAL_PRESETS[0].spec, 10, 12);
    expect(fluxVisual.solidModel.isEmpty).toBe(false);
    expect(fluxVisual.solidModel.solidMesh.vertexCount).toBe(10 * 12 * 6);
    expect(fluxVisual.overlay.isEmpty).toBe(false);
    expect(fluxVisual.overlay.curveLines.length).toBeGreaterThan(0);
    expect(fluxVisual.overlay.arrowLines.length).toBeGreaterThan(0);
    expect(fluxVisual.overlay.vectorFieldLines.length).toBeGreaterThan(0);
    expect(fluxVisual.overlay.vectorFieldColors.length).toBe(
      fluxVisual.overlay.vectorFieldLines.length
    );

    const scalarVisual = buildSurfaceIntegralVisual3D(SURFACE_INTEGRAL_PRESETS[3].spec, 8, 8);
    expect(scalarVisual.solidModel.solidMesh.vertexCount).toBe(8 * 8 * 6);
    expect(scalarVisual.overlay.vectorFieldLines.length).toBe(0);
  });
});
