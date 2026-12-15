import { ParsedConstraint } from '../MathParser';
import {
  BoundingBox3D,
  Projection2DData,
  ProjectionPlane,
  SliceAxis,
  SliceData,
  TriangleMesh,
} from './types';

function makeQuadMesh(
  p0: [number, number, number],
  p1: [number, number, number],
  p2: [number, number, number],
  p3: [number, number, number],
  normal: [number, number, number],
  color: [number, number, number],
  pos: number[],
  norm: number[],
  col: number[]
): void {
  pos.push(
    p0[0], p0[1], p0[2],
    p1[0], p1[1], p1[2],
    p2[0], p2[1], p2[2],
    p0[0], p0[1], p0[2],
    p2[0], p2[1], p2[2],
    p3[0], p3[1], p3[2]
  );
  for (let i = 0; i < 6; i++) {
    norm.push(normal[0], normal[1], normal[2]);
    col.push(color[0], color[1], color[2]);
  }
}

export function computeProjectionsFromField(
  field: Float32Array,
  nx: number,
  ny: number,
  nz: number,
  bounds: BoundingBox3D
): Record<ProjectionPlane, Projection2DData> {
  const idx = (i: number, j: number, k: number) => (k * ny + j) * nx + i;

  const dx = (bounds.maxX - bounds.minX) / (nx - 1);
  const dy = (bounds.maxY - bounds.minY) / (ny - 1);
  const dz = (bounds.maxZ - bounds.minZ) / (nz - 1);

  const buildPlane = (plane: ProjectionPlane): Projection2DData => {
    const cols = plane === 'YZ' ? ny - 1 : nx - 1;
    const rows = plane === 'XY' ? ny - 1 : nz - 1;
    const grid = new Uint8Array(cols * rows);

    const pos: number[] = [];
    const norm: number[] = [];
    const col: number[] = [];

    let filledCount = 0;

    if (plane === 'XY') {
      const zFloor = bounds.minZ + 0.01;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          let inside = false;
          for (let k = 0; k < nz; k++) {
            if (field[idx(i, j, k)] <= 0 || field[idx(i + 1, j, k)] <= 0) {
              inside = true;
              break;
            }
          }
          if (inside) {
            grid[j * cols + i] = 1;
            filledCount++;
            const x0 = bounds.minX + i * dx;
            const x1 = x0 + dx;
            const y0 = bounds.minY + j * dy;
            const y1 = y0 + dy;
            makeQuadMesh(
              [x0, y0, zFloor],
              [x1, y0, zFloor],
              [x1, y1, zFloor],
              [x0, y1, zFloor],
              [0, 0, 1],
              [0.22, 0.74, 0.97],
              pos,
              norm,
              col
            );
          }
        }
      }
      return {
        plane,
        mesh3D: {
          positions: new Float32Array(pos),
          normals: new Float32Array(norm),
          colors: new Float32Array(col),
          vertexCount: pos.length / 3,
        },
        grid,
        cols,
        rows,
        uMin: bounds.minX,
        uMax: bounds.maxX,
        vMin: bounds.minY,
        vMax: bounds.maxY,
        uLabel: 'x',
        vLabel: 'y',
        areaEstimate: filledCount * dx * dy,
      };
    }

    if (plane === 'XZ') {
      const yWall = bounds.minY + 0.01;
      for (let k = 0; k < rows; k++) {
        for (let i = 0; i < cols; i++) {
          let inside = false;
          for (let j = 0; j < ny; j++) {
            if (field[idx(i, j, k)] <= 0 || field[idx(i + 1, j, k)] <= 0) {
              inside = true;
              break;
            }
          }
          if (inside) {
            grid[k * cols + i] = 1;
            filledCount++;
            const x0 = bounds.minX + i * dx;
            const x1 = x0 + dx;
            const z0 = bounds.minZ + k * dz;
            const z1 = z0 + dz;
            makeQuadMesh(
              [x0, yWall, z0],
              [x1, yWall, z0],
              [x1, yWall, z1],
              [x0, yWall, z1],
              [0, 1, 0],
              [0.2, 0.83, 0.6],
              pos,
              norm,
              col
            );
          }
        }
      }
      return {
        plane,
        mesh3D: {
          positions: new Float32Array(pos),
          normals: new Float32Array(norm),
          colors: new Float32Array(col),
          vertexCount: pos.length / 3,
        },
        grid,
        cols,
        rows,
        uMin: bounds.minX,
        uMax: bounds.maxX,
        vMin: bounds.minZ,
        vMax: bounds.maxZ,
        uLabel: 'x',
        vLabel: 'z',
        areaEstimate: filledCount * dx * dz,
      };
    }

    // YZ plane
    const xWall = bounds.minX + 0.01;
    for (let k = 0; k < rows; k++) {
      for (let j = 0; j < cols; j++) {
        let inside = false;
        for (let i = 0; i < nx; i++) {
          if (field[idx(i, j, k)] <= 0 || field[idx(i, j + 1, k)] <= 0) {
            inside = true;
            break;
          }
        }
        if (inside) {
          grid[k * cols + j] = 1;
          filledCount++;
          const y0 = bounds.minY + j * dy;
          const y1 = y0 + dy;
          const z0 = bounds.minZ + k * dz;
          const z1 = z0 + dz;
          makeQuadMesh(
            [xWall, y0, z0],
            [xWall, y1, z0],
            [xWall, y1, z1],
            [xWall, y0, z1],
            [1, 0, 0],
            [0.98, 0.75, 0.14],
            pos,
            norm,
            col
          );
        }
      }
    }
    return {
      plane,
      mesh3D: {
        positions: new Float32Array(pos),
        normals: new Float32Array(norm),
        colors: new Float32Array(col),
        vertexCount: pos.length / 3,
      },
      grid,
      cols,
      rows,
      uMin: bounds.minY,
      uMax: bounds.maxY,
      vMin: bounds.minZ,
      vMax: bounds.maxZ,
      uLabel: 'y',
      vLabel: 'z',
      areaEstimate: filledCount * dy * dz,
    };
  };

  return {
    XY: buildPlane('XY'),
    XZ: buildPlane('XZ'),
    YZ: buildPlane('YZ'),
  };
}

