import { detectClosedFormHint, integrate1D, IntegralStep } from '../IntegralCalculus';
import { formatMathPretty, MathParseError, parseExpression } from '../MathParser';
import { LineIntegralResult, LineIntegralSpec } from './types';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Fills a reusable coordinate context so scalar/vector integrands can reference
 * Cartesian (x, y, z), cylindrical (r, theta), spherical (rho, phi), or parameter t.
 */
export function buildPointContext(
  x: number,
  y: number,
  z: number,
  t: number,
  out: Record<string, number> = {}
): Record<string, number> {
  const r = Math.hypot(x, y);
  const rho = Math.hypot(x, y, z);
  out.x = x;
  out.y = y;
  out.z = z;
  out.t = t;
  out.r = r;
  out.theta = Math.atan2(y, x);
  out.rho = rho;
  out.phi = rho > 1e-12 ? Math.acos(clamp(z / rho, -1, 1)) : 0;
  return out;
}

function formatNum(v: number): string {
  if (!Number.isFinite(v)) return 'NaN';
  if (Math.abs(v) < 1e-9) return '0';
  return Number(v.toFixed(4)).toString();
}

function invalidResult(error: string): LineIntegralResult {
  return {
    value: NaN,
    arcLength: NaN,
    isClosedCurve: false,
    steps: [],
    warnings: [],
    isValid: false,
    error,
  };
}

/**
 * Numerically evaluates a scalar (∫_C f ds) or vector (∫_C F · dr) line integral
 * on a parametric 3D curve r(t) = (x(t), y(t), z(t)), t ∈ [a, b].
 */
