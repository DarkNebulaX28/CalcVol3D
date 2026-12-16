import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  FadeInDown,
  useReducedMotion,
} from 'react-native-reanimated';
import { ActionChip } from '../../src/components/ActionChip';
import { AnimatedProgressBar } from '../../src/components/AnimatedProgressBar';
import { GeoGebraMathKeyboard } from '../../src/components/GeoGebraMathKeyboard';
import {
  FormulaFieldKey,
  IntegralFormulaCard,
} from '../../src/components/IntegralFormulaCard';
import { SegmentedControl, SegmentedItem } from '../../src/components/SegmentedControl';
import { SolidViewport3D } from '../../src/components/SolidViewport3D';
import { SurfaceCard } from '../../src/components/SurfaceCard';
import { TactilePressable } from '../../src/components/TactilePressable';
import {
  CoordinateSystem,
  getVariablesForOrder,
  IntegralOrder,
  IntegralSpec,
} from '../../src/domains/IntegralCalculus';
import {
  formatMathPretty,
  insertAtCursor,
  parseConstraint,
  ParsedConstraint,
  smartBackspace,
} from '../../src/domains/MathParser';
import { buildSolidFromConstraints } from '../../src/domains/SolidGeometry';
import {
  SOLID_EXERCISES_CATALOG,
  VerificationFeedback,
  verifyStudentIntegral,
} from '../../src/domains/StudyExercises';
import { usePracticeWorkspace } from '../../src/state/WorkspaceContext';
import { getDevicePerformanceProfile } from '../../src/theme/deviceTier';
import { EASE_OUT } from '../../src/theme/motion';
import { CATEGORY_LABELS, COLORS, ICON_SIZE, MATH_FONT, RADII, SPACING, TYPOGRAPHY } from '../../src/theme/tokens';
import { useResponsiveLayout } from '../../src/theme/useResponsiveLayout';

const FEEDBACK_ENTER = FadeInDown.duration(220).easing(EASE_OUT);

function makeBlankSpec(
  sys: CoordinateSystem,
  dim: 'double' | 'triple',
  order: IntegralOrder
): IntegralSpec {
  const vars = getVariablesForOrder(order);
  return {
    dimension: dim,
    coordinateSystem: sys,
    order,
    integrand: '1',
    limits: {
      outerVar: vars.outerVar,
      outerMin: '',
      outerMax: '',
      middleVar: vars.middleVar,
      middleMin: '',
      middleMax: '',
      innerVar: vars.innerVar,
      innerMin: '',
      innerMax: '',
    },
  };
}

