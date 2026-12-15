import { IntegralSpec } from '../IntegralCalculus';
import {
  buildCoordinateContext,
  cylindricalToCartesian,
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
  const { bounds, resolution = 26, firstOctant = false, includeReferenceSurfaces = false } = options;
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
          const rawVal = evaluateSolidAtPoint(activeConstraints, firstOctant, x, y, z);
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

  const colorResolver = (x: number, y: number, z: number): [number, number, number] => {
    let bestDist = Infinity;
    let bestColor: [number, number, number] = [0.22, 0.74, 0.97];
    for (const c of activeConstraints) {
      const d = Math.abs(c.evaluateSigned(x, y, z));
      if (d < bestDist) {
        bestDist = d;
        bestColor = hexToRgbNormalized(c.color);
      }
    }
    if (firstOctant) {
      const octDist = Math.min(Math.abs(x), Math.abs(y), Math.abs(z));
      if (octDist < bestDist && octDist < 0.08) {
        return [0.58, 0.64, 0.72];
      }
    }
    return bestColor;
  };

  const solidMesh =
    activeConstraints.length > 0
      ? extractIsosurface(field, nx, ny, nz, paddedBounds, colorResolver)
      : EMPTY_MESH;

  const referenceMeshes: TriangleMesh[] = [];
  if (includeReferenceSurfaces) {
    const refRes = 20;
    const refField = new Float32Array(refRes * refRes * refRes);
    const rxStep = (bounds.maxX - bounds.minX) / (refRes - 1);
    const ryStep = (bounds.maxY - bounds.minY) / (refRes - 1);
    const rzStep = (bounds.maxZ - bounds.minZ) / (refRes - 1);

    for (const c of constraints) {
      if (!c.enabled) continue;
      for (let k = 0; k < refRes; k++) {
        const z = bounds.minZ + k * rzStep;
        for (let j = 0; j < refRes; j++) {
          const y = bounds.minY + j * ryStep;
          for (let i = 0; i < refRes; i++) {
            const x = bounds.minX + i * rxStep;
            const res = c.evaluateEqualityResidual(x, y, z);
            refField[(k * refRes + j) * refRes + i] = Number.isFinite(res) ? res : 1e4;
          }
        }
      }
      const rgb = hexToRgbNormalized(c.color);
      const refMesh = extractIsosurface(refField, refRes, refRes, refRes, bounds, () => rgb);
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
    isEmpty: solidMesh.vertexCount === 0,
  };
}

function addTri(
  p0: [number, number, number],
  p1: [number, number, number],
  p2: [number, number, number],
  color: [number, number, number],
  pos: number[],
  norm: number[],
  col: number[]
): void {
  const ux = p1[0] - p0[0];
  const uy = p1[1] - p0[1];
  const uz = p1[2] - p0[2];
  const vx = p2[0] - p0[0];
  const vy = p2[1] - p0[1];
  const vz = p2[2] - p0[2];
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-10) return;
  nx /= len;
  ny /= len;
  nz /= len;

  pos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
  norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  col.push(color[0], color[1], color[2], color[0], color[1], color[2], color[0], color[1], color[2]);
}

export function buildSolidFromIntegralSpec(
  spec: IntegralSpec,
  options: { steps?: number } = {}
): SolidModel {
  const N = options.steps ?? 22;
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
        return [r * Math.cos(theta), r * Math.sin(theta), zVal];
      }
      return [uvVars.x ?? 0, uvVars.y ?? 0, zVal];
    }

    const p0 = innerMinExpr!.evaluate(uvCtx);
    const p1 = innerMaxExpr!.evaluate(uvCtx);
    const p = p0 + w * (p1 - p0);
    const allVars: Record<string, number> = { [outerVar]: u, [midVar]: v, [innerVar]: p };

    if (spec.coordinateSystem === 'cylindrical') {
      const c = cylindricalToCartesian(allVars.r ?? 0, allVars.theta ?? 0, allVars.z ?? 0);
      return [c.x, c.y, c.z];
    }
    if (spec.coordinateSystem === 'spherical') {
      const c = sphericalToCartesian(allVars.rho ?? 0, allVars.phi ?? 0, allVars.theta ?? 0);
      return [c.x, c.y, c.z];
    }
    return [allVars.x ?? 0, allVars.y ?? 0, allVars.z ?? 0];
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

  const emitSurface = (
    evalPt: (a: number, b: number) => [number, number, number],
    color: [number, number, number]
  ) => {
    for (let i = 0; i < N; i++) {
      const a0 = i / N;
      const a1 = (i + 1) / N;
      for (let j = 0; j < N; j++) {
        const b0 = j / N;
        const b1 = (j + 1) / N;
        const p00 = evalPt(a0, b0);
        const p10 = evalPt(a1, b0);
        const p11 = evalPt(a1, b1);
        const p01 = evalPt(a0, b1);
        track(p00);
        track(p10);
        track(p11);
        track(p01);
        if (
          [p00, p10, p11, p01].every(
            (p) => Number.isFinite(p[0]) && Number.isFinite(p[1]) && Number.isFinite(p[2])
          )
        ) {
          addTri(p00, p10, p11, color, pos, norm, col);
          addTri(p00, p11, p01, color, pos, norm, col);
        }
      }
    }
  };

  // 6 boundary faces of the [0,1]^3 parameter cube
  emitSurface((s, t) => mapPoint(s, t, 0), [0.2, 0.83, 0.6]); // floor
  emitSurface((s, t) => mapPoint(s, t, 1), [0.22, 0.74, 0.97]); // roof
  emitSurface((s, w) => mapPoint(s, 0, w), [0.65, 0.55, 0.98]); // side v0
  emitSurface((s, w) => mapPoint(s, 1, w), [0.96, 0.45, 0.71]); // side v1
  emitSurface((t, w) => mapPoint(0, t, w), [0.98, 0.75, 0.14]); // side u0
  emitSurface((t, w) => mapPoint(1, t, w), [0.98, 0.55, 0.2]); // side u1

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

  // Rasterize coarse projection field from interior samples so projections XY/XZ/YZ work seamlessly
  const pRes = 20;
  const pField = new Float32Array(pRes * pRes * pRes).fill(1);
  const dx = (bounds.maxX - bounds.minX) / (pRes - 1);
  const dy = (bounds.maxY - bounds.minY) / (pRes - 1);
  const dz = (bounds.maxZ - bounds.minZ) / (pRes - 1);
  const sN = 14;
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
