import { parseExpression } from '../MathParser';
import { BoundingBox3D, EMPTY_MESH, TriangleMesh } from '../SolidGeometry';
import { buildPointContext } from './evaluator';
import { LineCurveOverlay3D, LineIntegralSpec } from './types';

function emptyOverlay(): LineCurveOverlay3D {
  return {
    curveLines: new Float32Array(0),
    arrowLines: new Float32Array(0),
    vectorFieldLines: new Float32Array(0),
    vectorFieldColors: new Float32Array(0),
    curtainMesh: EMPTY_MESH,
    bounds: { minX: -2, maxX: 2, minY: -2, maxY: 2, minZ: 0, maxZ: 3 },
    isEmpty: true,
  };
}

function pushArrowHead(
  out: number[],
  tipX: number,
  tipY: number,
  tipZ: number,
  dirX: number,
  dirY: number,
  dirZ: number,
  size: number,
  colorsOut?: number[],
  color?: [number, number, number]
): void {
  const len = Math.hypot(dirX, dirY, dirZ);
  if (len < 1e-8 || size < 1e-6) return;
  const ux = dirX / len;
  const uy = dirY / len;
  const uz = dirZ / len;

  // Pick a non-collinear reference vector to build an orthonormal wing vector
  let rx = 0;
  let ry = 0;
  let rz = 1;
  if (Math.abs(uz) > 0.9) {
    rx = 1;
    ry = 0;
    rz = 0;
  }
  let wx = uy * rz - uz * ry;
  let wy = uz * rx - ux * rz;
  let wz = ux * ry - uy * rx;
  const wLen = Math.hypot(wx, wy, wz) || 1;
  wx /= wLen;
  wy /= wLen;
  wz /= wLen;

  const back = size;
  const wing = size * 0.45;
  const bx = tipX - ux * back;
  const by = tipY - uy * back;
  const bz = tipZ - uz * back;

  out.push(
    tipX,
    tipY,
    tipZ,
    bx + wx * wing,
    by + wy * wing,
    bz + wz * wing,
    tipX,
    tipY,
    tipZ,
    bx - wx * wing,
    by - wy * wing,
    bz - wz * wing
  );

  if (colorsOut && color) {
    for (let i = 0; i < 4; i++) {
      colorsOut.push(color[0], color[1], color[2]);
    }
  }
}

/**
 * Generates 3D curve polyline, orientation arrowheads, vector field arrows (vector mode)
 * or scalar height curtain mesh (scalar mode), and auto-fitted bounding box.
 */
