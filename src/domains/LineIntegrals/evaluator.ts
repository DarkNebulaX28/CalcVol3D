import { detectClosedFormHint, integrate1D, IntegralStep } from '../IntegralCalculus';
import { formatMathPretty, MathParseError, parseExpression } from '../MathParser';
import { BoundingBox3D, KeyMarker3D } from '../SolidGeometry';
import { LineCurveMetrics, LineIntegralResult, LineIntegralSpec } from './types';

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

    const tMid = 0.5 * (a + b);
    const [xm, ym, zm] = evalCurve(tMid);
    const [dxm, dym, dzm] = evalDerivative(tMid);
    const speedMid = Math.hypot(dxm, dym, dzm);
    const midCtx = buildPointContext(xm, ym, zm, tMid, {});

    let midEvalFormula = '';
    if (spec.mode === 'scalar') {
      const fParsed = parseExpression(spec.scalarIntegrand || '1');
      const fMid = fParsed.evaluate(midCtx);
      midEvalFormula = `f(r(${formatNum(tMid)})) ≈ ${formatNum(fMid)}  ·  f · ‖r'‖ ≈ ${formatNum(fMid * speedMid)}`;
    } else {
      const pVal = parseExpression(spec.vectorField.pExpr || '0').evaluate(midCtx);
      const qVal = parseExpression(spec.vectorField.qExpr || '0').evaluate(midCtx);
      const rVal = parseExpression(spec.vectorField.rExpr || '0').evaluate(midCtx);
      const dotMid = pVal * dxm + qVal * dym + rVal * dzm;
      midEvalFormula = `F(r(${formatNum(tMid)})) = (${formatNum(pVal)}, ${formatNum(qVal)}, ${formatNum(rVal)})  ·  F · r' ≈ ${formatNum(dotMid)}`;
    }

    const hint = value === 0 ? '= 0' : detectClosedFormHint(value) ?? undefined;

    // Sample 32 points along [a, b] to compute exact curve bounds, speed range, and 3D key markers
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    let minSpeed = Infinity;
    let maxSpeed = 0;
    let maxZPt: [number, number, number] = [xa, ya, za];

    const sampleN = 32;
    for (let i = 0; i <= sampleN; i++) {
      const tVal = a + ((b - a) * i) / sampleN;
      const [sx, sy, sz] = evalCurve(tVal);
      if (Number.isFinite(sx) && Number.isFinite(sy) && Number.isFinite(sz)) {
        if (sx < minX) minX = sx;
        if (sx > maxX) maxX = sx;
        if (sy < minY) minY = sy;
        if (sy > maxY) maxY = sy;
        if (sz < minZ) minZ = sz;
        if (sz > maxZ) {
          maxZ = sz;
          maxZPt = [sx, sy, sz];
        }
      }
      const [sdx, sdy, sdz] = evalDerivative(tVal);
      const spd = Math.hypot(sdx, sdy, sdz);
      if (Number.isFinite(spd)) {
        if (spd < minSpeed) minSpeed = spd;
        if (spd > maxSpeed) maxSpeed = spd;
      }
    }

    const actualBounds: BoundingBox3D = Number.isFinite(minX)
      ? { minX, maxX, minY, maxY, minZ, maxZ }
      : { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 };

    const keyMarkers: KeyMarker3D[] = [
      {
        id: 'start',
        label: `r(a) (${formatNum(xa)}, ${formatNum(ya)}, ${formatNum(za)})`,
        pos: [xa, ya, za],
        color: '#34D399',
      },
    ];
    if (!isClosedCurve) {
      keyMarkers.push({
        id: 'end',
        label: `r(b) (${formatNum(xb)}, ${formatNum(yb)}, ${formatNum(zb)})`,
        pos: [xb, yb, zb],
        color: '#F472B6',
      });
    }
    if (actualBounds.maxZ - actualBounds.minZ > 0.15 && Math.hypot(maxZPt[0] - xa, maxZPt[1] - ya, maxZPt[2] - za) > 0.25) {
      keyMarkers.push({
        id: 'zmax',
        label: `zₘₐₓ = ${formatNum(actualBounds.maxZ)}`,
        pos: maxZPt,
        color: '#38BDF8',
      });
    }

    const metrics: LineCurveMetrics = {
      startPoint: [xa, ya, za],
      endPoint: [xb, yb, zb],
      midPoint: [xm, ym, zm],
      minSpeed: Number.isFinite(minSpeed) ? minSpeed : 0,
      maxSpeed,
      actualBounds,
      keyMarkers,
    };

    const xPretty = formatMathPretty(spec.curve.xExpr || '0');
    const yPretty = formatMathPretty(spec.curve.yExpr || '0');
    const zPretty = formatMathPretty(spec.curve.zExpr || '0');
    const aPretty = formatMathPretty(spec.curve.tMin);
    const bPretty = formatMathPretty(spec.curve.tMax);

    const steps: IntegralStep[] = [
      {
        stepNumber: 1,
        title: 'Parametrización y extremos de la curva C',
        formula: `r(t) = (${xPretty}, ${yPretty}, ${zPretty}),  t ∈ [${aPretty}, ${bPretty}]   |   r(a) ≈ (${formatNum(xa)}, ${formatNum(ya)}, ${formatNum(za)})`,
        explanation: isClosedCurve
          ? 'La curva es cerrada (r(a) = r(b)) y se recorre de forma orientada desde t = a hasta t = b.'
          : `La curva inicia en r(a) ≈ (${formatNum(xa)}, ${formatNum(ya)}, ${formatNum(za)}) y termina en r(b) ≈ (${formatNum(xb)}, ${formatNum(yb)}, ${formatNum(zb)}).`,
        visualCue: 'La línea cyan en el visor 3D dibuja la trayectoria exacta desde r(a) hasta r(b).',
      },
      {
        stepNumber: 2,
        title:
          spec.mode === 'scalar'
            ? "Vector tangente r'(t) y rapidez ‖r'(t)‖"
            : "Vector tangente r'(t) y diferencial dr",
        formula:
          spec.mode === 'scalar'
            ? `ds = ‖r'(t)‖ dt   |   En t = ${formatNum(tMid)}: r' ≈ (${formatNum(dxm)}, ${formatNum(dym)}, ${formatNum(dzm)}), ‖r'‖ ≈ ${formatNum(speedMid)}`
            : `dr = r'(t) dt   |   En t = ${formatNum(tMid)}: r' ≈ (${formatNum(dxm)}, ${formatNum(dym)}, ${formatNum(dzm)})`,
        explanation:
          spec.mode === 'scalar'
            ? 'La derivada r\'(t) da el vector tangente a la curva; su norma ‖r\'(t)‖ escala dt al elemento de arco ds.'
            : 'La derivada r\'(t) indica la dirección instantánea del desplazamiento dr = r\'(t) dt.',
        visualCue:
          "Las flechas amarillas sobre la curva muestran la orientación de r'(t).",
      },
      {
        stepNumber: 3,
        title:
          spec.mode === 'scalar'
            ? 'Evaluación de f(r(t)) sobre la curva'
            : "Producto punto F(r(t)) · r'(t) (trabajo local)",
        formula: midEvalFormula,
        explanation:
          spec.mode === 'scalar'
            ? 'Se sustituye cada coordenada (x, y, z) por (x(t), y(t), z(t)) en la función escalar f.'
            : 'El producto punto mide qué tanto empuja el campo vectorial F en la dirección tangente de la curva.',
        visualCue:
          spec.mode === 'scalar'
            ? 'La cortina translúcida 3D representa la altura f(r(t)) levantada sobre la trayectoria.'
            : 'Flechas verdes aportan trabajo positivo (F·T > 0) y corales trabajo negativo (F·T < 0).',
      },
      {
        stepNumber: 4,
        title: 'Integral definida reducida en el parámetro t',
        formula:
          spec.mode === 'scalar'
            ? `∫[${aPretty}, ${bPretty}] (${formatMathPretty(spec.scalarIntegrand || '1')}) · ‖r'(t)‖ dt`
            : `∫[${aPretty}, ${bPretty}] (${formatMathPretty(spec.vectorField.pExpr || '0')}·x' + ${formatMathPretty(spec.vectorField.qExpr || '0')}·y' + ${formatMathPretty(spec.vectorField.rExpr || '0')}·z') dt`,
        explanation:
          'Al expresar todo en términos de t, la integral de línea se convierte en una integral definida 1D evaluada con 80 nodos Gauss-Legendre.',
        visualCue: 'Cada subintervalo dt suma su aporte a lo largo de toda la curva.',
      },
      {
        stepNumber: 5,
        title: 'Resultado final y longitud de arco',
        formula: `Valor ≈ ${formatNum(value)}${hint ? ` (${hint})` : ''}  ·  L ≈ ${formatNum(arcLength)} u`,
        explanation:
          spec.mode === 'vector' && isClosedCurve && Math.abs(value) < 1e-4
            ? 'La circulación sobre esta curva cerrada es nula, resultado compatible con un campo conservativo.'
            : 'Valor acumulado de la integral de línea y longitud geométrica total de la curva C.',
        visualCue:
          'Prueba cambiar los límites [a, b] o invertir signos en r(t) para ver cómo cambia el signo del trabajo.',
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
      metrics,
    };
  } catch (err) {
    if (err instanceof MathParseError) {
      return invalidResult(err.message);
    }
    return invalidResult('No se pudo evaluar la integral de línea. Revisa las expresiones.');
  }
}
