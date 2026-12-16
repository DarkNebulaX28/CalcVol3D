import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import {
  BoundingBox3D,
  EMPTY_MESH,
  Projection2DData,
  SliceAxis,
  SliceData,
  TriangleMesh,
} from '../domains/SolidGeometry';
import { projectToScreen, Vec3, WebGLSolidRenderer } from '../rendering';
import { DURATION, EASE_IN_OUT, EASE_OUT } from '../theme/motion';
import { getDevicePerformanceProfile } from '../theme/deviceTier';
import { COLORS, ICON_SIZE, MATH_FONT, RADII } from '../theme/tokens';
import type { SolidViewport3DProps } from './SolidViewport3D';
import { TactilePressable } from './TactilePressable';

interface AxisScreenPos {
  x: number;
  y: number;
  visible: boolean;
}

type CameraPreset = 'iso' | 'xy' | 'xz' | 'yz' | 'custom';

function lift2DContourTo3D(
  proj: Projection2DData,
  boundsMinX: number,
  boundsMinY: number,
  boundsMinZ: number
): Float32Array {
  const segs = proj.contourSegments2D;
  if (!segs || segs.length === 0) return new Float32Array(0);
  const count = segs.length / 2;
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = segs[i * 2];
    const v = segs[i * 2 + 1];
    if (proj.plane === 'XY') {
      out[i * 3] = u;
      out[i * 3 + 1] = v;
      out[i * 3 + 2] = boundsMinZ + 0.018;
    } else if (proj.plane === 'XZ') {
      out[i * 3] = u;
      out[i * 3 + 1] = boundsMinY + 0.018;
      out[i * 3 + 2] = v;
    } else {
      out[i * 3] = boundsMinX + 0.018;
      out[i * 3 + 1] = u;
      out[i * 3 + 2] = v;
    }
  }
  return out;
}

function clampLabel(pos: AxisScreenPos, width: number, height: number): AxisScreenPos {
  if (!pos.visible) return pos;
  const pad = 18;
  return {
    x: Math.max(pad, Math.min(width - pad, pos.x)),
    y: Math.max(pad, Math.min(height - 52, pos.y)),
    visible: true,
  };
}

const DEFAULT_VIEWPORT_BOUNDS: BoundingBox3D = {
  minX: -2,
  maxX: 2,
  minY: -2,
  maxY: 2,
  minZ: 0,
  maxZ: 3,
};

