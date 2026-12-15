import { IntegralSpec } from '../IntegralCalculus';
import {
  buildCoordinateContext,
  createMutableCoordinateContext,
  cylindricalToCartesian,
  fillCoordinateContext,
  ParsedConstraint,
  parseExpression,
  sphericalToCartesian,
} from '../MathParser';
import { extractIsosurface } from './marchingCubes';
import { computeProjectionsFromField, evaluateSolidAtPoint } from './projectionsAndSlices';
import {
  BoundingBox3D,
  EMPTY_MESH,
  hexToRgbNormalized,
  SolidModel,
  TriangleMesh,
} from './types';

function createBoundingWireframe(b: BoundingBox3D): Float32Array {
  const { minX, maxX, minY, maxY, minZ, maxZ } = b;
  return new Float32Array([
    minX, minY, minZ, maxX, minY, minZ,
    maxX, minY, minZ, maxX, maxY, minZ,
    maxX, maxY, minZ, minX, maxY, minZ,
    minX, maxY, minZ, minX, minY, minZ,

    minX, minY, maxZ, maxX, minY, maxZ,
    maxX, minY, maxZ, maxX, maxY, maxZ,
    maxX, maxY, maxZ, minX, maxY, maxZ,
    minX, maxY, maxZ, minX, minY, maxZ,

    minX, minY, minZ, minX, minY, maxZ,
    maxX, minY, minZ, maxX, minY, maxZ,
    maxX, maxY, minZ, maxX, maxY, maxZ,
    minX, maxY, minZ, minX, maxY, maxZ,
  ]);
}

export interface BuildSolidOptions {
  bounds: BoundingBox3D;
  resolution?: number;
  firstOctant?: boolean;
  includeReferenceSurfaces?: boolean;
}

