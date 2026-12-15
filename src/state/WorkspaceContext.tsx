import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { IntegralSpec } from '../domains/IntegralCalculus';
import { MathParseError, parseConstraint, ParsedConstraint } from '../domains/MathParser';
import {
  BoundingBox3D,
  buildSolidFromConstraints,
  buildSolidFromIntegralSpec,
  computeSlice,
  EMPTY_MESH,
  ProjectionPlane,
  SliceAxis,
  SliceData,
  SolidModel,
} from '../domains/SolidGeometry';
import { SOLID_EXERCISES_CATALOG, SolidExercise } from '../domains/StudyExercises';
import { loadCompletedExercises, saveCompletedExercises } from './progressStorage';

export interface EquationItem {
  id: string;
  expr: string;
  color: string;
  enabled: boolean;
  label?: string;
}

export type MeshQuality = 'fast' | 'high' | 'ultra';

export interface ViewOptions {
  showXY: boolean;
  showXZ: boolean;
  showYZ: boolean;
  activeProjectionCard: ProjectionPlane | null;
  showWireframe: boolean;
  showReferenceSurfaces: boolean;
  sliceEnabled: boolean;
  sliceAxis: SliceAxis;
  sliceValue: number;
  clipAtSlice: boolean;
  quality: MeshQuality;
}

const QUALITY_RESOLUTION: Record<MeshQuality, number> = {
  fast: 24,
  high: 32,
  ultra: 40,
};

const DEFAULT_EXERCISE = SOLID_EXERCISES_CATALOG[0];

const PALETTE = ['#38BDF8', '#34D399', '#A78BFA', '#F472B6', '#FBBF24', '#FB923C'];

function makeEmptyProjection(plane: ProjectionPlane, uLabel: string, vLabel: string) {
  return {
    plane,
    mesh3D: EMPTY_MESH,
    grid: new Uint8Array(0),
    cols: 0,
    rows: 0,
    uMin: -2,
    uMax: 2,
    vMin: -2,
    vMax: 2,
    uLabel,
    vLabel,
    areaEstimate: 0,
    triangles2D: new Float32Array(0),
    contourSegments2D: new Float32Array(0),
  };
}

