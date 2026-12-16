import {
  computeCoordMask,
  COORD_MASK,
  CoordinateContext,
  createMutableCoordinateContext,
  fillCoordinateContextMasked,
  ParsedConstraint,
} from '../MathParser';
import {
  BoundingBox3D,
  EMPTY_MESH,
  Projection2DData,
  ProjectionPlane,
  SliceAxis,
  SliceData,
  TriangleMesh,
} from './types';

export function computeConstraintsCoordMask(constraints: ParsedConstraint[]): number {
  let mask = 0;
  for (let i = 0; i < constraints.length; i++) {
    const c = constraints[i];
    if (!c.enabled || c.isReferenceOnly) continue;
    mask |= computeCoordMask(c.lhs.variables);
    mask |= computeCoordMask(c.rhs.variables);
  }
  return mask;
}

function evalSolidWithCtx(
  constraints: ParsedConstraint[],
  firstOctant: boolean,
  ctx: CoordinateContext
): number {
  let maxVal = -Infinity;
  for (let i = 0; i < constraints.length; i++) {
    const c = constraints[i];
    if (!c.enabled || c.isReferenceOnly) continue;
    const v = c.evaluateSignedWithCtx(ctx);
    if (v > maxVal) maxVal = v;
  }
  if (firstOctant) {
    if (-ctx.x > maxVal) maxVal = -ctx.x;
    if (-ctx.y > maxVal) maxVal = -ctx.y;
    if (-ctx.z > maxVal) maxVal = -ctx.z;
  }
  return maxVal === -Infinity ? 1 : maxVal;
}

export function evaluateSolidAtPoint(
  constraints: ParsedConstraint[],
  firstOctant: boolean,
  x: number,
  y: number,
  z: number,
  scratch?: CoordinateContext,
  coordMask = COORD_MASK.R | COORD_MASK.THETA | COORD_MASK.RHO | COORD_MASK.PHI
): number {
  const ctx = fillCoordinateContextMasked(
    x,
    y,
    z,
    scratch ?? createMutableCoordinateContext(),
    coordMask
  );
  return evalSolidWithCtx(constraints, firstOctant, ctx);
}

interface MarchingSquaresResult {
  triangles2D: Float32Array;
  contourSegments2D: Float32Array;
  areaEstimate: number;
  grid: Uint8Array;
}

