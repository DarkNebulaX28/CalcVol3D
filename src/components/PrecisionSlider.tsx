import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { DURATION, EASE_OUT } from '../theme/motion';
import { COLORS, ICON_SIZE, MATH_FONT, RADII } from '../theme/tokens';
import { TactilePressable } from './TactilePressable';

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

const TICK_POSITIONS = [0, 0.25, 0.5, 0.75, 1];

export function PrecisionSliderBase({
  min,
  max,
  value,
  step = 0.05,
  label,
  accentColor = COLORS.slice,
  onChange,
  onInteractChange,
}: PrecisionSliderProps) {
  const reducedMotion = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(200);
  const trackWidthRef = useRef(200);
  const startValRef = useRef(value);
  const lastEmittedRef = useRef(value);
  lastEmittedRef.current = value;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onInteractRef = useRef(onInteractChange);
  onInteractRef.current = onInteractChange;

  const boundsRef = useRef({ min, max, step, value });
  boundsRef.current = { min, max, step, value };

  const thumbScale = useSharedValue(1);
  const thumbAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: thumbScale.get() }],
  }));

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
          if (!reducedMotion) {
            thumbScale.set(withTiming(1.14, { duration: DURATION.press, easing: EASE_OUT }));
          }
          const w = Math.max(40, trackWidthRef.current);
          const locX = Math.max(0, Math.min(w, evt.nativeEvent.locationX));
          const span = boundsRef.current.max - boundsRef.current.min;
          const tapped = boundsRef.current.min + (locX / w) * span;
          const snapped = clampAndSnap(tapped);
          startValRef.current = snapped;
          if (snapped !== lastEmittedRef.current) {
            lastEmittedRef.current = snapped;
            onChangeRef.current(snapped);
          }
        },
        onPanResponderMove: (_evt, gestureState) => {
          const w = Math.max(40, trackWidthRef.current);
          const span = boundsRef.current.max - boundsRef.current.min;
          const deltaVal = (gestureState.dx / w) * span;
          const next = clampAndSnap(startValRef.current + deltaVal);
          if (next !== lastEmittedRef.current) {
            lastEmittedRef.current = next;
            onChangeRef.current(next);
          }
        },
        onPanResponderRelease: () => {
          if (!reducedMotion) {
            thumbScale.set(withTiming(1, { duration: DURATION.micro, easing: EASE_OUT }));
          }
          onInteractRef.current?.(false);
        },
        onPanResponderTerminate: () => {
          if (!reducedMotion) {
            thumbScale.set(withTiming(1, { duration: DURATION.micro, easing: EASE_OUT }));
          }
          onInteractRef.current?.(false);
        },
      }),
    [reducedMotion, thumbScale]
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
        <View style={[styles.badge, { borderColor: accentColor, backgroundColor: `${accentColor}16` }]}>
          <Text style={[styles.badgeText, { color: accentColor }]}>
            {value.toFixed(2)}
          </Text>
        </View>
      </View>

      <View style={styles.sliderRow}>
        <TactilePressable
          style={styles.fineBtn}
          hitSlop={4}
          scaleTo={0.93}
          onPress={() => onChange(clampAndSnap(value - step * 2))}
          accessibilityLabel={`Disminuir ${label}`}
        >
          <Ionicons name="remove" size={ICON_SIZE.md} color={COLORS.text} />
        </TactilePressable>

        <View
          style={styles.trackArea}
          onLayout={handleLayout}
          {...panResponder.panHandlers}
        >
          <View style={styles.trackBg} />
          {TICK_POSITIONS.map((p) => (
            <View
              key={p}
              pointerEvents="none"
              style={[styles.tickDot, { left: `${p * 100}%` }]}
            />
          ))}
          <View
            style={[
              styles.trackFill,
              { width: `${ratio * 100}%`, backgroundColor: accentColor },
            ]}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              styles.thumb,
              { left: thumbLeft, borderColor: accentColor },
              thumbAnimatedStyle,
            ]}
          />
        </View>

        <TactilePressable
          style={styles.fineBtn}
          hitSlop={4}
          scaleTo={0.93}
          onPress={() => onChange(clampAndSnap(value + step * 2))}
          accessibilityLabel={`Aumentar ${label}`}
        >
          <Ionicons name="add" size={ICON_SIZE.md} color={COLORS.text} />
        </TactilePressable>
      </View>

      <View style={styles.minMaxRow}>
        <Text style={styles.minMaxText}>{min.toFixed(1)}</Text>
        <Text style={styles.minMaxText}>{max.toFixed(1)}</Text>
      </View>
    </View>
  );
}

export const PrecisionSlider = React.memo(PrecisionSliderBase);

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
    fontSize: 12.5,
    fontWeight: '700',
  },
  badge: {
    borderRadius: RADII.sm,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '800',
    fontFamily: MATH_FONT,
    fontVariant: ['tabular-nums'],
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  fineBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.sm + 2,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackArea: {
    flex: 1,
    height: 44,
    justifyContent: 'center',
    position: 'relative',
  },
  trackBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.surfaceInset,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tickDot: {
    position: 'absolute',
    width: 2,
    height: 10,
    borderRadius: 1,
    backgroundColor: COLORS.borderStrong,
    marginLeft: -1,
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
    borderWidth: 3.5,
  },
  minMaxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 54,
    marginTop: 2,
  },
  minMaxText: {
    color: COLORS.textSubtle,
    fontSize: 11,
    fontWeight: '600',
    fontFamily: MATH_FONT,
    fontVariant: ['tabular-nums'],
  },
});
