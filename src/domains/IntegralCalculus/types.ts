export type IntegralDimension = 'double' | 'triple';

export type CoordinateSystem = 'cartesian' | 'cylindrical' | 'spherical';

export type CartesianDoubleOrder = 'dy_dx' | 'dx_dy';

export type CartesianTripleOrder =
  | 'dz_dy_dx'
  | 'dz_dx_dy'
  | 'dy_dz_dx'
  | 'dy_dx_dz'
  | 'dx_dz_dy'
  | 'dx_dy_dz';

export type IntegralOrder =
  | CartesianDoubleOrder
  | 'dr_dtheta'
  | 'dtheta_dr'
  | CartesianTripleOrder
  | 'dz_dr_dtheta'
  | 'dr_dz_dtheta'
  | 'drho_dphi_dtheta';

export interface IntegralLimits {
  outerVar: string;
  outerMin: string;
  outerMax: string;
  middleVar: string;
  middleMin: string;
  middleMax: string;
  innerVar?: string;
  innerMin?: string;
  innerMax?: string;
}

export interface IntegralSpec {
  dimension: IntegralDimension;
  coordinateSystem: CoordinateSystem;
  order: IntegralOrder;
  integrand: string;
  limits: IntegralLimits;
}

export interface IntegralStep {
  stepNumber: number;
  title: string;
  formula: string;
  explanation: string;
  visualCue?: string;
  actionLabel?: string;
  actionId?: string;
}

export interface IntegralResult {
  value: number;
  formattedExactHint: string | null;
  jacobianExpression: string;
  steps: IntegralStep[];
  warnings: string[];
  isValid: boolean;
  error?: string;
}

export function getVariablesForOrder(order: IntegralOrder): {
  outerVar: string;
  middleVar: string;
  innerVar?: string;
} {
  switch (order) {
    case 'dy_dx':
      return { outerVar: 'x', middleVar: 'y' };
    case 'dx_dy':
      return { outerVar: 'y', middleVar: 'x' };
    case 'dr_dtheta':
      return { outerVar: 'theta', middleVar: 'r' };
    case 'dtheta_dr':
      return { outerVar: 'r', middleVar: 'theta' };
    case 'dz_dy_dx':
      return { outerVar: 'x', middleVar: 'y', innerVar: 'z' };
    case 'dz_dx_dy':
      return { outerVar: 'y', middleVar: 'x', innerVar: 'z' };
    case 'dy_dz_dx':
      return { outerVar: 'x', middleVar: 'z', innerVar: 'y' };
    case 'dy_dx_dz':
      return { outerVar: 'z', middleVar: 'x', innerVar: 'y' };
    case 'dx_dz_dy':
      return { outerVar: 'y', middleVar: 'z', innerVar: 'x' };
    case 'dx_dy_dz':
      return { outerVar: 'z', middleVar: 'y', innerVar: 'x' };
    case 'dz_dr_dtheta':
      return { outerVar: 'theta', middleVar: 'r', innerVar: 'z' };
    case 'dr_dz_dtheta':
      return { outerVar: 'theta', middleVar: 'z', innerVar: 'r' };
    case 'drho_dphi_dtheta':
      return { outerVar: 'theta', middleVar: 'phi', innerVar: 'rho' };
  }
}
