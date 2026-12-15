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

function interpolateVertex(
  p1: [number, number, number],
  p2: [number, number, number],
  v1: number,
  v2: number
): [number, number, number] {
  if (Math.abs(v1) < 1e-7) return p1;
  if (Math.abs(v2) < 1e-7) return p2;
  if (Math.abs(v1 - v2) < 1e-7) return p1;
  const t = -v1 / (v2 - v1);
  const clamped = Math.max(0, Math.min(1, t));
  return [
    p1[0] + clamped * (p2[0] - p1[0]),
    p1[1] + clamped * (p2[1] - p1[1]),
    p1[2] + clamped * (p2[2] - p1[2]),
  ];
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
  colorResolver: (x: number, y: number, z: number) => [number, number, number]
): TriangleMesh {
  if (nx < 2 || ny < 2 || nz < 2) {
    return EMPTY_MESH;
  }

  const dx = (bounds.maxX - bounds.minX) / (nx - 1);
  const dy = (bounds.maxY - bounds.minY) / (ny - 1);
  const dz = (bounds.maxZ - bounds.minZ) / (nz - 1);

  const posOut: number[] = [];
  const normOut: number[] = [];
  const colOut: number[] = [];

  const cornerPos: [number, number, number][] = new Array(8);
  const cornerVal = new Float64Array(8);
  const edgeVerts: [number, number, number][] = new Array(12);

  const idx = (i: number, j: number, k: number) => (k * ny + j) * nx + i;

  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        let cubeIndex = 0;
        for (let c = 0; c < 8; c++) {
          const [ox, oy, oz] = CORNER_OFFSETS[c];
          const gi = i + ox;
          const gj = j + oy;
          const gk = k + oz;
          const val = field[idx(gi, gj, gk)];
          cornerVal[c] = val;
          cornerPos[c] = [
            bounds.minX + gi * dx,
            bounds.minY + gj * dy,
            bounds.minZ + gk * dz,
          ];
          if (val <= 0) {
            cubeIndex |= 1 << c;
          }
        }

        const edgeMask = EDGE_TABLE[cubeIndex];
        if (edgeMask === 0) {
          continue;
        }

        for (let e = 0; e < 12; e++) {
          if (edgeMask & (1 << e)) {
            const [c1, c2] = EDGE_CONNECTIONS[e];
            edgeVerts[e] = interpolateVertex(
              cornerPos[c1],
              cornerPos[c2],
              cornerVal[c1],
              cornerVal[c2]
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
          const len = Math.hypot(nxN, nyN, nzN);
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

          const [r, g, b] = colorResolver(cx, cy, cz);

          posOut.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
          normOut.push(nxN, nyN, nzN, nxN, nyN, nzN, nxN, nyN, nzN);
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
