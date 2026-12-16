import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { COLORS, RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';

interface SurfaceCardProps {
  children: React.ReactNode;
  kicker?: string;
  title?: string;
  rightSlot?: React.ReactNode;
  elevated?: boolean;
  accentColor?: string;
  style?: StyleProp<ViewStyle>;
}

export function SurfaceCard({
  children,
  kicker,
  title,
  rightSlot,
  elevated = false,
  accentColor,
  style,
}: SurfaceCardProps) {
  return (
    <View
      style={[
        styles.card,
        elevated && styles.cardElevated,
        accentColor ? { borderLeftWidth: 3, borderLeftColor: accentColor } : undefined,
        style,
      ]}
    >
      {(kicker || title || rightSlot) && (
        <View style={styles.header}>
          <View style={styles.headerText}>
            {kicker ? <Text style={styles.kicker}>{kicker}</Text> : null}
            {title ? <Text style={styles.title}>{title}</Text> : null}
          </View>
          {rightSlot ? <View style={styles.rightSlot}>{rightSlot}</View> : null}
        </View>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md + 2,
    marginBottom: SPACING.md,
  },
  cardElevated: {
    backgroundColor: COLORS.surfaceElevated,
    borderColor: COLORS.borderStrong,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    marginBottom: SPACING.sm + 2,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  kicker: {
    ...TYPOGRAPHY.kicker,
  },
  title: {
    ...TYPOGRAPHY.sectionTitle,
  },
  rightSlot: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