function runMarchingSquares2D(
  field2D: Float32Array,
  cols: number,
  rows: number,
  uMin: number,
  uMax: number,
  vMin: number,
  vMax: number,
  exactEval2D?: (u: number, v: number) => number
): MarchingSquaresResult {
  const cellCols = cols - 1;
  const cellRows = rows - 1;
  const du = (uMax - uMin) / cellCols;
  const dv = (vMax - vMin) / cellRows;

  const tris: number[] = [];
  const contours: number[] = [];
  const grid = new Uint8Array(cellCols * cellRows);
  let area = 0;

  const pushTri = (a: [number, number], b: [number, number], c: [number, number]) => {
    const triArea = 0.5 * Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    if (triArea < 1e-12) return;
    area += triArea;
    tris.push(a[0], a[1], b[0], b[1], c[0], c[1]);
  };

  const interp = (
    p1: [number, number],
    p2: [number, number],
    v1: number,
    v2: number
  ): [number, number] => {
    if (Math.abs(v1) < 1e-8) return p1;
    if (Math.abs(v2) < 1e-8) return p2;
    if (Math.abs(v1 - v2) < 1e-8) return p1;

    let t = Math.max(0, Math.min(1, -v1 / (v2 - v1)));
    if (exactEval2D) {
      let lo = 0;
      let hi = 1;
      let mid = t;
      for (let it = 0; it < 4; it++) {
        const u = p1[0] + mid * (p2[0] - p1[0]);
        const v = p1[1] + mid * (p2[1] - p1[1]);
        const vm = exactEval2D(u, v);
        if (Math.abs(vm) < 1e-6) break;
        if ((v1 <= 0 && vm <= 0) || (v1 > 0 && vm > 0)) lo = mid;
        else hi = mid;
        mid = 0.5 * (lo + hi);
      }
      t = mid;
    }

    return [p1[0] + t * (p2[0] - p1[0]), p1[1] + t * (p2[1] - p1[1])];
  };

  for (let r = 0; r < cellRows; r++) {
    const v0 = vMin + r * dv;
    const v1 = v0 + dv;
    for (let c = 0; c < cellCols; c++) {
      const u0 = uMin + c * du;
      const u1 = u0 + du;

      const s0 = field2D[r * cols + c];
      const s1 = field2D[r * cols + (c + 1)];
      const s2 = field2D[(r + 1) * cols + (c + 1)];
      const s3 = field2D[(r + 1) * cols + c];

      const in0 = s0 <= 0;
      const in1 = s1 <= 0;
      const in2 = s2 <= 0;
      const in3 = s3 <= 0;

      if (!in0 && !in1 && !in2 && !in3) continue;
      grid[r * cellCols + c] = 1;

      const p0: [number, number] = [u0, v0];
      const p1: [number, number] = [u1, v0];
      const p2: [number, number] = [u1, v1];
      const p3: [number, number] = [u0, v1];

      if (in0 && in1 && in2 && in3) {
        pushTri(p0, p1, p2);
        pushTri(p0, p2, p3);
        continue;
      }

      const corners: [number, number][] = [p0, p1, p2, p3];
      const vals = [s0, s1, s2, s3];
      const ins = [in0, in1, in2, in3];

      const poly: [number, number][] = [];
      const crossings: [number, number][] = [];

      for (let e = 0; e < 4; e++) {
        const next = (e + 1) % 4;
        if (ins[e]) poly.push(corners[e]);
        if (ins[e] !== ins[next]) {
          const cr = interp(corners[e], corners[next], vals[e], vals[next]);
          poly.push(cr);
          crossings.push(cr);
        }
      }

      if (crossings.length === 2) {
        contours.push(crossings[0][0], crossings[0][1], crossings[1][0], crossings[1][1]);
        for (let k = 1; k < poly.length - 1; k++) {
          pushTri(poly[0], poly[k], poly[k + 1]);
        }
      } else if (crossings.length === 4) {
        const centerVal = 0.25 * (s0 + s1 + s2 + s3);
        if (centerVal <= 0) {
          for (let k = 1; k < poly.length - 1; k++) {
            pushTri(poly[0], poly[k], poly[k + 1]);
          }
          contours.push(crossings[0][0], crossings[0][1], crossings[3][0], crossings[3][1]);
          contours.push(crossings[1][0], crossings[1][1], crossings[2][0], crossings[2][1]);
        } else {
          if (in0) {
            pushTri(p0, crossings[0], crossings[3]);
            pushTri(p2, crossings[2], crossings[1]);
          } else {
            pushTri(p1, crossings[1], crossings[0]);
            pushTri(p3, crossings[3], crossings[2]);
          }
          contours.push(crossings[0][0], crossings[0][1], crossings[1][0], crossings[1][1]);
          contours.push(crossings[2][0], crossings[2][1], crossings[3][0], crossings[3][1]);
        }
      }
    }
  }

  return {
    triangles2D: new Float32Array(tris),
    contourSegments2D: new Float32Array(contours),
    areaEstimate: area,
    grid,
  };
}

function liftTrianglesTo3D(
  triangles2D: Float32Array,
  to3D: (u: number, v: number) => [number, number, number],
  normal: [number, number, number],
  color: [number, number, number]
): TriangleMesh {
  const vertexCount = triangles2D.length / 2;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);

  for (let i = 0; i < vertexCount; i++) {
    const [x, y, z] = to3D(triangles2D[i * 2], triangles2D[i * 2 + 1]);
    const base = i * 3;
    positions[base] = x;
    positions[base + 1] = y;
    positions[base + 2] = z;
    normals[base] = normal[0];
    normals[base + 1] = normal[1];
    normals[base + 2] = normal[2];
    colors[base] = color[0];
    colors[base + 1] = color[1];
    colors[base + 2] = color[2];
  }

  return { positions, normals, colors, vertexCount };
}

