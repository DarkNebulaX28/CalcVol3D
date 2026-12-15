import React, { useRef } from 'react';
import {
  Animated,
  Easing,
  Insets,
  Pressable,
  StyleProp,
  ViewStyle,
} from 'react-native';

interface TactilePressableProps {
  children: React.ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  hitSlop?: number | Insets;
  scaleTo?: number;
  accessibilityLabel?: string;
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
}: TactilePressableProps) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    if (disabled) return;
    Animated.timing(scale, {
      toValue: scaleTo,
      duration: 95,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      tension: 280,
      friction: 20,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        { opacity: disabled ? 0.45 : pressed ? 0.92 : 1 },
      ]}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}
