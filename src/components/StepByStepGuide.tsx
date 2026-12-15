import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { IntegralStep } from '../domains/IntegralCalculus';

interface StepByStepGuideProps {
  steps: IntegralStep[];
}

export function StepByStepGuide({ steps }: StepByStepGuideProps) {
  const [expanded, setExpanded] = useState(true);

  if (steps.length === 0) return null;

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.header}
        onPress={() => setExpanded((prev) => !prev)}
        activeOpacity={0.75}
      >
        <Text style={styles.title}>Guía paso a paso ({steps.length} pasos)</Text>
        <Text style={styles.toggle}>{expanded ? 'Ocultar ▲' : 'Mostrar ▼'}</Text>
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
            <Text style={styles.formula}>{step.formula}</Text>
            <Text style={styles.explanation}>{step.explanation}</Text>
          </View>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
    padding: 12,
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
  },
  toggle: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '600',
  },
  stepCard: {
    backgroundColor: '#090E1A',
    borderRadius: 10,
    padding: 10,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  badge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#0284C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  stepTitle: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  formula: {
    color: '#38BDF8',
    fontSize: 13,
    fontWeight: '600',
    backgroundColor: '#0F172A',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    marginBottom: 6,
  },
  explanation: {
    color: '#94A3B8',
    fontSize: 12,
    lineHeight: 17,
  },
});
