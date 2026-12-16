import { ParsedConstraint } from '../MathParser';
import { BoundingBox3D, EMPTY_MESH, ProjectionPlane, TriangleMesh } from './types';

export type ScalarFn3D = (x: number, y: number, z: number) => number;
export type GradFn3D = (
  x: number,
  y: number,
  z: number
) => [number, number, number];

export interface PlaneInfo {
  nx: number;
  ny: number;
  nz: number;
  d: number; // nx*x + ny*y + nz*z + d <= 0 is inside
  point: [number, number, number];
}

export interface ClipperConstraint {
  id: string;
  evalSigned: ScalarFn3D;
}

export function detectLinearPlane(c: ParsedConstraint): PlaneInfo | null {
  const f = (x: number, y: number, z: number) => c.evaluateSigned(x, y, z);
  const h = 0.02;

  const checkLinearAt = (px: number, py: number, pz: number): boolean => {
    const f0 = f(px, py, pz);
    if (!Number.isFinite(f0)) return false;
    const d2x = (f(px + h, py, pz) - 2 * f0 + f(px - h, py, pz)) / (h * h);
    const d2y = (f(px, py + h, pz) - 2 * f0 + f(px, py - h, pz)) / (h * h);
    const d2z = (f(px, py, pz + h) - 2 * f0 + f(px, py, pz - h)) / (h * h);
    const d2xy =
      (f(px + h, py + h, pz) -
        f(px + h, py - h, pz) -
        f(px - h, py + h, pz) +
        f(px - h, py - h, pz)) /
      (4 * h * h);
    const d2xz =
      (f(px + h, py, pz + h) -
        f(px + h, py, pz - h) -
        f(px - h, py, pz + h) +
        f(px - h, py, pz - h)) /
      (4 * h * h);
    const d2yz =
      (f(px, py + h, pz + h) -
        f(px, py + h, pz - h) -
        f(px, py - h, pz + h) +
        f(px, py - h, pz - h)) /
      (4 * h * h);
    return (
      Math.abs(d2x) < 1e-4 &&
      Math.abs(d2y) < 1e-4 &&
      Math.abs(d2z) < 1e-4 &&
      Math.abs(d2xy) < 1e-4 &&
      Math.abs(d2xz) < 1e-4 &&
      Math.abs(d2yz) < 1e-4
    );
  };

  if (!checkLinearAt(0.73, 0.51, 0.61) || !checkLinearAt(-0.67, 0.89, -0.43)) {
    return null;
  }

  const f0 = f(0, 0, 0);
  if (!Number.isFinite(f0)) return null;
  const gx = (f(1, 0, 0) - f(-1, 0, 0)) * 0.5;
  const gy = (f(0, 1, 0) - f(0, -1, 0)) * 0.5;
  const gz = (f(0, 0, 1) - f(0, 0, -1)) * 0.5;
  const len = Math.hypot(gx, gy, gz);
  if (len < 1e-7 || !Number.isFinite(len)) return null;

  // Verify global linearity at an independent 3rd point
  const testX = 1.37;
  const testY = -1.19;
  const testZ = 0.83;
  const pred = f0 + gx * testX + gy * testY + gz * testZ;
  if (Math.abs(f(testX, testY, testZ) - pred) > 1e-4) {
    return null;
  }

  const nx = gx / len;
  const ny = gy / len;
  const nz = gz / len;
  const d = f0 / len;
  return {
    nx,
    ny,
    nz,
    d,
    point: [-d * nx, -d * ny, -d * nz],
  };
}

export interface ConeInfo {
  z0: number;
  slope: number;
  inwardSign: 1 | -1;
}

