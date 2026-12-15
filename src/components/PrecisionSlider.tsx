import React, { useMemo, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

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
  accentColor = '#FB923C',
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
        onPanResponderGrant: () => {
          onInteractRef.current?.(true);
          startValRef.current = boundsRef.current.value;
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
  const thumbLeft = ratio * Math.max(0, trackWidth - 22);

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
          <Text style={[styles.badgeText, { color: accentColor }]}>{value.toFixed(2)}</Text>
        </View>
      </View>

      <View style={styles.sliderRow}>
        <TouchableOpacity
          style={styles.fineBtn}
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
            style={[
              styles.thumb,
              { left: thumbLeft, borderColor: accentColor },
            ]}
          />
        </View>

        <TouchableOpacity
          style={styles.fineBtn}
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
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '700',
  },
  badge: {
    backgroundColor: '#070B14',
    borderRadius: 7,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '800',
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fineBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fineBtnText: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '700',
  },
  trackArea: {
    flex: 1,
    height: 34,
    justifyContent: 'center',
    position: 'relative',
  },
  trackBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#1E293B',
  },
  trackFill: {
    position: 'absolute',
    left: 0,
    height: 6,
    borderRadius: 3,
  },
  thumb: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#F8FAFC',
    borderWidth: 3,
  },
  minMaxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 38,
    marginTop: 2,
  },
  minMaxText: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '600',
  },
});
