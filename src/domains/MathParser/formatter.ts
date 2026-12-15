import { InputKind, ParsedConstraint } from './types';

const SUPER_MAP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '-': '⁻',
};

function toSuperscript(exp: string): string {
  let out = '';
  for (let i = 0; i < exp.length; i++) {
    out += SUPER_MAP[exp[i]] ?? exp[i];
  }
  return out;
}

export function formatMathPretty(raw: string): string {
  if (!raw) return '';
  let s = raw.trim();

  s = s.replace(/<=/g, '≤').replace(/>=/g, '≥');
  s = s.replace(/\bsqrt\s*\(/gi, '√(');
  s = s.replace(/\bpi\b/gi, 'π');
  s = s.replace(/\btheta\b/gi, 'θ');
  s = s.replace(/\brho\b/gi, 'ρ');
  s = s.replace(/\bphi\b/gi, 'φ');
  s = s.replace(/\^(-?\d+)(?!\^)/g, (_, exp: string) => toSuperscript(exp));
  // Omit explicit * before π, √, variables or '(' when preceded by digit or ')'
  s = s.replace(/(\d|\))\s*\*\s*(?=[π√xyzrθρφ(])/g, '$1');
  s = s.replace(/\*/g, '·');
  // Replace minus signs with typographic minus while keeping spacing clean
  s = s.replace(/-/g, '−');
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

export interface SurfaceClassification {
  name: string;
  sideLabels: [string, string, string];
}

function classifySingleConstraint(c: ParsedConstraint): SurfaceClassification {
  const allVars = new Set<string>([...c.lhs.variables, ...c.rhs.variables]);
  const closedSides: [string, string, string] = ['Interior ≤', 'Exterior ≥', 'Superficie ='];
  const heightSides: [string, string, string] = ['Debajo ≤', 'Arriba ≥', 'Superficie ='];

  if (allVars.size === 1 && allVars.has('rho')) {
    return { name: 'Esfera', sideLabels: closedSides };
  }
  if (allVars.size === 1 && allVars.has('phi')) {
    return { name: 'Cono', sideLabels: closedSides };
  }
  if (allVars.size === 1 && allVars.has('r')) {
    return { name: 'Cilindro', sideLabels: closedSides };
  }
  if (allVars.size === 1 && allVars.has('theta')) {
    return { name: 'Semiplano angular', sideLabels: closedSides };
  }

  // Numerical derivative probing at a non-singular point
  const f = (x: number, y: number, z: number) => c.evaluateEqualityResidual(x, y, z);
  const px = 0.73;
  const py = 0.51;
  const pz = 0.61;
  const h = 0.02;

  const f0 = f(px, py, pz);
  if (!Number.isFinite(f0)) {
    return { name: 'Superficie implícita', sideLabels: heightSides };
  }

  const d2x = (f(px + h, py, pz) - 2 * f0 + f(px - h, py, pz)) / (h * h);
  const d2y = (f(px, py + h, pz) - 2 * f0 + f(px, py - h, pz)) / (h * h);
  const d2z = (f(px, py, pz + h) - 2 * f0 + f(px, py, pz - h)) / (h * h);

  // Check if 2nd derivatives vanish at a second point too
  const qx = -0.63;
  const qy = 0.87;
  const qz = 0.43;
  const q0 = f(qx, qy, qz);
  const qd2x = (f(qx + h, qy, qz) - 2 * q0 + f(qx - h, qy, qz)) / (h * h);
  const qd2y = (f(qx, qy + h, qz) - 2 * q0 + f(qx, qy - h, qz)) / (h * h);
  const qd2z = (f(qx, qy, qz + h) - 2 * q0 + f(qx, qy, qz - h)) / (h * h);

  const isLinear =
    Math.abs(d2x) < 1e-3 &&
    Math.abs(d2y) < 1e-3 &&
    Math.abs(d2z) < 1e-3 &&
    Math.abs(qd2x) < 1e-3 &&
    Math.abs(qd2y) < 1e-3 &&
    Math.abs(qd2z) < 1e-3;

  if (isLinear) {
    const gx = (f(px + h, py, pz) - f(px - h, py, pz)) / (2 * h);
    const gy = (f(px, py + h, pz) - f(px, py - h, pz)) / (2 * h);
    const gz = (f(px, py, pz + h) - f(px, py, pz - h)) / (2 * h);
    if (Math.abs(gx) < 1e-4 && Math.abs(gy) < 1e-4) {
      return { name: 'Plano horizontal', sideLabels: heightSides };
    }
    if (Math.abs(gz) < 1e-4) {
      return { name: 'Plano vertical', sideLabels: closedSides };
    }
    return { name: 'Plano', sideLabels: heightSides };
  }

  // Test cone homogeneity on F(tx, ty, tz) ≈ t * F(x, y, z) or constant z - sqrt(x^2 + y^2)
  const fOrigin = f(0, 0, 0);
  const fDouble = f(2 * px, 2 * py, 2 * pz);
  if (
    Number.isFinite(fOrigin) &&
    Math.abs(fOrigin) < 1e-3 &&
    Math.abs(fDouble - 2 * f0) < 1e-2 * (1 + Math.abs(f0))
  ) {
    return { name: 'Cono', sideLabels: heightSides };
  }

  // 3rd derivative check for quadrics
  const d3x =
    (f(px + 2 * h, py, pz) - 2 * f(px + h, py, pz) + 2 * f(px - h, py, pz) - f(px - 2 * h, py, pz)) /
    (2 * h * h * h);
  const d3y =
    (f(px, py + 2 * h, pz) - 2 * f(px, py + h, pz) + 2 * f(px, py - h, pz) - f(px, py - 2 * h, pz)) /
    (2 * h * h * h);
  const d3z =
    (f(px, py, pz + 2 * h) - 2 * f(px, py, pz + h) + 2 * f(px, py, pz - h) - f(px, py, pz - 2 * h)) /
    (2 * h * h * h);

  const isQuadric =
    Math.abs(d3x) < 1e-2 && Math.abs(d3y) < 1e-2 && Math.abs(d3z) < 1e-2;

  if (isQuadric) {
    const gx = (f(px + h, py, pz) - f(px - h, py, pz)) / (2 * h);
    const gy = (f(px, py + h, pz) - f(px, py - h, pz)) / (2 * h);
    const gz = (f(px, py, pz + h) - f(px, py, pz - h)) / (2 * h);

    const hasX = Math.abs(d2x) > 1e-3 || Math.abs(gx) > 1e-4;
    const hasY = Math.abs(d2y) > 1e-3 || Math.abs(gy) > 1e-4;
    const hasZ = Math.abs(d2z) > 1e-3 || Math.abs(gz) > 1e-4;

    const qxFlag = Math.abs(d2x) > 1e-3;
    const qyFlag = Math.abs(d2y) > 1e-3;
    const qzFlag = Math.abs(d2z) > 1e-3;

    if (!hasZ || !hasX || !hasY) {
      const quadCount = (qxFlag ? 1 : 0) + (qyFlag ? 1 : 0) + (qzFlag ? 1 : 0);
      if (quadCount === 1) {
        return { name: 'Cilindro parabólico', sideLabels: closedSides };
      }
      if (quadCount === 2) {
        const pair = qxFlag && qyFlag ? [d2x, d2y] : qxFlag && qzFlag ? [d2x, d2z] : [d2y, d2z];
        if (pair[0] * pair[1] > 0) {
          return { name: 'Cilindro', sideLabels: closedSides };
        }
        return { name: 'Cilindro hiperbólico', sideLabels: closedSides };
      }
    }

    if (qxFlag && qyFlag && qzFlag) {
      if (d2x * d2y > 0 && d2y * d2z > 0) {
        if (
          Math.abs(d2x - d2y) < 1e-2 &&
          Math.abs(d2y - d2z) < 1e-2
        ) {
          return { name: 'Esfera', sideLabels: closedSides };
        }
        return { name: 'Elipsoide', sideLabels: closedSides };
      }
      return { name: 'Hiperboloide', sideLabels: closedSides };
    }

    if ((qxFlag && qyFlag && !qzFlag) || (qxFlag && qzFlag && !qyFlag) || (qyFlag && qzFlag && !qxFlag)) {
      const pair = qxFlag && qyFlag ? [d2x, d2y] : qxFlag && qzFlag ? [d2x, d2z] : [d2y, d2z];
      if (pair[0] * pair[1] > 0) {
        return { name: 'Paraboloide', sideLabels: heightSides };
      }
      return { name: 'Paraboloide hiperbólico', sideLabels: heightSides };
    }
  }

  const rawLower = c.raw.toLowerCase();
  if (rawLower.includes('sin(') || rawLower.includes('cos(') || rawLower.includes('tan(')) {
    return { name: 'Superficie trigonométrica', sideLabels: heightSides };
  }

  return { name: 'Superficie implícita', sideLabels: heightSides };
}

export function classifySurface(
  constraints: ParsedConstraint[],
  kind?: InputKind
): SurfaceClassification {
  if (constraints.length === 0) {
    return { name: 'Expresión', sideLabels: ['Debajo ≤', 'Arriba ≥', 'Superficie ='] };
  }
  if (kind === 'chained' && constraints.length >= 2) {
    const first = classifySingleConstraint(constraints[0]).name;
    const second = classifySingleConstraint(constraints[1]).name;
    return {
      name: `Banda: ${first} y ${second}`,
      sideLabels: ['Debajo ≤', 'Arriba ≥', 'Superficie ='],
    };
  }
  return classifySingleConstraint(constraints[0]);
}

const BACKSPACE_TOKENS = [
  ' <= ',
  ' >= ',
  'theta',
  'sqrt(',
  'asin(',
  'acos(',
  'atan(',
  'atan2(',
  'floor(',
  'ceil(',
  'sin(',
  'cos(',
  'tan(',
  'abs(',
  'exp(',
  'log(',
  'min(',
  'max(',
  'ln(',
  'rho',
  'phi',
  'pi',
  '^2',
  '^3',
  '<=',
  '>=',
];

export function smartBackspace(
  text: string,
  cursor: number
): { text: string; cursor: number } {
  const safeCursor = Math.max(0, Math.min(text.length, cursor));
  if (safeCursor === 0) return { text, cursor: 0 };

  const before = text.slice(0, safeCursor);
  const after = text.slice(safeCursor);

  for (const tok of BACKSPACE_TOKENS) {
    if (before.endsWith(tok)) {
      const nextBefore = before.slice(0, before.length - tok.length);
      return { text: `${nextBefore}${after}`, cursor: nextBefore.length };
    }
  }

  const nextBefore = before.slice(0, -1);
  return { text: `${nextBefore}${after}`, cursor: nextBefore.length };
}

export function insertAtCursor(
  text: string,
  cursor: number,
  token: string,
  cursorBackOffset = 0
): { text: string; cursor: number } {
  const safeCursor = Math.max(0, Math.min(text.length, cursor));
  const before = text.slice(0, safeCursor);
  const after = text.slice(safeCursor);
  const nextText = `${before}${token}${after}`;
  const nextCursor = Math.max(
    0,
    Math.min(nextText.length, safeCursor + token.length - cursorBackOffset)
  );
  return { text: nextText, cursor: nextCursor };
}
