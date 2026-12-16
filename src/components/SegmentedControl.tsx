import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutChangeEvent,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { DURATION, EASE_IN_OUT } from '../theme/motion';
import { COLORS, ICON_SIZE, RADII } from '../theme/tokens';

export interface SegmentedItem<T extends string> {
  key: T;
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  badge?: string | number;
}

interface SegmentedControlProps<T extends string> {
  items: Array<SegmentedItem<T>>;
  value: T;
  onChange: (key: T) => void;
  accentColor?: string;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

interface SegmentLayout {
  x: number;
  width: number;
}

export function SegmentedControl<T extends string>({
  items,
  value,
  onChange,
  accentColor = COLORS.primaryBg,
  compact = false,
  style,
}: SegmentedControlProps<T>) {
  const reducedMotion = useReducedMotion();
  const [layouts, setLayouts] = useState<Partial<Record<T, SegmentLayout>>>({});

  const indicatorX = useSharedValue(0);
  const indicatorW = useSharedValue(0);
  const indicatorOpacity = useSharedValue(0);

  useEffect(() => {
    const target = layouts[value];
    if (!target || target.width <= 0) return;

    if (reducedMotion || indicatorW.get() === 0) {
      indicatorX.set(target.x);
      indicatorW.set(target.width);
      indicatorOpacity.set(1);
    } else {
      indicatorX.set(
        withTiming(target.x, {
          duration: DURATION.indicator,
          easing: EASE_IN_OUT,
        })
      );
      indicatorW.set(
        withTiming(target.width, {
          duration: DURATION.indicator,
          easing: EASE_IN_OUT,
        })
      );
      indicatorOpacity.set(1);
    }
  }, [value, layouts, reducedMotion, indicatorX, indicatorW, indicatorOpacity]);

  const handleItemLayout = useCallback(
    (key: T) => (e: LayoutChangeEvent) => {
      const { x, width } = e.nativeEvent.layout;
      setLayouts((prev) => {
        const cur = prev[key];
        if (cur && Math.abs(cur.x - x) < 0.5 && Math.abs(cur.width - width) < 0.5) {
          return prev;
        }
        return { ...prev, [key]: { x, width } };
      });
    },
    []
  );

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.get() }],
    width: indicatorW.get(),
    opacity: indicatorOpacity.get(),
  }));

  return (
    <View style={[styles.track, compact && styles.trackCompact, style]} accessibilityRole="tablist">
      <Animated.View
        pointerEvents="none"
        style={[
          styles.activePill,
          compact && styles.activePillCompact,
          { backgroundColor: accentColor },
          pillStyle,
        ]}
      />
      {items.map((item) => {
        const selected = item.key === value;
        return (
          <Pressable
            key={item.key}
            onLayout={handleItemLayout(item.key)}
            onPress={() => onChange(item.key)}
            hitSlop={4}
            pressRetentionOffset={12}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.segment,
              compact && styles.segmentCompact,
              pressed && !selected && styles.segmentPressed,
            ]}
          >
            {item.icon && (
              <Ionicons
                name={item.icon}
                size={compact ? ICON_SIZE.xs : ICON_SIZE.sm}
                color={selected ? '#FFFFFF' : COLORS.textMuted}
              />
            )}
            <Text
              style={[
                styles.label,
                compact && styles.labelCompact,
                selected && styles.labelSelected,
              ]}
              numberOfLines={1}
            >
              {item.label}
            </Text>
            {item.badge !== undefined && (
              <View style={[styles.badge, selected && styles.badgeSelected]}>
                <Text style={[styles.badgeText, selected && styles.badgeTextSelected]}>
                  {item.badge}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    position: 'relative',
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.md,
    padding: 3,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 3,
  },
  trackCompact: {
    borderRadius: RADII.sm,
    padding: 2.5,
  },
  activePill: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 0,
    borderRadius: RADII.sm + 1,
    borderWidth: 1,
    borderColor: COLORS.specular,
  },
  activePillCompact: {
    top: 2.5,
    bottom: 2.5,
    borderRadius: RADII.xs + 2,
  },
  segment: {
    flex: 1,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 8,
    borderRadius: RADII.sm,
    zIndex: 1,
  },
  segmentCompact: {
    minHeight: 32,
    paddingHorizontal: 6,
    gap: 4,
  },
  segmentPressed: {
    opacity: 0.78,
  },
  label: {
    color: COLORS.textMuted,
    fontSize: 12.5,
    fontWeight: '700',
  },
  labelCompact: {
    fontSize: 11.5,
  },
  labelSelected: {
    color: '#FFFFFF',
  },
  badge: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.pill,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  badgeSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  badgeText: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  badgeTextSelected: {
    color: '#FFFFFF',
  },
});
