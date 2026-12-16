import { BoundingBox3D, SolidModel, TriangleMesh } from './types';

export interface KeyMarker3D {
  id: string;
  label: string;
  pos: [number, number, number];
  color: string;
}

export interface SolidKeyMetrics {
  isEmpty: boolean;
  actualBounds: BoundingBox3D;
  dimensions: { dx: number; dy: number; dz: number };
  volume: number;
  surfaceArea: number;
  maxRadiusXY: number;
  maxRadius3D: number;
  centroid: [number, number, number];
  projectionAreas: { xy: number; xz: number; yz: number };
  keyMarkers: KeyMarker3D[];
}

function fmtKey(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (Math.abs(n) < 1e-3) return '0';
  return Number(n.toFixed(2)).toString();
}

function dist3(a: [number, number, number], b: [number, number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/**
 * Extracts exact geometric metrics (bounds, surface area, radii, centroid,
 * projection areas, and non-overlapping 3D key markers) from a built SolidModel.
 */
export function computeSolidKeyMetrics(solidModel: SolidModel): SolidKeyMetrics {
  const primaryMesh: TriangleMesh =
    solidModel.solidMesh.vertexCount > 0
      ? solidModel.solidMesh
      : solidModel.referenceMeshes[0] ?? solidModel.solidMesh;

  if (primaryMesh.vertexCount === 0) {
    return {
      isEmpty: true,
      actualBounds: solidModel.bounds,
      dimensions: { dx: 0, dy: 0, dz: 0 },
      volume: 0,
      surfaceArea: 0,
      maxRadiusXY: 0,
      maxRadius3D: 0,
      centroid: [0, 0, 0],
      projectionAreas: { xy: 0, xz: 0, yz: 0 },
      keyMarkers: [],
    };
  }

  const pos = primaryMesh.positions;
  const vertCount = primaryMesh.vertexCount;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let maxRadiusXY = 0;
  let maxRadius3D = 0;

  let topPt: [number, number, number] = [0, 0, 0];
  let bottomPt: [number, number, number] = [0, 0, 0];
  let maxRPt: [number, number, number] = [0, 0, 0];
  let maxXPt: [number, number, number] = [0, 0, 0];
  let maxYPt: [number, number, number] = [0, 0, 0];

  for (let i = 0; i < vertCount; i++) {
    const x = pos[i * 3];
    const y = pos[i * 3 + 1];
    const z = pos[i * 3 + 2];

    if (x < minX) minX = x;
    if (x > maxX) {
      maxX = x;
      maxXPt = [x, y, z];
    }
    if (y < minY) minY = y;
    if (y > maxY) {
      maxY = y;
      maxYPt = [x, y, z];
    }
    if (z < minZ) {
      minZ = z;
      bottomPt = [x, y, z];
    }
    if (z > maxZ) {
      maxZ = z;
      topPt = [x, y, z];
    }

    const rXY = Math.hypot(x, y);
    if (rXY > maxRadiusXY) {
      maxRadiusXY = rXY;
      maxRPt = [x, y, z];
    }
    const r3D = Math.hypot(x, y, z);
    if (r3D > maxRadius3D) maxRadius3D = r3D;
  }

  let surfaceArea = 0;
  let cxSum = 0;
  let cySum = 0;
  let czSum = 0;

  for (let i = 0; i + 2 < vertCount; i += 3) {
    const x0 = pos[i * 3];
    const y0 = pos[i * 3 + 1];
    const z0 = pos[i * 3 + 2];
    const x1 = pos[(i + 1) * 3];
    const y1 = pos[(i + 1) * 3 + 1];
    const z1 = pos[(i + 1) * 3 + 2];
    const x2 = pos[(i + 2) * 3];
    const y2 = pos[(i + 2) * 3 + 1];
    const z2 = pos[(i + 2) * 3 + 2];

    const ux = x1 - x0;
    const uy = y1 - y0;
    const uz = z1 - z0;
    const vx = x2 - x0;
    const vy = y2 - y0;
    const vz = z2 - z0;

    const crx = uy * vz - uz * vy;
    const cry = uz * vx - ux * vz;
    const crz = ux * vy - uy * vx;
    const area = 0.5 * Math.hypot(crx, cry, crz);
    if (Number.isFinite(area) && area > 0) {
      surfaceArea += area;
      cxSum += area * ((x0 + x1 + x2) / 3);
      cySum += area * ((y0 + y1 + y2) / 3);
      czSum += area * ((z0 + z1 + z2) / 3);
    }
  }

  const centroid: [number, number, number] =
    surfaceArea > 1e-8
      ? [cxSum / surfaceArea, cySum / surfaceArea, czSum / surfaceArea]
      : [0.5 * (minX + maxX), 0.5 * (minY + maxY), 0.5 * (minZ + maxZ)];

  const keyMarkers: KeyMarker3D[] = [];
  const tryPushMarker = (m: KeyMarker3D) => {
    if (keyMarkers.length >= 4) return;
    if (keyMarkers.some((existing) => dist3(existing.pos, m.pos) < 0.35)) return;
    keyMarkers.push(m);
  };

  tryPushMarker({
    id: 'top',
    label: `z = ${fmtKey(maxZ)}`,
    pos: topPt,
    color: '#38BDF8',
  });

  if (maxRadiusXY > 0.1) {
    tryPushMarker({
      id: 'rmax',
      label: `r = ${fmtKey(maxRadiusXY)}`,
      pos: maxRPt,
      color: '#34D399',
    });
  }

  if (Math.abs(maxX) > 0.1) {
    tryPushMarker({
      id: 'xmax',
      label: `x = ${fmtKey(maxX)}`,
      pos: maxXPt,
      color: '#F87171',
    });
  }

  if (Math.abs(maxY) > 0.1) {
    tryPushMarker({
      id: 'ymax',
      label: `y = ${fmtKey(maxY)}`,
      pos: maxYPt,
      color: '#FBBF24',
    });
  }

  if (Math.abs(minZ) > 0.05) {
    tryPushMarker({
      id: 'zmin',
      label: `zₘᵢₙ = ${fmtKey(minZ)}`,
      pos: bottomPt,
      color: '#A78BFA',
    });
  }

  return {
    isEmpty: false,
    actualBounds: { minX, maxX, minY, maxY, minZ, maxZ },
    dimensions: {
      dx: Math.max(0, maxX - minX),
      dy: Math.max(0, maxY - minY),
      dz: Math.max(0, maxZ - minZ),
    },
    volume: solidModel.volumeEstimate,
    surfaceArea,
    maxRadiusXY,
    maxRadius3D,
    centroid,
    projectionAreas: {
      xy: solidModel.projections.XY.areaEstimate,
      xz: solidModel.projections.XZ.areaEstimate,
      yz: solidModel.projections.YZ.areaEstimate,
    },
    keyMarkers,
  };
}