function SolidViewport3DBase({
  solidModel = null,
  lineOverlay = null,
  keyMarkers = [],
  defaultShowNumbers = true,
  showXY = false,
  showXZ = false,
  showYZ = false,
  showWireframe = true,
  sliceData = null,
  clipAtSlice = false,
  height = 270,
  fillContainer = false,
  subtitle,
  isUpdating = false,
  isExpanded = false,
  onToggleExpand,
  onInteractChange,
}: SolidViewport3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<WebGLSolidRenderer | null>(null);
  const rafRef = useRef<number | null>(null);
  const [glError, setGlError] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<CameraPreset>('iso');
  const activePresetRef = useRef<CameraPreset>('iso');
  const [interactionMode, setInteractionMode] = useState<'orbit' | 'pan'>('orbit');
  const [showNumbers, setShowNumbers] = useState(defaultShowNumbers);
  const sizeRef = useRef({ width: 320, height });

  const reducedMotion = useReducedMotion();
  const hintOpacity = useSharedValue(1);
  const hintDismissedRef = useRef(false);
  const pulseOpacity = useSharedValue(1);

  useEffect(() => {
    if (isUpdating && !reducedMotion) {
      pulseOpacity.set(
        withRepeat(
          withSequence(
            withTiming(0.35, { duration: 450, easing: EASE_IN_OUT }),
            withTiming(1, { duration: 450, easing: EASE_IN_OUT })
          ),
          -1,
          false
        )
      );
    } else {
      cancelAnimation(pulseOpacity);
      pulseOpacity.set(1);
    }
  }, [isUpdating, reducedMotion, pulseOpacity]);

  const dismissHint = useCallback(() => {
    if (hintDismissedRef.current) return;
    hintDismissedRef.current = true;
    hintOpacity.set(
      reducedMotion
        ? 0
        : withTiming(0, {
            duration: DURATION.enter,
            easing: EASE_OUT,
          })
    );
  }, [hintOpacity, reducedMotion]);

  const hintAnimatedStyle = useAnimatedStyle(() => ({
    opacity: hintOpacity.get(),
  }));

  const pulseAnimatedStyle = useAnimatedStyle(() => ({
    opacity: pulseOpacity.get(),
  }));

  const cameraRef = useRef({
    azimuth: 0.72,
    elevation: 0.52,
    distance: 8.5,
    panOffset: [0, 0, 0] as Vec3,
  });

  const effectiveBounds = useMemo<BoundingBox3D>(() => {
    if (solidModel && !solidModel.isEmpty) return solidModel.bounds;
    if (lineOverlay && !lineOverlay.isEmpty) return lineOverlay.bounds;
    return solidModel?.bounds ?? lineOverlay?.bounds ?? DEFAULT_VIEWPORT_BOUNDS;
  }, [solidModel, lineOverlay]);

  const baseTarget: Vec3 = useMemo(() => {
    const b = effectiveBounds;
    return [
      (b.minX + b.maxX) * 0.5,
      (b.minY + b.maxY) * 0.5,
      (b.minZ + b.maxZ) * 0.5,
    ];
  }, [effectiveBounds]);

  const [axisLabels, setAxisLabels] = useState<{
    x: AxisScreenPos;
    y: AxisScreenPos;
    z: AxisScreenPos;
  }>({
    x: { x: -100, y: -100, visible: false },
    y: { x: -100, y: -100, visible: false },
    z: { x: -100, y: -100, visible: false },
  });
  const lastLabelsRef = useRef(axisLabels);
  const [projectedOverlay, setProjectedOverlay] = useState<{
    ticks: Array<{ label: string; x: number; y: number; axis: 'x' | 'y' | 'z' }>;
    pins: Array<{ id: string; label: string; x: number; y: number; color: string }>;
  }>({ ticks: [], pins: [] });
  const lastOverlaySigRef = useRef('');

  const renderPropsRef = useRef({
    baseTarget,
    showWireframe,
    showNumbers,
    keyMarkers,
    clipAtSlice,
    sliceData,
    bounds: effectiveBounds,
  });
  renderPropsRef.current = {
    baseTarget,
    showWireframe,
    showNumbers,
    keyMarkers,
    clipAtSlice,
    sliceData,
    bounds: effectiveBounds,
  };

  const getClipPlane = useCallback((): {
    enabled: boolean;
    plane: [number, number, number, number];
  } => {
    const { clipAtSlice: clip, sliceData: slice } = renderPropsRef.current;
    if (!clip || !slice) {
      return { enabled: false, plane: [0, 0, 1, 0] };
    }
    const axis: SliceAxis = slice.axis;
    if (axis === 'Z') return { enabled: true, plane: [0, 0, 1, slice.value] };
    if (axis === 'Y') return { enabled: true, plane: [0, 1, 0, slice.value] };
    return { enabled: true, plane: [1, 0, 0, slice.value] };
  }, []);

  const drawFrameNow = useCallback(() => {
    const renderer = rendererRef.current;
    const canvas = canvasRef.current;
    if (!renderer || !canvas) return;
    const { width, height: h } = sizeRef.current;
    const dpr = Math.min(window.devicePixelRatio || 1, getDevicePerformanceProfile().maxDpr);
    const pw = Math.max(1, Math.round(width * dpr));
    const ph = Math.max(1, Math.round(h * dpr));
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }

    const { baseTarget: bt, showWireframe: wf, bounds: b } = renderPropsRef.current;
    const { enabled, plane } = getClipPlane();
    const pan = cameraRef.current.panOffset;
    const effectiveTarget: Vec3 = [bt[0] + pan[0], bt[1] + pan[1], bt[2] + pan[2]];

    const mvp = renderer.render(
      {
        cameraAzimuth: cameraRef.current.azimuth,
        cameraElevation: cameraRef.current.elevation,
        cameraDistance: cameraRef.current.distance,
        target: effectiveTarget,
        showWireframe: wf,
        clipEnabled: enabled,
        clipPlane: plane,
      },
      width,
      h
    );

    const xTip: Vec3 = [Math.max(2.5, b.maxX + 0.7), 0, 0];
    const yTip: Vec3 = [0, Math.max(2.5, b.maxY + 0.7), 0];
    const zTip: Vec3 = [0, 0, Math.max(2.5, b.maxZ + 0.7)];

    const nextX = clampLabel(projectToScreen(xTip, mvp, width, h), width, h);
    const nextY = clampLabel(projectToScreen(yTip, mvp, width, h), width, h);
    const nextZ = clampLabel(projectToScreen(zTip, mvp, width, h), width, h);
    const prev = lastLabelsRef.current;

    const moved =
      Math.abs(nextX.x - prev.x.x) > 2.5 ||
      Math.abs(nextX.y - prev.x.y) > 2.5 ||
      Math.abs(nextY.x - prev.y.x) > 2.5 ||
      Math.abs(nextY.y - prev.y.y) > 2.5 ||
      Math.abs(nextZ.x - prev.z.x) > 2.5 ||
      Math.abs(nextZ.y - prev.z.y) > 2.5 ||
      nextX.visible !== prev.x.visible ||
      nextY.visible !== prev.y.visible ||
      nextZ.visible !== prev.z.visible;

    if (moved) {
      const next = { x: nextX, y: nextY, z: nextZ };
      lastLabelsRef.current = next;
      setAxisLabels(next);
    }

    const { showNumbers: showNum, keyMarkers: markers } = renderPropsRef.current;
    if (!showNum) {
      if (lastOverlaySigRef.current !== 'off') {
        lastOverlaySigRef.current = 'off';
        setProjectedOverlay({ ticks: [], pins: [] });
      }
      return;
    }

    const maxSpan = Math.max(b.maxX - b.minX, b.maxY - b.minY, b.maxZ - b.minZ);
    const tStep = maxSpan > 9 ? 2 : 1;
    const tLen = Math.max(0.08, maxSpan * 0.022);
    const xLen = Math.max(2.5, b.maxX + 0.8);
    const yLen = Math.max(2.5, b.maxY + 0.8);
    const zLen = Math.max(2.5, b.maxZ + 0.8);
    const xMin = Math.min(0, b.minX - 0.3);
    const yMin = Math.min(0, b.minY - 0.3);
    const zMin = Math.min(0, b.minZ - 0.3);

    const ticks: Array<{ label: string; x: number; y: number; axis: 'x' | 'y' | 'z' }> = [];
    const tryPushTick = (label: string, pt: Vec3, axis: 'x' | 'y' | 'z') => {
      if (ticks.length >= 24) return;
      const p = projectToScreen(pt, mvp, width, h);
      if (!p.visible) return;
      if (p.x < 16 || p.x > width - 16 || p.y < 16 || p.y > h - 50) return;
      if (ticks.some((t) => Math.abs(t.x - p.x) < 24 && Math.abs(t.y - p.y) < 16)) return;
      ticks.push({ label, x: p.x, y: p.y, axis });
    };

    for (let x = Math.ceil(xMin / tStep) * tStep; x <= Math.floor(xLen); x += tStep) {
      if (x !== 0) tryPushTick(String(x), [x, -tLen * 1.8, 0], 'x');
    }
    for (let y = Math.ceil(yMin / tStep) * tStep; y <= Math.floor(yLen); y += tStep) {
      if (y !== 0) tryPushTick(String(y), [-tLen * 1.8, y, 0], 'y');
    }
    for (let z = Math.ceil(zMin / tStep) * tStep; z <= Math.floor(zLen); z += tStep) {
      if (z !== 0) tryPushTick(String(z), [0, -tLen * 1.8, z], 'z');
    }

    const pins: Array<{ id: string; label: string; x: number; y: number; color: string }> = [];
    for (const m of markers) {
      const p = projectToScreen(m.pos, mvp, width, h);
      if (!p.visible) continue;
      if (p.x < 12 || p.x > width - 50 || p.y < 12 || p.y > h - 52) continue;
      pins.push({ id: m.id, label: m.label, x: p.x, y: p.y, color: m.color });
    }

    const sig =
      ticks.map((t) => `${t.axis}${t.label}:${Math.round(t.x)},${Math.round(t.y)}`).join('|') +
      '::' +
      pins.map((p) => `${p.id}:${p.label}:${Math.round(p.x)},${Math.round(p.y)}`).join('|');
    if (sig !== lastOverlaySigRef.current) {
      lastOverlaySigRef.current = sig;
      setProjectedOverlay({ ticks, pins });
    }
  }, [getClipPlane]);

  const scheduleRender = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      drawFrameNow();
    });
  }, [drawFrameNow]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const gl = canvas.getContext('webgl', {
        antialias: true,
        alpha: false,
        depth: true,
        powerPreference: 'high-performance',
      });
      if (!gl) {
        setGlError('WebGL no está disponible en este navegador.');
        return;
      }
      rendererRef.current = new WebGLSolidRenderer(gl);
    } catch (err) {
      setGlError(err instanceof Error ? err.message : 'Error WebGL.');
    }
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rendererRef.current?.dispose();
      rendererRef.current = null;
    };
  }, []);

  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    if (solidModel) {
      renderer.setSolidMesh(solidModel.solidMesh);
      renderer.setCreaseLines(solidModel.creaseEdges ?? null);
      renderer.setBoundsAndGuides(effectiveBounds, solidModel.wireframeEdges);
      renderer.setReferenceMeshes(solidModel.referenceMeshes);
    } else {
      renderer.setSolidMesh(EMPTY_MESH);
      renderer.setCreaseLines(null);
      renderer.setBoundsAndGuides(effectiveBounds, new Float32Array(0));
      renderer.setReferenceMeshes([]);
    }
    scheduleRender();
  }, [solidModel, effectiveBounds, scheduleRender]);

  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    renderer.setLineOverlay(lineOverlay ?? null);
    scheduleRender();
  }, [lineOverlay, scheduleRender]);

  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    if (!solidModel) {
      renderer.setProjectionMeshes([], []);
      scheduleRender();
      return;
    }
    const projMeshes: TriangleMesh[] = [];
    const outlines: Array<{ lines: Float32Array; color: [number, number, number] }> = [];
    const b = effectiveBounds;

    if (showXY) {
      projMeshes.push(solidModel.projections.XY.mesh3D);
      outlines.push({
        lines: lift2DContourTo3D(solidModel.projections.XY, b.minX, b.minY, b.minZ),
        color: [0.35, 0.85, 1.0],
      });
    }
    if (showXZ) {
      projMeshes.push(solidModel.projections.XZ.mesh3D);
      outlines.push({
        lines: lift2DContourTo3D(solidModel.projections.XZ, b.minX, b.minY, b.minZ),
        color: [0.3, 0.92, 0.68],
      });
    }
    if (showYZ) {
      projMeshes.push(solidModel.projections.YZ.mesh3D);
      outlines.push({
        lines: lift2DContourTo3D(solidModel.projections.YZ, b.minX, b.minY, b.minZ),
        color: [1.0, 0.82, 0.25],
      });
    }
    renderer.setProjectionMeshes(projMeshes, outlines);
    scheduleRender();
  }, [solidModel, effectiveBounds, showXY, showXZ, showYZ, scheduleRender]);

  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    renderer.setSlice(
      sliceData ? sliceData.mesh3D : null,
      sliceData ? sliceData.contourLines3D : null
    );
    scheduleRender();
  }, [sliceData, scheduleRender]);

  useEffect(() => {
    scheduleRender();
  }, [showWireframe, showNumbers, keyMarkers, clipAtSlice, height, scheduleRender]);

  const dragRef = useRef({
    active: false,
    isPan: false,
    sx: 0,
    sy: 0,
    az: 0,
    el: 0,
    sPan: [0, 0, 0] as Vec3,
  });

  const setPresetView = (preset: CameraPreset, az: number, el: number, d = 8.5, resetPan = false) => {
    activePresetRef.current = preset;
    setActivePreset(preset);
    cameraRef.current = {
      azimuth: az,
      elevation: el,
      distance: d,
      panOffset: resetPan ? [0, 0, 0] : cameraRef.current.panOffset,
    };
    scheduleRender();
  };

  const adjustZoom = (delta: number) => {
    cameraRef.current.distance = Math.max(
      1.8,
      Math.min(35, cameraRef.current.distance + delta)
    );
    scheduleRender();
  };

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height: h } = e.nativeEvent.layout;
    if (width > 0 && h > 0) {
      sizeRef.current = { width, height: h };
      scheduleRender();
    }
  };

  const badgeLabel =
    subtitle ??
    (solidModel && solidModel.volumeEstimate > 0
      ? `Vol ≈ ${solidModel.volumeEstimate.toFixed(2)} u³`
      : 'Vista 3D');

  const showEmptySolid = Boolean(solidModel?.isEmpty && (!lineOverlay || lineOverlay.isEmpty));
  const showEmptyLine = Boolean(!solidModel && lineOverlay?.isEmpty);

  return (
    <View style={[styles.wrapper, fillContainer ? styles.wrapperFill : { height }]} onLayout={handleLayout}>
      {glError ? (
        <View style={styles.fallback}>
          <Text style={styles.fallbackText}>{glError}</Text>
        </View>
      ) : (
        <View style={styles.glContainer}>
          <canvas
            ref={canvasRef}
            style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              dismissHint();
              onInteractChange?.(true);
              const isPan = interactionMode === 'pan' || e.shiftKey || e.button === 2;
              dragRef.current = {
                active: true,
                isPan,
                sx: e.clientX,
                sy: e.clientY,
                az: cameraRef.current.azimuth,
                el: cameraRef.current.elevation,
                sPan: [...cameraRef.current.panOffset] as Vec3,
              };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.active) return;
              const dx = e.clientX - dragRef.current.sx;
              const dy = e.clientY - dragRef.current.sy;
              if (dragRef.current.isPan) {
                const scale = cameraRef.current.distance * 0.0022;
                const az = cameraRef.current.azimuth;
                const el = cameraRef.current.elevation;
                const rx = -Math.sin(az);
                const ry = Math.cos(az);
                const se = Math.sin(el);
                const ce = Math.cos(el);
                const ux = -se * Math.cos(az);
                const uy = -se * Math.sin(az);
                const uz = ce;
                cameraRef.current.panOffset = [
                  dragRef.current.sPan[0] - dx * scale * rx + dy * scale * ux,
                  dragRef.current.sPan[1] - dx * scale * ry + dy * scale * uy,
                  dragRef.current.sPan[2] + dy * scale * uz,
                ];
              } else {
                cameraRef.current.azimuth = dragRef.current.az - dx * 0.011;
                cameraRef.current.elevation = Math.max(
                  -1.45,
                  Math.min(1.45, dragRef.current.el + dy * 0.01)
                );
                if (activePresetRef.current !== 'custom') {
                  activePresetRef.current = 'custom';
                  setActivePreset('custom');
                }
              }
              scheduleRender();
            }}
            onPointerUp={() => {
              dragRef.current.active = false;
              onInteractChange?.(false);
            }}
            onPointerLeave={() => {
              dragRef.current.active = false;
              onInteractChange?.(false);
            }}
            onWheel={(e) => {
              adjustZoom(e.deltaY * 0.005);
            }}
          />
          {axisLabels.x.visible && (
            <View
              pointerEvents="none"
              style={[styles.axisPill, { left: axisLabels.x.x - 10, top: axisLabels.x.y - 10 }]}
            >
              <Text style={[styles.axisText, styles.axisX]}>X</Text>
            </View>
          )}
          {axisLabels.y.visible && (
            <View
              pointerEvents="none"
              style={[styles.axisPill, { left: axisLabels.y.x - 10, top: axisLabels.y.y - 10 }]}
            >
              <Text style={[styles.axisText, styles.axisY]}>Y</Text>
            </View>
          )}
          {axisLabels.z.visible && (
            <View
              pointerEvents="none"
              style={[styles.axisPill, { left: axisLabels.z.x - 10, top: axisLabels.z.y - 10 }]}
            >
              <Text style={[styles.axisText, styles.axisZ]}>Z</Text>
            </View>
          )}
          {showNumbers &&
            projectedOverlay.ticks.map((t) => (
              <View
                key={`${t.axis}-${t.label}`}
                pointerEvents="none"
                style={[styles.tickPill, { left: t.x - 8, top: t.y - 7 }]}
              >
                <Text
                  style={[
                    styles.tickText,
                    t.axis === 'x'
                      ? styles.tickX
                      : t.axis === 'y'
                        ? styles.tickY
                        : styles.tickZ,
                  ]}
                >
                  {t.label}
                </Text>
              </View>
            ))}
          {showNumbers &&
            projectedOverlay.pins.map((pin) => (
              <View
                key={pin.id}
                pointerEvents="none"
                style={[
                  styles.pinPill,
                  { left: pin.x + 6, top: pin.y - 11, borderColor: pin.color },
                ]}
              >
                <View style={[styles.pinDot, { backgroundColor: pin.color }]} />
                <Text style={styles.pinText}>{pin.label}</Text>
              </View>
            ))}
        </View>
      )}

      <View style={styles.topLeftBadge} pointerEvents="none">
        {isUpdating && <Animated.View style={[styles.updatingDot, pulseAnimatedStyle]} />}
        <Text style={styles.badgeTitle}>
          {isUpdating ? 'Actualizando 3D...' : badgeLabel}
        </Text>
      </View>

      <View style={styles.topRightRow}>
        <TactilePressable
          style={[
            styles.glassIconBtn,
            showNumbers && styles.glassIconBtnActive,
          ]}
          hitSlop={6}
          scaleTo={0.93}
          onPress={() => setShowNumbers((v) => !v)}
          accessibilityLabel={showNumbers ? 'Ocultar números 3D' : 'Mostrar números 3D'}
        >
          <Text style={[styles.numBtnText, showNumbers && styles.numBtnTextActive]}>123</Text>
        </TactilePressable>
        <TactilePressable
          style={[
            styles.glassIconBtn,
            interactionMode === 'pan' && styles.glassIconBtnActive,
          ]}
          hitSlop={6}
          scaleTo={0.93}
          onPress={() => setInteractionMode((m) => (m === 'orbit' ? 'pan' : 'orbit'))}
          accessibilityLabel={
            interactionMode === 'pan' ? 'Cambiar a rotar' : 'Mover libremente por el plano'
          }
        >
          <Ionicons
            name="hand-left-outline"
            size={ICON_SIZE.md}
            color={interactionMode === 'pan' ? '#FFFFFF' : COLORS.text}
          />
        </TactilePressable>
        <TactilePressable
          style={styles.glassIconBtn}
          hitSlop={6}
          scaleTo={0.93}
          onPress={() => setPresetView('iso', 0.72, 0.52, 8.5, true)}
          accessibilityLabel="Centrar cámara"
        >
          <Ionicons name="refresh-outline" size={ICON_SIZE.md} color={COLORS.text} />
        </TactilePressable>
        {onToggleExpand && (
          <TactilePressable
            style={styles.glassIconBtn}
            hitSlop={6}
            scaleTo={0.93}
            onPress={onToggleExpand}
            accessibilityLabel={isExpanded ? 'Compactar visor' : 'Ampliar visor'}
          >
            <Ionicons
              name={isExpanded ? 'contract-outline' : 'expand-outline'}
              size={ICON_SIZE.md}
              color={COLORS.text}
            />
          </TactilePressable>
        )}
      </View>

      {(showEmptySolid || showEmptyLine) && (
        <View style={styles.emptyBanner} pointerEvents="none">
          <Ionicons name="alert-circle-outline" size={16} color="#FFFFFF" />
          <Text style={styles.emptyText}>
            {showEmptyLine
              ? 'Curva vacía o inválida. Revisa la parametrización r(t).'
              : 'Región vacía en la caja actual. Revisa los signos (≤ / ≥) o la escala.'}
          </Text>
        </View>
      )}

      <Animated.View
        pointerEvents="none"
        style={[styles.hintToast, hintAnimatedStyle]}
      >
        <Text style={styles.hintText}>Arrastra: rotar · Shift/der: mover · Rueda: zoom</Text>
      </Animated.View>

      <View style={styles.bottomDock}>
        {(
          [
            { key: 'iso', label: 'Iso', az: 0.72, el: 0.52, d: 8.5 },
            { key: 'xy', label: 'XY', az: -Math.PI / 2, el: 1.44, d: 9 },
            { key: 'xz', label: 'XZ', az: -Math.PI / 2, el: 0.05, d: 9 },
            { key: 'yz', label: 'YZ', az: 0, el: 0.05, d: 9 },
          ] as Array<{ key: CameraPreset; label: string; az: number; el: number; d: number }>
        ).map((v) => (
          <TactilePressable
            key={v.key}
            style={[styles.dockBtn, activePreset === v.key && styles.dockBtnActive]}
            hitSlop={6}
            scaleTo={0.94}
            onPress={() => setPresetView(v.key, v.az, v.el, v.d)}
          >
            <Text
              style={[
                styles.dockText,
                activePreset === v.key && styles.dockTextActive,
              ]}
            >
              {v.label}
            </Text>
          </TactilePressable>
        ))}
        <View style={styles.dockDivider} />
        <TactilePressable
          style={styles.dockZoomBtn}
          hitSlop={6}
          scaleTo={0.92}
          onPress={() => adjustZoom(1.2)}
          accessibilityLabel="Alejar"
        >
          <Ionicons name="remove" size={ICON_SIZE.sm} color={COLORS.textSecondary} />
        </TactilePressable>
        <TactilePressable
          style={styles.dockZoomBtn}
          hitSlop={6}
          scaleTo={0.92}
          onPress={() => adjustZoom(-1.2)}
          accessibilityLabel="Acercar"
        >
          <Ionicons name="add" size={ICON_SIZE.sm} color={COLORS.textSecondary} />
        </TactilePressable>
      </View>
    </View>
  );
}

