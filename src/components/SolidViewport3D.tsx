import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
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
import { WebView, WebViewMessageEvent, WebViewProps } from 'react-native-webview';
import type { LineCurveOverlay3D } from '../domains/LineIntegrals';
import {
  BoundingBox3D,
  EMPTY_MESH,
  KeyMarker3D,
  Projection2DData,
  SliceAxis,
  SliceData,
  SolidModel,
} from '../domains/SolidGeometry';
import {
  buildWebViewSceneHtml,
  encodeMesh,
  float32ToBase64,
} from '../rendering';
import { DURATION, EASE_IN_OUT, EASE_OUT } from '../theme/motion';
import { getDevicePerformanceProfile } from '../theme/deviceTier';
import { COLORS, ICON_SIZE, MATH_FONT, RADII } from '../theme/tokens';
import { TactilePressable } from './TactilePressable';

export interface SolidViewport3DProps {
  solidModel?: SolidModel | null;
  lineOverlay?: LineCurveOverlay3D | null;
  keyMarkers?: KeyMarker3D[];
  defaultShowNumbers?: boolean;
  showXY?: boolean;
  showXZ?: boolean;
  showYZ?: boolean;
  showWireframe?: boolean;
  sliceData?: SliceData | null;
  clipAtSlice?: boolean;
  height?: number;
  fillContainer?: boolean;
  subtitle?: string;
  isUpdating?: boolean;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  onInteractChange?: (interacting: boolean) => void;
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

interface WebViewHandle {
  injectJavaScript: (script: string) => void;
}

const RNWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebViewHandle> }
>;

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
  const webviewRef = useRef<WebViewHandle | null>(null);
  const readyRef = useRef(false);
  const [activePreset, setActivePreset] = useState<CameraPreset>('iso');
  const [interactionMode, setInteractionMode] = useState<'orbit' | 'pan'>('orbit');
  const [showNumbers, setShowNumbers] = useState(defaultShowNumbers);
  const [renderError, setRenderError] = useState<string | null>(null);

  const sceneHtml = useMemo(() => buildWebViewSceneHtml(), []);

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

  const effectiveBounds = useMemo<BoundingBox3D>(() => {
    if (solidModel && !solidModel.isEmpty) return solidModel.bounds;
    if (lineOverlay && !lineOverlay.isEmpty) return lineOverlay.bounds;
    return solidModel?.bounds ?? lineOverlay?.bounds ?? DEFAULT_VIEWPORT_BOUNDS;
  }, [solidModel, lineOverlay]);

  const buildScenePayload = useCallback(() => {
    const b = effectiveBounds;
    return {
      bounds: b,
      wireframe: solidModel ? float32ToBase64(solidModel.wireframeEdges) : '',
      creases: solidModel?.creaseEdges ? float32ToBase64(solidModel.creaseEdges) : null,
      solid: encodeMesh(solidModel ? solidModel.solidMesh : EMPTY_MESH),
      refs: solidModel ? solidModel.referenceMeshes.map(encodeMesh) : [],
      keyMarkers,
      lineOverlay:
        lineOverlay && !lineOverlay.isEmpty
          ? {
              curveLines: float32ToBase64(lineOverlay.curveLines),
              arrowLines: float32ToBase64(lineOverlay.arrowLines),
              vectorFieldLines: float32ToBase64(lineOverlay.vectorFieldLines),
              vectorFieldColors: float32ToBase64(lineOverlay.vectorFieldColors),
              curtain:
                lineOverlay.curtainMesh.vertexCount > 0
                  ? encodeMesh(lineOverlay.curtainMesh)
                  : null,
            }
          : null,
    };
  }, [effectiveBounds, solidModel, lineOverlay, keyMarkers]);

  const buildProjectionsPayload = useCallback(() => {
    const b = effectiveBounds;
    const projs = [];
    const projLines: Array<{ lines: string; color: [number, number, number] }> = [];

    if (solidModel) {
      if (showXY) {
        projs.push(encodeMesh(solidModel.projections.XY.mesh3D));
        projLines.push({
          lines: float32ToBase64(
            lift2DContourTo3D(solidModel.projections.XY, b.minX, b.minY, b.minZ)
          ),
          color: [0.35, 0.85, 1.0],
        });
      }
      if (showXZ) {
        projs.push(encodeMesh(solidModel.projections.XZ.mesh3D));
        projLines.push({
          lines: float32ToBase64(
            lift2DContourTo3D(solidModel.projections.XZ, b.minX, b.minY, b.minZ)
          ),
          color: [0.3, 0.92, 0.68],
        });
      }
      if (showYZ) {
        projs.push(encodeMesh(solidModel.projections.YZ.mesh3D));
        projLines.push({
          lines: float32ToBase64(
            lift2DContourTo3D(solidModel.projections.YZ, b.minX, b.minY, b.minZ)
          ),
          color: [1.0, 0.82, 0.25],
        });
      }
    }
    return { projs, projLines };
  }, [effectiveBounds, solidModel, showXY, showXZ, showYZ]);

  const buildSlicePayload = useCallback(() => {
    return {
      slice: sliceData ? encodeMesh(sliceData.mesh3D) : null,
      sliceLines: sliceData ? float32ToBase64(sliceData.contourLines3D) : null,
    };
  }, [sliceData]);

  const maxDpr = getDevicePerformanceProfile().maxDpr;

  const buildVisualsPayload = useCallback(() => {
    let clipEnabled = false;
    let clipPlane: [number, number, number, number] = [0, 0, 1, 0];
    if (clipAtSlice && sliceData) {
      clipEnabled = true;
      const axis: SliceAxis = sliceData.axis;
      if (axis === 'Z') clipPlane = [0, 0, 1, sliceData.value];
      else if (axis === 'Y') clipPlane = [0, 1, 0, sliceData.value];
      else clipPlane = [1, 0, 0, sliceData.value];
    }
    return { showWireframe, showNumbers, clipEnabled, clipPlane, maxDpr };
  }, [clipAtSlice, showWireframe, showNumbers, sliceData, maxDpr]);

  const pushScene = useCallback(() => {
    if (!readyRef.current || !webviewRef.current) return;
    const payload = JSON.stringify(buildScenePayload());
    webviewRef.current.injectJavaScript(
      `window.__calcvol && window.__calcvol.setScene(${payload}); true;`
    );
  }, [buildScenePayload]);

  const pushProjections = useCallback(() => {
    if (!readyRef.current || !webviewRef.current) return;
    const payload = JSON.stringify(buildProjectionsPayload());
    webviewRef.current.injectJavaScript(
      `window.__calcvol && window.__calcvol.setProjections(${payload}); true;`
    );
  }, [buildProjectionsPayload]);

  const pushSlice = useCallback(() => {
    if (!readyRef.current || !webviewRef.current) return;
    const payload = JSON.stringify(buildSlicePayload());
    webviewRef.current.injectJavaScript(
      `window.__calcvol && window.__calcvol.setSlice(${payload}); true;`
    );
  }, [buildSlicePayload]);

  const pushVisuals = useCallback(() => {
    if (!readyRef.current || !webviewRef.current) return;
    const payload = JSON.stringify(buildVisualsPayload());
    webviewRef.current.injectJavaScript(
      `window.__calcvol && window.__calcvol.setVisuals(${payload}); true;`
    );
  }, [buildVisualsPayload]);

  useEffect(() => {
    pushScene();
  }, [pushScene]);

  useEffect(() => {
    pushProjections();
  }, [pushProjections]);

  useEffect(() => {
    pushSlice();
  }, [pushSlice]);

  useEffect(() => {
    pushVisuals();
  }, [pushVisuals]);

  const onInteractRef = useRef(onInteractChange);
  onInteractRef.current = onInteractChange;

  const handleMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(event.nativeEvent.data);
        if (msg.type === 'ready') {
          readyRef.current = true;
          setRenderError(null);
          pushScene();
          pushProjections();
          pushSlice();
          pushVisuals();
        } else if (msg.type === 'interact') {
          onInteractRef.current?.(!!msg.active);
          if (msg.active) dismissHint();
        } else if (msg.type === 'preset' && msg.value === 'custom') {
          setActivePreset('custom');
        } else if (msg.type === 'error' && msg.message) {
          setRenderError(String(msg.message));
        }
      } catch {
        // Ignore malformed messages
      }
    },
    [dismissHint, pushScene, pushProjections, pushSlice, pushVisuals]
  );

  const setPresetView = (preset: CameraPreset, az: number, el: number, d = 8.5, resetPan = false) => {
    setActivePreset(preset);
    if (!readyRef.current || !webviewRef.current) return;
    const panCmd = resetPan ? 'window.__calcvol.resetPan(); ' : '';
    webviewRef.current.injectJavaScript(
      `if (window.__calcvol) { ${panCmd}window.__calcvol.setCamera({azimuth:${az},elevation:${el},distance:${d}}); } true;`
    );
  };

  const toggleInteractionMode = () => {
    const next = interactionMode === 'orbit' ? 'pan' : 'orbit';
    setInteractionMode(next);
    if (!readyRef.current || !webviewRef.current) return;
    webviewRef.current.injectJavaScript(
      `window.__calcvol && window.__calcvol.setInteractionMode('${next}'); true;`
    );
  };

  const adjustZoom = (delta: number) => {
    if (!readyRef.current || !webviewRef.current) return;
    webviewRef.current.injectJavaScript(
      `window.__calcvol && window.__calcvol.zoom(${delta}); true;`
    );
  };

  const badgeLabel =
    subtitle ??
    (solidModel && solidModel.volumeEstimate > 0
      ? `Vol ≈ ${solidModel.volumeEstimate.toFixed(2)} u³`
      : 'Vista 3D');

  const showEmptySolid = Boolean(solidModel?.isEmpty && (!lineOverlay || lineOverlay.isEmpty));
  const showEmptyLine = Boolean(!solidModel && lineOverlay?.isEmpty);

  return (
    <View style={[styles.wrapper, fillContainer ? styles.wrapperFill : { height }]}>
      <RNWebView
        ref={webviewRef}
        originWhitelist={['*']}
        source={{ html: sceneHtml }}
        style={styles.webview}
        containerStyle={styles.webview}
        javaScriptEnabled
        domStorageEnabled={false}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        onLoadEnd={() => {
          readyRef.current = true;
          pushScene();
          pushProjections();
          pushSlice();
          pushVisuals();
        }}
        onMessage={handleMessage}
      />

      {renderError && (
        <View style={styles.emptyBanner} pointerEvents="none">
          <Ionicons name="alert-circle-outline" size={15} color="#FFFFFF" />
          <Text style={styles.emptyText}>{renderError}</Text>
        </View>
      )}

      {/* Top-left compact volume pill */}
      <View style={styles.topLeftBadge} pointerEvents="none">
        {isUpdating && <Animated.View style={[styles.updatingDot, pulseAnimatedStyle]} />}
        <Text style={styles.badgeTitle}>
          {isUpdating ? 'Actualizando 3D...' : badgeLabel}
        </Text>
      </View>

      {/* Top-right clean glass buttons: 123, Mover, Centrar, Expandir */}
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
          onPress={toggleInteractionMode}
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

      {/* Empty region warning */}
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

      {/* Fade-out gesture hint */}
      <Animated.View
        pointerEvents="none"
        style={[styles.hintToast, hintAnimatedStyle]}
      >
        <Text style={styles.hintText}>1 dedo: rotar · 2 dedos: mover y zoom</Text>
      </Animated.View>

      {/* Bottom thumb-friendly camera dock */}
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
  webview: {
    flex: 1,
    backgroundColor: COLORS.surfaceInset,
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
