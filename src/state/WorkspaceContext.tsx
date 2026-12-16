import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { IntegralSpec } from '../domains/IntegralCalculus';
import {
  LINE_INTEGRAL_PRESETS,
  LineIntegralPreset,
  LineIntegralSpec,
} from '../domains/LineIntegrals';
import {
  SURFACE_INTEGRAL_PRESETS,
  SurfaceIntegralPreset,
  SurfaceIntegralSpec,
} from '../domains/SurfaceIntegrals';
import {
  formatMathPretty,
  MathParseError,
  parseConstraints,
  ParsedConstraint,
  ParsedInputResult,
} from '../domains/MathParser';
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
import { getDevicePerformanceProfile } from '../theme/deviceTier';
import { loadCompletedExercises, saveCompletedExercises } from './progressStorage';

export type SideMode = '<=' | '>=' | '=';

export interface EquationItem {
  id: string;
  expr: string;
  color: string;
  enabled: boolean;
  label?: string;
  sideMode?: SideMode;
}

export interface ParsedEquationEntry {
  item: EquationItem;
  parsed: ParsedConstraint | null;
  constraints: ParsedConstraint[];
  result: ParsedInputResult | null;
  pretty: string;
  autoLabel: string | null;
  error: string | null;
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

interface Snapshot {
  equations: EquationItem[];
  firstOctant: boolean;
  bounds: BoundingBox3D;
}

interface WorkspaceActionsValue {
  setPracticeExerciseIndex: React.Dispatch<React.SetStateAction<number>>;
  openExerciseInPractice: (exerciseId: string) => void;
  addEquation: (expr?: string, sideMode?: SideMode) => string;
  commitNewEquation: (
    raw: string,
    sideMode?: SideMode
  ) => { ok: boolean; id?: string; error?: string };
  updateEquation: (id: string, patch: Partial<EquationItem>) => void;
  flushEquations: () => void;
  setEquationSide: (id: string, side: SideMode) => void;
  duplicateEquation: (id: string) => void;
  removeEquation: (id: string) => void;
  toggleEquation: (id: string) => void;
  clearEquations: () => void;
  undo: () => void;
  redo: () => void;
  setFirstOctant: (v: boolean) => void;
  setBounds: (b: BoundingBox3D) => void;
  applyDomainScale: (radius: number) => void;
  setActiveSource: (src: 'equations' | 'integral') => void;
  setIntegralSpec: React.Dispatch<React.SetStateAction<IntegralSpec>>;
  setLineIntegralSpec: React.Dispatch<React.SetStateAction<LineIntegralSpec>>;
  loadLinePreset: (preset: LineIntegralPreset) => void;
  setSurfaceIntegralSpec: React.Dispatch<React.SetStateAction<SurfaceIntegralSpec>>;
  loadSurfacePreset: (preset: SurfaceIntegralPreset) => void;
  updateViewOptions: (patch: Partial<ViewOptions>) => void;
  loadExerciseIntoStudio: (ex: SolidExercise) => void;
  loadExerciseIntoIntegral: (ex: SolidExercise) => void;
  viewCurrentIntegralIn3D: () => void;
  markExerciseCompleted: (id: string) => void;
}

interface StudioStateValue {
  equations: EquationItem[];
  parsedEquations: ParsedEquationEntry[];
  firstOctant: boolean;
  bounds: BoundingBox3D;
  activeSource: 'equations' | 'integral';
  activeIntegralSpec: IntegralSpec | null;
  viewOptions: ViewOptions;
  solidModel: SolidModel;
  isBuildingSolid: boolean;
  sliceData: SliceData | null;
  activeExerciseTitle: string | null;
  canUndo: boolean;
  canRedo: boolean;
}

interface IntegralsStateValue {
  integralSpec: IntegralSpec;
}

interface LineStateValue {
  lineIntegralSpec: LineIntegralSpec;
  activeLinePresetId: string | null;
}

interface SurfaceStateValue {
  surfaceIntegralSpec: SurfaceIntegralSpec;
  activeSurfacePresetId: string | null;
}

interface ProgressStateValue {
  completedExerciseIds: string[];
  practiceExerciseIndex: number;
}

interface WorkspaceContextValue
  extends WorkspaceActionsValue,
    Omit<StudioStateValue, 'activeIntegralSpec'>,
    IntegralsStateValue,
    LineStateValue,
    SurfaceStateValue,
    ProgressStateValue {}

const WorkspaceActionsContext = createContext<WorkspaceActionsValue | null>(null);
const StudioStateContext = createContext<StudioStateValue | null>(null);
const IntegralsStateContext = createContext<IntegralsStateValue | null>(null);
const LineStateContext = createContext<LineStateValue | null>(null);
const SurfaceStateContext = createContext<SurfaceStateValue | null>(null);
const ProgressStateContext = createContext<ProgressStateValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const perfProfile = useMemo(() => getDevicePerformanceProfile(), []);