export function buildLineIntegralOverlay3D(
  spec: LineIntegralSpec,
  samples = 96
): LineCurveOverlay3D {
  try {
    const xParsed = parseExpression(spec.curve.xExpr || '0');
    const yParsed = parseExpression(spec.curve.yExpr || '0');
    const zParsed = parseExpression(spec.curve.zExpr || '0');
    const a = parseExpression(spec.curve.tMin).evaluate({});
    const b = parseExpression(spec.curve.tMax).evaluate({});

    if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(b - a) < 1e-12) {
      return emptyOverlay();
    }

    const tCtx: Record<string, number> = { t: 0 };
    const pts: Array<{ x: number; y: number; z: number; t: number }> = [];

    for (let i = 0; i <= samples; i++) {
      const u = i / samples;
      const tVal = a + (b - a) * u;
      tCtx.t = tVal;
      const x = xParsed.evaluate(tCtx);
      const y = yParsed.evaluate(tCtx);
      const z = zParsed.evaluate(tCtx);
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
        pts.push({ x, y, z, t: tVal });
      }
    }

    if (pts.length < 2) {
      return emptyOverlay();
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }

    const curveArr: number[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      curveArr.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
    }

    const spanX = Math.max(2.0, maxX - minX);
    const spanY = Math.max(2.0, maxY - minY);
    const spanZ = Math.max(2.0, maxZ - minZ);
    const maxSpan = Math.max(spanX, spanY, spanZ);

    // 6 orientation arrowheads along the curve
    const arrowArr: number[] = [];
    const arrowCount = 6;
    const arrowSize = Math.max(0.12, maxSpan * 0.045);
    for (let k = 1; k <= arrowCount; k++) {
      const idx = Math.min(
        pts.length - 2,
        Math.max(0, Math.floor((k / (arrowCount + 1)) * (pts.length - 1)))
      );
      const p0 = pts[idx];
      const p1 = pts[idx + 1];
      const mx = 0.5 * (p0.x + p1.x);
      const my = 0.5 * (p0.y + p1.y);
      const mz = 0.5 * (p0.z + p1.z);
      pushArrowHead(arrowArr, mx, my, mz, p1.x - p0.x, p1.y - p0.y, p1.z - p0.z, arrowSize);
    }

    let vectorFieldLines = new Float32Array(0);
    let vectorFieldColors = new Float32Array(0);
    let curtainMesh: TriangleMesh = EMPTY_MESH;
    const ptCtx: Record<string, number> = {};

    if (spec.mode === 'vector') {
      const pParsed = parseExpression(spec.vectorField.pExpr || '0');
      const qParsed = parseExpression(spec.vectorField.qExpr || '0');
      const rParsed = parseExpression(spec.vectorField.rExpr || '0');

      const vfCount = Math.min(18, pts.length - 1);
      const vfSamples: Array<{
        x: number;
        y: number;
        z: number;
        fx: number;
        fy: number;
        fz: number;
        tx: number;
        ty: number;
        tz: number;
        mag: number;
      }> = [];
      let maxMag = 0;

      for (let i = 0; i < vfCount; i++) {
        const idx = Math.min(
          pts.length - 2,
          Math.floor((i / Math.max(1, vfCount - 1)) * (pts.length - 2))
        );
        const p0 = pts[idx];
        const p1 = pts[idx + 1];
        buildPointContext(p0.x, p0.y, p0.z, p0.t, ptCtx);
        const fx = pParsed.evaluate(ptCtx);
        const fy = qParsed.evaluate(ptCtx);
        const fz = rParsed.evaluate(ptCtx);
        if (!Number.isFinite(fx) || !Number.isFinite(fy) || !Number.isFinite(fz)) continue;
        const mag = Math.hypot(fx, fy, fz);
        if (mag > maxMag) maxMag = mag;
        const tLen = Math.hypot(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z) || 1;
        vfSamples.push({
          x: p0.x,
          y: p0.y,
          z: p0.z,
          fx,
          fy,
          fz,
          tx: (p1.x - p0.x) / tLen,
          ty: (p1.y - p0.y) / tLen,
          tz: (p1.z - p0.z) / tLen,
          mag,
        });
      }

      if (vfSamples.length > 0 && maxMag > 1e-8) {
        const targetMaxLen = maxSpan * 0.22;
        const scale = targetMaxLen / maxMag;
        const vfLines: number[] = [];
        const vfCols: number[] = [];

        for (const s of vfSamples) {
          if (s.mag < 1e-7) continue;
          const vx = s.fx * scale;
          const vy = s.fy * scale;
          const vz = s.fz * scale;
          const ex = s.x + vx;
          const ey = s.y + vy;
          const ez = s.z + vz;

          const dotUnit = (s.fx * s.tx + s.fy * s.ty + s.fz * s.tz) / s.mag;
          const col: [number, number, number] =
            dotUnit > 0.08
              ? [0.2, 0.83, 0.6] // emerald: positive work
              : dotUnit < -0.08
                ? [0.98, 0.44, 0.52] // coral: negative work
                : [0.98, 0.75, 0.14]; // amber: orthogonal

          vfLines.push(s.x, s.y, s.z, ex, ey, ez);
          vfCols.push(col[0], col[1], col[2], col[0], col[1], col[2]);

          const headSize = Math.min(arrowSize * 0.9, Math.hypot(vx, vy, vz) * 0.34);
          pushArrowHead(vfLines, ex, ey, ez, vx, vy, vz, headSize, vfCols, col);
        }

        vectorFieldLines = new Float32Array(vfLines);
        vectorFieldColors = new Float32Array(vfCols);
      }
    } else {
      // Scalar mode: translucent vertical curtain from r(t) to r(t) + (0, 0, f(r(t)))
      const fParsed = parseExpression(spec.scalarIntegrand || '1');
      const fVals: number[] = [];
      for (const p of pts) {
        buildPointContext(p.x, p.y, p.z, p.t, ptCtx);
        const raw = fParsed.evaluate(ptCtx);
        const clamped = Number.isFinite(raw) ? Math.max(-6, Math.min(6, raw)) : 0;
        fVals.push(clamped);
        const topZ = p.z + clamped;
        if (topZ < minZ) minZ = topZ;
        if (topZ > maxZ) maxZ = topZ;
      }

      const segCount = pts.length - 1;
      const pos = new Float32Array(segCount * 6 * 3);
      const norm = new Float32Array(segCount * 6 * 3);
      const col = new Float32Array(segCount * 6 * 3);
      let ptr = 0;

      const writeVert = (
        vx: number,
        vy: number,
        vz: number,
        nx: number,
        ny: number,
        nz: number,
        c: [number, number, number]
      ) => {
        pos[ptr] = vx;
        pos[ptr + 1] = vy;
        pos[ptr + 2] = vz;
        norm[ptr] = nx;
        norm[ptr + 1] = ny;
        norm[ptr + 2] = nz;
        col[ptr] = c[0];
        col[ptr + 1] = c[1];
        col[ptr + 2] = c[2];
        ptr += 3;
      };

      for (let i = 0; i < segCount; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const f0 = fVals[i];
        const f1 = fVals[i + 1];
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const dLen = Math.hypot(dx, dy) || 1;
        const nx = -dy / dLen;
        const ny = dx / dLen;
        const nz = 0;

        const c0: [number, number, number] = f0 >= 0 ? [0.22, 0.74, 0.97] : [0.96, 0.45, 0.71];
        const c1: [number, number, number] = f1 >= 0 ? [0.22, 0.74, 0.97] : [0.96, 0.45, 0.71];

        // Tri 1
        writeVert(p0.x, p0.y, p0.z, nx, ny, nz, c0);
        writeVert(p1.x, p1.y, p1.z, nx, ny, nz, c1);
        writeVert(p1.x, p1.y, p1.z + f1, nx, ny, nz, c1);
        // Tri 2
        writeVert(p0.x, p0.y, p0.z, nx, ny, nz, c0);
        writeVert(p1.x, p1.y, p1.z + f1, nx, ny, nz, c1);
        writeVert(p0.x, p0.y, p0.z + f0, nx, ny, nz, c0);
      }

      curtainMesh = {
        positions: pos,
        normals: norm,
        colors: col,
        vertexCount: segCount * 6,
      };
    }

    const pad = 0.6;
    const ensureSpan = (lo: number, hi: number, minHalf = 1.2): [number, number] => {
      const mid = 0.5 * (lo + hi);
      const half = Math.max(minHalf, 0.5 * (hi - lo) + pad);
      return [mid - half, mid + half];
    };

    const [bx0, bx1] = ensureSpan(minX, maxX);
    const [by0, by1] = ensureSpan(minY, maxY);
    const [bz0, bz1] = ensureSpan(minZ, maxZ);

    const bounds: BoundingBox3D = {
      minX: bx0,
      maxX: bx1,
      minY: by0,
      maxY: by1,
      minZ: Math.min(0, bz0),
      maxZ: bz1,
    };

    return {
      curveLines: new Float32Array(curveArr),
      arrowLines: new Float32Array(arrowArr),
      vectorFieldLines,
      vectorFieldColors,
      curtainMesh,
      bounds,
      isEmpty: false,
    };
  } catch {
    return emptyOverlay();
  }
}
