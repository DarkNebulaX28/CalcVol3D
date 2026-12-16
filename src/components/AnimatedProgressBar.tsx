import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { DURATION, EASE_OUT } from '../theme/motion';
import { COLORS, RADII } from '../theme/tokens';

interface AnimatedProgressBarProps {
  progress: number; // 0..1
  color?: string;
  trackColor?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}

export function AnimatedProgressBar({
  progress,
  color = COLORS.success,
  trackColor = COLORS.surfaceInset,
  height = 5,
  style,
}: AnimatedProgressBarProps) {
  const reducedMotion = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const fillWidth = useSharedValue(0);

  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));

  useEffect(() => {
    if (trackWidth <= 0) return;
    const target = trackWidth * clamped;
    if (reducedMotion) {
      fillWidth.set(target);
    } else {
      fillWidth.set(
        withTiming(target, {
          duration: DURATION.enter,
          easing: EASE_OUT,
        })
      );
    }
  }, [clamped, trackWidth, reducedMotion, fillWidth]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - trackWidth) > 0.5) {
      setTrackWidth(w);
    }
  };

  const fillStyle = useAnimatedStyle(() => ({
    width: fillWidth.get(),
  }));

  return (
    <View
      onLayout={handleLayout}
      style={[
        styles.track,
        { height, backgroundColor: trackColor, borderRadius: RADII.pill },
        style,
      ]}
    >
      <Animated.View
        style={[
          styles.fill,
          { backgroundColor: color, borderRadius: RADII.pill },
          fillStyle,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
    position: 'relative',
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
  },
});
