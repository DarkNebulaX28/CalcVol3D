import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { IntegralStep } from '../domains/IntegralCalculus';
import { formatMathPretty } from '../domains/MathParser';
import { COLORS, ICON_SIZE, MATH_FONT, RADII } from '../theme/tokens';
import { AnimatedProgressBar } from './AnimatedProgressBar';
import { SegmentedControl } from './SegmentedControl';
import { SurfaceCard } from './SurfaceCard';
import { TactilePressable } from './TactilePressable';

export interface StepByStepGuideProps {
  steps: IntegralStep[];
  title?: string;
  defaultExpanded?: boolean;
  defaultMode?: 'guided' | 'all';
  onActiveStepChange?: (stepIndex: number) => void;
  onStepAction?: (actionId: string) => void;
}

const MODE_ITEMS: Array<{ key: 'guided' | 'all'; label: string }> = [
  { key: 'guided', label: 'Paso a paso' },
  { key: 'all', label: 'Ver todos' },
];

function StepByStepGuideBase({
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
  const progress = (activeIdx + 1) / steps.length;

  const renderStepCard = (step: IntegralStep) => (
    <View key={step.stepNumber} style={styles.stepCard}>
      <View style={styles.stepHeader}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{step.stepNumber}</Text>
        </View>
        <Text style={styles.stepTitle}>{step.title}</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.formulaStage}>
          <Text style={styles.formula}>{formatMathPretty(step.formula)}</Text>
        </View>
      </ScrollView>

      <Text style={styles.explanation}>{step.explanation}</Text>

      {step.visualCue && (
        <View style={styles.cueBox}>
          <Ionicons name="eye-outline" size={ICON_SIZE.xs} color={COLORS.primary} />
          <Text style={styles.cueText}>{step.visualCue}</Text>
        </View>
      )}

      {step.actionLabel && step.actionId && onStepAction && (
        <TactilePressable
          style={styles.actionBtn}
          onPress={() => onStepAction(step.actionId!)}
        >
          <Ionicons name="cube-outline" size={ICON_SIZE.xs} color="#FFFFFF" />
          <Text style={styles.actionBtnText}>{step.actionLabel}</Text>
        </TactilePressable>
      )}
    </View>
  );

  return (
    <SurfaceCard style={styles.container}>
      <TouchableOpacity
        style={styles.header}
        onPress={() => setExpanded((prev) => !prev)}
        activeOpacity={0.75}
      >
        <View style={styles.headerLeft}>
          <Ionicons name="git-commit-outline" size={ICON_SIZE.md} color={COLORS.primary} />
          <Text style={styles.title} numberOfLines={1}>
            {title} ({steps.length})
          </Text>
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.toggle}>{expanded ? 'Ocultar' : 'Ver pasos'}</Text>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={ICON_SIZE.sm}
            color={COLORS.primary}
          />
        </View>
      </TouchableOpacity>

      {expanded && (
        <View style={styles.body}>
          <View style={styles.modeBar}>
            <SegmentedControl
              items={MODE_ITEMS}
              value={mode}
              onChange={setMode}
              compact
              style={styles.modeSegment}
            />

            {mode === 'guided' && (
              <Text style={styles.counterText}>
                {activeIdx + 1} / {steps.length}
              </Text>
            )}
          </View>

          {mode === 'guided' ? (
            <View>
              <View style={styles.stepperRow}>
                {steps.map((s, idx) => {
                  const isActive = idx === activeIdx;
                  const isDone = idx < activeIdx;
                  return (
                    <TactilePressable
                      key={s.stepNumber}
                      scaleTo={0.94}
                      hitSlop={4}
                      style={[
                        styles.stepDot,
                        isDone && styles.stepDotDone,
                        isActive && styles.stepDotActive,
                      ]}
                      onPress={() => selectStep(idx)}
                      accessibilityLabel={`Ir al paso ${s.stepNumber}`}
                    >
                      {isDone ? (
                        <Ionicons name="checkmark" size={13} color={COLORS.success} />
                      ) : (
                        <Text
                          style={[
                            styles.stepDotText,
                            isActive && styles.stepDotTextActive,
                          ]}
                        >
                          {s.stepNumber}
                        </Text>
                      )}
                    </TactilePressable>
                  );
                })}
              </View>

              <AnimatedProgressBar
                progress={progress}
                color={COLORS.primary}
                height={4}
                style={styles.progressBar}
              />

              {renderStepCard(activeStep)}

              <View style={styles.navRow}>
                <TactilePressable
                  style={[styles.navBtn, activeIdx === 0 && styles.navBtnDisabled]}
                  disabled={activeIdx === 0}
                  onPress={() => selectStep(activeIdx - 1)}
                >
                  <Ionicons
                    name="arrow-back"
                    size={ICON_SIZE.xs}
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
                    size={ICON_SIZE.xs}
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
    </SurfaceCard>
  );
}

export const StepByStepGuide = React.memo(StepByStepGuideBase);

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 36,
    gap: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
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
    marginTop: 10,
    gap: 10,
  },
  modeBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  modeSegment: {
    flex: 1,
    maxWidth: 230,
  },
  counterText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
    fontFamily: MATH_FONT,
    fontVariant: ['tabular-nums'],
  },
  stepperRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  stepDot: {
    flex: 1,
    height: 32,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceInset,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: {
    backgroundColor: COLORS.successSoft,
    borderColor: COLORS.successBorder,
  },
  stepDotActive: {
    backgroundColor: COLORS.primaryBg,
    borderColor: COLORS.primary,
  },
  stepDotText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  stepDotTextActive: {
    color: '#FFFFFF',
  },
  progressBar: {
    marginBottom: 10,
  },
  stepCard: {
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.md,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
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
    fontVariant: ['tabular-nums'],
  },
  stepTitle: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '700',
    flex: 1,
  },
  formulaStage: {
    backgroundColor: COLORS.surface,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.primary,
    borderRadius: RADII.xs,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  formula: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '600',
    fontFamily: MATH_FONT,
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
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  cueText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryBg,
    borderRadius: RADII.sm,
    minHeight: 40,
    paddingHorizontal: 12,
    marginTop: 2,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  navRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  navBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 42,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  navBtnNext: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryBorder,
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