function findZeroCrossingZ(
  evalSigned: ScalarFn3D,
  r: number,
  zMin: number,
  zMax: number
): number | null {
  const steps = 40;
  let prevZ = zMin;
  let prevV = evalSigned(r, 0, prevZ);
  for (let i = 1; i <= steps; i++) {
    const z = zMin + ((zMax - zMin) * i) / steps;
    const v = evalSigned(r, 0, z);
    if (Number.isFinite(prevV) && Number.isFinite(v) && prevV * v <= 0) {
      let lo = prevZ;
      let hi = z;
      let fLo = prevV;
      for (let b = 0; b < 22; b++) {
        const mid = 0.5 * (lo + hi);
        const fMid = evalSigned(r, 0, mid);
        if (!Number.isFinite(fMid)) break;
        if (fLo * fMid <= 0) {
          hi = mid;
        } else {
          lo = mid;
          fLo = fMid;
        }
      }
      return 0.5 * (lo + hi);
    }
    prevZ = z;
    prevV = v;
  }
  return null;
}

/**
 * Detects a single-nappe circular cone aligned with the Z-axis: z = z0 + slope * r.
 */
export function detectCircularCone(
  evalSigned: ScalarFn3D,
  bounds: BoundingBox3D
): ConeInfo | null {
  const zMin = bounds.minZ - 1.5;
  const zMax = bounds.maxZ + 1.5;
  const r1 = 0.45;
  const r2 = 1.05;
  const z1 = findZeroCrossingZ(evalSigned, r1, zMin, zMax);
  const z2 = findZeroCrossingZ(evalSigned, r2, zMin, zMax);
  if (z1 === null || z2 === null) return null;

  const slope = (z2 - z1) / (r2 - r1);
  if (!Number.isFinite(slope) || Math.abs(slope) < 0.08 || Math.abs(slope) > 16) {
    return null;
  }
  const z0 = z1 - slope * r1;

  // Verify exact linearity at r3 = 0.18 and r4 = 0.75 (rejects spheres/paraboloids)
  const testRadii = [0.18, 0.75, 1.3];
  const testAngles = [0, 1.05, 2.1, 3.14, 4.2, 5.25];
  for (const r of testRadii) {
    const zExpected = z0 + slope * r;
    for (const ang of testAngles) {
      const val = evalSigned(r * Math.cos(ang), r * Math.sin(ang), zExpected);
      if (!Number.isFinite(val) || Math.abs(val) > 2e-3) {
        return null;
      }
    }
  }

  // Reject if the opposite nappe (z0 - slope * r) is also a zero surface inside bounds
  const oppZ = z0 - slope * 0.75;
  if (oppZ >= bounds.minZ + 0.05 && oppZ <= bounds.maxZ - 0.05) {
    if (Math.abs(evalSigned(0.75, 0, oppZ)) < 2e-3) {
      return null;
    }
  }

  const insideProbe = evalSigned(0, 0, z0 + Math.sign(slope) * 0.25);
  const inwardSign: 1 | -1 = insideProbe <= 0 ? 1 : -1;

  return { z0, slope, inwardSign };
}

/**
 * Builds an exact cone mesh starting cleanly from its apex (0, 0, z0)
 * so the tip is never truncated by Marching Cubes.
 */