export function computeSmoothProjections2D(
  constraints: ParsedConstraint[],
  firstOctant: boolean,
  bounds: BoundingBox3D,
  resolution = 44,
  options: { skipMesh3D?: boolean } = {}
): Record<ProjectionPlane, Projection2DData> {
  const cols = resolution + 1;
  const rows = resolution + 1;
  const scratch = createMutableCoordinateContext();
  const coordMask = computeConstraintsCoordMask(constraints);

  const evalPlanePoint = (planeIdx: 0 | 1 | 2, u: number, v: number, w: number): number => {
    if (planeIdx === 0) {
      return evaluateSolidAtPoint(constraints, firstOctant, u, v, w, scratch, coordMask);
    }
    if (planeIdx === 1) {
      return evaluateSolidAtPoint(constraints, firstOctant, u, w, v, scratch, coordMask);
    }
    return evaluateSolidAtPoint(constraints, firstOctant, w, u, v, scratch, coordMask);
  };

  const buildRayMin = (
    uMin: number,
    uMax: number,
    vMin: number,
    vMax: number,
    wMin: number,
    wMax: number,
    planeIdx: 0 | 1 | 2
  ) => {
    const samples = 20;
    const epsW = (wMax - wMin) * 0.015;
    const wStart = wMin + epsW;
    const wEnd = wMax - epsW;
    const dw = (wEnd - wStart) / Math.max(1, samples - 1);

    const evalRayMin = (u: number, v: number): number => {
      if (u < uMin || u > uMax || v < vMin || v > vMax) return 1;
      let bestW = wStart;
      let bestVal = Infinity;
      for (let s = 0; s < samples; s++) {
        const w = wStart + s * dw;
        const val = evalPlanePoint(planeIdx, u, v, w);
        if (val < bestVal) {
          bestVal = val;
          bestW = w;
        }
      }
      // 3-step ternary/local refinement around bestW
      let lo = Math.max(wMin + 1e-4, bestW - dw);
      let hi = Math.min(wMax - 1e-4, bestW + dw);
      for (let it = 0; it < 3; it++) {
        const m1 = lo + (hi - lo) / 3;
        const m2 = hi - (hi - lo) / 3;
        const v1 = evalPlanePoint(planeIdx, u, v, m1);
        const v2 = evalPlanePoint(planeIdx, u, v, m2);
        if (v1 < bestVal) bestVal = v1;
        if (v2 < bestVal) bestVal = v2;
        if (v1 < v2) hi = m2;
        else lo = m1;
      }
      return bestVal;
    };

    const field2D = new Float32Array(cols * rows);
    const du = (uMax - uMin) / resolution;
    const dv = (vMax - vMin) / resolution;
    for (let r = 0; r < rows; r++) {
      const v = vMin + r * dv;
      for (let c = 0; c < cols; c++) {
        const u = uMin + c * du;
        field2D[r * cols + c] = evalRayMin(u, v);
      }
    }

    return runMarchingSquares2D(field2D, cols, rows, uMin, uMax, vMin, vMax, evalRayMin);
  };

  const xyMS = buildRayMin(bounds.minX, bounds.maxX, bounds.minY, bounds.maxY, bounds.minZ, bounds.maxZ, 0);
  const xzMS = buildRayMin(bounds.minX, bounds.maxX, bounds.minZ, bounds.maxZ, bounds.minY, bounds.maxY, 1);
  const yzMS = buildRayMin(bounds.minY, bounds.maxY, bounds.minZ, bounds.maxZ, bounds.minX, bounds.maxX, 2);

  const zFloor = bounds.minZ + 0.012;
  const yWall = bounds.minY + 0.012;
  const xWall = bounds.minX + 0.012;
  const skipMesh3D = !!options.skipMesh3D;

  return {
    XY: {
      plane: 'XY',
      mesh3D: skipMesh3D
        ? EMPTY_MESH
        : liftTrianglesTo3D(
            xyMS.triangles2D,
            (u, v) => [u, v, zFloor],
            [0, 0, 1],
            [0.22, 0.74, 0.97]
          ),
      grid: xyMS.grid,
      cols: resolution,
      rows: resolution,
      uMin: bounds.minX,
      uMax: bounds.maxX,
      vMin: bounds.minY,
      vMax: bounds.maxY,
      uLabel: 'x',
      vLabel: 'y',
      areaEstimate: xyMS.areaEstimate,
      triangles2D: xyMS.triangles2D,
      contourSegments2D: xyMS.contourSegments2D,
    },
    XZ: {
      plane: 'XZ',
      mesh3D: skipMesh3D
        ? EMPTY_MESH
        : liftTrianglesTo3D(
            xzMS.triangles2D,
            (u, v) => [u, yWall, v],
            [0, 1, 0],
            [0.2, 0.83, 0.6]
          ),
      grid: xzMS.grid,
      cols: resolution,
      rows: resolution,
      uMin: bounds.minX,
      uMax: bounds.maxX,
      vMin: bounds.minZ,
      vMax: bounds.maxZ,
      uLabel: 'x',
      vLabel: 'z',
      areaEstimate: xzMS.areaEstimate,
      triangles2D: xzMS.triangles2D,
      contourSegments2D: xzMS.contourSegments2D,
    },
    YZ: {
      plane: 'YZ',
      mesh3D: skipMesh3D
        ? EMPTY_MESH
        : liftTrianglesTo3D(
            yzMS.triangles2D,
            (u, v) => [xWall, u, v],
            [1, 0, 0],
            [0.98, 0.75, 0.14]
          ),
      grid: yzMS.grid,
      cols: resolution,
      rows: resolution,
      uMin: bounds.minY,
      uMax: bounds.maxY,
      vMin: bounds.minZ,
      vMax: bounds.maxZ,
      uLabel: 'y',
      vLabel: 'z',
      areaEstimate: yzMS.areaEstimate,
      triangles2D: yzMS.triangles2D,
      contourSegments2D: yzMS.contourSegments2D,
    },
  };
}

