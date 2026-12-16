import { LineCurveOverlay3D } from '../LineIntegrals';
import { parseExpression } from '../MathParser';
import { BoundingBox3D, EMPTY_MESH, SolidModel, TriangleMesh } from '../SolidGeometry';
import { fillSurfaceContext } from './evaluator';
import { SurfaceIntegralSpec, SurfaceVisual3D } from './types';

function emptyVisual(): SurfaceVisual3D {
  const bounds: BoundingBox3D = {
    minX: -2,
    maxX: 2,
    minY: -2,
    maxY: 2,
    minZ: -2,
    maxZ: 2,
  };
  const emptyOverlay: LineCurveOverlay3D = {
    curveLines: new Float32Array(0),
    arrowLines: new Float32Array(0),
    vectorFieldLines: new Float32Array(0),
    vectorFieldColors: new Float32Array(0),
    curtainMesh: EMPTY_MESH,
    bounds,
    isEmpty: true,
  };
  const solidModel: SolidModel = {
    solidMesh: EMPTY_MESH,
    wireframeEdges: new Float32Array(0),
    creaseEdges: new Float32Array(0),
    referenceMeshes: [],
    bounds,
    volumeEstimate: 0,
    isEmpty: true,
    projections: {
      XY: {
        plane: 'XY',
        mesh3D: EMPTY_MESH,
        grid: new Uint8Array(0),
        cols: 0,
        rows: 0,
        uMin: -2,
        uMax: 2,
        vMin: -2,
        vMax: 2,
        uLabel: 'x',
        vLabel: 'y',
        areaEstimate: 0,
        triangles2D: new Float32Array(0),
        contourSegments2D: new Float32Array(0),
      },
      XZ: {
        plane: 'XZ',
        mesh3D: EMPTY_MESH,
        grid: new Uint8Array(0),
        cols: 0,
        rows: 0,
        uMin: -2,
        uMax: 2,
        vMin: -2,
        vMax: 2,
        uLabel: 'x',
        vLabel: 'z',
        areaEstimate: 0,
        triangles2D: new Float32Array(0),
        contourSegments2D: new Float32Array(0),
      },
      YZ: {
        plane: 'YZ',
        mesh3D: EMPTY_MESH,
        grid: new Uint8Array(0),
        cols: 0,
        rows: 0,
        uMin: -2,
        uMax: 2,
        vMin: -2,
        vMax: 2,
        uLabel: 'y',
        vLabel: 'z',
        areaEstimate: 0,
        triangles2D: new Float32Array(0),
        contourSegments2D: new Float32Array(0),
      },
    },
  };
  return { solidModel, overlay: emptyOverlay };
}

function pushSegment(
  out: number[],
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number
) {
  out.push(ax, ay, az, bx, by, bz);
}

function pushArrowHead(
  out: number[],
  tx: number,
  ty: number,
  tz: number,
  dx: number,
  dy: number,
  dz: number,
  headLen: number
) {
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-8) return;
  const ux = dx / len;
  const uy = dy / len;
  const uz = dz / len;

  const refX = Math.abs(uz) < 0.9 ? 0 : 1;
  const refY = Math.abs(uz) < 0.9 ? 0 : 0;
  const refZ = Math.abs(uz) < 0.9 ? 1 : 0;

  let sx = uy * refZ - uz * refY;
  let sy = uz * refX - ux * refZ;
  let sz = ux * refY - uy * refX;
  const sLen = Math.hypot(sx, sy, sz) || 1;
  sx /= sLen;
  sy /= sLen;
  sz /= sLen;

  const backX = tx - ux * headLen;
  const backY = ty - uy * headLen;
  const backZ = tz - uz * headLen;
  const wing = headLen * 0.45;

  pushSegment(out, tx, ty, tz, backX + sx * wing, backY + sy * wing, backZ + sz * wing);
  pushSegment(out, tx, ty, tz, backX - sx * wing, backY - sy * wing, backZ - sz * wing);
}

/**
 * Builds both the parametric TriangleMesh for WebGL solid rendering and
 * isoparametric grid + outward normal arrows + flux vector field overlay.
 */
