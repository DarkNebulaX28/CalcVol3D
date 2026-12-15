export interface BoundingBox3D {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface TriangleMesh {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  vertexCount: number;
}

export type ProjectionPlane = 'XY' | 'XZ' | 'YZ';

export interface Projection2DData {
  plane: ProjectionPlane;
  mesh3D: TriangleMesh;
  grid: Uint8Array;
  cols: number;
  rows: number;
  uMin: number;
  uMax: number;
  vMin: number;
  vMax: number;
  uLabel: string;
  vLabel: string;
  areaEstimate: number;
  triangles2D: Float32Array;
  contourSegments2D: Float32Array;
}

export type SliceAxis = 'X' | 'Y' | 'Z';

export interface SliceData {
  axis: SliceAxis;
  value: number;
  mesh3D: TriangleMesh;
  contourLines3D: Float32Array;
  areaEstimate: number;
  uMin: number;
  uMax: number;
  vMin: number;
  vMax: number;
  uLabel: string;
  vLabel: string;
}

export interface SolidModel {
  solidMesh: TriangleMesh;
  wireframeEdges: Float32Array;
  creaseEdges?: Float32Array;
  referenceMeshes: TriangleMesh[];
  projections: Record<ProjectionPlane, Projection2DData>;
  bounds: BoundingBox3D;
  volumeEstimate: number;
  isEmpty: boolean;
}

export const EMPTY_MESH: TriangleMesh = {
  positions: new Float32Array(0),
  normals: new Float32Array(0),
  colors: new Float32Array(0),
  vertexCount: 0,
};

export function hexToRgbNormalized(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) {
    return [0.22, 0.74, 0.97];
  }
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) {
    return [0.22, 0.74, 0.97];
  }
  return [
    ((num >> 16) & 255) / 255,
    ((num >> 8) & 255) / 255,
    (num & 255) / 255,
  ];
}
