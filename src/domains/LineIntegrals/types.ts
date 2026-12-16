import { IntegralStep } from '../IntegralCalculus';
import { BoundingBox3D, KeyMarker3D, TriangleMesh } from '../SolidGeometry';

export type LineIntegralMode = 'scalar' | 'vector';

export interface ParametricCurveSpec {
  xExpr: string;
  yExpr: string;
  zExpr: string;
  tMin: string;
  tMax: string;
}

export interface VectorFieldSpec {
  pExpr: string;
  qExpr: string;
  rExpr: string;
}

export interface LineIntegralSpec {
  mode: LineIntegralMode;
  curve: ParametricCurveSpec;
  scalarIntegrand: string;
  vectorField: VectorFieldSpec;
}

export interface LineCurveMetrics {
  startPoint: [number, number, number];
  endPoint: [number, number, number];
  midPoint: [number, number, number];
  minSpeed: number;
  maxSpeed: number;
  actualBounds: BoundingBox3D;
  keyMarkers: KeyMarker3D[];
}

export interface LineIntegralResult {
  value: number;
  arcLength: number;
  formattedExactHint?: string;
  isClosedCurve: boolean;
  steps: IntegralStep[];
  warnings: string[];
  isValid: boolean;
  error?: string;
  metrics?: LineCurveMetrics;
}

export interface LineCurveOverlay3D {
  curveLines: Float32Array;
  arrowLines: Float32Array;
  vectorFieldLines: Float32Array;
  vectorFieldColors: Float32Array;
  curtainMesh: TriangleMesh;
  bounds: BoundingBox3D;
  isEmpty: boolean;
}

export interface LineIntegralPreset {
  id: string;
  title: string;
  subtitle: string;
  mode: LineIntegralMode;
  spec: LineIntegralSpec;
  exactLabel: string;
  expectedValue: number;
}
