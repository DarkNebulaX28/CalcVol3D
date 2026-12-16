import { IntegralSpec } from '../IntegralCalculus';
import {
  buildCoordinateContext,
  computeCoordMask,
  createMutableCoordinateContext,
  cylindricalToCartesian,
  fillCoordinateContextMasked,
  ParsedConstraint,
  parseExpression,
  sphericalToCartesian,
} from '../MathParser';
import { extractIsosurface } from './marchingCubes';
import {
  computeConstraintsCoordMask,
  computeProjectionsFromField,
  computeSmoothProjections2D,
  evaluateSolidAtPoint,
} from './projectionsAndSlices';
import {
  buildConeMesh,
  buildPlaneGridMesh,
  ClipperConstraint,
  clipMeshAgainstConstraints,
  ConeInfo,
  detectCircularCone,
  detectLinearPlane,
  GradFn3D,
  PlaneInfo,
  projectSolidMeshToPlane,
  ScalarFn3D,
} from './surfaceClipper';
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

function mergeTriangleMeshes(meshes: TriangleMesh[]): TriangleMesh {
  let totalVerts = 0;
  for (const m of meshes) totalVerts += m.vertexCount;
  if (totalVerts === 0) return EMPTY_MESH;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  let offset = 0;

  for (const m of meshes) {
    if (m.vertexCount === 0) continue;
    positions.set(m.positions, offset);
    normals.set(m.normals, offset);
    colors.set(m.colors, offset);
    offset += m.vertexCount * 3;
  }

  return { positions, normals, colors, vertexCount: totalVerts };
}

function planesCoplanar(a: PlaneInfo, b: PlaneInfo): boolean {
  const dot = a.nx * b.nx + a.ny * b.ny + a.nz * b.nz;
  return dot > 0.999 && Math.abs(a.d - b.d) < 1e-3;
}

export interface BuildSolidOptions {
  bounds: BoundingBox3D;
  resolution?: number;
  firstOctant?: boolean;
  includeReferenceSurfaces?: boolean;
}

interface SurfaceEntry {
  id: string;
  color: [number, number, number];
  evalSigned: ScalarFn3D;
  gradFn: GradFn3D;
  plane: PlaneInfo | null;
  cone: ConeInfo | null;
  isBoxCap: boolean;
}

