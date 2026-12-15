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

export function createMutableCoordinateContext(): CoordinateContext {
  return { x: 0, y: 0, z: 0, r: 0, theta: 0, rho: 0, phi: 0 };
}

export function fillCoordinateContext(
  x: number,
  y: number,
  z: number,
  out: CoordinateContext
): CoordinateContext {
  const r = Math.hypot(x, y);
  let theta = Math.atan2(y, x);
  if (theta < 0) {
    theta += TWO_PI;
  }
  const rho = Math.hypot(x, y, z);
  const clampedCos = rho > 1e-12 ? Math.max(-1, Math.min(1, z / rho)) : 1;
  const phi = rho > 1e-12 ? Math.acos(clampedCos) : 0;

  out.x = x;
  out.y = y;
  out.z = z;
  out.r = r;
  out.theta = theta;
  out.rho = rho;
  out.phi = phi;
  return out;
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