  const initialEqs: EquationItem[] = DEFAULT_EXERCISE.equations.map((eq, idx) => ({
    id: `init-${idx}`,
    expr: eq.expr,
    color: eq.color,
    enabled: true,
    label: eq.label,
    sideMode: '<=',
  }));

  const [equations, setEquations] = useState<EquationItem[]>(initialEqs);
  const [debouncedEquations, setDebouncedEquations] = useState<EquationItem[]>(initialEqs);
  const [isEquationDebouncePending, setIsEquationDebouncePending] = useState(false);
  const [isMeshRebuilding, setIsMeshRebuilding] = useState(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [firstOctant, setFirstOctantState] = useState(DEFAULT_EXERCISE.firstOctant);
  const [bounds, setBoundsState] = useState<BoundingBox3D>(DEFAULT_EXERCISE.bounds);
  const [activeSource, setActiveSource] = useState<'equations' | 'integral'>('equations');
  const [integralSpec, setIntegralSpec] = useState<IntegralSpec>(DEFAULT_EXERCISE.solutionIntegral);
  const [lineIntegralSpec, setLineIntegralSpec] = useState<LineIntegralSpec>(
    LINE_INTEGRAL_PRESETS[0].spec
  );
  const [activeLinePresetId, setActiveLinePresetId] = useState<string | null>(
    LINE_INTEGRAL_PRESETS[0].id
  );
  const [surfaceIntegralSpec, setSurfaceIntegralSpec] = useState<SurfaceIntegralSpec>(
    SURFACE_INTEGRAL_PRESETS[0].spec
  );
  const [activeSurfacePresetId, setActiveSurfacePresetId] = useState<string | null>(
    SURFACE_INTEGRAL_PRESETS[0].id
  );
  const [activeExerciseTitle, setActiveExerciseTitle] = useState<string | null>(
    DEFAULT_EXERCISE.title
  );
  const [completedExerciseIds, setCompletedExerciseIds] = useState<string[]>([]);
  const [practiceExerciseIndex, setPracticeExerciseIndex] = useState(0);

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
    quality: perfProfile.defaultQuality,
  });

  // Bounded Undo/Redo history
  const historyRef = useRef<{ past: Snapshot[]; future: Snapshot[]; lastPush: number }>({
    past: [],
    future: [],
    lastPush: 0,
  });
  const [historyMeta, setHistoryMeta] = useState({ canUndo: false, canRedo: false });

  const stateRef = useRef({ equations, firstOctant, bounds });
  stateRef.current = { equations, firstOctant, bounds };

  const pushHistory = useCallback((coalesce = false) => {
    const now = Date.now();
    const h = historyRef.current;
    if (coalesce && h.past.length > 0 && now - h.lastPush < 650) {
      h.lastPush = now;
      h.future = [];
      return;
    }
    const snap: Snapshot = {
      equations: stateRef.current.equations.map((e) => ({ ...e })),
      firstOctant: stateRef.current.firstOctant,
      bounds: { ...stateRef.current.bounds },
    };
    h.past = [...h.past.slice(-24), snap];
    h.future = [];
    h.lastPush = now;
    setHistoryMeta({ canUndo: h.past.length > 0, canRedo: false });
  }, []);

  const commitImmediate = useCallback((nextEqs: EquationItem[]) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setIsEquationDebouncePending(false);
    setEquations(nextEqs);
    setDebouncedEquations(nextEqs);
  }, []);

  const flushEquations = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setIsEquationDebouncePending(false);
    setDebouncedEquations(stateRef.current.equations);
  }, []);

  useEffect(() => {
    loadCompletedExercises().then(setCompletedExerciseIds);
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, []);

  const parsedEquations = useMemo<ParsedEquationEntry[]>(() => {
    return equations.map((item) => {
      const pretty = formatMathPretty(item.expr);
      try {
        const result = parseConstraints(item.expr, {
          id: item.id,
          color: item.color,
          enabled: item.enabled,
          label: item.label,
          defaultSide: item.sideMode ?? '=',
        });
        return {
          item,
          parsed: result.constraints[0] ?? null,
          constraints: result.constraints,
          result,
          pretty: result.pretty,
          autoLabel: item.label ?? result.surfaceLabel,
          error: null,
        };
      } catch (err) {
        const msg =
          err instanceof MathParseError
            ? err.message
            : 'Ecuación inválida. Revisa la sintaxis.';
        return {
          item,
          parsed: null,
          constraints: [],
          result: null,
          pretty,
          autoLabel: item.label ?? null,
          error: msg,
        };
      }
    });
  }, [equations]);

  const validConstraints = useMemo(() => {
    const out: ParsedConstraint[] = [];
    for (const item of debouncedEquations) {
      try {
        const res = parseConstraints(item.expr, {
          id: item.id,
          color: item.color,
          enabled: item.enabled,
          label: item.label,
          defaultSide: item.sideMode ?? '=',
        });
        out.push(...res.constraints);
      } catch {
        // Ignore invalid equation while user is still typing
      }
    }
    return out;
  }, [debouncedEquations]);

  const effectiveIntegralSpec = activeSource === 'integral' ? integralSpec : null;

  const [solidModel, setSolidModel] = useState<SolidModel>(() =>
    buildSolidFromConstraints(validConstraints, {
      bounds: DEFAULT_EXERCISE.bounds,
      resolution: QUALITY_RESOLUTION[perfProfile.defaultQuality],
      firstOctant: DEFAULT_EXERCISE.firstOctant,
      includeReferenceSurfaces: false,
    })
  );

  const isFirstSolidEffectRef = useRef(true);

  useEffect(() => {
    if (isFirstSolidEffectRef.current) {
      isFirstSolidEffectRef.current = false;
      return;
    }

    let cancelled = false;
    setIsMeshRebuilding(true);

    const scheduleFrame =
      typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame
        : (cb: () => void) => setTimeout(cb, 0);
    const cancelFrame =
      typeof cancelAnimationFrame === 'function'
        ? cancelAnimationFrame
        : (id: number) => clearTimeout(id);

    let timerId: ReturnType<typeof setTimeout> | null = null;
    const frameId = scheduleFrame(() => {
      if (cancelled) return;
      timerId = setTimeout(() => {
        if (cancelled) return;
        let nextModel: SolidModel;
        if (effectiveIntegralSpec) {
          try {
            const steps =
              viewOptions.quality === 'fast' ? 22 : viewOptions.quality === 'ultra' ? 36 : 28;
            nextModel = buildSolidFromIntegralSpec(effectiveIntegralSpec, { steps });
          } catch {
            nextModel = {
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
        } else {
          nextModel = buildSolidFromConstraints(validConstraints, {
            bounds,
            resolution: QUALITY_RESOLUTION[viewOptions.quality],
            firstOctant,
            includeReferenceSurfaces: viewOptions.showReferenceSurfaces,
          });
        }
        if (!cancelled) {
          setSolidModel(nextModel);
          setIsMeshRebuilding(false);
        }
      }, 0);
    });

    return () => {
      cancelled = true;
      cancelFrame(frameId as number);
      if (timerId !== null) clearTimeout(timerId);
    };
  }, [
    effectiveIntegralSpec,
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
      perfProfile.sliceResolution
    );
  }, [
    viewOptions.sliceEnabled,
    viewOptions.sliceAxis,
    viewOptions.sliceValue,
    activeSource,
    validConstraints,
    firstOctant,
    bounds,
    perfProfile.sliceResolution,
  ]);

  const addEquation = useCallback(
    (expr = 'z = 4 - x^2 - y^2', sideMode: SideMode = '=') => {
      pushHistory(false);
      const id = `eq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const color = PALETTE[stateRef.current.equations.length % PALETTE.length];
      const next = [
        ...stateRef.current.equations,
        { id, expr, color, enabled: true, sideMode },
      ];
      commitImmediate(next);
      setActiveSource('equations');
      setActiveExerciseTitle(null);
      return id;
    },
    [commitImmediate, pushHistory]
  );

  const commitNewEquation = useCallback(
    (raw: string, sideMode: SideMode = '=') => {
      const trimmed = raw.trim();
      if (!trimmed) {
        return { ok: false, error: 'Escribe una ecuación o desigualdad.' };
      }
      try {
        const res = parseConstraints(trimmed, { defaultSide: sideMode });
        pushHistory(false);
        const id = `eq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const color = PALETTE[stateRef.current.equations.length % PALETTE.length];
        const next: EquationItem[] = [
          ...stateRef.current.equations,
          {
            id,
            expr: trimmed,
            color,
            enabled: true,
            label: res.surfaceLabel,
            sideMode:
              res.kind === 'inequality'
                ? (res.effectiveSide as SideMode)
                : sideMode,
          },
        ];
        commitImmediate(next);
        setActiveSource('equations');
        setActiveExerciseTitle(null);
        return { ok: true, id };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof MathParseError
              ? err.message
              : 'Revisa la sintaxis de tu ecuación.',
        };
      }
    },
    [commitImmediate, pushHistory]
  );

  const updateEquation = useCallback(
    (id: string, patch: Partial<EquationItem>) => {
      pushHistory(true);
      const next = stateRef.current.equations.map((e) =>
        e.id === id ? { ...e, ...patch, label: patch.expr !== undefined ? undefined : e.label } : e
      );
      setEquations(next);
      if (patch.expr !== undefined) {
        setIsEquationDebouncePending(true);
        if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = setTimeout(() => {
          debounceTimerRef.current = null;
          setDebouncedEquations(next);
          setIsEquationDebouncePending(false);
        }, perfProfile.equationDebounceMs);
      } else {
        setIsEquationDebouncePending(false);
        setDebouncedEquations(next);
      }
      setActiveSource('equations');
    },
    [pushHistory, perfProfile.equationDebounceMs]
  );

  const setEquationSide = useCallback(
    (id: string, side: SideMode) => {
      pushHistory(false);
      const next = stateRef.current.equations.map((e) => {
        if (e.id !== id) return e;
        try {
          const res = parseConstraints(e.expr, { defaultSide: side });
          if (res.kind === 'chained') return e;
          if (res.kind === 'inequality') {
            // Replace single relation operator cleanly
            const updatedExpr = e.expr.replace(/<=|>=|≤|≥|<|>/, side);
            return { ...e, expr: updatedExpr, sideMode: side };
          }
          return { ...e, sideMode: side };
        } catch {
          return { ...e, sideMode: side };
        }
      });
      commitImmediate(next);
      setActiveSource('equations');
    },
    [commitImmediate, pushHistory]
  );

  const duplicateEquation = useCallback(
    (id: string) => {
      const target = stateRef.current.equations.find((e) => e.id === id);
      if (!target) return;
      pushHistory(false);
      const color = PALETTE[stateRef.current.equations.length % PALETTE.length];
      const copy: EquationItem = {
        ...target,
        id: `eq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        color,
      };
      commitImmediate([...stateRef.current.equations, copy]);
    },
    [commitImmediate, pushHistory]
  );

  const removeEquation = useCallback(
    (id: string) => {
      pushHistory(false);
      const next = stateRef.current.equations.filter((e) => e.id !== id);
      commitImmediate(next);
      setActiveSource('equations');
    },
    [commitImmediate, pushHistory]
  );

  const toggleEquation = useCallback(
    (id: string) => {
      pushHistory(false);
      const next = stateRef.current.equations.map((e) =>
        e.id === id ? { ...e, enabled: !e.enabled } : e
      );
      commitImmediate(next);
      setActiveSource('equations');
    },
    [commitImmediate, pushHistory]
  );

  const clearEquations = useCallback(() => {
    if (stateRef.current.equations.length === 0) return;
    pushHistory(false);
    commitImmediate([]);
    setActiveExerciseTitle(null);
    setActiveSource('equations');
  }, [commitImmediate, pushHistory]);

  const undo = useCallback(() => {
    const h = historyRef.current;
    if (h.past.length === 0) return;
    const prev = h.past[h.past.length - 1];
    h.past = h.past.slice(0, -1);
    h.future = [
      {
        equations: stateRef.current.equations.map((e) => ({ ...e })),
        firstOctant: stateRef.current.firstOctant,
        bounds: { ...stateRef.current.bounds },
      },
      ...h.future.slice(0, 24),
    ];
    commitImmediate(prev.equations);
    setFirstOctantState(prev.firstOctant);
    setBoundsState(prev.bounds);
    setHistoryMeta({ canUndo: h.past.length > 0, canRedo: h.future.length > 0 });
  }, [commitImmediate]);

  const redo = useCallback(() => {
    const h = historyRef.current;
    if (h.future.length === 0) return;
    const next = h.future[0];
    h.future = h.future.slice(1);
    h.past = [
      ...h.past.slice(-24),
      {
        equations: stateRef.current.equations.map((e) => ({ ...e })),
        firstOctant: stateRef.current.firstOctant,
        bounds: { ...stateRef.current.bounds },
      },
    ];
    commitImmediate(next.equations);
    setFirstOctantState(next.firstOctant);
    setBoundsState(next.bounds);
    setHistoryMeta({ canUndo: h.past.length > 0, canRedo: h.future.length > 0 });
  }, [commitImmediate]);

  const setFirstOctant = useCallback(
    (v: boolean) => {
      pushHistory(false);
      setFirstOctantState(v);
    },
    [pushHistory]
  );

  const setBounds = useCallback(
    (b: BoundingBox3D) => {
      pushHistory(false);
      setBoundsState(b);
    },
    [pushHistory]
  );

  const applyDomainScale = useCallback(
    (radius: number) => {
      pushHistory(false);
      setBoundsState({
        minX: stateRef.current.firstOctant ? 0 : -radius,
        maxX: radius,
        minY: stateRef.current.firstOctant ? 0 : -radius,
        maxY: radius,
        minZ: 0,
        maxZ: Math.max(radius * 1.4, 3),
      });
    },
    [pushHistory]
  );

  const updateViewOptions = useCallback((patch: Partial<ViewOptions>) => {
    setViewOptions((prev) => ({ ...prev, ...patch }));
  }, []);

  const syncExerciseCommon = useCallback(
    (ex: SolidExercise) => {
      const loaded: EquationItem[] = ex.equations.map((eq, i) => ({
        id: `${ex.id}-${i}`,
        expr: eq.expr,
        color: eq.color,
        enabled: true,
        label: eq.label,
        sideMode: '<=',
      }));
      commitImmediate(loaded);
      setFirstOctantState(ex.firstOctant);
      setBoundsState(ex.bounds);
      setIntegralSpec(ex.solutionIntegral);
      setActiveExerciseTitle(ex.title);
      setViewOptions((prev) => ({
        ...prev,
        sliceValue: Number(((ex.bounds.minZ + ex.bounds.maxZ) * 0.5).toFixed(2)),
        sliceAxis: 'Z',
      }));
    },
    [commitImmediate]
  );

  const loadExerciseIntoStudio = useCallback(
    (ex: SolidExercise) => {
      pushHistory(false);
      syncExerciseCommon(ex);
      setActiveSource('equations');
    },
    [pushHistory, syncExerciseCommon]
  );

  const loadExerciseIntoIntegral = useCallback(
    (ex: SolidExercise) => {
      syncExerciseCommon(ex);
    },
    [syncExerciseCommon]
  );

  const openExerciseInPractice = useCallback((exerciseId: string) => {
    const idx = SOLID_EXERCISES_CATALOG.findIndex((e) => e.id === exerciseId);
    if (idx >= 0) {
      setPracticeExerciseIndex(idx);
    }
  }, []);

  const viewCurrentIntegralIn3D = useCallback(() => {
    setActiveSource('integral');
  }, []);

  const loadLinePreset = useCallback((preset: LineIntegralPreset) => {
    setLineIntegralSpec({
      mode: preset.spec.mode,
      curve: { ...preset.spec.curve },
      scalarIntegrand: preset.spec.scalarIntegrand,
      vectorField: { ...preset.spec.vectorField },
    });
    setActiveLinePresetId(preset.id);
  }, []);

  const loadSurfacePreset = useCallback((preset: SurfaceIntegralPreset) => {
    setSurfaceIntegralSpec({
      mode: preset.spec.mode,
      orientation: preset.spec.orientation,
      surface: { ...preset.spec.surface },
      scalarIntegrand: preset.spec.scalarIntegrand,
      vectorField: { ...preset.spec.vectorField },
    });
    setActiveSurfacePresetId(preset.id);
  }, []);

  const markExerciseCompleted = useCallback((id: string) => {
    setCompletedExerciseIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      saveCompletedExercises(next);
      return next;
    });
  }, []);

  const actionsValue = useMemo<WorkspaceActionsValue>(
    () => ({
      setPracticeExerciseIndex,
      openExerciseInPractice,
      addEquation,
      commitNewEquation,
      updateEquation,
      flushEquations,
      setEquationSide,
      duplicateEquation,
      removeEquation,
      toggleEquation,
      clearEquations,
      undo,
      redo,
      setFirstOctant,
      setBounds,
      applyDomainScale,
      setActiveSource,
      setIntegralSpec,
      setLineIntegralSpec,
      loadLinePreset,
      setSurfaceIntegralSpec,
      loadSurfacePreset,
      updateViewOptions,
      loadExerciseIntoStudio,
      loadExerciseIntoIntegral,
      viewCurrentIntegralIn3D,
      markExerciseCompleted,
    }),
    [
      openExerciseInPractice,
      addEquation,
      commitNewEquation,
      updateEquation,
      flushEquations,
      setEquationSide,
      duplicateEquation,
      removeEquation,
      toggleEquation,
      clearEquations,
      undo,
      redo,
      setFirstOctant,
      setBounds,
      applyDomainScale,
      loadLinePreset,
      loadSurfacePreset,
      updateViewOptions,
      loadExerciseIntoStudio,
      loadExerciseIntoIntegral,
      viewCurrentIntegralIn3D,
      markExerciseCompleted,
    ]
  );

  const isBuildingSolid = isEquationDebouncePending || isMeshRebuilding;

  const studioValue = useMemo<StudioStateValue>(
    () => ({
      equations,
      parsedEquations,
      firstOctant,
      bounds,
      activeSource,
      activeIntegralSpec: effectiveIntegralSpec,
      viewOptions,
      solidModel,
      isBuildingSolid,
      sliceData,
      activeExerciseTitle,
      canUndo: historyMeta.canUndo,
      canRedo: historyMeta.canRedo,
    }),
    [
      equations,
      parsedEquations,
      firstOctant,
      bounds,
      activeSource,
      effectiveIntegralSpec,
      viewOptions,
      solidModel,
      isBuildingSolid,
      sliceData,
      activeExerciseTitle,
      historyMeta.canUndo,
      historyMeta.canRedo,
    ]
  );

  const integralsValue = useMemo<IntegralsStateValue>(
    () => ({ integralSpec }),
    [integralSpec]
  );

  const lineValue = useMemo<LineStateValue>(
    () => ({ lineIntegralSpec, activeLinePresetId }),
    [lineIntegralSpec, activeLinePresetId]
  );

  const surfaceValue = useMemo<SurfaceStateValue>(
    () => ({ surfaceIntegralSpec, activeSurfacePresetId }),
    [surfaceIntegralSpec, activeSurfacePresetId]
  );

  const progressValue = useMemo<ProgressStateValue>(
    () => ({ completedExerciseIds, practiceExerciseIndex }),
    [completedExerciseIds, practiceExerciseIndex]
  );

  return (
    <WorkspaceActionsContext.Provider value={actionsValue}>
      <StudioStateContext.Provider value={studioValue}>
        <IntegralsStateContext.Provider value={integralsValue}>
          <LineStateContext.Provider value={lineValue}>
            <SurfaceStateContext.Provider value={surfaceValue}>
              <ProgressStateContext.Provider value={progressValue}>
                {children}
              </ProgressStateContext.Provider>
            </SurfaceStateContext.Provider>
          </LineStateContext.Provider>
        </IntegralsStateContext.Provider>
      </StudioStateContext.Provider>
    </WorkspaceActionsContext.Provider>
  );
}

export function useWorkspaceActions(): WorkspaceActionsValue {
  const ctx = useContext(WorkspaceActionsContext);
  if (!ctx) {
    throw new Error('useWorkspaceActions debe usarse dentro de WorkspaceProvider');
  }
  return ctx;
}

export function useStudioWorkspace() {
  const studio = useContext(StudioStateContext);
  const actions = useWorkspaceActions();
  if (!studio) {
    throw new Error('useStudioWorkspace debe usarse dentro de WorkspaceProvider');
  }
  return useMemo(() => ({ ...studio, ...actions }), [studio, actions]);
}

export function useIntegralsWorkspace() {
  const integrals = useContext(IntegralsStateContext);
  const actions = useWorkspaceActions();
  if (!integrals) {
    throw new Error('useIntegralsWorkspace debe usarse dentro de WorkspaceProvider');
  }
  return useMemo(() => ({ ...integrals, ...actions }), [integrals, actions]);
}

export function useLineWorkspace() {
  const line = useContext(LineStateContext);
  const actions = useWorkspaceActions();
  if (!line) {
    throw new Error('useLineWorkspace debe usarse dentro de WorkspaceProvider');
  }
  return useMemo(() => ({ ...line, ...actions }), [line, actions]);
}

export function useSurfaceWorkspace() {
  const surface = useContext(SurfaceStateContext);
  const actions = useWorkspaceActions();
  if (!surface) {
    throw new Error('useSurfaceWorkspace debe usarse dentro de WorkspaceProvider');
  }
  return useMemo(() => ({ ...surface, ...actions }), [surface, actions]);
}

export function useLibraryWorkspace() {
  const progress = useContext(ProgressStateContext);
  const actions = useWorkspaceActions();
  if (!progress) {
    throw new Error('useLibraryWorkspace debe usarse dentro de WorkspaceProvider');
  }
  return useMemo(() => ({ ...progress, ...actions }), [progress, actions]);
}

export function usePracticeWorkspace() {
  const progress = useContext(ProgressStateContext);
  const actions = useWorkspaceActions();
  if (!progress) {
    throw new Error('usePracticeWorkspace debe usarse dentro de WorkspaceProvider');
  }
  return useMemo(() => ({ ...progress, ...actions }), [progress, actions]);
}

export function useWorkspace(): WorkspaceContextValue {
  const actions = useWorkspaceActions();
  const studio = useContext(StudioStateContext);
  const integrals = useContext(IntegralsStateContext);
  const line = useContext(LineStateContext);
  const surface = useContext(SurfaceStateContext);
  const progress = useContext(ProgressStateContext);
  if (!studio || !integrals || !line || !surface || !progress) {
    throw new Error('useWorkspace debe usarse dentro de WorkspaceProvider');
  }
  return useMemo(
    () => ({
      ...studio,
      ...integrals,
      ...line,
      ...surface,
      ...progress,
      ...actions,
    }),
    [studio, integrals, line, surface, progress, actions]
  );
}
