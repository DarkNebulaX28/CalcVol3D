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
import { SliceAxis, SliceData, SolidModel, TriangleMesh } from '../domains/SolidGeometry';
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
}

interface AxisScreenPos {
  x: number;
  y: number;
  visible: boolean;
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
}: SolidViewport3DProps) {
  const rendererRef = useRef<WebGLSolidRenderer | null>(null);
  const [glError, setGlError] = useState<string | null>(null);
  const [size, setSize] = useState({ width: 320, height });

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

  const getClipPlane = useCallback((): {
    enabled: boolean;
    plane: [number, number, number, number];
  } => {
    if (!clipAtSlice || !sliceData) {
      return { enabled: false, plane: [0, 0, 1, 0] };
    }
    const axis: SliceAxis = sliceData.axis;
    if (axis === 'Z') return { enabled: true, plane: [0, 0, 1, sliceData.value] };
    if (axis === 'Y') return { enabled: true, plane: [0, 1, 0, sliceData.value] };
    return { enabled: true, plane: [1, 0, 0, sliceData.value] };
  }, [clipAtSlice, sliceData]);

  const drawFrame = useCallback(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    const { enabled, plane } = getClipPlane();
    const mvp = renderer.render(
      {
        cameraAzimuth: cameraRef.current.azimuth,
        cameraElevation: cameraRef.current.elevation,
        cameraDistance: cameraRef.current.distance,
        target,
        showWireframe,
        clipEnabled: enabled,
        clipPlane: plane,
      },
      size.width,
      size.height
    );

    const b = solidModel.bounds;
    const xTip: Vec3 = [Math.max(2.5, b.maxX + 0.8), 0, 0];
    const yTip: Vec3 = [0, Math.max(2.5, b.maxY + 0.8), 0];
    const zTip: Vec3 = [0, 0, Math.max(2.5, b.maxZ + 0.8)];

    setAxisLabels({
      x: projectToScreen(xTip, mvp, size.width, size.height),
      y: projectToScreen(yTip, mvp, size.width, size.height),
      z: projectToScreen(zTip, mvp, size.width, size.height),
    });
  }, [getClipPlane, showWireframe, size.height, size.width, solidModel.bounds, target]);

  const syncBuffers = useCallback(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    renderer.setSolidMesh(solidModel.solidMesh);
    renderer.setBoundsAndGuides(solidModel.bounds, solidModel.wireframeEdges);
    renderer.setReferenceMeshes(solidModel.referenceMeshes);

    const projMeshes: TriangleMesh[] = [];
    if (showXY) projMeshes.push(solidModel.projections.XY.mesh3D);
    if (showXZ) projMeshes.push(solidModel.projections.XZ.mesh3D);
    if (showYZ) projMeshes.push(solidModel.projections.YZ.mesh3D);
    renderer.setProjectionMeshes(projMeshes);

    renderer.setSlice(
      sliceData ? sliceData.mesh3D : null,
      sliceData ? sliceData.contourLines3D : null
    );
    drawFrame();
  }, [drawFrame, showXY, showXZ, showYZ, sliceData, solidModel]);

  useEffect(() => {
    syncBuffers();
  }, [syncBuffers]);

  useEffect(() => {
    return () => {
      rendererRef.current?.dispose();
      rendererRef.current = null;
    };
  }, []);

  const handleContextCreate = useCallback(
    (gl: ExpoWebGLRenderingContext) => {
      try {
        rendererRef.current?.dispose();
        rendererRef.current = new WebGLSolidRenderer(gl);
        syncBuffers();
      } catch (err) {
        setGlError(
          err instanceof Error ? err.message : 'No se pudo inicializar el visor WebGL.'
        );
      }
    },
    [syncBuffers]
  );

  const dragStartRef = useRef({ az: 0.72, el: 0.52, pinchDist: 0, startZoom: 8.5 });

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          dragStartRef.current.az = cameraRef.current.azimuth;
          dragStartRef.current.el = cameraRef.current.elevation;
          dragStartRef.current.startZoom = cameraRef.current.distance;
          const touches = evt.nativeEvent.touches;
          if (touches && touches.length >= 2) {
            dragStartRef.current.pinchDist = Math.hypot(
              touches[0].pageX - touches[1].pageX,
              touches[0].pageY - touches[1].pageY
            );
          } else {
            dragStartRef.current.pinchDist = 0;
          }
        },
        onPanResponderMove: (evt, gestureState) => {
          const touches = evt.nativeEvent.touches;
          if (touches && touches.length >= 2) {
            const dist = Math.hypot(
              touches[0].pageX - touches[1].pageX,
              touches[0].pageY - touches[1].pageY
            );
            if (dragStartRef.current.pinchDist > 10) {
              const scale = dragStartRef.current.pinchDist / Math.max(10, dist);
              cameraRef.current.distance = Math.max(
                3.2,
                Math.min(22, dragStartRef.current.startZoom * scale)
              );
            } else {
              dragStartRef.current.pinchDist = dist;
              dragStartRef.current.startZoom = cameraRef.current.distance;
            }
          } else {
            cameraRef.current.azimuth =
              dragStartRef.current.az - gestureState.dx * 0.011;
            cameraRef.current.elevation = Math.max(
              -1.45,
              Math.min(1.45, dragStartRef.current.el + gestureState.dy * 0.01)
            );
          }
          drawFrame();
        },
      }),
    [drawFrame]
  );

  const setPresetView = (az: number, el: number, dist = 8.5) => {
    cameraRef.current = { azimuth: az, elevation: el, distance: dist };
    drawFrame();
  };

  const adjustZoom = (delta: number) => {
    cameraRef.current.distance = Math.max(
      3.2,
      Math.min(22, cameraRef.current.distance + delta)
    );
    drawFrame();
  };

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height: h } = e.nativeEvent.layout;
    if (width > 0 && h > 0) {
      setSize({ width, height: h });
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
            Región vacía en la caja actual. Revisa el signo (≤ / ≥) o los límites.
          </Text>
        </View>
      )}

      <View style={styles.topLeftBadge} pointerEvents="none">
        <Text style={styles.badgeTitle}>
          {subtitle ?? (solidModel.volumeEstimate > 0 ? `Vol. malla ≈ ${solidModel.volumeEstimate.toFixed(2)} u³` : 'Vista 3D')}
        </Text>
        <Text style={styles.badgeSub}>Arrastra para rotar · Pellizca para zoom</Text>
      </View>

      <View style={styles.controlsRight}>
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
    backgroundColor: '#0B1020',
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
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    borderRadius: 8,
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
    height: 28,
    borderRadius: 7,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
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
    backgroundColor: 'rgba(239, 68, 68, 0.88)',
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
