import { EDGE_TABLE, TRI_TABLE } from './marchingCubesTables';
import { BoundingBox3D, EMPTY_MESH, TriangleMesh } from './types';

const CORNER_OFFSETS: readonly [number, number, number][] = [
  [0, 0, 0],
  [1, 0, 0],
  [1, 1, 0],
  [0, 1, 0],
  [0, 0, 1],
  [1, 0, 1],
  [1, 1, 1],
  [0, 1, 1],
];

const EDGE_CONNECTIONS: readonly [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 0],
  [4, 5],
  [5, 6],
  [6, 7],
  [7, 4],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
];

export interface ExtractIsosurfaceOptions {
  exactField?: (x: number, y: number, z: number) => number;
  normalResolver?: (
    x: number,
    y: number,
    z: number,
    faceNormal: [number, number, number]
  ) => [number, number, number];
}

function interpolateVertexInto(
  out: [number, number, number],
  p1: [number, number, number],
  p2: [number, number, number],
  v1: number,
  v2: number,
  exactField?: (x: number, y: number, z: number) => number
): void {
  if (Math.abs(v1) < 1e-7) {
    out[0] = p1[0];
    out[1] = p1[1];
    out[2] = p1[2];
    return;
  }
  if (Math.abs(v2) < 1e-7) {
    out[0] = p2[0];
    out[1] = p2[1];
    out[2] = p2[2];
    return;
  }
  if (Math.abs(v1 - v2) < 1e-7) {
    out[0] = p1[0];
    out[1] = p1[1];
    out[2] = p1[2];
    return;
  }

  let t = -v1 / (v2 - v1);
  if (t < 0) t = 0;
  else if (t > 1) t = 1;

  if (!exactField) {
    out[0] = p1[0] + t * (p2[0] - p1[0]);
    out[1] = p1[1] + t * (p2[1] - p1[1]);
    out[2] = p1[2] + t * (p2[2] - p1[2]);
    return;
  }

  // 4-step bisection refinement on exactField so vertices sit smoothly on curved surfaces
  let a = 0;
  let b = 1;
  const va = v1;
  let mid = t;
  for (let iter = 0; iter < 4; iter++) {
    const x = p1[0] + mid * (p2[0] - p1[0]);
    const y = p1[1] + mid * (p2[1] - p1[1]);
    const z = p1[2] + mid * (p2[2] - p1[2]);
    const vm = exactField(x, y, z);
    if (Math.abs(vm) < 1e-6) break;
    if ((va <= 0 && vm <= 0) || (va > 0 && vm > 0)) {
      a = mid;
    } else {
      b = mid;
    }
    mid = 0.5 * (a + b);
  }

  out[0] = p1[0] + mid * (p2[0] - p1[0]);
  out[1] = p1[1] + mid * (p2[1] - p1[1]);
  out[2] = p1[2] + mid * (p2[2] - p1[2]);
}

function sampleGradient(
  field: Float32Array,
  nx: number,
  ny: number,
  nz: number,
  bounds: BoundingBox3D,
  x: number,
  y: number,
  z: number
): [number, number, number] {
  const dx = (bounds.maxX - bounds.minX) / (nx - 1);
  const dy = (bounds.maxY - bounds.minY) / (ny - 1);
  const dz = (bounds.maxZ - bounds.minZ) / (nz - 1);

  const fx = Math.max(0, Math.min(nx - 1.001, (x - bounds.minX) / dx));
  const fy = Math.max(0, Math.min(ny - 1.001, (y - bounds.minY) / dy));
  const fz = Math.max(0, Math.min(nz - 1.001, (z - bounds.minZ) / dz));

  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const iz = Math.floor(fz);

  const idx = (i: number, j: number, k: number) => (k * ny + j) * nx + i;
  const i0 = Math.max(0, ix);
  const i1 = Math.min(nx - 1, ix + 1);
  const j0 = Math.max(0, iy);
  const j1 = Math.min(ny - 1, iy + 1);
  const k0 = Math.max(0, iz);
  const k1 = Math.min(nz - 1, iz + 1);

  const gx = (field[idx(i1, iy, iz)] - field[idx(i0, iy, iz)]) / (dx || 1);
  const gy = (field[idx(ix, j1, iz)] - field[idx(ix, j0, iz)]) / (dy || 1);
  const gz = (field[idx(ix, iy, k1)] - field[idx(ix, iy, k0)]) / (dz || 1);
  return [gx, gy, gz];
}

