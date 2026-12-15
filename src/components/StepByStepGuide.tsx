import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { IntegralStep } from '../domains/IntegralCalculus';
import { formatMathPretty } from '../domains/MathParser';
import { COLORS, MATH_FONT, RADII } from '../theme/tokens';

interface StepByStepGuideProps {
  steps: IntegralStep[];
  defaultExpanded?: boolean;
}

export function StepByStepGuide({
  steps,
  defaultExpanded = false,
}: StepByStepGuideProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (steps.length === 0) return null;

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.header}
        onPress={() => setExpanded((prev) => !prev)}
        activeOpacity={0.75}
      >
        <Text style={styles.title}>Guía paso a paso ({steps.length} pasos)</Text>
        <View style={styles.toggleRow}>
          <Text style={styles.toggle}>{expanded ? 'Ocultar' : 'Ver pasos'}</Text>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={COLORS.primary}
          />
        </View>
      </TouchableOpacity>

      {expanded &&
        steps.map((step) => (
          <View key={step.stepNumber} style={styles.stepCard}>
            <View style={styles.stepHeader}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{step.stepNumber}</Text>
              </View>
              <Text style={styles.stepTitle}>{step.title}</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <Text style={styles.formula}>{formatMathPretty(step.formula)}</Text>
            </ScrollView>
            <Text style={styles.explanation}>{step.explanation}</Text>
          </View>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 36,
  },
  title: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  toggle: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  stepCard: {
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.md,
    padding: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  badge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.primaryBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  stepTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  formula: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '600',
    fontFamily: MATH_FONT,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.sm,
    marginBottom: 6,
  },
  explanation: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
});