export function buildSolidFromConstraints(
  constraints: ParsedConstraint[],
  options: BuildSolidOptions
): SolidModel {
  const { bounds, resolution = 32, firstOctant = false, includeReferenceSurfaces = false } = options;
  const activeConstraints = constraints.filter((c) => c.enabled && !c.isReferenceOnly);

  // Pad 1 cell outside bounds so solids clipped by the bounding box are hermetically closed
  const nx = resolution + 2;
  const ny = resolution + 2;
  const nz = resolution + 2;

  const stepX = (bounds.maxX - bounds.minX) / (resolution - 1);
  const stepY = (bounds.maxY - bounds.minY) / (resolution - 1);
  const stepZ = (bounds.maxZ - bounds.minZ) / (resolution - 1);

  const paddedBounds: BoundingBox3D = {
    minX: bounds.minX - stepX,
    maxX: bounds.maxX + stepX,
    minY: bounds.minY - stepY,
    maxY: bounds.maxY + stepY,
    minZ: bounds.minZ - stepZ,
    maxZ: bounds.maxZ + stepZ,
  };

  const field = new Float32Array(nx * ny * nz);
  const innerField = new Float32Array(resolution * resolution * resolution);
  let insideCount = 0;

  const scratch = createMutableCoordinateContext();
  const useNormalized = activeConstraints.length > 1;
  const gradEps = 0.02;

  const evalNormalizedConstraint = (
    c: ParsedConstraint,
    x: number,
    y: number,
    z: number
  ): number => {
    fillCoordinateContext(x, y, z, scratch);
    const val = c.evaluateSignedWithCtx(scratch);
    if (!useNormalized || !Number.isFinite(val)) return val;
    const gx =
      (c.evaluateSigned(x + gradEps, y, z) - c.evaluateSigned(x - gradEps, y, z)) /
      (2 * gradEps);
    const gy =
      (c.evaluateSigned(x, y + gradEps, z) - c.evaluateSigned(x, y - gradEps, z)) /
      (2 * gradEps);
    const gz =
      (c.evaluateSigned(x, y, z + gradEps) - c.evaluateSigned(x, y, z - gradEps)) /
      (2 * gradEps);
    const mag = Math.max(0.25, Math.hypot(gx, gy, gz));
    return val / mag;
  };

  const evalExactField = (x: number, y: number, z: number): number => {
    const boxClip = Math.max(
      x - bounds.maxX,
      bounds.minX - x,
      y - bounds.maxY,
      bounds.minY - y,
      z - bounds.maxZ,
      bounds.minZ - z
    );
    const rawVal = evaluateSolidAtPoint(activeConstraints, firstOctant, x, y, z, scratch);
    return Math.max(rawVal, boxClip);
  };

  if (activeConstraints.length === 0) {
    field.fill(1);
    innerField.fill(1);
  } else {
    for (let k = 0; k < nz; k++) {
      const z = paddedBounds.minZ + k * stepZ;
      for (let j = 0; j < ny; j++) {
        const y = paddedBounds.minY + j * stepY;
        for (let i = 0; i < nx; i++) {
          const x = paddedBounds.minX + i * stepX;
          const boxClip = Math.max(
            x - bounds.maxX,
            bounds.minX - x,
            y - bounds.maxY,
            bounds.minY - y,
            z - bounds.maxZ,
            bounds.minZ - z
          );
          const rawVal = evaluateSolidAtPoint(activeConstraints, firstOctant, x, y, z, scratch);
          const val = Math.max(rawVal, boxClip);
          field[(k * ny + j) * nx + i] = val;

          if (i >= 1 && i <= resolution && j >= 1 && j <= resolution && k >= 1 && k <= resolution) {
            const ii = i - 1;
            const jj = j - 1;
            const kk = k - 1;
            innerField[(kk * resolution + jj) * resolution + ii] = val;
            if (val <= 0) {
              insideCount++;
            }
          }
        }
      }
    }
  }

  const findDominantConstraint = (
    x: number,
    y: number,
    z: number
  ): { constraint: ParsedConstraint | null; minDist: number } => {
    let bestDist = Infinity;
    let bestConstraint: ParsedConstraint | null = null;
    for (let i = 0; i < activeConstraints.length; i++) {
      const c = activeConstraints[i];
      const d = Math.abs(evalNormalizedConstraint(c, x, y, z));
      if (d < bestDist) {
        bestDist = d;
        bestConstraint = c;
      }
    }
    return { constraint: bestConstraint, minDist: bestDist };
  };

  const colorResolver = (x: number, y: number, z: number): [number, number, number] => {
    const { constraint, minDist } = findDominantConstraint(x, y, z);
    if (firstOctant) {
      const octDist = Math.min(Math.abs(x), Math.abs(y), Math.abs(z));
      if (octDist < minDist && octDist < 0.08) {
        return [0.58, 0.64, 0.72];
      }
    }
    return constraint ? hexToRgbNormalized(constraint.color) : [0.22, 0.74, 0.97];
  };

  // Smooth per-vertex normal from the dominant constraint's exact gradient (keeps sharp edges between distinct faces!)
  const normalResolver = (
    x: number,
    y: number,
    z: number,
    faceNormal: [number, number, number]
  ): [number, number, number] => {
    const boxDist = Math.min(
      Math.abs(x - bounds.maxX),
      Math.abs(x - bounds.minX),
      Math.abs(y - bounds.maxY),
      Math.abs(y - bounds.minY),
      Math.abs(z - bounds.maxZ),
      Math.abs(z - bounds.minZ)
    );
    if (boxDist < 0.025) {
      return faceNormal;
    }

    const { constraint, minDist } = findDominantConstraint(x, y, z);
    if (firstOctant) {
      const octDist = Math.min(Math.abs(x), Math.abs(y), Math.abs(z));
      if (octDist < minDist && octDist < 0.03) {
        return faceNormal;
      }
    }
    if (!constraint) return faceNormal;

    const h = 0.01;
    const gx =
      (constraint.evaluateSigned(x + h, y, z) - constraint.evaluateSigned(x - h, y, z)) /
      (2 * h);
    const gy =
      (constraint.evaluateSigned(x, y + h, z) - constraint.evaluateSigned(x, y - h, z)) /
      (2 * h);
    const gz =
      (constraint.evaluateSigned(x, y, z + h) - constraint.evaluateSigned(x, y, z - h)) /
      (2 * h);
    const len = Math.hypot(gx, gy, gz);
    if (len < 1e-6 || !Number.isFinite(len)) return faceNormal;

    let nxN = gx / len;
    let nyN = gy / len;
    let nzN = gz / len;
    if (nxN * faceNormal[0] + nyN * faceNormal[1] + nzN * faceNormal[2] < 0) {
      nxN = -nxN;
      nyN = -nyN;
      nzN = -nzN;
    }
    return [nxN, nyN, nzN];
  };

  const solidMesh =
    activeConstraints.length > 0
      ? extractIsosurface(field, nx, ny, nz, paddedBounds, colorResolver, {
          exactField: evalExactField,
          normalResolver,
        })
      : EMPTY_MESH;

  const referenceMeshes: TriangleMesh[] = [];
  const refTargets = constraints.filter(
    (c) => c.enabled && (includeReferenceSurfaces || c.isReferenceOnly)
  );
  if (refTargets.length > 0) {
    const refRes = Math.min(resolution, 28);
    const refField = new Float32Array(refRes * refRes * refRes);
    const rxStep = (bounds.maxX - bounds.minX) / (refRes - 1);
    const ryStep = (bounds.maxY - bounds.minY) / (refRes - 1);
    const rzStep = (bounds.maxZ - bounds.minZ) / (refRes - 1);

    for (const c of refTargets) {
      for (let k = 0; k < refRes; k++) {
        const z = bounds.minZ + k * rzStep;
        for (let j = 0; j < refRes; j++) {
          const y = bounds.minY + j * ryStep;
          for (let i = 0; i < refRes; i++) {
            const x = bounds.minX + i * rxStep;
            fillCoordinateContext(x, y, z, scratch);
            const res = c.evaluateEqualityWithCtx(scratch);
            refField[(k * refRes + j) * refRes + i] = Number.isFinite(res) ? res : 1e4;
          }
        }
      }
      const rgb = hexToRgbNormalized(c.color);
      const refMesh = extractIsosurface(refField, refRes, refRes, refRes, bounds, () => rgb, {
        exactField: (x, y, z) => {
          fillCoordinateContext(x, y, z, scratch);
          const r = c.evaluateEqualityWithCtx(scratch);
          return Number.isFinite(r) ? r : 1e4;
        },
        normalResolver: (x, y, z, faceNormal) => {
          const h = 0.01;
          const gx =
            (c.evaluateEqualityResidual(x + h, y, z) - c.evaluateEqualityResidual(x - h, y, z)) /
            (2 * h);
          const gy =
            (c.evaluateEqualityResidual(x, y + h, z) - c.evaluateEqualityResidual(x, y - h, z)) /
            (2 * h);
          const gz =
            (c.evaluateEqualityResidual(x, y, z + h) - c.evaluateEqualityResidual(x, y, z - h)) /
            (2 * h);
          const len = Math.hypot(gx, gy, gz);
          if (len < 1e-6 || !Number.isFinite(len)) return faceNormal;
          let nxN = gx / len;
          let nyN = gy / len;
          let nzN = gz / len;
          if (nxN * faceNormal[0] + nyN * faceNormal[1] + nzN * faceNormal[2] < 0) {
            nxN = -nxN;
            nyN = -nyN;
            nzN = -nzN;
          }
          return [nxN, nyN, nzN];
        },
      });
      if (refMesh.vertexCount > 0) {
        referenceMeshes.push(refMesh);
      }
    }
  }

  const cellVolume = stepX * stepY * stepZ;
  const volumeEstimate = insideCount * cellVolume;
  const projections = computeProjectionsFromField(
    innerField,
    resolution,
    resolution,
    resolution,
    bounds
  );

  return {
    solidMesh,
    wireframeEdges: createBoundingWireframe(bounds),
    referenceMeshes,
    projections,
    bounds,
    volumeEstimate,
    isEmpty: solidMesh.vertexCount === 0 && referenceMeshes.length === 0,
  };
}