export const SolidViewport3D = React.memo(SolidViewport3DBase);

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    borderRadius: RADII.lg,
    overflow: 'hidden',
    backgroundColor: COLORS.surfaceInset,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  wrapperFill: {
    flex: 1,
    minHeight: 220,
  },
  glContainer: {
    flex: 1,
  },
  fallback: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  fallbackText: {
    color: COLORS.dangerText,
    textAlign: 'center',
  },
  axisPill: {
    position: 'absolute',
    backgroundColor: 'rgba(8, 13, 26, 0.7)',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  axisText: {
    fontSize: 12,
    fontWeight: '800',
  },
  axisX: { color: '#F87171' },
  axisY: { color: '#34D399' },
  axisZ: { color: '#38BDF8' },
  tickPill: {
    position: 'absolute',
    backgroundColor: 'rgba(8, 13, 26, 0.72)',
    borderRadius: 4,
    paddingHorizontal: 3,
  },
  tickText: {
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  tickX: { color: '#FCA5A5' },
  tickY: { color: '#6EE7B7' },
  tickZ: { color: '#7DD3FC' },
  pinPill: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  pinDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  pinText: {
    color: '#F8FAFC',
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  topLeftBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.glassStrong,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  updatingDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
  },
  badgeTitle: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
    fontFamily: MATH_FONT,
    fontVariant: ['tabular-nums'],
  },
  topRightRow: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    gap: 6,
  },
  glassIconBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.sm + 2,
    backgroundColor: COLORS.glassStrong,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numBtnText: {
    color: COLORS.textSecondary,
    fontSize: 10.5,
    fontWeight: '800',
    fontFamily: MATH_FONT,
  },
  numBtnTextActive: {
    color: '#FFFFFF',
  },
  glassIconBtnActive: {
    backgroundColor: COLORS.primaryBg,
    borderColor: COLORS.primary,
  },
  hintToast: {
    position: 'absolute',
    bottom: 54,
    alignSelf: 'center',
    backgroundColor: COLORS.glassStrong,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  hintText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  bottomDock: {
    position: 'absolute',
    bottom: 8,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.glassStrong,
    borderRadius: RADII.pill,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    gap: 3,
  },
  dockBtn: {
    paddingHorizontal: 11,
    height: 32,
    borderRadius: RADII.pill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dockBtnActive: {
    backgroundColor: COLORS.primaryBg,
  },
  dockText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  dockTextActive: {
    color: '#FFFFFF',
  },
  dockDivider: {
    width: 1,
    height: 18,
    backgroundColor: COLORS.borderStrong,
    marginHorizontal: 3,
  },
  dockZoomBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyBanner: {
    position: 'absolute',
    bottom: 52,
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(185, 28, 28, 0.92)',
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  emptyText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
});