interface WorkspaceContextValue {
  equations: EquationItem[];
  parsedEquations: Array<{ item: EquationItem; parsed: ParsedConstraint | null; error: string | null }>;
  firstOctant: boolean;
  bounds: BoundingBox3D;
  activeSource: 'equations' | 'integral';
  integralSpec: IntegralSpec;
  viewOptions: ViewOptions;
  solidModel: SolidModel;
  sliceData: SliceData | null;
  completedExerciseIds: string[];
  activeExerciseTitle: string | null;
  addEquation: (expr?: string) => void;
  updateEquation: (id: string, patch: Partial<EquationItem>) => void;
  removeEquation: (id: string) => void;
  toggleEquation: (id: string) => void;
  setFirstOctant: (v: boolean) => void;
  setBounds: (b: BoundingBox3D) => void;
  applyDomainScale: (radius: number) => void;
  setActiveSource: (src: 'equations' | 'integral') => void;
  setIntegralSpec: React.Dispatch<React.SetStateAction<IntegralSpec>>;
  updateViewOptions: (patch: Partial<ViewOptions>) => void;
  loadExerciseIntoStudio: (ex: SolidExercise) => void;
  loadExerciseIntoIntegral: (ex: SolidExercise) => void;
  viewCurrentIntegralIn3D: () => void;
  markExerciseCompleted: (id: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [equations, setEquations] = useState<EquationItem[]>(
    DEFAULT_EXERCISE.equations.map((eq, idx) => ({
      id: `init-${idx}`,
      expr: eq.expr,
      color: eq.color,
      enabled: true,
      label: eq.label,
    }))
  );
  // Debounced equations so rapid typing on mobile never stalls the 3D builder
  const [debouncedEquations, setDebouncedEquations] = useState<EquationItem[]>(equations);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedEquations(equations), 140);
    return () => clearTimeout(t);
  }, [equations]);

  const [firstOctant, setFirstOctant] = useState(DEFAULT_EXERCISE.firstOctant);
  const [bounds, setBounds] = useState<BoundingBox3D>(DEFAULT_EXERCISE.bounds);
  const [activeSource, setActiveSource] = useState<'equations' | 'integral'>('equations');
  const [integralSpec, setIntegralSpec] = useState<IntegralSpec>(DEFAULT_EXERCISE.solutionIntegral);
  const [activeExerciseTitle, setActiveExerciseTitle] = useState<string | null>(
    DEFAULT_EXERCISE.title
  );
  const [completedExerciseIds, setCompletedExerciseIds] = useState<string[]>([]);
  const [viewOptions, setViewOptions] = useState<ViewOptions>({
    showXY: true,
    showXZ: false,
    showYZ: false,
    activeProjectionCard: 'XY',
    showWireframe: true,
    showReferenceSurfaces: false,
    sliceEnabled: false,
    sliceAxis: 'Z',
    sliceValue: 1.5,
    clipAtSlice: false,
    quality: 'high',
  });

  useEffect(() => {
    loadCompletedExercises().then(setCompletedExerciseIds);
  }, []);

  const parsedEquations = useMemo(() => {
    return equations.map((item) => {
      try {
        const parsed = parseConstraint(item.expr, {
          id: item.id,
          color: item.color,
          enabled: item.enabled,
          label: item.label,
        });
        return { item, parsed, error: null };
      } catch (err) {
        const msg =
          err instanceof MathParseError
            ? err.message
            : 'Ecuación inválida. Revisa la sintaxis.';
        return { item, parsed: null, error: msg };
      }
    });
  }, [equations]);

  const validConstraints = useMemo(() => {
    const out: ParsedConstraint[] = [];
    for (const item of debouncedEquations) {
      try {
        out.push(
          parseConstraint(item.expr, {
            id: item.id,
            color: item.color,
            enabled: item.enabled,
            label: item.label,
          })
        );
      } catch {
        // Ignore invalid equation while user is still typing
      }
    }
    return out;
  }, [debouncedEquations]);

  const solidModel = useMemo<SolidModel>(() => {
    if (activeSource === 'integral') {
      try {
        const steps =
          viewOptions.quality === 'fast' ? 22 : viewOptions.quality === 'ultra' ? 36 : 28;
        return buildSolidFromIntegralSpec(integralSpec, { steps });
      } catch {
        return {
          solidMesh: EMPTY_MESH,
          wireframeEdges: new Float32Array(0),
          referenceMeshes: [],
          projections: {
            XY: makeEmptyProjection('XY', 'x', 'y'),
            XZ: makeEmptyProjection('XZ', 'x', 'z'),
            YZ: makeEmptyProjection('YZ', 'y', 'z'),
          },
          bounds,
          volumeEstimate: 0,
          isEmpty: true,
        };
      }
    }
    return buildSolidFromConstraints(validConstraints, {
      bounds,
      resolution: QUALITY_RESOLUTION[viewOptions.quality],
      firstOctant,
      includeReferenceSurfaces: viewOptions.showReferenceSurfaces,
    });
  }, [
    activeSource,
    integralSpec,
    validConstraints,
    bounds,
    firstOctant,
    viewOptions.showReferenceSurfaces,
    viewOptions.quality,
  ]);

  const sliceData = useMemo<SliceData | null>(() => {
    if (!viewOptions.sliceEnabled || activeSource !== 'equations') return null;
    return computeSlice(
      validConstraints,
      firstOctant,
      bounds,
      viewOptions.sliceAxis,
      viewOptions.sliceValue,
      44
    );
  }, [
    viewOptions.sliceEnabled,
    viewOptions.sliceAxis,
    viewOptions.sliceValue,
    activeSource,
    validConstraints,
    firstOctant,
    bounds,
  ]);

  const addEquation = useCallback((expr = 'z >= 0') => {
    setEquations((prev) => {
      const color = PALETTE[prev.length % PALETTE.length];
      return [
        ...prev,
        {
          id: `eq-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          expr,
          color,
          enabled: true,
        },
      ];
    });
    setActiveSource('equations');
    setActiveExerciseTitle(null);
  }, []);

  const updateEquation = useCallback((id: string, patch: Partial<EquationItem>) => {
    setEquations((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
    setActiveSource('equations');
  }, []);

  const removeEquation = useCallback((id: string) => {
    setEquations((prev) => prev.filter((e) => e.id !== id));
    setActiveSource('equations');
  }, []);

  const toggleEquation = useCallback((id: string) => {
    setEquations((prev) =>
      prev.map((e) => (e.id === id ? { ...e, enabled: !e.enabled } : e))
    );
    setActiveSource('equations');
  }, []);

  const applyDomainScale = useCallback(
    (radius: number) => {
      setBounds({
        minX: firstOctant ? 0 : -radius,
        maxX: radius,
        minY: firstOctant ? 0 : -radius,
        maxY: radius,
        minZ: 0,
        maxZ: Math.max(radius * 1.4, 3),
      });
    },
    [firstOctant]
  );

  const updateViewOptions = useCallback((patch: Partial<ViewOptions>) => {
    setViewOptions((prev) => ({ ...prev, ...patch }));
  }, []);

  const loadExerciseIntoStudio = useCallback((ex: SolidExercise) => {
    const loaded = ex.equations.map((eq, i) => ({
      id: `${ex.id}-${i}`,
      expr: eq.expr,
      color: eq.color,
      enabled: true,
      label: eq.label,
    }));
    setEquations(loaded);
    setDebouncedEquations(loaded);
    setFirstOctant(ex.firstOctant);
    setBounds(ex.bounds);
    setIntegralSpec(ex.solutionIntegral);
    setActiveSource('equations');
    setActiveExerciseTitle(ex.title);
    setViewOptions((prev) => ({
      ...prev,
      sliceValue: Number(((ex.bounds.minZ + ex.bounds.maxZ) * 0.5).toFixed(2)),
      sliceAxis: 'Z',
    }));
  }, []);

  const loadExerciseIntoIntegral = useCallback((ex: SolidExercise) => {
    setIntegralSpec(ex.solutionIntegral);
    setBounds(ex.bounds);
    setActiveExerciseTitle(ex.title);
  }, []);

  const viewCurrentIntegralIn3D = useCallback(() => {
    setActiveSource('integral');
  }, []);

  const markExerciseCompleted = useCallback((id: string) => {
    setCompletedExerciseIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      saveCompletedExercises(next);
      return next;
    });
  }, []);

  const value: WorkspaceContextValue = {
    equations,
    parsedEquations,
    firstOctant,
    bounds,
    activeSource,
    integralSpec,
    viewOptions,
    solidModel,
    sliceData,
    completedExerciseIds,
    activeExerciseTitle,
    addEquation,
    updateEquation,
    removeEquation,
    toggleEquation,
    setFirstOctant,
    setBounds,
    applyDomainScale,
    setActiveSource,
    setIntegralSpec,
    updateViewOptions,
    loadExerciseIntoStudio,
    loadExerciseIntoIntegral,
    viewCurrentIntegralIn3D,
    markExerciseCompleted,
  };

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace debe usarse dentro de WorkspaceProvider');
  }
  return ctx;
}