export default function PracticeScreen() {
  const perfProfile = useMemo(() => getDevicePerformanceProfile(), []);
  const {
    completedExerciseIds,
    markExerciseCompleted,
    practiceExerciseIndex,
    setPracticeExerciseIndex,
  } = usePracticeWorkspace();
  const reducedMotion = useReducedMotion();

  const exercise = SOLID_EXERCISES_CATALOG[practiceExerciseIndex] ?? SOLID_EXERCISES_CATALOG[0];

  const [studentSpec, setStudentSpec] = useState<IntegralSpec>(() =>
    makeBlankSpec(
      exercise.solutionIntegral.coordinateSystem,
      exercise.dimension,
      exercise.solutionIntegral.order
    )
  );
  const [focusedField, setFocusedField] = useState<FormulaFieldKey>('outerMin');
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [useSystemKeyboard, setUseSystemKeyboard] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [hintLevel, setHintLevel] = useState(0);
  const [showXY, setShowXY] = useState(false);
  const [isInteracting3D, setIsInteracting3D] = useState(false);
  const [feedback, setFeedback] = useState<VerificationFeedback | null>(null);
  const { isSplitView, isTablet } = useResponsiveLayout();

  const cursorMapRef = useRef<Partial<Record<FormulaFieldKey, number>>>({});
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  useEffect(() => {
    setStudentSpec(
      makeBlankSpec(
        exercise.solutionIntegral.coordinateSystem,
        exercise.dimension,
        exercise.solutionIntegral.order
      )
    );
    cursorMapRef.current = {};
    setFocusedField('outerMin');
    setHintLevel(0);
    setFeedback(null);
    setShowXY(false);
  }, [exercise]);

  const exerciseSolid = useMemo(() => {
    const parsed: ParsedConstraint[] = [];
    for (let i = 0; i < exercise.equations.length; i++) {
      const eq = exercise.equations[i];
      parsed.push(parseConstraint(eq.expr, { id: `p-${i}`, color: eq.color }));
    }
    return buildSolidFromConstraints(parsed, {
      bounds: exercise.bounds,
      resolution: perfProfile.practiceSolidResolution,
      firstOctant: exercise.firstOctant,
    });
  }, [exercise, perfProfile.practiceSolidResolution]);

  const getFieldValue = (key: FormulaFieldKey): string => {
    if (key === 'integrand') return studentSpec.integrand;
    return studentSpec.limits[key] ?? '';
  };

  const updateField = (key: FormulaFieldKey, value: string) => {
    if (key === 'integrand') {
      setStudentSpec((p) => ({ ...p, integrand: value }));
      return;
    }
    setStudentSpec((p) => ({
      ...p,
      limits: { ...p.limits, [key]: value },
    }));
  };

  const handleFocusField = (field: FormulaFieldKey) => {
    setFocusedField(field);
    setKeyboardVisible(true);
    if (cursorMapRef.current[field] === undefined) {
      cursorMapRef.current[field] = getFieldValue(field).length;
    }
  };

  const handleInsert = (token: string, cursorBackOffset = 0) => {
    const curVal = getFieldValue(focusedField);
    const curPos = cursorMapRef.current[focusedField] ?? curVal.length;
    const res = insertAtCursor(curVal, curPos, token, cursorBackOffset);
    cursorMapRef.current[focusedField] = res.cursor;
    updateField(focusedField, res.text);
  };

  const handleBackspace = () => {
    const curVal = getFieldValue(focusedField);
    const curPos = cursorMapRef.current[focusedField] ?? curVal.length;
    const res = smartBackspace(curVal, curPos);
    cursorMapRef.current[focusedField] = res.cursor;
    updateField(focusedField, res.text);
  };

  const handleClear = () => {
    cursorMapRef.current[focusedField] = 0;
    updateField(focusedField, '');
  };

  const handleMoveCursor = (delta: -1 | 1) => {
    const curVal = getFieldValue(focusedField);
    const curPos = cursorMapRef.current[focusedField] ?? curVal.length;
    cursorMapRef.current[focusedField] = Math.max(
      0,
      Math.min(curVal.length, curPos + delta)
    );
  };

  const handleKeyboardSubmit = () => {
    const seq: FormulaFieldKey[] =
      studentSpec.dimension === 'triple'
        ? ['outerMin', 'outerMax', 'middleMin', 'middleMax', 'innerMin', 'innerMax', 'integrand']
        : ['outerMin', 'outerMax', 'middleMin', 'middleMax', 'integrand'];
    const idx = seq.indexOf(focusedField);
    if (idx >= 0 && idx < seq.length - 1) {
      handleFocusField(seq[idx + 1]);
    } else {
      setKeyboardVisible(false);
    }
  };

  const switchPracticeSystem = (sys: CoordinateSystem) => {
    const effectiveSys =
      exercise.dimension === 'double' && sys === 'spherical' ? 'cylindrical' : sys;
    const defaultOrder: IntegralOrder =
      effectiveSys === exercise.solutionIntegral.coordinateSystem
        ? exercise.solutionIntegral.order
        : exercise.dimension === 'double'
          ? effectiveSys === 'cylindrical'
            ? 'dr_dtheta'
            : 'dy_dx'
          : effectiveSys === 'cylindrical'
            ? 'dz_dr_dtheta'
            : effectiveSys === 'spherical'
              ? 'drho_dphi_dtheta'
              : 'dz_dy_dx';
    setStudentSpec(makeBlankSpec(effectiveSys, exercise.dimension, defaultOrder));
    cursorMapRef.current = {};
  };

  const handleVerify = () => {
    setKeyboardVisible(false);
    const res = verifyStudentIntegral(exercise, studentSpec);
    setFeedback(res);
    if (res.isCorrect) {
      markExerciseCompleted(exercise.id);
    }
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: !reducedMotion }), 80);
  };

  const revealSolution = () => {
    const apply = () => {
      setStudentSpec(exercise.solutionIntegral);
      setHintLevel(exercise.hints.length);
      setKeyboardVisible(false);
    };
    const hasInput =
      studentSpec.limits.outerMin.trim() !== '' ||
      studentSpec.limits.outerMax.trim() !== '' ||
      studentSpec.limits.middleMin.trim() !== '';
    if (!hasInput || Platform.OS === 'web') {
      apply();
      return;
    }
    Alert.alert(
      '¿Mostrar la solución?',
      'Esto reemplazará los límites que escribiste.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Ver solución', style: 'destructive', onPress: apply },
      ]
    );
  };

  const systemItems: Array<SegmentedItem<CoordinateSystem>> = useMemo(() => {
    const base: Array<SegmentedItem<CoordinateSystem>> = [
      { key: 'cartesian', label: 'Cartesianas' },
      {
        key: 'cylindrical',
        label: exercise.dimension === 'double' ? 'Polares' : 'Cilíndricas',
      },
    ];
    if (exercise.dimension === 'triple') {
      base.push({ key: 'spherical', label: 'Esféricas' });
    }
    return base;
  }, [exercise.dimension]);

  const renderLimitPair = (
    varName: string,
    labelPrefix: string,
    accent: string,
    minKey: FormulaFieldKey,
    maxKey: FormulaFieldKey
  ) => (
    <View style={[styles.limitBlock, { borderLeftColor: accent }]}>
      <Text style={[styles.varHeader, { color: accent }]}>
        {labelPrefix} ({formatMathPretty(varName)})
      </Text>
      <View style={styles.pairRow}>
        <TextInput
          style={[
            styles.input,
            focusedField === minKey && { borderColor: accent, backgroundColor: COLORS.surfaceElevated },
          ]}
          value={getFieldValue(minKey)}
          showSoftInputOnFocus={useSystemKeyboard}
          onFocus={() => handleFocusField(minKey)}
          onChangeText={(t) => updateField(minKey, t)}
          onSelectionChange={(e) => {
            cursorMapRef.current[minKey] = e.nativeEvent.selection.start;
          }}
          placeholder="mín"
          placeholderTextColor={COLORS.textSubtle}
          autoCapitalize="none"
        />
        <Text style={styles.toText}>≤ {formatMathPretty(varName)} ≤</Text>
        <TextInput
          style={[
            styles.input,
            focusedField === maxKey && { borderColor: accent, backgroundColor: COLORS.surfaceElevated },
          ]}
          value={getFieldValue(maxKey)}
          showSoftInputOnFocus={useSystemKeyboard}
          onFocus={() => handleFocusField(maxKey)}
          onChangeText={(t) => updateField(maxKey, t)}
          onSelectionChange={(e) => {
            cursorMapRef.current[maxKey] = e.nativeEvent.selection.start;
          }}
          placeholder="máx"
          placeholderTextColor={COLORS.textSubtle}
          autoCapitalize="none"
        />
      </View>
    </View>
  );

  const promptCardNode = (
    <SurfaceCard kicker="Enunciado del reto" style={styles.promptCard}>
      <Text style={styles.prompt}>{exercise.prompt}</Text>
      <View style={styles.eqRow}>
        {exercise.equations.map((eq, i) => (
          <View key={i} style={styles.eqPill}>
            <View style={[styles.dot, { backgroundColor: eq.color }]} />
            <Text style={styles.eqText}>{formatMathPretty(eq.expr)}</Text>
          </View>
        ))}
      </View>
    </SurfaceCard>
  );

  const masteryRatio =
    SOLID_EXERCISES_CATALOG.length > 0
      ? completedExerciseIds.length / SOLID_EXERCISES_CATALOG.length
      : 0;

  return (
    <View style={[styles.screen, isSplitView && styles.screenSplit]}>
      {isSplitView && (
        <View style={[styles.leftSplitPane, isTablet && { flex: 1.15 }]}>
          {promptCardNode}
          <View style={styles.splitViewportWrap}>
            <SolidViewport3D
              solidModel={exerciseSolid}
              showXY={showXY}
              fillContainer={true}
              subtitle={`Sugerido: ${CATEGORY_LABELS[exercise.category]}`}
              onInteractChange={(interacting) => {
                setIsInteracting3D(interacting);
                if (interacting) setKeyboardVisible(false);
              }}
            />
          </View>
          <View style={styles.helperRow}>
            <ActionChip
              label={showXY ? 'Ocultar sombra XY' : 'Sombra XY'}
              icon="layers-outline"
              compact
              active={showXY}
              onPress={() => setShowXY((p) => !p)}
            />
          </View>
        </View>
      )}

      <View style={isSplitView ? styles.rightSplitPane : styles.stackedPane}>
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.content}
          scrollEnabled={!isInteracting3D}
          keyboardShouldPersistTaps="handled"
        >
          {/* Progress & Direct Exercise Selector */}
          <SurfaceCard style={styles.progressCard}>
            <View style={styles.progressHeader}>
              <TactilePressable
                style={styles.pickerTrigger}
                onPress={() => setPickerVisible(true)}
                accessibilityLabel="Elegir ejercicio"
              >
                <Text style={styles.pickerTitle} numberOfLines={1}>
                  #{practiceExerciseIndex + 1} · {exercise.title}
                </Text>
                <Ionicons name="chevron-down" size={ICON_SIZE.sm} color={COLORS.primary} />
              </TactilePressable>

              <View style={styles.navBtns}>
                <TactilePressable
                  style={styles.navBtn}
                  hitSlop={4}
                  onPress={() =>
                    setPracticeExerciseIndex(
                      (practiceExerciseIndex - 1 + SOLID_EXERCISES_CATALOG.length) %
                        SOLID_EXERCISES_CATALOG.length
                    )
                  }
                  accessibilityLabel="Ejercicio anterior"
                >
                  <Ionicons name="chevron-back" size={ICON_SIZE.md} color={COLORS.text} />
                </TactilePressable>
                <TactilePressable
                  style={styles.navBtn}
                  hitSlop={4}
                  onPress={() =>
                    setPracticeExerciseIndex(
                      (practiceExerciseIndex + 1) % SOLID_EXERCISES_CATALOG.length
                    )
                  }
                  accessibilityLabel="Siguiente ejercicio"
                >
                  <Ionicons name="chevron-forward" size={ICON_SIZE.md} color={COLORS.text} />
                </TactilePressable>
              </View>
            </View>

            <View style={styles.progressMetaRow}>
              <Text style={styles.progressLabel}>
                {completedExerciseIds.length}/{SOLID_EXERCISES_CATALOG.length} dominados
              </Text>
              {completedExerciseIds.includes(exercise.id) && (
                <View style={styles.doneTagRow}>
                  <Ionicons name="checkmark-circle" size={14} color={COLORS.success} />
                  <Text style={styles.doneTag}>Completado</Text>
                </View>
              )}
            </View>
            <AnimatedProgressBar progress={masteryRatio} color={COLORS.success} height={5} />
          </SurfaceCard>

          {/* Prompt & 3D Viewport in Portrait */}
          {!isSplitView && (
            <>
              {promptCardNode}
              <View style={styles.viewportWrap}>
                <SolidViewport3D
                  solidModel={exerciseSolid}
                  showXY={showXY}
                  height={225}
                  subtitle={`Sugerido: ${CATEGORY_LABELS[exercise.category]}`}
                  onInteractChange={(interacting) => {
                    setIsInteracting3D(interacting);
                    if (interacting) setKeyboardVisible(false);
                  }}
                />
              </View>
            </>
          )}

          <View style={styles.helperRow}>
            {!isSplitView && (
              <ActionChip
                label="Sombra XY"
                icon="layers-outline"
                compact
                active={showXY}
                onPress={() => setShowXY((p) => !p)}
              />
            )}

            <ActionChip
              label={`Pista (${hintLevel}/${exercise.hints.length})`}
              icon="bulb-outline"
              compact
              active={hintLevel > 0}
              accentColor={COLORS.warning}
              activeBg={COLORS.warningSoft}
              onPress={() => setHintLevel((h) => Math.min(exercise.hints.length, h + 1))}
            />

            <ActionChip
              label="Solución"
              icon="key-outline"
              compact
              onPress={revealSolution}
            />
          </View>

          {hintLevel > 0 && (
            <View style={styles.hintBox}>
              {exercise.hints.slice(0, hintLevel).map((h, i) => (
                <View key={i} style={styles.hintRow}>
                  <Ionicons name="bulb" size={14} color={COLORS.warning} />
                  <Text style={styles.hintText}>
                    Pista {i + 1}: {h}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Live integral preview without revealing result */}
          <IntegralFormulaCard
            spec={studentSpec}
            hideResult
            activeField={focusedField}
            onSelectField={handleFocusField}
          />

          {/* Student Limits Form */}
          <SurfaceCard
            kicker={`Orden: ${formatMathPretty(studentSpec.order.replaceAll('_', ' '))}`}
            title="Sistema y límites"
          >
            <SegmentedControl
              items={systemItems}
              value={studentSpec.coordinateSystem}
              onChange={switchPracticeSystem}
              compact
              style={{ marginBottom: 4 }}
            />

            {renderLimitPair(
              studentSpec.limits.outerVar,
              'Externo',
              COLORS.primary,
              'outerMin',
              'outerMax'
            )}
            {renderLimitPair(
              studentSpec.limits.middleVar,
              'Medio',
              COLORS.purple,
              'middleMin',
              'middleMax'
            )}
            {studentSpec.dimension === 'triple' &&
              renderLimitPair(
                studentSpec.limits.innerVar ?? 'z',
                'Interno',
                COLORS.success,
                'innerMin',
                'innerMax'
              )}

            <View style={[styles.limitBlock, { borderLeftColor: COLORS.primary }]}>
              <Text style={styles.varHeader}>Integrando f</Text>
              <TextInput
                style={[
                  styles.input,
                  focusedField === 'integrand' && {
                    borderColor: COLORS.primary,
                    backgroundColor: COLORS.surfaceElevated,
                  },
                ]}
                value={studentSpec.integrand}
                showSoftInputOnFocus={useSystemKeyboard}
                onFocus={() => handleFocusField('integrand')}
                onChangeText={(t) => updateField('integrand', t)}
                onSelectionChange={(e) => {
                  cursorMapRef.current.integrand = e.nativeEvent.selection.start;
                }}
                placeholder="1"
                placeholderTextColor={COLORS.textSubtle}
                autoCapitalize="none"
              />
            </View>
          </SurfaceCard>

          <TactilePressable style={styles.verifyBtn} onPress={handleVerify}>
            <Ionicons name="checkmark-done" size={ICON_SIZE.lg} color="#FFFFFF" />
            <Text style={styles.verifyBtnText}>Verificar mis límites</Text>
          </TactilePressable>

          {feedback && (
            <Animated.View
              entering={reducedMotion ? undefined : FEEDBACK_ENTER}
              style={[
                styles.feedbackBox,
                feedback.isCorrect ? styles.feedbackOk : styles.feedbackErr,
              ]}
            >
              <View style={styles.feedbackTitleRow}>
                <Ionicons
                  name={feedback.isCorrect ? 'checkmark-circle' : 'alert-circle'}
                  size={ICON_SIZE.lg}
                  color={feedback.isCorrect ? COLORS.success : COLORS.dangerText}
                />
                <Text style={styles.feedbackMsg}>{feedback.message}</Text>
              </View>

              {feedback.diagnosticTips.map((tip, i) => (
                <Text key={i} style={styles.tipText}>
                  • {tip}
                </Text>
              ))}

              {feedback.isCorrect && (
                <>
                  <View style={styles.conceptRow}>
                    <Ionicons name="book-outline" size={15} color={COLORS.primary} />
                    <Text style={styles.conceptNote}>{exercise.conceptNote}</Text>
                  </View>
                  <TactilePressable
                    style={styles.nextBtn}
                    onPress={() =>
                      setPracticeExerciseIndex(
                        (practiceExerciseIndex + 1) % SOLID_EXERCISES_CATALOG.length
                      )
                    }
                  >
                    <Text style={styles.nextBtnText}>Siguiente ejercicio</Text>
                    <Ionicons name="arrow-forward" size={ICON_SIZE.sm} color="#FFFFFF" />
                  </TactilePressable>
                </>
              )}
            </Animated.View>
          )}
        </ScrollView>

        <GeoGebraMathKeyboard
          visible={keyboardVisible}
          mode="integral"
          coordSystem={studentSpec.coordinateSystem}
          onInsert={handleInsert}
          onBackspace={handleBackspace}
          onClear={handleClear}
          onMoveCursor={handleMoveCursor}
          onSubmit={handleKeyboardSubmit}
          onHide={() => setKeyboardVisible(false)}
          useSystemKeyboard={useSystemKeyboard}
          onToggleSystemKeyboard={() => setUseSystemKeyboard((p) => !p)}
        />
      </View>

      {/* Exercise Picker Modal */}
      <Modal
        visible={pickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalGrabber} />
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Elegir ejercicio</Text>
                <Text style={styles.modalSubtitle}>
                  {completedExerciseIds.length} de {SOLID_EXERCISES_CATALOG.length} completados
                </Text>
              </View>
              <TactilePressable
                style={styles.modalClose}
                hitSlop={6}
                onPress={() => setPickerVisible(false)}
                accessibilityLabel="Cerrar selector"
              >
                <Ionicons name="close" size={ICON_SIZE.lg} color={COLORS.text} />
              </TactilePressable>
            </View>
            <ScrollView style={styles.modalList}>
              {SOLID_EXERCISES_CATALOG.map((ex, idx) => {
                const active = idx === practiceExerciseIndex;
                const done = completedExerciseIds.includes(ex.id);
                return (
                  <TactilePressable
                    key={ex.id}
                    scaleTo={0.98}
                    style={[styles.modalRow, active && styles.modalRowActive]}
                    onPress={() => {
                      setPracticeExerciseIndex(idx);
                      setPickerVisible(false);
                    }}
                  >
                    <View style={[styles.modalNumBadge, active && styles.modalNumBadgeActive]}>
                      <Text style={[styles.modalNum, active && { color: '#FFFFFF' }]}>
                        #{idx + 1}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.modalRowTitle}>{ex.title}</Text>
                      <Text style={styles.modalRowSub}>
                        {CATEGORY_LABELS[ex.category]} · Vol: {ex.exactVolumeLabel}
                      </Text>
                    </View>
                    {done && (
                      <Ionicons name="checkmark-circle" size={18} color={COLORS.success} />
                    )}
                  </TactilePressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  screenSplit: {
    flexDirection: 'row',
  },
  leftSplitPane: {
    flex: 1,
    padding: SPACING.md,
    gap: 8,
  },
  splitViewportWrap: {
    flex: 1,
    minHeight: 200,
  },
  stackedPane: {
    flex: 1,
  },
  rightSplitPane: {
    flex: 1,
    borderLeftWidth: 1,
    borderLeftColor: COLORS.border,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: SPACING.md + 2,
    paddingBottom: 34,
  },
  progressCard: {
    marginBottom: 10,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  pickerTrigger: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.sm,
    paddingHorizontal: 11,
    minHeight: 42,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  pickerTitle: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '800',
    flex: 1,
    marginRight: 4,
  },
  navBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  navBtn: {
    width: 42,
    height: 42,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  progressLabel: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
    fontFamily: MATH_FONT,
    fontVariant: ['tabular-nums'],
  },
  doneTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  doneTag: {
    color: COLORS.success,
    fontSize: 12,
    fontWeight: '700',
  },
  promptCard: {
    marginBottom: 10,
  },
  prompt: {
    ...TYPOGRAPHY.body,
    color: COLORS.text,
    marginBottom: 10,
  },
  eqRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  eqPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  eqText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '600',
    fontFamily: MATH_FONT,
  },
  viewportWrap: {
    marginBottom: 10,
  },
  helperRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  hintBox: {
    backgroundColor: COLORS.warningSoft,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    borderRadius: RADII.md,
    padding: 12,
    gap: 6,
    marginBottom: 10,
  },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  hintText: {
    color: COLORS.text,
    fontSize: 12.5,
    lineHeight: 18,
    flex: 1,
  },
  limitBlock: {
    marginTop: 10,
    paddingLeft: 10,
    borderLeftWidth: 2.5,
  },
  varHeader: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 5,
  },
  pairRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    color: COLORS.text,
    paddingHorizontal: 10,
    minHeight: 42,
    fontSize: 14,
    fontWeight: '600',
    fontFamily: MATH_FONT,
  },
  toText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '700',
    fontFamily: MATH_FONT,
  },
  verifyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primaryBg,
    borderRadius: RADII.md,
    minHeight: 48,
    marginBottom: 12,
  },
  verifyBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  feedbackBox: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 14,
    gap: 8,
    marginBottom: 16,
  },
  feedbackOk: {
    backgroundColor: COLORS.successSoft,
    borderColor: COLORS.successBorder,
  },
  feedbackErr: {
    backgroundColor: COLORS.dangerSoft,
    borderColor: COLORS.dangerBorder,
  },
  feedbackTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  feedbackMsg: {
    color: COLORS.text,
    fontSize: 14.5,
    fontWeight: '800',
    flex: 1,
  },
  tipText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  conceptRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    marginTop: 2,
  },
  conceptNote: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
    flex: 1,
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.successBg,
    borderRadius: RADII.sm,
    minHeight: 44,
    marginTop: 4,
  },
  nextBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.scrim,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '80%',
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: SPACING.md + 2,
  },
  modalGrabber: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.borderStrong,
    alignSelf: 'center',
    marginBottom: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    ...TYPOGRAPHY.title,
  },
  modalSubtitle: {
    ...TYPOGRAPHY.caption,
    marginTop: 2,
  },
  modalClose: {
    width: 38,
    height: 38,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalList: {
    maxHeight: 420,
  },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceInset,
    marginBottom: 8,
  },
  modalRowActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  modalNumBadge: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.xs,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  modalNumBadgeActive: {
    backgroundColor: COLORS.primaryBg,
  },
  modalNum: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '800',
    fontFamily: MATH_FONT,
  },
  modalRowTitle: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '700',
  },
  modalRowSub: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    marginTop: 2,
  },
});