export function buildSolidFromConstraints(
  constraints: ParsedConstraint[],
  options: BuildSolidOptions
): SolidModel {
  const { bounds, resolution = 32, firstOctant = false, includeReferenceSurfaces = false } = options;
  const activeConstraints = constraints.filter((c) => c.enabled && !c.isReferenceOnly);

  const scratch = createMutableCoordinateContext();
  const surfaces: SurfaceEntry[] = [];
  const realSeamIds = new Set<string>();

  for (let i = 0; i < activeConstraints.length; i++) {
    const c = activeConstraints[i];
    const id = c.id || `c-${i}`;
    realSeamIds.add(id);
    const plane = detectLinearPlane(c);
    const mask = computeCoordMask(c.lhs.variables) | computeCoordMask(c.rhs.variables);
    const evalSigned: ScalarFn3D = (x, y, z) => {
      fillCoordinateContextMasked(x, y, z, scratch, mask);
      return c.evaluateSignedWithCtx(scratch);
    };
    const cone = plane ? null : detectCircularCone(evalSigned, bounds);
    const gradFn: GradFn3D = plane
      ? () => [plane.nx, plane.ny, plane.nz]
      : (x, y, z) => {
          const h = 0.01;
          return [
            (evalSigned(x + h, y, z) - evalSigned(x - h, y, z)) / (2 * h),
            (evalSigned(x, y + h, z) - evalSigned(x, y - h, z)) / (2 * h),
            (evalSigned(x, y, z + h) - evalSigned(x, y, z - h)) / (2 * h),
          ];
        };
    surfaces.push({
      id,
      color: hexToRgbNormalized(c.color),
      evalSigned,
      gradFn,
      plane,
      cone,
      isBoxCap: false,
    });
  }

  if (firstOctant) {
    const octPlanes: Array<{ id: string; plane: PlaneInfo }> = [
      { id: 'oct-x', plane: { nx: -1, ny: 0, nz: 0, d: 0, point: [0, 0, 0] } },
      { id: 'oct-y', plane: { nx: 0, ny: -1, nz: 0, d: 0, point: [0, 0, 0] } },
      { id: 'oct-z', plane: { nx: 0, ny: 0, nz: -1, d: 0, point: [0, 0, 0] } },
    ];
    for (const op of octPlanes) {
      if (surfaces.some((s) => s.plane && planesCoplanar(s.plane, op.plane))) continue;
      realSeamIds.add(op.id);
      const { nx, ny, nz, d } = op.plane;
      surfaces.push({
        id: op.id,
        color: [0.58, 0.64, 0.72],
        evalSigned: (x, y, z) => nx * x + ny * y + nz * z + d,
        gradFn: () => [nx, ny, nz],
        plane: op.plane,
        cone: null,
        isBoxCap: false,
      });
    }
  }

  // Add bounding box caps so solids reaching the domain boundary stay closed
  if (activeConstraints.length > 0) {
    const boxPlanes: Array<{ id: string; plane: PlaneInfo }> = [
      { id: 'box-minX', plane: { nx: -1, ny: 0, nz: 0, d: bounds.minX, point: [bounds.minX, 0, 0] } },
      { id: 'box-maxX', plane: { nx: 1, ny: 0, nz: 0, d: -bounds.maxX, point: [bounds.maxX, 0, 0] } },
      { id: 'box-minY', plane: { nx: 0, ny: -1, nz: 0, d: bounds.minY, point: [0, bounds.minY, 0] } },
      { id: 'box-maxY', plane: { nx: 0, ny: 1, nz: 0, d: -bounds.maxY, point: [0, bounds.maxY, 0] } },
      { id: 'box-minZ', plane: { nx: 0, ny: 0, nz: -1, d: bounds.minZ, point: [0, 0, bounds.minZ] } },
      { id: 'box-maxZ', plane: { nx: 0, ny: 0, nz: 1, d: -bounds.maxZ, point: [0, 0, bounds.maxZ] } },
    ];
    for (const bp of boxPlanes) {
      if (surfaces.some((s) => s.plane && planesCoplanar(s.plane, bp.plane))) continue;
      const { nx, ny, nz, d } = bp.plane;
      surfaces.push({
        id: bp.id,
        color: [0.42, 0.5, 0.62],
        evalSigned: (x, y, z) => nx * x + ny * y + nz * z + d,
        gradFn: () => [nx, ny, nz],
        plane: bp.plane,
        cone: null,
        isBoxCap: true,
      });
    }
  }

  const clippedParts: TriangleMesh[] = [];
  const seamLines: number[] = [];

  if (activeConstraints.length > 0) {
    // Fast coarse pre-scan (17x17x17) to tighten Marching Cubes around small solids (e.g. r=1)
    let tightBounds = bounds;
    const coarseN = 17;
    let tMinX = Infinity;
    let tMaxX = -Infinity;
    let tMinY = Infinity;
    let tMaxY = -Infinity;
    let tMinZ = Infinity;
    let tMaxZ = -Infinity;
    const cx0 = firstOctant ? Math.max(0, bounds.minX) : bounds.minX;
    const cy0 = firstOctant ? Math.max(0, bounds.minY) : bounds.minY;
    const cz0 = firstOctant ? Math.max(0, bounds.minZ) : bounds.minZ;
    const cStepX = (bounds.maxX - cx0) / (coarseN - 1);
    const cStepY = (bounds.maxY - cy0) / (coarseN - 1);
    const cStepZ = (bounds.maxZ - cz0) / (coarseN - 1);

    for (let k = 0; k < coarseN; k++) {
      const z = cz0 + k * cStepZ;
      for (let j = 0; j < coarseN; j++) {
        const y = cy0 + j * cStepY;
        for (let i = 0; i < coarseN; i++) {
          const x = cx0 + i * cStepX;
          let inside = true;
          for (let s = 0; s < surfaces.length; s++) {
            if (!surfaces[s].isBoxCap && surfaces[s].evalSigned(x, y, z) > 1e-4) {
              inside = false;
              break;
            }
          }
          if (inside) {
            if (x < tMinX) tMinX = x;
            if (x > tMaxX) tMaxX = x;
            if (y < tMinY) tMinY = y;
            if (y > tMaxY) tMaxY = y;
            if (z < tMinZ) tMinZ = z;
            if (z > tMaxZ) tMaxZ = z;
          }
        }
      }
    }

    if (Number.isFinite(tMinX)) {
      tightBounds = {
        minX: Math.max(bounds.minX, tMinX - cStepX * 1.6),
        maxX: Math.min(bounds.maxX, tMaxX + cStepX * 1.6),
        minY: Math.max(bounds.minY, tMinY - cStepY * 1.6),
        maxY: Math.min(bounds.maxY, tMaxY + cStepY * 1.6),
        minZ: Math.max(bounds.minZ, tMinZ - cStepZ * 1.6),
        maxZ: Math.min(bounds.maxZ, tMaxZ + cStepZ * 1.6),
      };
    }

    const curveRes = Math.min(resolution, 35) | 1; // Odd resolution aligns sample planes with 0
    const padX = (tightBounds.maxX - tightBounds.minX) * 0.03;
    const padY = (tightBounds.maxY - tightBounds.minY) * 0.03;
    const padZ = (tightBounds.maxZ - tightBounds.minZ) * 0.03;
    const offset = 1.3e-4;
    const curveBounds: BoundingBox3D = {
      minX: tightBounds.minX - padX + offset,
      maxX: tightBounds.maxX + padX + offset,
      minY: tightBounds.minY - padY + offset,
      maxY: tightBounds.maxY + padY + offset,
      minZ: tightBounds.minZ - padZ + offset,
      maxZ: tightBounds.maxZ + padZ + offset,
    };
    const stepX = (curveBounds.maxX - curveBounds.minX) / (curveRes - 1);
    const stepY = (curveBounds.maxY - curveBounds.minY) / (curveRes - 1);
    const stepZ = (curveBounds.maxZ - curveBounds.minZ) / (curveRes - 1);

    for (let sIdx = 0; sIdx < surfaces.length; sIdx++) {
      const surf = surfaces[sIdx];
      let baseMesh: TriangleMesh;

      if (surf.plane) {
        baseMesh = buildPlaneGridMesh(surf.plane, bounds, surf.color, surf.isBoxCap ? 14 : 26);
      } else if (surf.cone) {
        baseMesh = buildConeMesh(surf.cone, bounds, surf.color, 48, 18);
      } else {
        const field = new Float32Array(curveRes * curveRes * curveRes);
        for (let k = 0; k < curveRes; k++) {
          const z = curveBounds.minZ + k * stepZ;
          for (let j = 0; j < curveRes; j++) {
            const y = curveBounds.minY + j * stepY;
            for (let i = 0; i < curveRes; i++) {
              const x = curveBounds.minX + i * stepX;
              field[(k * curveRes + j) * curveRes + i] = surf.evalSigned(x, y, z);
            }
          }
        }
        baseMesh = extractIsosurface(
          field,
          curveRes,
          curveRes,
          curveRes,
          curveBounds,
          () => surf.color,
          {
            exactField: surf.evalSigned,
            normalResolver: (x, y, z, faceNormal) => {
              const g = surf.gradFn(x, y, z);
              const len = Math.hypot(g[0], g[1], g[2]);
              if (len < 1e-6 || !Number.isFinite(len)) return faceNormal;
              let nx = g[0] / len;
              let ny = g[1] / len;
              let nz = g[2] / len;
              if (nx * faceNormal[0] + ny * faceNormal[1] + nz * faceNormal[2] < 0) {
                nx = -nx;
                ny = -ny;
                nz = -nz;
              }
              return [nx, ny, nz];
            },
          }
        );
      }

      if (baseMesh.vertexCount === 0) continue;

      const others: ClipperConstraint[] = [];
      for (let j = 0; j < surfaces.length; j++) {
        if (j !== sIdx) {
          others.push({ id: surfaces[j].id, evalSigned: surfaces[j].evalSigned });
        }
      }

      const clipped = clipMeshAgainstConstraints(
        baseMesh,
        surf.plane || surf.cone ? null : surf.evalSigned,
        surf.gradFn,
        others,
        surf.color,
        seamLines,
        realSeamIds
      );
      if (clipped.vertexCount > 0) {
        clippedParts.push(clipped);
      }
    }
  }

  const solidMesh = mergeTriangleMeshes(clippedParts);

  // Reference / pure "=" surfaces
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
      const plane = detectLinearPlane(c);
      const rgb = hexToRgbNormalized(c.color);
      if (plane) {
        const pm = buildPlaneGridMesh(plane, bounds, rgb, 22);
        if (pm.vertexCount > 0) referenceMeshes.push(pm);
        continue;
      }

      const refMask = computeCoordMask(c.lhs.variables) | computeCoordMask(c.rhs.variables);
      for (let k = 0; k < refRes; k++) {
        const z = bounds.minZ + k * rzStep;
        for (let j = 0; j < refRes; j++) {
          const y = bounds.minY + j * ryStep;
          for (let i = 0; i < refRes; i++) {
            const x = bounds.minX + i * rxStep;
            fillCoordinateContextMasked(x, y, z, scratch, refMask);
            const res = c.evaluateEqualityWithCtx(scratch);
            refField[(k * refRes + j) * refRes + i] = Number.isFinite(res) ? res : 1e4;
          }
        }
      }
      const evalEq = (x: number, y: number, z: number): number => {
        fillCoordinateContextMasked(x, y, z, scratch, refMask);
        const r = c.evaluateEqualityWithCtx(scratch);
        return Number.isFinite(r) ? r : 1e4;
      };
      const refMesh = extractIsosurface(refField, refRes, refRes, refRes, bounds, () => rgb, {
        exactField: evalEq,
        normalResolver: (x, y, z, faceNormal) => {
          const h = 0.01;
          const gx = (evalEq(x + h, y, z) - evalEq(x - h, y, z)) / (2 * h);
          const gy = (evalEq(x, y + h, z) - evalEq(x, y - h, z)) / (2 * h);
          const gz = (evalEq(x, y, z + h) - evalEq(x, y, z - h)) / (2 * h);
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

  // Fast voxel volume estimate
  const allMask = computeConstraintsCoordMask(activeConstraints);
  let volumeEstimate = 0;
  if (activeConstraints.length > 0 && solidMesh.vertexCount > 0) {
    const vRes = 20;
    const vx = (bounds.maxX - bounds.minX) / vRes;
    const vy = (bounds.maxY - bounds.minY) / vRes;
    const vz = (bounds.maxZ - bounds.minZ) / vRes;
    let inside = 0;
    for (let k = 0; k < vRes; k++) {
      const z = bounds.minZ + (k + 0.5) * vz;
      for (let j = 0; j < vRes; j++) {
        const y = bounds.minY + (j + 0.5) * vy;
        for (let i = 0; i < vRes; i++) {
          const x = bounds.minX + (i + 0.5) * vx;
          if (evaluateSolidAtPoint(activeConstraints, firstOctant, x, y, z, scratch, allMask) <= 0) {
            inside++;
          }
        }
      }
    }
    volumeEstimate = inside * vx * vy * vz;
  }

  // Smooth 2D projections + exact 3D projected silhouette meshes
  const projRes = resolution <= 24 ? 32 : resolution <= 32 ? 38 : 44;
  const projections = computeSmoothProjections2D(activeConstraints, firstOctant, bounds, projRes, {
    skipMesh3D: solidMesh.vertexCount > 0,
  });
  if (solidMesh.vertexCount > 0) {
    projections.XY.mesh3D = projectSolidMeshToPlane(solidMesh, 'XY', bounds, [0.22, 0.74, 0.97]);
    projections.XZ.mesh3D = projectSolidMeshToPlane(solidMesh, 'XZ', bounds, [0.2, 0.83, 0.6]);
    projections.YZ.mesh3D = projectSolidMeshToPlane(solidMesh, 'YZ', bounds, [0.98, 0.75, 0.14]);
  }

  return {
    solidMesh,
    wireframeEdges: createBoundingWireframe(bounds),
    creaseEdges: new Float32Array(seamLines),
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

  const projections = computeProjectionsFromField(pField, pRes, pRes, pRes, bounds);
  if (solidMesh.vertexCount > 0) {
    projections.XY.mesh3D = projectSolidMeshToPlane(solidMesh, 'XY', bounds, [0.22, 0.74, 0.97]);
    projections.XZ.mesh3D = projectSolidMeshToPlane(solidMesh, 'XZ', bounds, [0.2, 0.83, 0.6]);
    projections.YZ.mesh3D = projectSolidMeshToPlane(solidMesh, 'YZ', bounds, [0.98, 0.75, 0.14]);
  }

  return {
    solidMesh,
    wireframeEdges: createBoundingWireframe(bounds),
    referenceMeshes: [],
    projections,
    bounds,
    volumeEstimate: 0,
    isEmpty: solidMesh.vertexCount === 0,
  };
}
