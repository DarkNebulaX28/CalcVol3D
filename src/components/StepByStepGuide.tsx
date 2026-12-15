import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { IntegralStep } from '../domains/IntegralCalculus';
import { formatMathPretty } from '../domains/MathParser';
import { COLORS, MATH_FONT, RADII } from '../theme/tokens';
import { TactilePressable } from './TactilePressable';

export interface StepByStepGuideProps {
  steps: IntegralStep[];
  title?: string;
  defaultExpanded?: boolean;
  defaultMode?: 'guided' | 'all';
  onActiveStepChange?: (stepIndex: number) => void;
  onStepAction?: (actionId: string) => void;
}

export function StepByStepGuide({
  steps,
  title = 'Guía paso a paso',
  defaultExpanded = true,
  defaultMode = 'guided',
  onActiveStepChange,
  onStepAction,
}: StepByStepGuideProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [mode, setMode] = useState<'guided' | 'all'>(defaultMode);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    setActiveIdx((prev) => {
      if (steps.length === 0) return 0;
      return prev >= steps.length ? steps.length - 1 : prev;
    });
  }, [steps.length]);

  const selectStep = (idx: number) => {
    const clamped = Math.max(0, Math.min(steps.length - 1, idx));
    setActiveIdx(clamped);
    onActiveStepChange?.(clamped);
  };

  if (steps.length === 0) return null;

  const activeStep = steps[Math.min(activeIdx, steps.length - 1)];
  const progressPct = `${Math.round(((activeIdx + 1) / steps.length) * 100)}%`;

  const renderStepCard = (step: IntegralStep) => (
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

      {step.visualCue && (
        <View style={styles.cueBox}>
          <Ionicons name="eye-outline" size={15} color={COLORS.primary} />
          <Text style={styles.cueText}>{step.visualCue}</Text>
        </View>
      )}

      {step.actionLabel && step.actionId && onStepAction && (
        <TactilePressable
          style={styles.actionBtn}
          onPress={() => onStepAction(step.actionId!)}
        >
          <Ionicons name="cube-outline" size={14} color="#FFFFFF" />
          <Text style={styles.actionBtnText}>{step.actionLabel}</Text>
        </TactilePressable>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.header}
        onPress={() => setExpanded((prev) => !prev)}
        activeOpacity={0.75}
      >
        <Text style={styles.title} numberOfLines={1}>
          {title} ({steps.length})
        </Text>
        <View style={styles.toggleRow}>
          <Text style={styles.toggle}>{expanded ? 'Ocultar' : 'Ver pasos'}</Text>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={COLORS.primary}
          />
        </View>
      </TouchableOpacity>

      {expanded && (
        <View style={styles.body}>
          {/* Mode switch: Paso a paso vs Todos */}
          <View style={styles.modeBar}>
            <View style={styles.modePills}>
              <TouchableOpacity
                style={[styles.modePill, mode === 'guided' && styles.modePillActive]}
                onPress={() => setMode('guided')}
              >
                <Text
                  style={[
                    styles.modePillText,
                    mode === 'guided' && styles.modePillTextActive,
                  ]}
                >
                  Paso a paso
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modePill, mode === 'all' && styles.modePillActive]}
                onPress={() => setMode('all')}
              >
                <Text
                  style={[
                    styles.modePillText,
                    mode === 'all' && styles.modePillTextActive,
                  ]}
                >
                  Ver todos
                </Text>
              </TouchableOpacity>
            </View>

            {mode === 'guided' && (
              <Text style={styles.counterText}>
                Paso {activeIdx + 1} de {steps.length}
              </Text>
            )}
          </View>

          {mode === 'guided' ? (
            <View>
              {/* Numbered step selector + progress */}
              <View style={styles.stepperRow}>
                {steps.map((s, idx) => {
                  const isActive = idx === activeIdx;
                  const isDone = idx < activeIdx;
                  return (
                    <TouchableOpacity
                      key={s.stepNumber}
                      style={[
                        styles.stepDot,
                        isDone && styles.stepDotDone,
                        isActive && styles.stepDotActive,
                      ]}
                      onPress={() => selectStep(idx)}
                      accessibilityLabel={`Ir al paso ${s.stepNumber}`}
                    >
                      <Text
                        style={[
                          styles.stepDotText,
                          (isActive || isDone) && styles.stepDotTextActive,
                        ]}
                      >
                        {s.stepNumber}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: progressPct as `${number}%` }]} />
              </View>

              {renderStepCard(activeStep)}

              {/* Previous / Next navigation */}
              <View style={styles.navRow}>
                <TactilePressable
                  style={[styles.navBtn, activeIdx === 0 && styles.navBtnDisabled]}
                  disabled={activeIdx === 0}
                  onPress={() => selectStep(activeIdx - 1)}
                >
                  <Ionicons
                    name="arrow-back"
                    size={15}
                    color={activeIdx === 0 ? COLORS.textSubtle : COLORS.text}
                  />
                  <Text
                    style={[
                      styles.navBtnText,
                      activeIdx === 0 && styles.navBtnTextDisabled,
                    ]}
                  >
                    Anterior
                  </Text>
                </TactilePressable>

                <TactilePressable
                  style={[
                    styles.navBtn,
                    styles.navBtnNext,
                    activeIdx === steps.length - 1 && styles.navBtnDisabled,
                  ]}
                  disabled={activeIdx === steps.length - 1}
                  onPress={() => selectStep(activeIdx + 1)}
                >
                  <Text
                    style={[
                      styles.navBtnText,
                      activeIdx === steps.length - 1 && styles.navBtnTextDisabled,
                    ]}
                  >
                    Siguiente
                  </Text>
                  <Ionicons
                    name="arrow-forward"
                    size={15}
                    color={activeIdx === steps.length - 1 ? COLORS.textSubtle : COLORS.text}
                  />
                </TactilePressable>
              </View>
            </View>
          ) : (
            steps.map(renderStepCard)
          )}
        </View>
      )}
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
    minHeight: 34,
    gap: 8,
  },
  title: {
    color: COLORS.text,
    fontSize: 14.5,
    fontWeight: '700',
    flex: 1,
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
  body: {
    marginTop: 8,
    gap: 8,
  },
  modeBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  modePills: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.pill,
    padding: 3,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 3,
  },
  modePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  modePillActive: {
    backgroundColor: COLORS.primaryBg,
  },
  modePillText: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    fontWeight: '700',
  },
  modePillTextActive: {
    color: '#FFFFFF',
  },
  counterText: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  stepperRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 6,
  },
  stepDot: {
    flex: 1,
    height: 30,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceInset,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: {
    backgroundColor: 'rgba(52, 211, 153, 0.14)',
    borderColor: 'rgba(52, 211, 153, 0.45)',
  },
  stepDotActive: {
    backgroundColor: COLORS.primaryBg,
    borderColor: COLORS.primary,
  },
  stepDotText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '800',
  },
  stepDotTextActive: {
    color: '#FFFFFF',
  },
  progressTrack: {
    height: 3,
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.pill,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: RADII.pill,
  },
  stepCard: {
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.md,
    padding: 10,
    marginTop: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 7,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
    fontSize: 13.5,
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
  },
  explanation: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  cueBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    borderRadius: RADII.sm,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  cueText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    lineHeight: 16,
    flex: 1,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryBg,
    borderRadius: RADII.sm,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 2,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  navRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  navBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 36,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  navBtnNext: {
    backgroundColor: '#13263E',
    borderColor: '#1E4068',
  },
  navBtnDisabled: {
    opacity: 0.45,
  },
  navBtnText: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '700',
  },
  navBtnTextDisabled: {
    color: COLORS.textSubtle,
  },
});