function clampCoord(v: number): number {
  if (!Number.isFinite(v)) return NaN;
  return Math.max(-50, Math.min(50, v));
}

export function buildSolidFromIntegralSpec(
  spec: IntegralSpec,
  options: { steps?: number } = {}
): SolidModel {
  const N = options.steps ?? 28;
  const outerMinExpr = parseExpression(spec.limits.outerMin);
  const outerMaxExpr = parseExpression(spec.limits.outerMax);
  const midMinExpr = parseExpression(spec.limits.middleMin);
  const midMaxExpr = parseExpression(spec.limits.middleMax);
  const innerMinExpr =
    spec.dimension === 'triple' ? parseExpression(spec.limits.innerMin ?? '0') : null;
  const innerMaxExpr =
    spec.dimension === 'triple' ? parseExpression(spec.limits.innerMax ?? '1') : null;
  const integrandExpr = parseExpression(spec.integrand || '1');

  const u0 = outerMinExpr.evaluate({});
  const u1 = outerMaxExpr.evaluate({});

  const outerVar = spec.limits.outerVar;
  const midVar = spec.limits.middleVar;
  const innerVar = spec.limits.innerVar ?? 'z';

  const mapPoint = (s: number, t: number, w: number): [number, number, number] => {
    const u = u0 + s * (u1 - u0);
    const uVars: Record<string, number> = { [outerVar]: u };
    const uCtx =
      spec.coordinateSystem === 'cylindrical'
        ? { ...cylindricalToCartesian(uVars.r ?? 0, uVars.theta ?? 0, uVars.z ?? 0), ...uVars }
        : spec.coordinateSystem === 'spherical'
          ? { ...sphericalToCartesian(uVars.rho ?? 0, uVars.phi ?? 0, uVars.theta ?? 0), ...uVars }
          : buildCoordinateContext(uVars.x ?? 0, uVars.y ?? 0, uVars.z ?? 0);

    const v0 = midMinExpr.evaluate(uCtx);
    const v1 = midMaxExpr.evaluate(uCtx);
    const v = v0 + t * (v1 - v0);

    const uvVars: Record<string, number> = { [outerVar]: u, [midVar]: v };
    const uvCtx =
      spec.coordinateSystem === 'cylindrical'
        ? { ...cylindricalToCartesian(uvVars.r ?? 0, uvVars.theta ?? 0, uvVars.z ?? 0), ...uvVars }
        : spec.coordinateSystem === 'spherical'
          ? { ...sphericalToCartesian(uvVars.rho ?? 0, uvVars.phi ?? 0, uvVars.theta ?? 0), ...uvVars }
          : buildCoordinateContext(uvVars.x ?? 0, uvVars.y ?? 0, uvVars.z ?? 0);

    if (spec.dimension === 'double') {
      const fHeight = Math.max(0.25, Math.min(8, Math.abs(integrandExpr.evaluate(uvCtx))));
      const zVal = w * fHeight;
      if (spec.coordinateSystem === 'cylindrical') {
        const r = uvVars.r ?? 0;
        const theta = uvVars.theta ?? 0;
        return [clampCoord(r * Math.cos(theta)), clampCoord(r * Math.sin(theta)), clampCoord(zVal)];
      }
      return [clampCoord(uvVars.x ?? 0), clampCoord(uvVars.y ?? 0), clampCoord(zVal)];
    }

    const p0 = innerMinExpr!.evaluate(uvCtx);
    const p1 = innerMaxExpr!.evaluate(uvCtx);
    const p = p0 + w * (p1 - p0);
    const allVars: Record<string, number> = { [outerVar]: u, [midVar]: v, [innerVar]: p };

    if (spec.coordinateSystem === 'cylindrical') {
      const c = cylindricalToCartesian(allVars.r ?? 0, allVars.theta ?? 0, allVars.z ?? 0);
      return [clampCoord(c.x), clampCoord(c.y), clampCoord(c.z)];
    }
    if (spec.coordinateSystem === 'spherical') {
      const c = sphericalToCartesian(allVars.rho ?? 0, allVars.phi ?? 0, allVars.theta ?? 0);
      return [clampCoord(c.x), clampCoord(c.y), clampCoord(c.z)];
    }
    return [clampCoord(allVars.x ?? 0), clampCoord(allVars.y ?? 0), clampCoord(allVars.z ?? 0)];
  };

  const pos: number[] = [];
  const norm: number[] = [];
  const col: number[] = [];

  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  const track = (p: [number, number, number]) => {
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1]) || !Number.isFinite(p[2])) return;
    if (p[0] < minX) minX = p[0];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] < minY) minY = p[1];
    if (p[1] > maxY) maxY = p[1];
    if (p[2] < minZ) minZ = p[2];
    if (p[2] > maxZ) maxZ = p[2];
  };

  // Emit each parametric face with smooth averaged vertex normals
  const emitSmoothSurface = (
    evalPt: (a: number, b: number) => [number, number, number],
    color: [number, number, number]
  ) => {
    const cols = N + 1;
    const pts: [number, number, number][] = new Array(cols * cols);
    const accN = new Float32Array(cols * cols * 3);

    for (let i = 0; i <= N; i++) {
      const a = i / N;
      for (let j = 0; j <= N; j++) {
        const b = j / N;
        const p = evalPt(a, b);
        track(p);
        pts[i * cols + j] = p;
      }
    }

    const accumFace = (i0: number, i1: number, i2: number) => {
      const p0 = pts[i0];
      const p1 = pts[i1];
      const p2 = pts[i2];
      if (
        !Number.isFinite(p0[0]) || !Number.isFinite(p0[1]) || !Number.isFinite(p0[2]) ||
        !Number.isFinite(p1[0]) || !Number.isFinite(p1[1]) || !Number.isFinite(p1[2]) ||
        !Number.isFinite(p2[0]) || !Number.isFinite(p2[1]) || !Number.isFinite(p2[2])
      ) {
        return;
      }
      const ux = p1[0] - p0[0];
      const uy = p1[1] - p0[1];
      const uz = p1[2] - p0[2];
      const vx = p2[0] - p0[0];
      const vy = p2[1] - p0[1];
      const vz = p2[2] - p0[2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      if (nx * nx + ny * ny + nz * nz < 1e-18) return;
      accN[i0 * 3] += nx; accN[i0 * 3 + 1] += ny; accN[i0 * 3 + 2] += nz;
      accN[i1 * 3] += nx; accN[i1 * 3 + 1] += ny; accN[i1 * 3 + 2] += nz;
      accN[i2 * 3] += nx; accN[i2 * 3 + 1] += ny; accN[i2 * 3 + 2] += nz;
    };

    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const k00 = i * cols + j;
        const k10 = (i + 1) * cols + j;
        const k11 = (i + 1) * cols + (j + 1);
        const k01 = i * cols + (j + 1);
        accumFace(k00, k10, k11);
        accumFace(k00, k11, k01);
      }
    }

    for (let idx = 0; idx < cols * cols; idx++) {
      const x = accN[idx * 3];
      const y = accN[idx * 3 + 1];
      const z = accN[idx * 3 + 2];
      const len = Math.hypot(x, y, z);
      if (len > 1e-8) {
        accN[idx * 3] = x / len;
        accN[idx * 3 + 1] = y / len;
        accN[idx * 3 + 2] = z / len;
      } else {
        accN[idx * 3 + 2] = 1;
      }
    }

    const pushTri = (i0: number, i1: number, i2: number) => {
      const p0 = pts[i0];
      const p1 = pts[i1];
      const p2 = pts[i2];
      if (
        !Number.isFinite(p0[0]) || !Number.isFinite(p0[1]) || !Number.isFinite(p0[2]) ||
        !Number.isFinite(p1[0]) || !Number.isFinite(p1[1]) || !Number.isFinite(p1[2]) ||
        !Number.isFinite(p2[0]) || !Number.isFinite(p2[1]) || !Number.isFinite(p2[2])
      ) {
        return;
      }
      pos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
      norm.push(
        accN[i0 * 3], accN[i0 * 3 + 1], accN[i0 * 3 + 2],
        accN[i1 * 3], accN[i1 * 3 + 1], accN[i1 * 3 + 2],
        accN[i2 * 3], accN[i2 * 3 + 1], accN[i2 * 3 + 2]
      );
      col.push(
        color[0], color[1], color[2],
        color[0], color[1], color[2],
        color[0], color[1], color[2]
      );
    };

    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const k00 = i * cols + j;
        const k10 = (i + 1) * cols + j;
        const k11 = (i + 1) * cols + (j + 1);
        const k01 = i * cols + (j + 1);
        pushTri(k00, k10, k11);
        pushTri(k00, k11, k01);
      }
    }
  };

  emitSmoothSurface((s, t) => mapPoint(s, t, 0), [0.2, 0.83, 0.6]); // floor
  emitSmoothSurface((s, t) => mapPoint(s, t, 1), [0.22, 0.74, 0.97]); // roof
  emitSmoothSurface((s, w) => mapPoint(s, 0, w), [0.65, 0.55, 0.98]); // side v0
  emitSmoothSurface((s, w) => mapPoint(s, 1, w), [0.96, 0.45, 0.71]); // side v1
  emitSmoothSurface((t, w) => mapPoint(0, t, w), [0.98, 0.75, 0.14]); // side u0
  emitSmoothSurface((t, w) => mapPoint(1, t, w), [0.98, 0.55, 0.2]); // side u1

  if (!Number.isFinite(minX)) {
    const emptyBounds: BoundingBox3D = {
      minX: -3, maxX: 3, minY: -3, maxY: 3, minZ: 0, maxZ: 5,
    };
    return {
      solidMesh: EMPTY_MESH,
      wireframeEdges: createBoundingWireframe(emptyBounds),
      referenceMeshes: [],
      projections: computeProjectionsFromField(new Float32Array(8).fill(1), 2, 2, 2, emptyBounds),
      bounds: emptyBounds,
      volumeEstimate: 0,
      isEmpty: true,
    };
  }

  const pad = 0.5;
  const bounds: BoundingBox3D = {
    minX: Math.min(minX - pad, -0.5),
    maxX: Math.max(maxX + pad, 0.5),
    minY: Math.min(minY - pad, -0.5),
    maxY: Math.max(maxY + pad, 0.5),
    minZ: Math.min(minZ - pad, 0),
    maxZ: Math.max(maxZ + pad, 1),
  };

  const pRes = 24;
  const pField = new Float32Array(pRes * pRes * pRes).fill(1);
  const dx = (bounds.maxX - bounds.minX) / (pRes - 1);
  const dy = (bounds.maxY - bounds.minY) / (pRes - 1);
  const dz = (bounds.maxZ - bounds.minZ) / (pRes - 1);
  const sN = 16;
  for (let i = 0; i <= sN; i++) {
    for (let j = 0; j <= sN; j++) {
      for (let k = 0; k <= sN; k++) {
        const pt = mapPoint(i / sN, j / sN, k / sN);
        if (!Number.isFinite(pt[0])) continue;
        const ix = Math.max(0, Math.min(pRes - 1, Math.round((pt[0] - bounds.minX) / dx)));
        const iy = Math.max(0, Math.min(pRes - 1, Math.round((pt[1] - bounds.minY) / dy)));
        const iz = Math.max(0, Math.min(pRes - 1, Math.round((pt[2] - bounds.minZ) / dz)));
        pField[(iz * pRes + iy) * pRes + ix] = -1;
      }
    }
  }

  const solidMesh: TriangleMesh = {
    positions: new Float32Array(pos),
    normals: new Float32Array(norm),
    colors: new Float32Array(col),
    vertexCount: pos.length / 3,
  };

  return {
    solidMesh,
    wireframeEdges: createBoundingWireframe(bounds),
    referenceMeshes: [],
    projections: computeProjectionsFromField(pField, pRes, pRes, pRes, bounds),
    bounds,
    volumeEstimate: 0,
    isEmpty: solidMesh.vertexCount === 0,
  };
}