export function evaluateLineIntegral(spec: LineIntegralSpec): LineIntegralResult {
  const warnings: string[] = [];

  try {
    const xParsed = parseExpression(spec.curve.xExpr || '0');
    const yParsed = parseExpression(spec.curve.yExpr || '0');
    const zParsed = parseExpression(spec.curve.zExpr || '0');
    const tMinParsed = parseExpression(spec.curve.tMin);
    const tMaxParsed = parseExpression(spec.curve.tMax);

    const a = tMinParsed.evaluate({});
    const b = tMaxParsed.evaluate({});

    if (!Number.isFinite(a) || !Number.isFinite(b)) {
      return invalidResult('Los límites del parámetro t deben ser expresiones numéricas finitas.');
    }

    if (Math.abs(b - a) < 1e-12) {
      warnings.push('El intervalo [a, b] tiene longitud nula; la integral vale 0.');
    } else if (b < a) {
      warnings.push('El límite inferior a es mayor que b; la orientación de la curva está invertida.');
    }

    const tCtx: Record<string, number> = { t: 0 };
    const evalCurve = (tVal: number): [number, number, number] => {
      tCtx.t = tVal;
      return [
        xParsed.evaluate(tCtx),
        yParsed.evaluate(tCtx),
        zParsed.evaluate(tCtx),
      ];
    };

    const h = 1e-5;
    const evalDerivative = (tVal: number): [number, number, number] => {
      const [xp, yp, zp] = evalCurve(tVal + h);
      const [xm, ym, zm] = evalCurve(tVal - h);
      const inv = 0.5 / h;
      return [(xp - xm) * inv, (yp - ym) * inv, (zp - zm) * inv];
    };

    const arcLengthRaw = integrate1D(
      (tVal) => {
        const [dx, dy, dz] = evalDerivative(tVal);
        const speed = Math.hypot(dx, dy, dz);
        return Number.isFinite(speed) ? speed : 0;
      },
      Math.min(a, b),
      Math.max(a, b),
      10
    );

    const ptCtx: Record<string, number> = {};
    let rawValue = 0;

    if (spec.mode === 'scalar') {
      const fParsed = parseExpression(spec.scalarIntegrand || '1');
      rawValue = integrate1D(
        (tVal) => {
          const [x, y, z] = evalCurve(tVal);
          const [dx, dy, dz] = evalDerivative(tVal);
          const speed = Math.hypot(dx, dy, dz);
          if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || !Number.isFinite(speed)) {
            return 0;
          }
          buildPointContext(x, y, z, tVal, ptCtx);
          const fVal = fParsed.evaluate(ptCtx);
          return Number.isFinite(fVal) ? fVal * speed : 0;
        },
        a,
        b,
        10
      );
    } else {
      const pParsed = parseExpression(spec.vectorField.pExpr || '0');
      const qParsed = parseExpression(spec.vectorField.qExpr || '0');
      const rParsed = parseExpression(spec.vectorField.rExpr || '0');
      rawValue = integrate1D(
        (tVal) => {
          const [x, y, z] = evalCurve(tVal);
          const [dx, dy, dz] = evalDerivative(tVal);
          if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
            return 0;
          }
          buildPointContext(x, y, z, tVal, ptCtx);
          const p = pParsed.evaluate(ptCtx);
          const q = qParsed.evaluate(ptCtx);
          const r = rParsed.evaluate(ptCtx);
          const dot = p * dx + q * dy + r * dz;
          return Number.isFinite(dot) ? dot : 0;
        },
        a,
        b,
        10
      );
    }

    if (!Number.isFinite(rawValue)) {
      return invalidResult('La integral produjo un valor no finito en el intervalo [a, b].');
    }

    const value = Math.abs(rawValue) < 1e-9 ? 0 : rawValue;
    const arcLength = Math.abs(arcLengthRaw) < 1e-9 ? 0 : arcLengthRaw;

    const [xa, ya, za] = evalCurve(a);
    const [xb, yb, zb] = evalCurve(b);
    const isClosedCurve =
      Number.isFinite(xa) &&
      Number.isFinite(xb) &&
      Math.hypot(xb - xa, yb - ya, zb - za) < 1e-3 &&
      Math.abs(b - a) > 1e-6;

    const hint = value === 0 ? '= 0' : detectClosedFormHint(value) ?? undefined;

    const xPretty = formatMathPretty(spec.curve.xExpr || '0');
    const yPretty = formatMathPretty(spec.curve.yExpr || '0');
    const zPretty = formatMathPretty(spec.curve.zExpr || '0');
    const aPretty = formatMathPretty(spec.curve.tMin);
    const bPretty = formatMathPretty(spec.curve.tMax);

    const steps: IntegralStep[] = [
      {
        stepNumber: 1,
        title: 'Parametrización de la curva C',
        formula: `r(t) = (${xPretty}, ${yPretty}, ${zPretty}),  t ∈ [${aPretty}, ${bPretty}]`,
        explanation: isClosedCurve
          ? 'La curva es cerrada (r(a) = r(b)) y se recorre desde t = a hasta t = b.'
          : 'La curva se recorre de forma orientada desde t = a hasta t = b.',
      },
      {
        stepNumber: 2,
        title: spec.mode === 'scalar' ? 'Vector tangente y diferencial ds' : 'Vector tangente y diferencial dr',
        formula:
          spec.mode === 'scalar'
            ? "ds = ‖r'(t)‖ dt = √(x'(t)² + y'(t)² + z'(t)²) dt"
            : "dr = r'(t) dt = (x'(t), y'(t), z'(t)) dt",
        explanation:
          spec.mode === 'scalar'
            ? 'El elemento de longitud de arco ds escala el integrando por la rapidez de la parametrización.'
            : 'El diferencial vectorial dr proyecta el campo F sobre el vector tangente a la trayectoria.',
      },
      {
        stepNumber: 3,
        title: 'Integral definida en el parámetro t',
        formula:
          spec.mode === 'scalar'
            ? `∫[${aPretty}, ${bPretty}] (${formatMathPretty(spec.scalarIntegrand || '1')}) · ‖r'(t)‖ dt`
            : `∫[${aPretty}, ${bPretty}] (${formatMathPretty(spec.vectorField.pExpr || '0')}·x' + ${formatMathPretty(spec.vectorField.qExpr || '0')}·y' + ${formatMathPretty(spec.vectorField.rExpr || '0')}·z') dt`,
        explanation:
          'Se sustituye (x, y, z) por r(t) y se integra numéricamente con cuadratura de Gauss-Legendre de 80 nodos.',
      },
      {
        stepNumber: 4,
        title: 'Resultado y longitud de arco',
        formula: `Valor ≈ ${formatNum(value)}${hint ? ` (${hint})` : ''}  ·  L ≈ ${formatNum(arcLength)} u`,
        explanation:
          spec.mode === 'vector' && isClosedCurve && Math.abs(value) < 1e-4
            ? 'La circulación sobre esta curva cerrada es nula, resultado compatible con un campo conservativo.'
            : 'Valor acumulado de la integral de línea y longitud geométrica total de la curva C.',
      },
    ];

    return {
      value,
      arcLength,
      formattedExactHint: hint,
      isClosedCurve,
      steps,
      warnings,
      isValid: true,
    };
  } catch (err) {
    if (err instanceof MathParseError) {
      return invalidResult(err.message);
    }
    return invalidResult('No se pudo evaluar la integral de línea. Revisa las expresiones.');
  }
}
