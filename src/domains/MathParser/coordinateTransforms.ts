export interface CoordinateContext extends Record<string, number> {
  x: number;
  y: number;
  z: number;
  r: number;
  theta: number;
  rho: number;
  phi: number;
}

const TWO_PI = Math.PI * 2;

export const COORD_MASK = {
  NONE: 0,
  R: 1,
  THETA: 2,
  RHO: 4,
  PHI: 8,
} as const;

const ALL_COORDS = COORD_MASK.R | COORD_MASK.THETA | COORD_MASK.RHO | COORD_MASK.PHI;

export function computeCoordMask(variables: Iterable<string>): number {
  let mask = 0;
  for (const v of variables) {
    if (v === 'r') mask |= COORD_MASK.R;
    else if (v === 'theta') mask |= COORD_MASK.THETA;
    else if (v === 'rho') mask |= COORD_MASK.RHO;
    else if (v === 'phi') mask |= COORD_MASK.PHI;
  }
  return mask;
}

export function createMutableCoordinateContext(): CoordinateContext {
  return { x: 0, y: 0, z: 0, r: 0, theta: 0, rho: 0, phi: 0 };
}

export function fillCoordinateContextMasked(
  x: number,
  y: number,
  z: number,
  out: CoordinateContext,
  mask: number
): CoordinateContext {
  out.x = x;
  out.y = y;
  out.z = z;

  if ((mask & (COORD_MASK.R | COORD_MASK.THETA)) !== 0) {
    out.r = Math.sqrt(x * x + y * y);
    if ((mask & COORD_MASK.THETA) !== 0) {
      let theta = Math.atan2(y, x);
      if (theta < 0) theta += TWO_PI;
      out.theta = theta;
    }
  }

  if ((mask & (COORD_MASK.RHO | COORD_MASK.PHI)) !== 0) {
    const rho = Math.sqrt(x * x + y * y + z * z);
    out.rho = rho;
    if ((mask & COORD_MASK.PHI) !== 0) {
      const clampedCos = rho > 1e-12 ? Math.max(-1, Math.min(1, z / rho)) : 1;
      out.phi = rho > 1e-12 ? Math.acos(clampedCos) : 0;
    }
  }

  return out;
}

export function fillCoordinateContext(
  x: number,
  y: number,
  z: number,
  out: CoordinateContext
): CoordinateContext {
  return fillCoordinateContextMasked(x, y, z, out, ALL_COORDS);
}

export function buildCoordinateContext(x: number, y: number, z: number): CoordinateContext {
  return fillCoordinateContext(x, y, z, createMutableCoordinateContext());
}

export function cylindricalToCartesian(r: number, theta: number, z: number): CoordinateContext {
  const x = r * Math.cos(theta);
  const y = r * Math.sin(theta);
  const rho = Math.hypot(r, z);
  const clampedCos = rho > 1e-12 ? Math.max(-1, Math.min(1, z / rho)) : 1;
  const phi = rho > 1e-12 ? Math.acos(clampedCos) : 0;
  return { x, y, z, r, theta, rho, phi };
}

export function sphericalToCartesian(rho: number, phi: number, theta: number): CoordinateContext {
  const sinPhi = Math.sin(phi);
  const r = Math.abs(rho * sinPhi);
  const x = rho * sinPhi * Math.cos(theta);
  const y = rho * sinPhi * Math.sin(theta);
  const z = rho * Math.cos(phi);
  return { x, y, z, r, theta, rho, phi };
}