export function computeProjectionsFromField(
  field: Float32Array,
  nx: number,
  ny: number,
  nz: number,
  bounds: BoundingBox3D
): Record<ProjectionPlane, Projection2DData> {
  const idx = (i: number, j: number, k: number) => (k * ny + j) * nx + i;

  const xyField = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      let m = Infinity;
      for (let k = 0; k < nz; k++) {
        const v = field[idx(i, j, k)];
        if (v < m) m = v;
      }
      xyField[j * nx + i] = m;
    }
  }
  const xyMS = runMarchingSquares2D(
    xyField,
    nx,
    ny,
    bounds.minX,
    bounds.maxX,
    bounds.minY,
    bounds.maxY
  );
  const zFloor = bounds.minZ + 0.012;

  const xzField = new Float32Array(nx * nz);
  for (let k = 0; k < nz; k++) {
    for (let i = 0; i < nx; i++) {
      let m = Infinity;
      for (let j = 0; j < ny; j++) {
        const v = field[idx(i, j, k)];
        if (v < m) m = v;
      }
      xzField[k * nx + i] = m;
    }
  }
  const xzMS = runMarchingSquares2D(
    xzField,
    nx,
    nz,
    bounds.minX,
    bounds.maxX,
    bounds.minZ,
    bounds.maxZ
  );
  const yWall = bounds.minY + 0.012;

  const yzField = new Float32Array(ny * nz);
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      let m = Infinity;
      for (let i = 0; i < nx; i++) {
        const v = field[idx(i, j, k)];
        if (v < m) m = v;
      }
      yzField[k * ny + j] = m;
    }
  }
  const yzMS = runMarchingSquares2D(
    yzField,
    ny,
    nz,
    bounds.minY,
    bounds.maxY,
    bounds.minZ,
    bounds.maxZ
  );
  const xWall = bounds.minX + 0.012;

  return {
    XY: {
      plane: 'XY',
      mesh3D: liftTrianglesTo3D(
        xyMS.triangles2D,
        (u, v) => [u, v, zFloor],
        [0, 0, 1],
        [0.22, 0.74, 0.97]
      ),
      grid: xyMS.grid,
      cols: nx - 1,
      rows: ny - 1,
      uMin: bounds.minX,
      uMax: bounds.maxX,
      vMin: bounds.minY,
      vMax: bounds.maxY,
      uLabel: 'x',
      vLabel: 'y',
      areaEstimate: xyMS.areaEstimate,
      triangles2D: xyMS.triangles2D,
      contourSegments2D: xyMS.contourSegments2D,
    },
    XZ: {
      plane: 'XZ',
      mesh3D: liftTrianglesTo3D(
        xzMS.triangles2D,
        (u, v) => [u, yWall, v],
        [0, 1, 0],
        [0.2, 0.83, 0.6]
      ),
      grid: xzMS.grid,
      cols: nx - 1,
      rows: nz - 1,
      uMin: bounds.minX,
      uMax: bounds.maxX,
      vMin: bounds.minZ,
      vMax: bounds.maxZ,
      uLabel: 'x',
      vLabel: 'z',
      areaEstimate: xzMS.areaEstimate,
      triangles2D: xzMS.triangles2D,
      contourSegments2D: xzMS.contourSegments2D,
    },
    YZ: {
      plane: 'YZ',
      mesh3D: liftTrianglesTo3D(
        yzMS.triangles2D,
        (u, v) => [xWall, u, v],
        [1, 0, 0],
        [0.98, 0.75, 0.14]
      ),
      grid: yzMS.grid,
      cols: ny - 1,
      rows: nz - 1,
      uMin: bounds.minY,
      uMax: bounds.maxY,
      vMin: bounds.minZ,
      vMax: bounds.maxZ,
      uLabel: 'y',
      vLabel: 'z',
      areaEstimate: yzMS.areaEstimate,
      triangles2D: yzMS.triangles2D,
      contourSegments2D: yzMS.contourSegments2D,
    },
  };
}