export function buildSurfaceIntegralVisual3D(
  spec: SurfaceIntegralSpec,
  gridU = 22,
  gridV = 24
): SurfaceVisual3D {
  try {
    const xParsed = parseExpression(spec.surface.xExpr || '0');
    const yParsed = parseExpression(spec.surface.yExpr || '0');
    const zParsed = parseExpression(spec.surface.zExpr || '0');
    const uMinParsed = parseExpression(spec.surface.uMin);
    const uMaxParsed = parseExpression(spec.surface.uMax);
    const vMinParsed = parseExpression(spec.surface.vMin);
    const vMaxParsed = parseExpression(spec.surface.vMax);

    const uMin = uMinParsed.evaluate({});
    const uMax = uMaxParsed.evaluate({});
    if (!Number.isFinite(uMin) || !Number.isFinite(uMax) || Math.abs(uMax - uMin) < 1e-9) {
      return emptyVisual();
    }

    const pParsed =
      spec.mode === 'flux' ? parseExpression(spec.vectorField.pExpr || '0') : null;
    const qParsed =
      spec.mode === 'flux' ? parseExpression(spec.vectorField.qExpr || '0') : null;
    const rParsed =
      spec.mode === 'flux' ? parseExpression(spec.vectorField.rExpr || '0') : null;

    const uvCtx: Record<string, number> = { u: 0, v: 0 };
    const uOnlyCtx: Record<string, number> = { u: 0 };
    const evalS = (u: number, v: number): [number, number, number] => {
      uvCtx.u = u;
      uvCtx.v = v;
      return [
        xParsed.evaluate(uvCtx),
        yParsed.evaluate(uvCtx),
        zParsed.evaluate(uvCtx),
      ];
    };

    const h = 1e-4;
    const sign = spec.orientation === 'negative' ? -1 : 1;

    const cols = gridV + 1;
    const rows = gridU + 1;
    const pts = new Float32Array(rows * cols * 3);
    const nrms = new Float32Array(rows * cols * 3);

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (let i = 0; i <= gridU; i++) {
      const fracU = i / gridU;
      const u = uMin + (uMax - uMin) * fracU;
      uOnlyCtx.u = u;
      const vMin = vMinParsed.evaluate(uOnlyCtx);
      const vMax = vMaxParsed.evaluate(uOnlyCtx);
      if (!Number.isFinite(vMin) || !Number.isFinite(vMax)) return emptyVisual();

      // Step slightly away from exact poles when computing finite-difference normals
      const uEval =
        i === 0 ? uMin + (uMax - uMin) * 0.004 : i === gridU ? uMax - (uMax - uMin) * 0.004 : u;

      for (let j = 0; j <= gridV; j++) {
        const fracV = j / gridV;
        const v = vMin + (vMax - vMin) * fracV;
        const [x, y, z] = evalS(u, v);
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
          return emptyVisual();
        }

        const idx = (i * cols + j) * 3;
        pts[idx] = x;
        pts[idx + 1] = y;
        pts[idx + 2] = z;

        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;

        const [xpU, ypU, zpU] = evalS(uEval + h, v);
        const [xmU, ymU, zmU] = evalS(uEval - h, v);
        const [xpV, ypV, zpV] = evalS(uEval, v + h);
        const [xmV, ymV, zmV] = evalS(uEval, v - h);

        const ux = xpU - xmU;
        const uy = ypU - ymU;
        const uz = zpU - zmU;
        const vx = xpV - xmV;
        const vy = ypV - ymV;
        const vz = zpV - zmV;

        let nx = sign * (uy * vz - uz * vy);
        let ny = sign * (uz * vx - ux * vz);
        let nz = sign * (ux * vy - uy * vx);
        const nLen = Math.hypot(nx, ny, nz);
        if (nLen > 1e-12) {
          nx /= nLen;
          ny /= nLen;
          nz /= nLen;
        } else {
          nx = 0;
          ny = 0;
          nz = sign;
        }
        nrms[idx] = nx;
        nrms[idx + 1] = ny;
        nrms[idx + 2] = nz;
      }
    }

    const triCount = gridU * gridV * 2;
    const vertexCount = triCount * 3;
    const positions = new Float32Array(vertexCount * 3);
    const normals = new Float32Array(vertexCount * 3);
    const colors = new Float32Array(vertexCount * 3);
    const zSpan = Math.max(1e-4, maxZ - minZ);
    let ptr = 0;

    const copyV = (srcIdx: number) => {
      const zNorm = Math.max(0, Math.min(1, (pts[srcIdx + 2] - minZ) / zSpan));
      positions[ptr] = pts[srcIdx];
      positions[ptr + 1] = pts[srcIdx + 1];
      positions[ptr + 2] = pts[srcIdx + 2];
      normals[ptr] = nrms[srcIdx];
      normals[ptr + 1] = nrms[srcIdx + 1];
      normals[ptr + 2] = nrms[srcIdx + 2];
      // Obsidian Precision Lab cyan-to-sky surface shading
      colors[ptr] = 0.08 + 0.16 * zNorm;
      colors[ptr + 1] = 0.45 + 0.32 * zNorm;
      colors[ptr + 2] = 0.78 + 0.2 * zNorm;
      ptr += 3;
    };

    for (let i = 0; i < gridU; i++) {
      for (let j = 0; j < gridV; j++) {
        const a = (i * cols + j) * 3;
        const b = ((i + 1) * cols + j) * 3;
        const c = ((i + 1) * cols + (j + 1)) * 3;
        const d = (i * cols + (j + 1)) * 3;

        copyV(a);
        copyV(b);
        copyV(c);

        copyV(a);
        copyV(c);
        copyV(d);
      }
    }

    const mesh: TriangleMesh = {
      positions,
      normals,
      colors,
      vertexCount,
    };

    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);
    const spanZ = Math.max(1, maxZ - minZ);
    const maxSpan = Math.max(spanX, spanY, spanZ);
    const pad = maxSpan * 0.25;

    const bounds: BoundingBox3D = {
      minX: minX - pad,
      maxX: maxX + pad,
      minY: minY - pad,
      maxY: maxY + pad,
      minZ: minZ - pad,
      maxZ: maxZ + pad,
    };

    // Isoparametric grid lines (u = const and v = const)
    const curveSegs: number[] = [];
    const uStep = Math.max(2, Math.floor(gridU / 5));
    const vStep = Math.max(2, Math.floor(gridV / 6));

    for (let i = 0; i <= gridU; i += uStep) {
      for (let j = 0; j < gridV; j++) {
        const a = (i * cols + j) * 3;
        const b = (i * cols + j + 1) * 3;
        pushSegment(curveSegs, pts[a], pts[a + 1], pts[a + 2], pts[b], pts[b + 1], pts[b + 2]);
      }
    }
    for (let j = 0; j <= gridV; j += vStep) {
      for (let i = 0; i < gridU; i++) {
        const a = (i * cols + j) * 3;
        const b = ((i + 1) * cols + j) * 3;
        pushSegment(curveSegs, pts[a], pts[a + 1], pts[a + 2], pts[b], pts[b + 1], pts[b + 2]);
      }
    }

    // Outward unit normal arrows + optional Flux vector field F(r(u,v))
    const arrowSegs: number[] = [];
    const fieldSegs: number[] = [];
    const fieldCols: number[] = [];
    const arrowLen = maxSpan * 0.14;
    const headLen = arrowLen * 0.34;
    const ptCtx: Record<string, number> = {};

    const sampleU = Math.max(3, Math.floor(gridU / 4));
    const sampleV = Math.max(4, Math.floor(gridV / 5));

    for (let i = 1; i < gridU; i += sampleU) {
      const u = uMin + ((uMax - uMin) * i) / gridU;
      uOnlyCtx.u = u;
      const vMin = vMinParsed.evaluate(uOnlyCtx);
      const vMax = vMaxParsed.evaluate(uOnlyCtx);

      for (let j = 0; j < gridV; j += sampleV) {
        const idx = (i * cols + j) * 3;
        const px = pts[idx];
        const py = pts[idx + 1];
        const pz = pts[idx + 2];
        const nx = nrms[idx];
        const ny = nrms[idx + 1];
        const nz = nrms[idx + 2];

        const tx = px + nx * arrowLen;
        const ty = py + ny * arrowLen;
        const tz = pz + nz * arrowLen;
        pushSegment(arrowSegs, px, py, pz, tx, ty, tz);
        pushArrowHead(arrowSegs, tx, ty, tz, nx, ny, nz, headLen);

        if (spec.mode === 'flux' && pParsed && qParsed && rParsed) {
          const v = vMin + ((vMax - vMin) * j) / gridV;
          fillSurfaceContext(px, py, pz, u, v, ptCtx);
          const fx = pParsed.evaluate(ptCtx);
          const fy = qParsed.evaluate(ptCtx);
          const fz = rParsed.evaluate(ptCtx);
          const fMag = Math.hypot(fx, fy, fz);
          if (Number.isFinite(fMag) && fMag > 1e-6) {
            const fScale = (arrowLen * 1.15) / Math.max(fMag, 1);
            const ex = px + fx * fScale;
            const ey = py + fy * fScale;
            const ez = pz + fz * fScale;

            const beforeLen = fieldSegs.length;
            pushSegment(fieldSegs, px, py, pz, ex, ey, ez);
            pushArrowHead(fieldSegs, ex, ey, ez, fx, fy, fz, headLen * 0.9);
            const segCount = (fieldSegs.length - beforeLen) / 3;

            const dot = fx * nx + fy * ny + fz * nz;
            const col: [number, number, number] =
              dot > 1e-4
                ? [0.2, 0.83, 0.6]
                : dot < -1e-4
                  ? [0.97, 0.44, 0.44]
                  : [0.58, 0.64, 0.72];
            for (let k = 0; k < segCount; k++) {
              fieldCols.push(col[0], col[1], col[2]);
            }
          }
        }
      }
    }

    const base = emptyVisual();
    base.solidModel.solidMesh = mesh;
    base.solidModel.bounds = bounds;
    base.solidModel.isEmpty = false;
    base.solidModel.creaseEdges = new Float32Array(curveSegs);
    base.overlay = {
      curveLines: new Float32Array(curveSegs),
      arrowLines: new Float32Array(arrowSegs),
      vectorFieldLines: new Float32Array(fieldSegs),
      vectorFieldColors: new Float32Array(fieldCols),
      curtainMesh: EMPTY_MESH,
      bounds,
      isEmpty: false,
    };

    return base;
  } catch {
    return emptyVisual();
  }
}
