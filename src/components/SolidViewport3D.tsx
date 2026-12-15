import { ExpoWebGLRenderingContext, GLView } from 'expo-gl';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Projection2DData,
  SliceAxis,
  SliceData,
  SolidModel,
  TriangleMesh,
} from '../domains/SolidGeometry';
import { projectToScreen, Vec3, WebGLSolidRenderer } from '../rendering';

interface SolidViewport3DProps {
  solidModel: SolidModel;
  showXY?: boolean;
  showXZ?: boolean;
  showYZ?: boolean;
  showWireframe?: boolean;
  sliceData?: SliceData | null;
  clipAtSlice?: boolean;
  height?: number;
  subtitle?: string;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  onInteractChange?: (interacting: boolean) => void;
}

interface AxisScreenPos {
  x: number;
  y: number;
  visible: boolean;
}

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

export function SolidViewport3D({
  solidModel,
  showXY = false,
  showXZ = false,
  showYZ = false,
  showWireframe = true,
  sliceData = null,
  clipAtSlice = false,
  height = 290,
  subtitle,
  isExpanded = false,
  onToggleExpand,
  onInteractChange,
}: SolidViewport3DProps) {
  const rendererRef = useRef<WebGLSolidRenderer | null>(null);
  const rafRef = useRef<number | null>(null);
  const [glError, setGlError] = useState<string | null>(null);
  const sizeRef = useRef({ width: 320, height });

  const cameraRef = useRef({
    azimuth: 0.72,
    elevation: 0.52,
    distance: 8.5,
  });

  const target: Vec3 = useMemo(() => {
    const b = solidModel.bounds;
    return [
      (b.minX + b.maxX) * 0.5,
      (b.minY + b.maxY) * 0.5,
      (b.minZ + b.maxZ) * 0.5,
    ];
  }, [solidModel.bounds]);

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

  const renderPropsRef = useRef({
    target,
    showWireframe,
    clipAtSlice,
    sliceData,
    bounds: solidModel.bounds,
  });
  renderPropsRef.current = {
    target,
    showWireframe,
    clipAtSlice,
    sliceData,
    bounds: solidModel.bounds,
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
    if (!renderer) return;
    const { width, height: h } = sizeRef.current;
    const { target: tgt, showWireframe: wf, bounds: b } = renderPropsRef.current;
    const { enabled, plane } = getClipPlane();

    const mvp = renderer.render(
      {
        cameraAzimuth: cameraRef.current.azimuth,
        cameraElevation: cameraRef.current.elevation,
        cameraDistance: cameraRef.current.distance,
        target: tgt,
        showWireframe: wf,
        clipEnabled: enabled,
        clipPlane: plane,
      },
      width,
      h
    );

    const xTip: Vec3 = [Math.max(2.5, b.maxX + 0.8), 0, 0];
    const yTip: Vec3 = [0, Math.max(2.5, b.maxY + 0.8), 0];
    const zTip: Vec3 = [0, 0, Math.max(2.5, b.maxZ + 0.8)];

    const nextX = projectToScreen(xTip, mvp, width, h);
    const nextY = projectToScreen(yTip, mvp, width, h);
    const nextZ = projectToScreen(zTip, mvp, width, h);
    const prev = lastLabelsRef.current;

    const moved =
      Math.abs(nextX.x - prev.x.x) > 1.5 ||
      Math.abs(nextX.y - prev.x.y) > 1.5 ||
      Math.abs(nextY.x - prev.y.x) > 1.5 ||
      Math.abs(nextY.y - prev.y.y) > 1.5 ||
      Math.abs(nextZ.x - prev.z.x) > 1.5 ||
      Math.abs(nextZ.y - prev.z.y) > 1.5 ||
      nextX.visible !== prev.x.visible ||
      nextY.visible !== prev.y.visible ||
      nextZ.visible !== prev.z.visible;

    if (moved) {
      const next = { x: nextX, y: nextY, z: nextZ };
      lastLabelsRef.current = next;
      setAxisLabels(next);
    }
  }, [getClipPlane]);

  const scheduleRender = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      drawFrameNow();
    });
  }, [drawFrameNow]);

  // 1. Solid & guides GPU upload (only when solidModel changes)
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    renderer.setSolidMesh(solidModel.solidMesh);
    renderer.setBoundsAndGuides(solidModel.bounds, solidModel.wireframeEdges);
    renderer.setReferenceMeshes(solidModel.referenceMeshes);
    scheduleRender();
  }, [solidModel, scheduleRender]);

  // 2. Projections GPU upload
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    const projMeshes: TriangleMesh[] = [];
    const outlines: Array<{ lines: Float32Array; color: [number, number, number] }> = [];
    const b = solidModel.bounds;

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
  }, [solidModel, showXY, showXZ, showYZ, scheduleRender]);

  // 3. Slice GPU upload
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    renderer.setSlice(
      sliceData ? sliceData.mesh3D : null,
      sliceData ? sliceData.contourLines3D : null
    );
    scheduleRender();
  }, [sliceData, scheduleRender]);

  // 4. Re-render on visual toggles
  useEffect(() => {
    scheduleRender();
  }, [showWireframe, clipAtSlice, height, scheduleRender]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      rendererRef.current?.dispose();
      rendererRef.current = null;
    };
  }, []);

  const latestSyncRef = useRef({
    solidModel,
    showXY,
    showXZ,
    showYZ,
    sliceData,
  });
  latestSyncRef.current = { solidModel, showXY, showXZ, showYZ, sliceData };

  const handleContextCreate = useCallback(
    (gl: ExpoWebGLRenderingContext) => {
      try {
        rendererRef.current?.dispose();
        const renderer = new WebGLSolidRenderer(gl);
        rendererRef.current = renderer;

        const { solidModel: sm, showXY: xy, showXZ: xz, showYZ: yz, sliceData: sl } =
          latestSyncRef.current;
        renderer.setSolidMesh(sm.solidMesh);
        renderer.setBoundsAndGuides(sm.bounds, sm.wireframeEdges);
        renderer.setReferenceMeshes(sm.referenceMeshes);

        const projMeshes: TriangleMesh[] = [];
        const outlines: Array<{ lines: Float32Array; color: [number, number, number] }> = [];
        if (xy) {
          projMeshes.push(sm.projections.XY.mesh3D);
          outlines.push({
            lines: lift2DContourTo3D(sm.projections.XY, sm.bounds.minX, sm.bounds.minY, sm.bounds.minZ),
            color: [0.35, 0.85, 1.0],
          });
        }
        if (xz) {
          projMeshes.push(sm.projections.XZ.mesh3D);
          outlines.push({
            lines: lift2DContourTo3D(sm.projections.XZ, sm.bounds.minX, sm.bounds.minY, sm.bounds.minZ),
            color: [0.3, 0.92, 0.68],
          });
        }
        if (yz) {
          projMeshes.push(sm.projections.YZ.mesh3D);
          outlines.push({
            lines: lift2DContourTo3D(sm.projections.YZ, sm.bounds.minX, sm.bounds.minY, sm.bounds.minZ),
            color: [1.0, 0.82, 0.25],
          });
        }
        renderer.setProjectionMeshes(projMeshes, outlines);
        renderer.setSlice(sl ? sl.mesh3D : null, sl ? sl.contourLines3D : null);
        scheduleRender();
      } catch (err) {
        setGlError(
          err instanceof Error ? err.message : 'No se pudo inicializar el visor WebGL.'
        );
      }
    },
    [scheduleRender]
  );

  const dragState = useRef({
    az: 0.72,
    el: 0.52,
    baseDx: 0,
    baseDy: 0,
    pinchDist: 0,
    startZoom: 8.5,
    touchCount: 0,
  });

  const onInteractRef = useRef(onInteractChange);
  onInteractRef.current = onInteractChange;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt) => {
          onInteractRef.current?.(true);
          const touches = evt.nativeEvent.touches;
          dragState.current.az = cameraRef.current.azimuth;
          dragState.current.el = cameraRef.current.elevation;
          dragState.current.startZoom = cameraRef.current.distance;
          dragState.current.baseDx = 0;
          dragState.current.baseDy = 0;
          dragState.current.touchCount = touches ? touches.length : 1;
          if (touches && touches.length >= 2) {
            dragState.current.pinchDist = Math.hypot(
              touches[0].pageX - touches[1].pageX,
              touches[0].pageY - touches[1].pageY
            );
          } else {
            dragState.current.pinchDist = 0;
          }
        },
        onPanResponderMove: (evt, gestureState) => {
          const touches = evt.nativeEvent.touches;
          const count = touches ? touches.length : 1;

          // Re-anchor smoothly if finger count changes mid-gesture
          if (count !== dragState.current.touchCount) {
            dragState.current.touchCount = count;
            dragState.current.az = cameraRef.current.azimuth;
            dragState.current.el = cameraRef.current.elevation;
            dragState.current.startZoom = cameraRef.current.distance;
            dragState.current.baseDx = gestureState.dx;
            dragState.current.baseDy = gestureState.dy;
            if (count >= 2 && touches) {
              dragState.current.pinchDist = Math.hypot(
                touches[0].pageX - touches[1].pageX,
                touches[0].pageY - touches[1].pageY
              );
            } else {
              dragState.current.pinchDist = 0;
            }
            return;
          }

          if (count >= 2 && touches) {
            const dist = Math.hypot(
              touches[0].pageX - touches[1].pageX,
              touches[0].pageY - touches[1].pageY
            );
            if (dragState.current.pinchDist > 10) {
              const scale = dragState.current.pinchDist / Math.max(10, dist);
              cameraRef.current.distance = Math.max(
                3.0,
                Math.min(24, dragState.current.startZoom * scale)
              );
            }
          } else {
            const dx = gestureState.dx - dragState.current.baseDx;
            const dy = gestureState.dy - dragState.current.baseDy;
            cameraRef.current.azimuth = dragState.current.az - dx * 0.011;
            cameraRef.current.elevation = Math.max(
              -1.45,
              Math.min(1.45, dragState.current.el + dy * 0.01)
            );
          }
          scheduleRender();
        },
        onPanResponderRelease: () => {
          onInteractRef.current?.(false);
        },
        onPanResponderTerminate: () => {
          onInteractRef.current?.(false);
        },
      }),
    [scheduleRender]
  );

  const setPresetView = (az: number, el: number, dist = 8.5) => {
    cameraRef.current = { azimuth: az, elevation: el, distance: dist };
    scheduleRender();
  };

  const adjustZoom = (delta: number) => {
    cameraRef.current.distance = Math.max(
      3.0,
      Math.min(24, cameraRef.current.distance + delta)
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

  return (
    <View style={[styles.wrapper, { height }]} onLayout={handleLayout}>
      {glError ? (
        <View style={styles.fallback}>
          <Text style={styles.fallbackText}>{glError}</Text>
        </View>
      ) : (
        <View style={styles.glContainer} {...panResponder.panHandlers}>
          <GLView
            style={StyleSheet.absoluteFill}
            msaaSamples={4}
            onContextCreate={handleContextCreate}
          />
          {axisLabels.x.visible && (
            <Text style={[styles.axisTag, styles.axisX, { left: axisLabels.x.x - 6, top: axisLabels.x.y - 10 }]}>
              X
            </Text>
          )}
          {axisLabels.y.visible && (
            <Text style={[styles.axisTag, styles.axisY, { left: axisLabels.y.x - 6, top: axisLabels.y.y - 10 }]}>
              Y
            </Text>
          )}
          {axisLabels.z.visible && (
            <Text style={[styles.axisTag, styles.axisZ, { left: axisLabels.z.x - 6, top: axisLabels.z.y - 10 }]}>
              Z
            </Text>
          )}
        </View>
      )}

      {solidModel.isEmpty && (
        <View style={styles.emptyBanner} pointerEvents="none">
          <Text style={styles.emptyText}>
            Región vacía en la caja actual. Revisa el signo (≤ / ≥) o la escala.
          </Text>
        </View>
      )}

      <View style={styles.topLeftBadge} pointerEvents="none">
        <Text style={styles.badgeTitle}>
          {subtitle ??
            (solidModel.volumeEstimate > 0
              ? `Vol. malla ≈ ${solidModel.volumeEstimate.toFixed(2)} u³`
              : 'Vista 3D')}
        </Text>
        <Text style={styles.badgeSub}>1 dedo: rotar · 2 dedos: zoom</Text>
      </View>

      <View style={styles.controlsRight}>
        {onToggleExpand && (
          <TouchableOpacity style={styles.ctrlBtn} onPress={onToggleExpand}>
            <Text style={styles.ctrlSmall}>{isExpanded ? '⤡' : '⤢'}</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.ctrlBtn} onPress={() => adjustZoom(-1.2)}>
          <Text style={styles.ctrlText}>+</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.ctrlBtn} onPress={() => adjustZoom(1.2)}>
          <Text style={styles.ctrlText}>−</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.ctrlBtn} onPress={() => setPresetView(0.72, 0.52, 8.5)}>
          <Text style={styles.ctrlSmall}>Iso</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.ctrlBtn} onPress={() => setPresetView(-Math.PI / 2, 1.44, 9)}>
          <Text style={styles.ctrlSmall}>XY</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.ctrlBtn} onPress={() => setPresetView(-Math.PI / 2, 0.05, 9)}>
          <Text style={styles.ctrlSmall}>XZ</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.ctrlBtn} onPress={() => setPresetView(0, 0.05, 9)}>
          <Text style={styles.ctrlSmall}>YZ</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#0A0F1E',
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 12,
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
    color: '#FCA5A5',
    textAlign: 'center',
  },
  axisTag: {
    position: 'absolute',
    fontSize: 12,
    fontWeight: '800',
    textShadowColor: '#000000',
    textShadowRadius: 4,
  },
  axisX: { color: '#F87171' },
  axisY: { color: '#34D399' },
  axisZ: { color: '#38BDF8' },
  topLeftBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.84)',
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#334155',
  },
  badgeTitle: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
  },
  badgeSub: {
    color: '#94A3B8',
    fontSize: 10,
  },
  controlsRight: {
    position: 'absolute',
    right: 8,
    top: 8,
    gap: 5,
  },
  ctrlBtn: {
    width: 34,
    height: 27,
    borderRadius: 7,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlText: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 18,
  },
  ctrlSmall: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '700',
  },
  emptyBanner: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 52,
    backgroundColor: 'rgba(239, 68, 68, 0.9)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  emptyText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
});
