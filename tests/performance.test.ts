import { describe, expect, it } from 'vitest';
import {
  compileAst,
  computeCoordMask,
  COORD_MASK,
  createMutableCoordinateContext,
  fillCoordinateContextMasked,
  parseExpression,
} from '../src/domains/MathParser';
import {
  base64ToFloat32,
  buildWebViewSceneHtml,
  float32ToBase64,
} from '../src/rendering';
import { computeDevicePerformanceProfile } from '../src/theme/deviceTierProfile';

describe('Performance optimizations', () => {
  it('selects appropriate device performance tier for low, balanced, and high hardware', () => {
    const lowAndroid = computeDevicePerformanceProfile({
      os: 'android',
      pixelRatio: 1.5,
      screenWidth: 360,
      screenHeight: 740,
      hardwareConcurrency: 4,
      deviceMemoryGb: 3,
    });
    expect(lowAndroid.tier).toBe('low');
    expect(lowAndroid.defaultQuality).toBe('fast');
    expect(lowAndroid.maxDpr).toBe(1.5);

    const balancedMid = computeDevicePerformanceProfile({
      os: 'android',
      pixelRatio: 2.5,
      screenWidth: 412,
      screenHeight: 915,
      hardwareConcurrency: 6,
      deviceMemoryGb: 6,
    });
    expect(balancedMid.tier).toBe('balanced');
    expect(balancedMid.defaultQuality).toBe('high');
    expect(balancedMid.maxDpr).toBe(2.0);

    const highIos = computeDevicePerformanceProfile({
      os: 'ios',
      pixelRatio: 3,
      screenWidth: 390,
      screenHeight: 844,
    });
    expect(highIos.tier).toBe('high');
    expect(highIos.maxDpr).toBe(2.25);
    expect(highIos.lineCurveSamples).toBe(96);
  });

  it('computes CoordMask and fills only requested coordinate transforms', () => {
    const cartesianMask = computeCoordMask(['x', 'y', 'z']);
    expect(cartesianMask).toBe(COORD_MASK.NONE);

    const ctxCart = createMutableCoordinateContext();
    ctxCart.r = -999;
    ctxCart.theta = -999;
    ctxCart.rho = -999;
    ctxCart.phi = -999;
    fillCoordinateContextMasked(3, 4, 5, ctxCart, cartesianMask);
    expect(ctxCart.x).toBe(3);
    expect(ctxCart.y).toBe(4);
    expect(ctxCart.z).toBe(5);
    // Polar/spherical fields skipped when mask === 0
    expect(ctxCart.r).toBe(-999);
    expect(ctxCart.rho).toBe(-999);

    const cylMask = computeCoordMask(['r', 'z']);
    expect(cylMask).toBe(COORD_MASK.R);
    const ctxCyl = createMutableCoordinateContext();
    fillCoordinateContextMasked(3, 4, 5, ctxCyl, cylMask);
    expect(ctxCyl.r).toBeCloseTo(5, 8);

    const sphMask = computeCoordMask(['rho', 'phi', 'theta']);
    expect(sphMask).toBe(COORD_MASK.RHO | COORD_MASK.PHI | COORD_MASK.THETA);
    const ctxSph = createMutableCoordinateContext();
    fillCoordinateContextMasked(0, 1, 1, ctxSph, sphMask);
    expect(ctxSph.r).toBeCloseTo(1, 8);
    expect(ctxSph.theta).toBeCloseTo(Math.PI / 2, 8);
    expect(ctxSph.rho).toBeCloseTo(Math.SQRT2, 8);
    expect(ctxSph.phi).toBeCloseTo(Math.PI / 4, 8);
  });

  it('evaluates constant-folded expressions and specialized powers accurately', () => {
    const expr = parseExpression('x^2 + x^3 + x^0.5 + x^1 + x^0 - (2 * 3 + 1)');
    const fn = compileAst(expr.ast);
    const x = 4;
    const expected = 16 + 64 + 2 + 4 + 1 - 7;
    expect(fn({ x })).toBeCloseTo(expected, 10);

    const negSqrt = compileAst(parseExpression('x^0.5').ast);
    expect(Number.isNaN(negSqrt({ x: -1 }))).toBe(true);
  });

  it('round-trips large Float32Array buffers through fast Base64 codec', () => {
    const large = new Float32Array(24000);
    for (let i = 0; i < large.length; i++) {
      large[i] = Math.cos(i * 0.013) * 12.5;
    }
    const b64 = float32ToBase64(large);
    const decoded = base64ToFloat32(b64);
    expect(decoded).toHaveLength(large.length);
    expect(decoded[0]).toBeCloseTo(large[0], 6);
    expect(decoded[12345]).toBeCloseTo(large[12345], 6);
    expect(decoded[23999]).toBeCloseTo(large[23999], 6);
  });

  it('exposes incremental WebView bridge methods and maxDpr cap', () => {
    const html = buildWebViewSceneHtml();
    expect(html).toContain('setSlice');
    expect(html).toContain('setProjections');
    expect(html).toContain('maxDpr');
    const match = html.match(/<script>([\s\S]*?)<\/script>/);
    expect(match).not.toBeNull();
    expect(() => new Function(match![1])).not.toThrow();
  });
});
