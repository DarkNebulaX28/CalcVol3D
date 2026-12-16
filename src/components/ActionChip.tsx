import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import { COLORS, ICON_SIZE, MATH_FONT, RADII } from '../theme/tokens';
import { TactilePressable } from './TactilePressable';

interface ActionChipProps {
  label: string;
  active?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  accentColor?: string;
  activeBg?: string;
  onPress: () => void;
  compact?: boolean;
  mono?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function ActionChip({
  label,
  active = false,
  icon,
  accentColor = COLORS.primary,
  activeBg,
  onPress,
  compact = false,
  mono = false,
  disabled = false,
  style,
  accessibilityLabel,
}: ActionChipProps) {
  const resolvedActiveBg = activeBg ?? `${accentColor}22`;

  return (
    <TactilePressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      scaleTo={0.96}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: active, disabled }}
      style={[
        styles.chip,
        compact && styles.chipCompact,
        active && {
          backgroundColor: resolvedActiveBg,
          borderColor: accentColor,
        },
        style,
      ]}
    >
      {icon && (
        <Ionicons
          name={icon}
          size={compact ? ICON_SIZE.xs : ICON_SIZE.sm}
          color={active ? accentColor : COLORS.textMuted}
        />
      )}
      <Text
        style={[
          styles.label,
          compact && styles.labelCompact,
          mono && styles.labelMono,
          active && { color: accentColor === COLORS.primaryBg ? '#FFFFFF' : accentColor },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </TactilePressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 13,
    minHeight: 36,
  },
  chipCompact: {
    paddingHorizontal: 10,
    minHeight: 32,
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  labelCompact: {
    fontSize: 11.5,
  },
  labelMono: {
    fontFamily: MATH_FONT,
  },
});
