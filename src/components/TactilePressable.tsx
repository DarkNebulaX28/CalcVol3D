import React from 'react';
import {
  AccessibilityRole,
  AccessibilityState,
  Insets,
  Pressable,
  StyleProp,
  ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { DURATION, EASE_OUT, SPRING_SETTLE } from '../theme/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface TactilePressableProps {
  children: React.ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  hitSlop?: number | Insets;
  scaleTo?: number;
  accessibilityLabel?: string;
  accessibilityRole?: AccessibilityRole;
  accessibilityState?: AccessibilityState;
}

export function TactilePressable({
  children,
  onPress,
  onLongPress,
  disabled = false,
  style,
  hitSlop = 4,
  scaleTo = 0.97,
  accessibilityLabel,
  accessibilityRole = 'button',
  accessibilityState,
}: TactilePressableProps) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
    opacity: disabled ? 0.45 : opacity.get(),
  }));

  const handlePressIn = () => {
    if (disabled) return;
    if (!reducedMotion) {
      scale.set(
        withTiming(scaleTo, {
          duration: DURATION.press,
          easing: EASE_OUT,
        })
      );
    }
    opacity.set(
      withTiming(0.9, {
        duration: DURATION.press,
        easing: EASE_OUT,
      })
    );
  };

  const handlePressOut = () => {
    if (!reducedMotion) {
      scale.set(withSpring(1, SPRING_SETTLE));
    } else {
      scale.set(1);
    }
    opacity.set(
      withTiming(1, {
        duration: DURATION.micro,
        easing: EASE_OUT,
      })
    );
  };

  return (
    <AnimatedPressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      hitSlop={hitSlop}
      pressRetentionOffset={16}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState ?? (disabled ? { disabled: true } : undefined)}
      style={[style, animatedStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}