export function buildConeMesh(
  cone: ConeInfo,
  bounds: BoundingBox3D,
  color: [number, number, number],
  radialSegs = 48,
  heightSegs = 18
): TriangleMesh {
  const { z0, slope, inwardSign } = cone;
  const maxBoxR =
    Math.hypot(
      Math.max(Math.abs(bounds.minX), Math.abs(bounds.maxX)),
      Math.max(Math.abs(bounds.minY), Math.abs(bounds.maxY))
    ) * 1.15;

  const zLimit = slope > 0 ? bounds.maxZ + 0.2 - z0 : z0 - (bounds.minZ - 0.2);
  const rByZ = zLimit > 0 ? zLimit / Math.abs(slope) : maxBoxR;
  const rMax = Math.max(0.2, Math.min(maxBoxR, rByZ));

  const triCount = radialSegs + (heightSegs - 1) * radialSegs * 2;
  const pos = new Float32Array(triCount * 3 * 3);
  const norm = new Float32Array(triCount * 3 * 3);
  const col = new Float32Array(triCount * 3 * 3);
  let ptr = 0;

  // Outward unit normal at angle theta: proportional to (slope*cos, slope*sin, -1) * orient
  const nLen = Math.hypot(slope, 1);
  const nR = (slope / nLen) * inwardSign;
  const nZ = (-1 / nLen) * inwardSign;

  const pushV = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    pos[ptr] = x;
    pos[ptr + 1] = y;
    pos[ptr + 2] = z;
    norm[ptr] = nx;
    norm[ptr + 1] = ny;
    norm[ptr + 2] = nz;
    col[ptr] = color[0];
    col[ptr + 1] = color[1];
    col[ptr + 2] = color[2];
    ptr += 3;
  };

  for (let ring = 0; ring < heightSegs; ring++) {
    const r0 = (rMax * ring) / heightSegs;
    const r1 = (rMax * (ring + 1)) / heightSegs;
    const zA = z0 + slope * r0;
    const zB = z0 + slope * r1;

    for (let s = 0; s < radialSegs; s++) {
      const a0 = (2 * Math.PI * s) / radialSegs;
      const a1 = (2 * Math.PI * (s + 1)) / radialSegs;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);

      const nx0 = nR * c0;
      const ny0 = nR * s0;
      const nx1 = nR * c1;
      const ny1 = nR * s1;

      if (ring === 0) {
        const aMid = 0.5 * (a0 + a1);
        pushV(0, 0, z0, nR * Math.cos(aMid), nR * Math.sin(aMid), nZ);
        pushV(r1 * c0, r1 * s0, zB, nx0, ny0, nZ);
        pushV(r1 * c1, r1 * s1, zB, nx1, ny1, nZ);
      } else {
        pushV(r0 * c0, r0 * s0, zA, nx0, ny0, nZ);
        pushV(r1 * c0, r1 * s0, zB, nx0, ny0, nZ);
        pushV(r1 * c1, r1 * s1, zB, nx1, ny1, nZ);

        pushV(r0 * c0, r0 * s0, zA, nx0, ny0, nZ);
        pushV(r1 * c1, r1 * s1, zB, nx1, ny1, nZ);
        pushV(r0 * c1, r0 * s1, zA, nx1, ny1, nZ);
      }
    }
  }

  return {
    positions: pos,
    normals: norm,
    colors: col,
    vertexCount: triCount * 3,
  };
}

