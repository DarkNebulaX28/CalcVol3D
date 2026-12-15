import { CoordinateSystem, IntegralDimension, IntegralSpec } from '../IntegralCalculus';
import { BoundingBox3D } from '../SolidGeometry';

export type ExerciseDifficulty = 'basico' | 'intermedio' | 'avanzado';

export interface ExerciseEquation {
  expr: string;
  color: string;
  label: string;
}

export interface SolidExercise {
  id: string;
  title: string;
  difficulty: ExerciseDifficulty;
  category: CoordinateSystem;
  dimension: IntegralDimension;
  prompt: string;
  equations: ExerciseEquation[];
  firstOctant: boolean;
  bounds: BoundingBox3D;
  solutionIntegral: IntegralSpec;
  exactVolumeLabel: string;
  expectedValue: number;
  hints: string[];
  conceptNote: string;
}

export interface VerificationFeedback {
  isCorrect: boolean;
  score: number;
  studentValue: number;
  expectedValue: number;
  relativeError: number;
  message: string;
  diagnosticTips: string[];
}