export function evaluateSolidAtPoint(
  constraints: ParsedConstraint[],
  firstOctant: boolean,
  x: number,
  y: number,
  z: number
): number {
  let maxVal = -Infinity;
  for (let i = 0; i < constraints.length; i++) {
    const c = constraints[i];
    if (!c.enabled || c.isReferenceOnly) continue;
    const v = c.evaluateSigned(x, y, z);
    if (v > maxVal) maxVal = v;
  }
  if (firstOctant) {
    if (-x > maxVal) maxVal = -x;
    if (-y > maxVal) maxVal = -y;
    if (-z > maxVal) maxVal = -z;
  }
  return maxVal === -Infinity ? 1 : maxVal;
}

export function computeSlice(
  constraints: ParsedConstraint[],
  firstOctant: boolean,
  bounds: BoundingBox3D,
  axis: SliceAxis,
  value: number,
  resolution = 32
): SliceData {
  const uMin = axis === 'X' ? bounds.minY : bounds.minX;
  const uMax = axis === 'X' ? bounds.maxY : bounds.maxX;
  const vMin = axis === 'Z' ? bounds.minY : bounds.minZ;
  const vMax = axis === 'Z' ? bounds.maxY : bounds.maxZ;
  const uLabel = axis === 'X' ? 'y' : 'x';
  const vLabel = axis === 'Z' ? 'y' : 'z';

  const du = (uMax - uMin) / resolution;
  const dv = (vMax - vMin) / resolution;

  const to3D = (u: number, v: number): [number, number, number] => {
    if (axis === 'Z') return [u, v, value];
    if (axis === 'Y') return [u, value, v];
    return [value, u, v];
  };

  const normal: [number, number, number] =
    axis === 'Z' ? [0, 0, 1] : axis === 'Y' ? [0, 1, 0] : [1, 0, 0];

  const grid = new Uint8Array(resolution * resolution);
  const pos: number[] = [];
  const norm: number[] = [];
  const col: number[] = [];
  let filled = 0;

  for (let r = 0; r < resolution; r++) {
    for (let c = 0; c < resolution; c++) {
      const uc = uMin + (c + 0.5) * du;
      const vc = vMin + (r + 0.5) * dv;
      const [x, y, z] = to3D(uc, vc);
      if (evaluateSolidAtPoint(constraints, firstOctant, x, y, z) <= 0) {
        grid[r * resolution + c] = 1;
        filled++;
        const u0 = uMin + c * du;
        const u1 = u0 + du;
        const v0 = vMin + r * dv;
        const v1 = v0 + dv;
        makeQuadMesh(
          to3D(u0, v0),
          to3D(u1, v0),
          to3D(u1, v1),
          to3D(u0, v1),
          normal,
          [0.98, 0.45, 0.09],
          pos,
          norm,
          col
        );
      }
    }
  }

  // Extract boundary edges for crisp glowing outline
  const lines: number[] = [];
  for (let r = 0; r < resolution; r++) {
    for (let c = 0; c < resolution; c++) {
      if (!grid[r * resolution + c]) continue;
      const u0 = uMin + c * du;
      const u1 = u0 + du;
      const v0 = vMin + r * dv;
      const v1 = v0 + dv;

      if (c === 0 || !grid[r * resolution + (c - 1)]) {
        lines.push(...to3D(u0, v0), ...to3D(u0, v1));
      }
      if (c === resolution - 1 || !grid[r * resolution + (c + 1)]) {
        lines.push(...to3D(u1, v0), ...to3D(u1, v1));
      }
      if (r === 0 || !grid[(r - 1) * resolution + c]) {
        lines.push(...to3D(u0, v0), ...to3D(u1, v0));
      }
      if (r === resolution - 1 || !grid[(r + 1) * resolution + c]) {
        lines.push(...to3D(u0, v1), ...to3D(u1, v1));
      }
    }
  }

  const mesh3D: TriangleMesh = {
    positions: new Float32Array(pos),
    normals: new Float32Array(norm),
    colors: new Float32Array(col),
    vertexCount: pos.length / 3,
  };

  return {
    axis,
    value,
    mesh3D,
    contourLines3D: new Float32Array(lines),
    areaEstimate: filled * du * dv,
    uMin,
    uMax,
    vMin,
    vMax,
    uLabel,
    vLabel,
  };
}