export function extractIsosurface(
  field: Float32Array,
  nx: number,
  ny: number,
  nz: number,
  bounds: BoundingBox3D,
  colorResolver: (x: number, y: number, z: number) => [number, number, number],
  options: ExtractIsosurfaceOptions = {}
): TriangleMesh {
  if (nx < 2 || ny < 2 || nz < 2) {
    return EMPTY_MESH;
  }

  const { exactField, normalResolver } = options;

  const dx = (bounds.maxX - bounds.minX) / (nx - 1);
  const dy = (bounds.maxY - bounds.minY) / (ny - 1);
  const dz = (bounds.maxZ - bounds.minZ) / (nz - 1);

  const posOut: number[] = [];
  const normOut: number[] = [];
  const colOut: number[] = [];

  const cornerPos: [number, number, number][] = Array.from({ length: 8 }, () => [0, 0, 0]);
  const cornerVal = new Float64Array(8);
  const edgeVerts: [number, number, number][] = Array.from({ length: 12 }, () => [0, 0, 0]);
  const faceNormal: [number, number, number] = [0, 0, 0];

  const rowStride = nx;
  const sliceStride = nx * ny;

  for (let k = 0; k < nz - 1; k++) {
    const z0 = bounds.minZ + k * dz;
    const z1 = z0 + dz;
    const kBase = k * sliceStride;
    for (let j = 0; j < ny - 1; j++) {
      const y0 = bounds.minY + j * dy;
      const y1 = y0 + dy;
      const jkBase = kBase + j * rowStride;
      for (let i = 0; i < nx - 1; i++) {
        const base = jkBase + i;
        const v0 = field[base];
        const v1 = field[base + 1];
        const v2 = field[base + 1 + rowStride];
        const v3 = field[base + rowStride];
        const v4 = field[base + sliceStride];
        const v5 = field[base + 1 + sliceStride];
        const v6 = field[base + 1 + rowStride + sliceStride];
        const v7 = field[base + rowStride + sliceStride];

        let cubeIndex = 0;
        if (v0 <= 0) cubeIndex |= 1;
        if (v1 <= 0) cubeIndex |= 2;
        if (v2 <= 0) cubeIndex |= 4;
        if (v3 <= 0) cubeIndex |= 8;
        if (v4 <= 0) cubeIndex |= 16;
        if (v5 <= 0) cubeIndex |= 32;
        if (v6 <= 0) cubeIndex |= 64;
        if (v7 <= 0) cubeIndex |= 128;

        const edgeMask = EDGE_TABLE[cubeIndex];
        if (edgeMask === 0) {
          continue;
        }

        cornerVal[0] = v0;
        cornerVal[1] = v1;
        cornerVal[2] = v2;
        cornerVal[3] = v3;
        cornerVal[4] = v4;
        cornerVal[5] = v5;
        cornerVal[6] = v6;
        cornerVal[7] = v7;

        const x0 = bounds.minX + i * dx;
        const x1 = x0 + dx;
        cornerPos[0][0] = x0; cornerPos[0][1] = y0; cornerPos[0][2] = z0;
        cornerPos[1][0] = x1; cornerPos[1][1] = y0; cornerPos[1][2] = z0;
        cornerPos[2][0] = x1; cornerPos[2][1] = y1; cornerPos[2][2] = z0;
        cornerPos[3][0] = x0; cornerPos[3][1] = y1; cornerPos[3][2] = z0;
        cornerPos[4][0] = x0; cornerPos[4][1] = y0; cornerPos[4][2] = z1;
        cornerPos[5][0] = x1; cornerPos[5][1] = y0; cornerPos[5][2] = z1;
        cornerPos[6][0] = x1; cornerPos[6][1] = y1; cornerPos[6][2] = z1;
        cornerPos[7][0] = x0; cornerPos[7][1] = y1; cornerPos[7][2] = z1;

        for (let e = 0; e < 12; e++) {
          if (edgeMask & (1 << e)) {
            const [c1, c2] = EDGE_CONNECTIONS[e];
            interpolateVertexInto(
              edgeVerts[e],
              cornerPos[c1],
              cornerPos[c2],
              cornerVal[c1],
              cornerVal[c2],
              exactField
            );
          }
        }

        const triRow = TRI_TABLE[cubeIndex];
        for (let t = 0; triRow[t] !== -1; t += 3) {
          let p0 = edgeVerts[triRow[t]];
          let p1 = edgeVerts[triRow[t + 1]];
          let p2 = edgeVerts[triRow[t + 2]];

          const ux = p1[0] - p0[0];
          const uy = p1[1] - p0[1];
          const uz = p1[2] - p0[2];
          const vx = p2[0] - p0[0];
          const vy = p2[1] - p0[1];
          const vz = p2[2] - p0[2];

          let nxN = uy * vz - uz * vy;
          let nyN = uz * vx - ux * vz;
          let nzN = ux * vy - uy * vx;
          const len = Math.sqrt(nxN * nxN + nyN * nyN + nzN * nzN);
          if (len < 1e-10) {
            continue;
          }
          nxN /= len;
          nyN /= len;
          nzN /= len;

          const cx = (p0[0] + p1[0] + p2[0]) / 3;
          const cy = (p0[1] + p1[1] + p2[1]) / 3;
          const cz = (p0[2] + p1[2] + p2[2]) / 3;

          const [gx, gy, gz] = sampleGradient(field, nx, ny, nz, bounds, cx, cy, cz);
          if (nxN * gx + nyN * gy + nzN * gz < 0) {
            nxN = -nxN;
            nyN = -nyN;
            nzN = -nzN;
            const tmp = p1;
            p1 = p2;
            p2 = tmp;
          }

          faceNormal[0] = nxN;
          faceNormal[1] = nyN;
          faceNormal[2] = nzN;
          const [r, g, b] = colorResolver(cx, cy, cz);

          posOut.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
          if (normalResolver) {
            const n0 = normalResolver(p0[0], p0[1], p0[2], faceNormal);
            const n1 = normalResolver(p1[0], p1[1], p1[2], faceNormal);
            const n2 = normalResolver(p2[0], p2[1], p2[2], faceNormal);
            normOut.push(n0[0], n0[1], n0[2], n1[0], n1[1], n1[2], n2[0], n2[1], n2[2]);
          } else {
            normOut.push(nxN, nyN, nzN, nxN, nyN, nzN, nxN, nyN, nzN);
          }
          colOut.push(r, g, b, r, g, b, r, g, b);
        }
      }
    }
  }

  return {
    positions: new Float32Array(posOut),
    normals: new Float32Array(normOut),
    colors: new Float32Array(colOut),
    vertexCount: posOut.length / 3,
  };
}
