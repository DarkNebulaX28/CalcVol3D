import React, { useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS, RADII } from '../theme/tokens';

interface PrecisionSliderProps {
  min: number;
  max: number;
  value: number;
  step?: number;
  label: string;
  accentColor?: string;
  onChange: (val: number) => void;
  onInteractChange?: (interacting: boolean) => void;
}

export function PrecisionSlider({
  min,
  max,
  value,
  step = 0.05,
  label,
  accentColor = COLORS.slice,
  onChange,
  onInteractChange,
}: PrecisionSliderProps) {
  const [trackWidth, setTrackWidth] = useState(200);
  const trackWidthRef = useRef(200);
  const startValRef = useRef(value);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onInteractRef = useRef(onInteractChange);
  onInteractRef.current = onInteractChange;

  const boundsRef = useRef({ min, max, step, value });
  boundsRef.current = { min, max, step, value };

  const clampAndSnap = (raw: number) => {
    const { min: mn, max: mx, step: st } = boundsRef.current;
    const clamped = Math.max(mn, Math.min(mx, raw));
    const snapped = Math.round(clamped / st) * st;
    return Number(Math.max(mn, Math.min(mx, snapped)).toFixed(2));
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt) => {
          onInteractRef.current?.(true);
          // Tap-to-seek directly on the track
          const w = Math.max(40, trackWidthRef.current);
          const locX = Math.max(0, Math.min(w, evt.nativeEvent.locationX));
          const span = boundsRef.current.max - boundsRef.current.min;
          const tapped = boundsRef.current.min + (locX / w) * span;
          const snapped = clampAndSnap(tapped);
          startValRef.current = snapped;
          onChangeRef.current(snapped);
        },
        onPanResponderMove: (_evt, gestureState) => {
          const w = Math.max(40, trackWidthRef.current);
          const span = boundsRef.current.max - boundsRef.current.min;
          const deltaVal = (gestureState.dx / w) * span;
          onChangeRef.current(clampAndSnap(startValRef.current + deltaVal));
        },
        onPanResponderRelease: () => {
          onInteractRef.current?.(false);
        },
        onPanResponderTerminate: () => {
          onInteractRef.current?.(false);
        },
      }),
    []
  );

  const ratio = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
  const thumbLeft = ratio * Math.max(0, trackWidth - 24);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) {
      trackWidthRef.current = w;
      setTrackWidth(w);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <Text style={styles.label}>{label}</Text>
        <View style={[styles.badge, { borderColor: accentColor }]}>
          <Text style={[styles.badgeText, { color: accentColor }]}>
            {value.toFixed(2)}
          </Text>
        </View>
      </View>

      <View style={styles.sliderRow}>
        <TouchableOpacity
          style={styles.fineBtn}
          hitSlop={4}
          onPress={() => onChange(clampAndSnap(value - step * 2))}
        >
          <Text style={styles.fineBtnText}>−</Text>
        </TouchableOpacity>

        <View
          style={styles.trackArea}
          onLayout={handleLayout}
          {...panResponder.panHandlers}
        >
          <View style={styles.trackBg} />
          <View
            style={[
              styles.trackFill,
              { width: `${ratio * 100}%`, backgroundColor: accentColor },
            ]}
          />
          <View
            pointerEvents="none"
            style={[
              styles.thumb,
              { left: thumbLeft, borderColor: accentColor },
            ]}
          />
        </View>

        <TouchableOpacity
          style={styles.fineBtn}
          hitSlop={4}
          onPress={() => onChange(clampAndSnap(value + step * 2))}
        >
          <Text style={styles.fineBtnText}>+</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.minMaxRow}>
        <Text style={styles.minMaxText}>{min.toFixed(1)}</Text>
        <Text style={styles.minMaxText}>{max.toFixed(1)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  badge: {
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.sm,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fineBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fineBtnText: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '700',
  },
  trackArea: {
    flex: 1,
    height: 40,
    justifyContent: 'center',
    position: 'relative',
  },
  trackBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.border,
  },
  trackFill: {
    position: 'absolute',
    left: 0,
    height: 6,
    borderRadius: 3,
  },
  thumb: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.text,
    borderWidth: 3,
  },
  minMaxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 48,
    marginTop: 2,
  },
  minMaxText: {
    color: COLORS.textSubtle,
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