export function buildPlaneGridMesh(
  plane: PlaneInfo,
  bounds: BoundingBox3D,
  color: [number, number, number],
  gridSteps = 28
): TriangleMesh {
  const { nx, ny, nz, d } = plane;

  // Check if plane intersects bounds at all
  let minVal = Infinity;
  let maxVal = -Infinity;
  const corners: [number, number, number][] = [
    [bounds.minX, bounds.minY, bounds.minZ],
    [bounds.maxX, bounds.minY, bounds.minZ],
    [bounds.minX, bounds.maxY, bounds.minZ],
    [bounds.maxX, bounds.maxY, bounds.minZ],
    [bounds.minX, bounds.minY, bounds.maxZ],
    [bounds.maxX, bounds.minY, bounds.maxZ],
    [bounds.minX, bounds.maxY, bounds.maxZ],
    [bounds.maxX, bounds.maxY, bounds.maxZ],
  ];
  for (const c of corners) {
    const val = nx * c[0] + ny * c[1] + nz * c[2] + d;
    if (val < minVal) minVal = val;
    if (val > maxVal) maxVal = val;
  }
  if (minVal > 1e-4 || maxVal < -1e-4) {
    return EMPTY_MESH;
  }

  // Orthonormal basis (uAxis, vAxis) on the plane
  const up: [number, number, number] =
    Math.abs(nz) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  let ux = up[1] * nz - up[2] * ny;
  let uy = up[2] * nx - up[0] * nz;
  let uz = up[0] * ny - up[1] * nx;
  const uLen = Math.hypot(ux, uy, uz) || 1;
  ux /= uLen;
  uy /= uLen;
  uz /= uLen;

  const vx = ny * uz - nz * uy;
  const vy = nz * ux - nx * uz;
  const vz = nx * uy - ny * ux;

  // Project box corners onto (u, v) relative to plane.point
  const px = plane.point[0];
  const py = plane.point[1];
  const pz = plane.point[2];
  let uMin = Infinity,
    uMax = -Infinity;
  let vMin = Infinity,
    vMax = -Infinity;
  for (const c of corners) {
    const rx = c[0] - px;
    const ry = c[1] - py;
    const rz = c[2] - pz;
    const u = rx * ux + ry * uy + rz * uz;
    const v = rx * vx + ry * vy + rz * vz;
    if (u < uMin) uMin = u;
    if (u > uMax) uMax = u;
    if (v < vMin) vMin = v;
    if (v > vMax) vMax = v;
  }

  const pad = 0.08;
  uMin -= pad;
  uMax += pad;
  vMin -= pad;
  vMax += pad;

  const du = (uMax - uMin) / gridSteps;
  const dv = (vMax - vMin) / gridSteps;

  const pos = new Float32Array(gridSteps * gridSteps * 6 * 3);
  const norm = new Float32Array(gridSteps * gridSteps * 6 * 3);
  const col = new Float32Array(gridSteps * gridSteps * 6 * 3);

  let ptr = 0;
  const emitTri = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number]
  ) => {
    pos[ptr] = p0[0];
    pos[ptr + 1] = p0[1];
    pos[ptr + 2] = p0[2];
    norm[ptr] = nx;
    norm[ptr + 1] = ny;
    norm[ptr + 2] = nz;
    col[ptr] = color[0];
    col[ptr + 1] = color[1];
    col[ptr + 2] = color[2];

    pos[ptr + 3] = p1[0];
    pos[ptr + 4] = p1[1];
    pos[ptr + 5] = p1[2];
    norm[ptr + 3] = nx;
    norm[ptr + 4] = ny;
    norm[ptr + 5] = nz;
    col[ptr + 3] = color[0];
    col[ptr + 4] = color[1];
    col[ptr + 5] = color[2];

    pos[ptr + 6] = p2[0];
    pos[ptr + 7] = p2[1];
    pos[ptr + 8] = p2[2];
    norm[ptr + 6] = nx;
    norm[ptr + 7] = ny;
    norm[ptr + 8] = nz;
    col[ptr + 6] = color[0];
    col[ptr + 7] = color[1];
    col[ptr + 8] = color[2];
    ptr += 9;
  };

  const toWorld = (u: number, v: number): [number, number, number] => [
    px + u * ux + v * vx,
    py + u * uy + v * vy,
    pz + u * uz + v * vz,
  ];

  for (let j = 0; j < gridSteps; j++) {
    const v0 = vMin + j * dv;
    const v1 = v0 + dv;
    for (let i = 0; i < gridSteps; i++) {
      const u0 = uMin + i * du;
      const u1 = u0 + du;
      const p00 = toWorld(u0, v0);
      const p10 = toWorld(u1, v0);
      const p11 = toWorld(u1, v1);
      const p01 = toWorld(u0, v1);
      emitTri(p00, p10, p11);
      emitTri(p00, p11, p01);
    }
  }

  return {
    positions: pos,
    normals: norm,
    colors: col,
    vertexCount: gridSteps * gridSteps * 6,
  };
}

interface TriVertex {
  p: [number, number, number];
  n: [number, number, number];
}