export function computeSlice(
  constraints: ParsedConstraint[],
  firstOctant: boolean,
  bounds: BoundingBox3D,
  axis: SliceAxis,
  value: number,
  resolution = 44
): SliceData {
  const uMin = axis === 'X' ? bounds.minY : bounds.minX;
  const uMax = axis === 'X' ? bounds.maxY : bounds.maxX;
  const vMin = axis === 'Z' ? bounds.minY : bounds.minZ;
  const vMax = axis === 'Z' ? bounds.maxY : bounds.maxZ;
  const uLabel = axis === 'X' ? 'y' : 'x';
  const vLabel = axis === 'Z' ? 'y' : 'z';

  const cols = resolution + 1;
  const rows = resolution + 1;
  const du = (uMax - uMin) / resolution;
  const dv = (vMax - vMin) / resolution;

  const to3D = (u: number, v: number): [number, number, number] => {
    if (axis === 'Z') return [u, v, value];
    if (axis === 'Y') return [u, value, v];
    return [value, u, v];
  };

  const normal: [number, number, number] =
    axis === 'Z' ? [0, 0, 1] : axis === 'Y' ? [0, 1, 0] : [1, 0, 0];

  const scratch = createMutableCoordinateContext();
  const coordMask = computeConstraintsCoordMask(constraints);
  const eval2D = (u: number, v: number): number => {
    const x = axis === 'X' ? value : u;
    const y = axis === 'Z' ? v : axis === 'Y' ? value : u;
    const z = axis === 'Z' ? value : v;
    const raw = evaluateSolidAtPoint(constraints, firstOctant, x, y, z, scratch, coordMask);
    const boxClip = Math.max(u - uMax, uMin - u, v - vMax, vMin - v);
    return Math.max(raw, boxClip);
  };

  const sliceField = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    const v = vMin + r * dv;
    for (let c = 0; c < cols; c++) {
      const u = uMin + c * du;
      sliceField[r * cols + c] = eval2D(u, v);
    }
  }

  const ms = runMarchingSquares2D(sliceField, cols, rows, uMin, uMax, vMin, vMax, eval2D);
  const mesh3D = liftTrianglesTo3D(ms.triangles2D, to3D, normal, [0.98, 0.45, 0.09]);

  const contourCount = ms.contourSegments2D.length / 2;
  const contourLines3D = new Float32Array(contourCount * 3);
  for (let i = 0; i < contourCount; i++) {
    const [x, y, z] = to3D(
      ms.contourSegments2D[i * 2],
      ms.contourSegments2D[i * 2 + 1]
    );
    contourLines3D[i * 3] = x;
    contourLines3D[i * 3 + 1] = y;
    contourLines3D[i * 3 + 2] = z;
  }

  return {
    axis,
    value,
    mesh3D,
    contourLines3D,
    areaEstimate: ms.areaEstimate,
    uMin,
    uMax,
    vMin,
    vMax,
    uLabel,
    vLabel,
  };
}
