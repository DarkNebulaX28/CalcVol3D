import { IntegralStep } from '../IntegralCalculus';
import { LineCurveOverlay3D } from '../LineIntegrals';
import { BoundingBox3D, KeyMarker3D, SolidModel } from '../SolidGeometry';

export type SurfaceIntegralMode = 'scalar' | 'flux';
export type SurfaceOrientation = 'positive' | 'negative';

export interface ParametricSurfaceSpec {
  xExpr: string;
  yExpr: string;
  zExpr: string;
  uMin: string;
  uMax: string;
  vMin: string;
  vMax: string;
}

export interface SurfaceVectorFieldSpec {
  pExpr: string;
  qExpr: string;
  rExpr: string;
}

export interface SurfaceIntegralSpec {
  mode: SurfaceIntegralMode;
  orientation: SurfaceOrientation;
  surface: ParametricSurfaceSpec;
  scalarIntegrand: string;
  vectorField: SurfaceVectorFieldSpec;
}

export interface SurfaceMetrics {
  surfaceArea: number;
  centerPoint: [number, number, number];
  minNormalMag: number;
  maxNormalMag: number;
  actualBounds: BoundingBox3D;
  keyMarkers: KeyMarker3D[];
}

export interface SurfaceIntegralResult {
  value: number;
  surfaceArea: number;
  formattedExactHint?: string;
  steps: IntegralStep[];
  warnings: string[];
  isValid: boolean;
  error?: string;
  metrics?: SurfaceMetrics;
}

export interface SurfaceIntegralPreset {
  id: string;
  title: string;
  subtitle: string;
  mode: SurfaceIntegralMode;
  spec: SurfaceIntegralSpec;
  exactLabel: string;
  expectedValue: number;
}

export interface SurfaceVisual3D {
  solidModel: SolidModel;
  overlay: LineCurveOverlay3D;
}