function bisectEdgeAndProject(
  a: TriVertex,
  b: TriVertex,
  va: number,
  otherEval: ScalarFn3D,
  surfaceEval: ScalarFn3D | null,
  surfaceGrad: GradFn3D | null
): TriVertex {
  let lo = 0;
  let hi = 1;
  let mid = 0.5;
  for (let iter = 0; iter < 6; iter++) {
    mid = 0.5 * (lo + hi);
    const x = a.p[0] + mid * (b.p[0] - a.p[0]);
    const y = a.p[1] + mid * (b.p[1] - a.p[1]);
    const z = a.p[2] + mid * (b.p[2] - a.p[2]);
    const vm = otherEval(x, y, z);
    if (Math.abs(vm) < 1e-6) break;
    if ((va <= 0 && vm <= 0) || (va > 0 && vm > 0)) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  let px = a.p[0] + mid * (b.p[0] - a.p[0]);
  let py = a.p[1] + mid * (b.p[1] - a.p[1]);
  let pz = a.p[2] + mid * (b.p[2] - a.p[2]);

  // 2 Newton projection steps onto surfaceEval = 0 for curved surfaces
  if (surfaceEval && surfaceGrad) {
    for (let step = 0; step < 2; step++) {
      const fVal = surfaceEval(px, py, pz);
      if (!Number.isFinite(fVal) || Math.abs(fVal) < 1e-5) break;
      const g = surfaceGrad(px, py, pz);
      const gSq = g[0] * g[0] + g[1] * g[1] + g[2] * g[2];
      if (gSq < 1e-8) break;
      const alpha = Math.max(-0.2, Math.min(0.2, fVal / gSq));
      px -= alpha * g[0];
      py -= alpha * g[1];
      pz -= alpha * g[2];
    }
  }

  let nx = a.n[0] + mid * (b.n[0] - a.n[0]);
  let ny = a.n[1] + mid * (b.n[1] - a.n[1]);
  let nz = a.n[2] + mid * (b.n[2] - a.n[2]);
  if (surfaceGrad) {
    const g = surfaceGrad(px, py, pz);
    const gl = Math.hypot(g[0], g[1], g[2]);
    if (gl > 1e-6 && Number.isFinite(gl)) {
      nx = g[0] / gl;
      ny = g[1] / gl;
      nz = g[2] / gl;
      if (nx * a.n[0] + ny * a.n[1] + nz * a.n[2] < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
    }
  } else {
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl;
    ny /= nl;
    nz /= nl;
  }

  return { p: [px, py, pz], n: [nx, ny, nz] };
}

function clipSegmentsAgainst(
  segments: Array<[number, number, number, number, number, number]>,
  clippers: ClipperConstraint[]
): number[] {
  const out: number[] = [];
  const EPS = 1e-4;

  for (const seg of segments) {
    let ax = seg[0],
      ay = seg[1],
      az = seg[2];
    let bx = seg[3],
      by = seg[4],
      bz = seg[5];
    let alive = true;

    for (let cIdx = 0; cIdx < clippers.length; cIdx++) {
      const ev = clippers[cIdx].evalSigned;
      const va = ev(ax, ay, az);
      const vb = ev(bx, by, bz);
      const inA = va <= EPS;
      const inB = vb <= EPS;
      if (!inA && !inB) {
        alive = false;
        break;
      }
      if (inA && inB) continue;

      let lo = 0,
        hi = 1,
        mid = 0.5;
      for (let it = 0; it < 5; it++) {
        mid = 0.5 * (lo + hi);
        const vm = ev(ax + mid * (bx - ax), ay + mid * (by - ay), az + mid * (bz - az));
        if ((va <= 0 && vm <= 0) || (va > 0 && vm > 0)) lo = mid;
        else hi = mid;
      }
      const cx = ax + mid * (bx - ax);
      const cy = ay + mid * (by - ay);
      const cz = az + mid * (bz - az);
      if (inA) {
        bx = cx;
        by = cy;
        bz = cz;
      } else {
        ax = cx;
        ay = cy;
        az = cz;
      }
    }

    if (alive && Math.hypot(bx - ax, by - ay, bz - az) > 1e-4) {
      out.push(ax, ay, az, bx, by, bz);
    }
  }
  return out;
}

export function clipMeshAgainstConstraints(
  mesh: TriangleMesh,
  surfaceEval: ScalarFn3D | null,
  surfaceGrad: GradFn3D | null,
  otherClippers: ClipperConstraint[],
  color: [number, number, number],
  seamOut: number[],
  recordSeamClippers?: Set<string>
): TriangleMesh {
  if (mesh.vertexCount === 0) return EMPTY_MESH;

  let tris: Array<[TriVertex, TriVertex, TriVertex]> = [];
  for (let i = 0; i < mesh.vertexCount; i += 3) {
    const b0 = i * 3;
    const b1 = (i + 1) * 3;
    const b2 = (i + 2) * 3;
    tris.push([
      {
        p: [mesh.positions[b0], mesh.positions[b0 + 1], mesh.positions[b0 + 2]],
        n: [mesh.normals[b0], mesh.normals[b0 + 1], mesh.normals[b0 + 2]],
      },
      {
        p: [mesh.positions[b1], mesh.positions[b1 + 1], mesh.positions[b1 + 2]],
        n: [mesh.normals[b1], mesh.normals[b1 + 1], mesh.normals[b1 + 2]],
      },
      {
        p: [mesh.positions[b2], mesh.positions[b2 + 1], mesh.positions[b2 + 2]],
        n: [mesh.normals[b2], mesh.normals[b2 + 1], mesh.normals[b2 + 2]],
      },
    ]);
  }

  const rawSeams: Array<[number, number, number, number, number, number]> = [];
  const EPS = 1e-5;

  for (let cIdx = 0; cIdx < otherClippers.length; cIdx++) {
    const clipper = otherClippers[cIdx];
    const evalOther = clipper.evalSigned;
    const shouldRecord = !recordSeamClippers || recordSeamClippers.has(clipper.id);
    const nextTris: Array<[TriVertex, TriVertex, TriVertex]> = [];

    for (let t = 0; t < tris.length; t++) {
      const [v0, v1, v2] = tris[t];
      const d0 = evalOther(v0.p[0], v0.p[1], v0.p[2]);
      const d1 = evalOther(v1.p[0], v1.p[1], v1.p[2]);
      const d2 = evalOther(v2.p[0], v2.p[1], v2.p[2]);

      const in0 = d0 <= EPS;
      const in1 = d1 <= EPS;
      const in2 = d2 <= EPS;
      const inCount = (in0 ? 1 : 0) + (in1 ? 1 : 0) + (in2 ? 1 : 0);

      if (inCount === 0) continue;
      if (inCount === 3) {
        nextTris.push([v0, v1, v2]);
        continue;
      }

      if (inCount === 1) {
        let a = v0,
          b = v1,
          c = v2,
          va = d0;
        if (in1) {
          a = v1;
          b = v2;
          c = v0;
          va = d1;
        } else if (in2) {
          a = v2;
          b = v0;
          c = v1;
          va = d2;
        }
        const cutAB = bisectEdgeAndProject(a, b, va, evalOther, surfaceEval, surfaceGrad);
        const cutAC = bisectEdgeAndProject(a, c, va, evalOther, surfaceEval, surfaceGrad);
        nextTris.push([a, cutAB, cutAC]);
        if (shouldRecord) {
          rawSeams.push([
            cutAB.p[0],
            cutAB.p[1],
            cutAB.p[2],
            cutAC.p[0],
            cutAC.p[1],
            cutAC.p[2],
          ]);
        }
      } else {
        // inCount === 2: order so c is the single outside vertex
        let a = v0,
          b = v1,
          c = v2,
          va = d0,
          vb = d1;
        if (!in0) {
          a = v1;
          b = v2;
          c = v0;
          va = d1;
          vb = d2;
        } else if (!in1) {
          a = v2;
          b = v0;
          c = v1;
          va = d2;
          vb = d0;
        }
        const cutAC = bisectEdgeAndProject(a, c, va, evalOther, surfaceEval, surfaceGrad);
        const cutBC = bisectEdgeAndProject(b, c, vb, evalOther, surfaceEval, surfaceGrad);
        nextTris.push([a, b, cutBC]);
        nextTris.push([a, cutBC, cutAC]);
        if (shouldRecord) {
          rawSeams.push([
            cutAC.p[0],
            cutAC.p[1],
            cutAC.p[2],
            cutBC.p[0],
            cutBC.p[1],
            cutBC.p[2],
          ]);
        }
      }
    }

    tris = nextTris;
    if (tris.length === 0) break;
  }

  if (rawSeams.length > 0 && tris.length > 0) {
    const clippedSeams = clipSegmentsAgainst(rawSeams, otherClippers);
    for (let i = 0; i < clippedSeams.length; i++) {
      seamOut.push(clippedSeams[i]);
    }
  }

  if (tris.length === 0) return EMPTY_MESH;

  const vCount = tris.length * 3;
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  const colors = new Float32Array(vCount * 3);

  for (let i = 0; i < tris.length; i++) {
    const [a, b, c] = tris[i];
    const base = i * 9;
    positions[base] = a.p[0];
    positions[base + 1] = a.p[1];
    positions[base + 2] = a.p[2];
    positions[base + 3] = b.p[0];
    positions[base + 4] = b.p[1];
    positions[base + 5] = b.p[2];
    positions[base + 6] = c.p[0];
    positions[base + 7] = c.p[1];
    positions[base + 8] = c.p[2];

    normals[base] = a.n[0];
    normals[base + 1] = a.n[1];
    normals[base + 2] = a.n[2];
    normals[base + 3] = b.n[0];
    normals[base + 4] = b.n[1];
    normals[base + 5] = b.n[2];
    normals[base + 6] = c.n[0];
    normals[base + 7] = c.n[1];
    normals[base + 8] = c.n[2];

    colors[base] = color[0];
    colors[base + 1] = color[1];
    colors[base + 2] = color[2];
    colors[base + 3] = color[0];
    colors[base + 4] = color[1];
    colors[base + 5] = color[2];
    colors[base + 6] = color[0];
    colors[base + 7] = color[1];
    colors[base + 8] = color[2];
  }

  return { positions, normals, colors, vertexCount: vCount };
}

export function projectSolidMeshToPlane(
  solidMesh: TriangleMesh,
  plane: ProjectionPlane,
  bounds: BoundingBox3D,
  color: [number, number, number]
): TriangleMesh {
  if (solidMesh.vertexCount === 0) return EMPTY_MESH;

  const posOut: number[] = [];
  const normOut: number[] = [];
  const colOut: number[] = [];

  const zFloor = bounds.minZ + 0.008;
  const yWall = bounds.minY + 0.008;
  const xWall = bounds.minX + 0.008;

  const normal: [number, number, number] =
    plane === 'XY' ? [0, 0, 1] : plane === 'XZ' ? [0, 1, 0] : [1, 0, 0];

  for (let i = 0; i < solidMesh.vertexCount; i += 3) {
    const b0 = i * 3;
    const b1 = (i + 1) * 3;
    const b2 = (i + 2) * 3;

    let x0 = solidMesh.positions[b0],
      y0 = solidMesh.positions[b0 + 1],
      z0 = solidMesh.positions[b0 + 2];
    let x1 = solidMesh.positions[b1],
      y1 = solidMesh.positions[b1 + 1],
      z1 = solidMesh.positions[b1 + 2];
    let x2 = solidMesh.positions[b2],
      y2 = solidMesh.positions[b2 + 1],
      z2 = solidMesh.positions[b2 + 2];

    let area2 = 0;
    if (plane === 'XY') {
      area2 = Math.abs((x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0));
      z0 = zFloor;
      z1 = zFloor;
      z2 = zFloor;
    } else if (plane === 'XZ') {
      area2 = Math.abs((x1 - x0) * (z2 - z0) - (z1 - z0) * (x2 - x0));
      y0 = yWall;
      y1 = yWall;
      y2 = yWall;
    } else {
      area2 = Math.abs((y1 - y0) * (z2 - z0) - (z1 - z0) * (y2 - y0));
      x0 = xWall;
      x1 = xWall;
      x2 = xWall;
    }

    if (area2 < 1e-6) continue;

    posOut.push(x0, y0, z0, x1, y1, z1, x2, y2, z2);
    normOut.push(
      normal[0],
      normal[1],
      normal[2],
      normal[0],
      normal[1],
      normal[2],
      normal[0],
      normal[1],
      normal[2]
    );
    colOut.push(
      color[0],
      color[1],
      color[2],
      color[0],
      color[1],
      color[2],
      color[0],
      color[1],
      color[2]
    );
  }

  return {
    positions: new Float32Array(posOut),
    normals: new Float32Array(normOut),
    colors: new Float32Array(colOut),
    vertexCount: posOut.length / 3,
  };
}
