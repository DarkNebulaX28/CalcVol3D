import { detectClosedFormHint, integrate1D, IntegralStep } from '../IntegralCalculus';
import { formatMathPretty, MathParseError, parseExpression } from '../MathParser';
import { BoundingBox3D, KeyMarker3D } from '../SolidGeometry';
import {
  SurfaceIntegralResult,
  SurfaceIntegralSpec,
  SurfaceMetrics,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function formatNum(v: number): string {
  if (!Number.isFinite(v)) return 'NaN';
  if (Math.abs(v) < 1e-9) return '0';
  return Number(v.toFixed(4)).toString();
}

export function fillSurfaceContext(
  x: number,
  y: number,
  z: number,
  u: number,
  v: number,
  out: Record<string, number>
): Record<string, number> {
  const r = Math.hypot(x, y);
  const rho = Math.hypot(x, y, z);
  out.x = x;
  out.y = y;
  out.z = z;
  out.u = u;
  out.v = v;
  out.r = r;
  out.theta = Math.atan2(y, x);
  out.rho = rho;
  out.phi = rho > 1e-12 ? Math.acos(clamp(z / rho, -1, 1)) : 0;
  return out;
}

function invalidResult(error: string): SurfaceIntegralResult {
  return {
    value: NaN,
    surfaceArea: NaN,
    steps: [],
    warnings: [],
    isValid: false,
    error,
  };
}

/**
 * Evaluates a parametric surface integral:
 * - Scalar mode: ∬_S f(x, y, z) dS = ∬ f(r(u, v)) |r_u × r_v| du dv
 * - Flux mode:   ∬_S F · dS = ∬ F(r(u, v)) · (± r_u × r_v) du dv
 */
export function evaluateSurfaceIntegral(spec: SurfaceIntegralSpec): SurfaceIntegralResult {
  const warnings: string[] = [];

  try {
    const xParsed = parseExpression(spec.surface.xExpr || '0');
    const yParsed = parseExpression(spec.surface.yExpr || '0');
    const zParsed = parseExpression(spec.surface.zExpr || '0');
    const uMinParsed = parseExpression(spec.surface.uMin);
    const uMaxParsed = parseExpression(spec.surface.uMax);
    const vMinParsed = parseExpression(spec.surface.vMin);
    const vMaxParsed = parseExpression(spec.surface.vMax);

    const uMin = uMinParsed.evaluate({});
    const uMax = uMaxParsed.evaluate({});

    if (!Number.isFinite(uMin) || !Number.isFinite(uMax)) {
      return invalidResult('Los límites del parámetro u deben ser expresiones numéricas finitas.');
    }

    if (Math.abs(uMax - uMin) < 1e-12) {
      warnings.push('El intervalo de u tiene longitud nula; la integral vale 0.');
    } else if (uMax < uMin) {
      warnings.push('El límite inferior de u es mayor que el superior.');
    }

    const uvCtx: Record<string, number> = { u: 0, v: 0 };
    const evalSurface = (u: number, v: number): [number, number, number] => {
      uvCtx.u = u;
      uvCtx.v = v;
      return [
        xParsed.evaluate(uvCtx),
        yParsed.evaluate(uvCtx),
        zParsed.evaluate(uvCtx),
      ];
    };

    const h = 1e-5;
    const sign = spec.orientation === 'negative' ? -1 : 1;

    const evalNormal = (u: number, v: number): [number, number, number] => {
      const [xpU, ypU, zpU] = evalSurface(u + h, v);
      const [xmU, ymU, zmU] = evalSurface(u - h, v);
      const [xpV, ypV, zpV] = evalSurface(u, v + h);
      const [xmV, ymV, zmV] = evalSurface(u, v - h);

      const inv = 0.5 / h;
      const ux = (xpU - xmU) * inv;
      const uy = (ypU - ymU) * inv;
      const uz = (zpU - zmU) * inv;
      const vx = (xpV - xmV) * inv;
      const vy = (ypV - ymV) * inv;
      const vz = (zpV - zmV) * inv;

      return [
        sign * (uy * vz - uz * vy),
        sign * (uz * vx - ux * vz),
        sign * (ux * vy - uy * vx),
      ];
    };

    const fParsed =
      spec.mode === 'scalar' ? parseExpression(spec.scalarIntegrand || '1') : null;
    const pParsed =
      spec.mode === 'flux' ? parseExpression(spec.vectorField.pExpr || '0') : null;
    const qParsed =
      spec.mode === 'flux' ? parseExpression(spec.vectorField.qExpr || '0') : null;
    const rParsed =
      spec.mode === 'flux' ? parseExpression(spec.vectorField.rExpr || '0') : null;

    const ptCtx: Record<string, number> = {};
    const uOnlyCtx: Record<string, number> = { u: 0 };

    const surfaceArea = integrate1D(
      (u) => {
        uOnlyCtx.u = u;
        const vMin = vMinParsed.evaluate(uOnlyCtx);
        const vMax = vMaxParsed.evaluate(uOnlyCtx);
        if (!Number.isFinite(vMin) || !Number.isFinite(vMax)) return NaN;
        return integrate1D(
          (v) => {
            const [nx, ny, nz] = evalNormal(u, v);
            const mag = Math.hypot(nx, ny, nz);
            return Number.isFinite(mag) ? mag : 0;
          },
          vMin,
          vMax,
          4
        );
      },
      uMin,
      uMax,
      4
    );

    const value = integrate1D(
      (u) => {
        uOnlyCtx.u = u;
        const vMin = vMinParsed.evaluate(uOnlyCtx);
        const vMax = vMaxParsed.evaluate(uOnlyCtx);
        if (!Number.isFinite(vMin) || !Number.isFinite(vMax)) return NaN;
        return integrate1D(
          (v) => {
            const [x, y, z] = evalSurface(u, v);
            const [nx, ny, nz] = evalNormal(u, v);
            fillSurfaceContext(x, y, z, u, v, ptCtx);

            if (spec.mode === 'scalar' && fParsed) {
              const mag = Math.hypot(nx, ny, nz);
              const val = fParsed.evaluate(ptCtx) * mag;
              return Number.isFinite(val) ? val : 0;
            }
            if (pParsed && qParsed && rParsed) {
              const px = pParsed.evaluate(ptCtx);
              const qy = qParsed.evaluate(ptCtx);
              const rz = rParsed.evaluate(ptCtx);
              const dot = px * nx + qy * ny + rz * nz;
              return Number.isFinite(dot) ? dot : 0;
            }
            return 0;
          },
          vMin,
          vMax,
          4
        );
      },
      uMin,
      uMax,
      4
    );

    if (!Number.isFinite(value) || !Number.isFinite(surfaceArea)) {
      return invalidResult(
        'La integral divergió o produjo valores no numéricos en el dominio indicado.'
      );
    }

    // Sample metrics across interior grid for bounds, normal magnitude range & key markers
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    let minN = Infinity;
    let maxN = 0;

    const uSamples = 14;
    const vSamples = 14;
    for (let i = 0; i <= uSamples; i++) {
      const u = uMin + ((uMax - uMin) * i) / uSamples;
      uOnlyCtx.u = u;
      const vMin = vMinParsed.evaluate(uOnlyCtx);
      const vMax = vMaxParsed.evaluate(uOnlyCtx);
      if (!Number.isFinite(vMin) || !Number.isFinite(vMax)) continue;
      for (let j = 0; j <= vSamples; j++) {
        const v = vMin + ((vMax - vMin) * j) / vSamples;
        const [x, y, z] = evalSurface(u, v);
        if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (z < minZ) minZ = z;
          if (z > maxZ) maxZ = z;
        }
        const [nx, ny, nz] = evalNormal(u, v);
        const mag = Math.hypot(nx, ny, nz);
        if (Number.isFinite(mag)) {
          if (mag < minN) minN = mag;
          if (mag > maxN) maxN = mag;
        }
      }
    }

    const uMid = 0.5 * (uMin + uMax);
    uOnlyCtx.u = uMid;
    const vMidMin = vMinParsed.evaluate(uOnlyCtx);
    const vMidMax = vMaxParsed.evaluate(uOnlyCtx);
    const vMid = Number.isFinite(vMidMin) && Number.isFinite(vMidMax) ? 0.5 * (vMidMin + vMidMax) : 0;
    const centerPoint = evalSurface(uMid, vMid);

    const actualBounds: BoundingBox3D = {
      minX: Number.isFinite(minX) ? minX : -2,
      maxX: Number.isFinite(maxX) ? maxX : 2,
      minY: Number.isFinite(minY) ? minY : -2,
      maxY: Number.isFinite(maxY) ? maxY : 2,
      minZ: Number.isFinite(minZ) ? minZ : -2,
      maxZ: Number.isFinite(maxZ) ? maxZ : 2,
    };

    const keyMarkers: KeyMarker3D[] = [
      {
        id: 'surface-zmax',
        label: `zₘₐₓ = ${formatNum(actualBounds.maxZ)}`,
        pos: [centerPoint[0], centerPoint[1], actualBounds.maxZ],
        color: '#38BDF8',
      },
      {
        id: 'surface-area',
        label: `A = ${formatNum(surfaceArea)}`,
        pos: centerPoint,
        color: '#34D399',
      },
    ];

    const metrics: SurfaceMetrics = {
      surfaceArea,
      centerPoint,
      minNormalMag: Number.isFinite(minN) ? minN : 0,
      maxNormalMag: maxN,
      actualBounds,
      keyMarkers,
    };

    const prettyR = `r(u, v) = (${formatMathPretty(spec.surface.xExpr)}, ${formatMathPretty(spec.surface.yExpr)}, ${formatMathPretty(spec.surface.zExpr)})`;
    const orientLabel =
      spec.orientation === 'negative' ? '−(rᵤ × rᵥ) (orientación invertida)' : '+(rᵤ × rᵥ)';
    const steps: IntegralStep[] = [
      {
        stepNumber: 1,
        title: 'Parametrización y dominio D',
        explanation:
          'Describe la superficie S mediante r(u, v) sobre la región plana de parámetros.',
        formula: `${prettyR}\nu ∈ [${formatMathPretty(spec.surface.uMin)}, ${formatMathPretty(spec.surface.uMax)}], v ∈ [${formatMathPretty(spec.surface.vMin)}, ${formatMathPretty(spec.surface.vMax)}]`,
      },
      {
        stepNumber: 2,
        title: 'Vectores tangentes y vector normal N',
        explanation:
          'Calcula las derivadas parciales rᵤ y rᵥ; su producto cruz define el vector normal y el elemento de área.',
        formula: `N(u, v) = ${orientLabel} · |N| ∈ [${formatNum(metrics.minNormalMag)}, ${formatNum(metrics.maxNormalMag)}]`,
      },
      spec.mode === 'scalar'
        ? {
            stepNumber: 3,
            title: 'Diferencial de área dS = |N| du dv',
            explanation:
              'Evalúa f(r(u, v)) multiplicada por la magnitud del vector normal |rᵤ × rᵥ|.',
            formula: `∬_S (${formatMathPretty(spec.scalarIntegrand || '1')}) dS = ∬_D f(r(u,v)) · |N| dv du`,
          }
        : {
            stepNumber: 3,
            title: 'Producto punto F(r(u, v)) · N',
            explanation:
              'Proyecta el campo vectorial F sobre el vector normal orientado N para medir el flujo neto.',
            formula: `F = (${formatMathPretty(spec.vectorField.pExpr)}, ${formatMathPretty(spec.vectorField.qExpr)}, ${formatMathPretty(spec.vectorField.rExpr)})`,
          },
      {
        stepNumber: 4,
        title: 'Área total de la superficie S',
        explanation:
          'Integrando dS = |rᵤ × rᵥ| du dv sobre D se obtiene el área superficial exacta.',
        formula: `Área(S) ≈ ${formatNum(surfaceArea)} u²`,
      },
      {
        stepNumber: 5,
        title: 'Resultado numérico (Gauss-Legendre 2D)',
        explanation:
          spec.mode === 'flux'
            ? 'Un flujo positivo indica salida neta en dirección n̂; negativo indica entrada neta.'
            : 'Valor acumulado de la densidad escalar f sobre toda la superficie S.',
        formula: `${spec.mode === 'flux' ? '∬_S F · dS' : '∬_S f dS'} ≈ ${value.toFixed(5)}`,
      },
    ];

    return {
      value,
      surfaceArea,
      formattedExactHint: detectClosedFormHint(value) ?? undefined,
      steps,
      warnings,
      isValid: true,
      metrics,
    };
  } catch (err) {
    if (err instanceof MathParseError) {
      return invalidResult(err.message);
    }
    return invalidResult(err instanceof Error ? err.message : 'Error al evaluar la superficie.');
  }
}
