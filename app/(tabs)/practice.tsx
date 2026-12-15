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
  TouchableOpacity,
  View,
} from 'react-native';
import { GeoGebraMathKeyboard } from '../../src/components/GeoGebraMathKeyboard';
import {
  FormulaFieldKey,
  IntegralFormulaCard,
} from '../../src/components/IntegralFormulaCard';
import { SolidViewport3D } from '../../src/components/SolidViewport3D';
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
import { useWorkspace } from '../../src/state/WorkspaceContext';
import { CATEGORY_LABELS, COLORS, MATH_FONT, RADII } from '../../src/theme/tokens';
import { useResponsiveLayout } from '../../src/theme/useResponsiveLayout';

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
  const {
    completedExerciseIds,
    markExerciseCompleted,
    practiceExerciseIndex,
    setPracticeExerciseIndex,
  } = useWorkspace();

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
      resolution: 26,
      firstOctant: exercise.firstOctant,
    });
  }, [exercise]);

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
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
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

  const renderLimitPair = (
    varName: string,
    labelPrefix: string,
    accent: string,
    minKey: FormulaFieldKey,
    maxKey: FormulaFieldKey
  ) => (
    <View style={styles.limitBlock}>
      <Text style={[styles.varHeader, { color: accent }]}>
        {labelPrefix} ({formatMathPretty(varName)})
      </Text>
      <View style={styles.pairRow}>
        <TextInput
          style={[styles.input, focusedField === minKey && { borderColor: accent }]}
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
          style={[styles.input, focusedField === maxKey && { borderColor: accent }]}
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
    <View style={styles.card}>
      <Text style={styles.prompt}>{exercise.prompt}</Text>
      <View style={styles.eqRow}>
        {exercise.equations.map((eq, i) => (
          <View key={i} style={styles.eqPill}>
            <View style={[styles.dot, { backgroundColor: eq.color }]} />
            <Text style={styles.eqText}>{formatMathPretty(eq.expr)}</Text>
          </View>
        ))}
      </View>
    </View>
  );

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
            <TouchableOpacity
              style={[styles.helperBtn, showXY && styles.helperBtnActive]}
              onPress={() => setShowXY((p) => !p)}
            >
              <Ionicons
                name="layers-outline"
                size={15}
                color={showXY ? '#FFFFFF' : COLORS.primary}
              />
              <Text style={[styles.helperBtnText, showXY && { color: '#FFFFFF' }]}>
                {showXY ? 'Ocultar sombra XY' : 'Sombra XY'}
              </Text>
            </TouchableOpacity>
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
        <View style={styles.progressCard}>
          <View style={styles.progressHeader}>
            <TouchableOpacity
              style={styles.pickerTrigger}
              onPress={() => setPickerVisible(true)}
            >
              <Text style={styles.pickerTitle} numberOfLines={1}>
                #{practiceExerciseIndex + 1} · {exercise.title}
              </Text>
              <Ionicons name="chevron-down" size={16} color={COLORS.primary} />
            </TouchableOpacity>

            <View style={styles.navBtns}>
              <TouchableOpacity
                style={styles.navBtn}
                onPress={() =>
                  setPracticeExerciseIndex(
                    (practiceExerciseIndex - 1 + SOLID_EXERCISES_CATALOG.length) %
                      SOLID_EXERCISES_CATALOG.length
                  )
                }
                accessibilityLabel="Ejercicio anterior"
              >
                <Ionicons name="chevron-back" size={18} color={COLORS.text} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.navBtn}
                onPress={() =>
                  setPracticeExerciseIndex(
                    (practiceExerciseIndex + 1) % SOLID_EXERCISES_CATALOG.length
                  )
                }
                accessibilityLabel="Siguiente ejercicio"
              >
                <Ionicons name="chevron-forward" size={18} color={COLORS.text} />
              </TouchableOpacity>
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
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${
                    (completedExerciseIds.length / SOLID_EXERCISES_CATALOG.length) * 100
                  }%`,
                },
              ]}
            />
          </View>
        </View>

        {/* Prompt & 3D Viewport in Portrait */}
        {!isSplitView && (
          <>
            {promptCardNode}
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
          </>
        )}

        <View style={styles.helperRow}>
          {!isSplitView && (
            <TouchableOpacity
              style={[styles.helperBtn, showXY && styles.helperBtnActive]}
              onPress={() => setShowXY((p) => !p)}
            >
              <Ionicons
                name="layers-outline"
                size={15}
                color={showXY ? '#FFFFFF' : COLORS.primary}
              />
              <Text style={[styles.helperBtnText, showXY && { color: '#FFFFFF' }]}>
                Sombra XY
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.helperBtn}
            onPress={() => setHintLevel((h) => Math.min(exercise.hints.length, h + 1))}
          >
            <Ionicons name="bulb-outline" size={15} color={COLORS.warning} />
            <Text style={styles.helperBtnText}>
              Pista ({hintLevel}/{exercise.hints.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.helperBtn} onPress={revealSolution}>
            <Ionicons name="key-outline" size={15} color={COLORS.textMuted} />
            <Text style={styles.helperBtnText}>Solución</Text>
          </TouchableOpacity>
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
        <View style={styles.card}>
          <Text style={styles.formTitle}>
            Sistema y límites ({formatMathPretty(studentSpec.order.replaceAll('_', ' '))})
          </Text>

          <View style={styles.sysRow}>
            <TouchableOpacity
              style={[
                styles.sysChip,
                studentSpec.coordinateSystem === 'cartesian' && styles.sysChipActive,
              ]}
              onPress={() => switchPracticeSystem('cartesian')}
            >
              <Text
                style={[
                  styles.sysChipText,
                  studentSpec.coordinateSystem === 'cartesian' && { color: '#FFFFFF' },
                ]}
              >
                Cartesianas
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.sysChip,
                studentSpec.coordinateSystem === 'cylindrical' && styles.sysChipActive,
              ]}
              onPress={() => switchPracticeSystem('cylindrical')}
            >
              <Text
                style={[
                  styles.sysChipText,
                  studentSpec.coordinateSystem === 'cylindrical' && { color: '#FFFFFF' },
                ]}
              >
                {exercise.dimension === 'double' ? 'Polares' : 'Cilíndricas'}
              </Text>
            </TouchableOpacity>
            {exercise.dimension === 'triple' && (
              <TouchableOpacity
                style={[
                  styles.sysChip,
                  studentSpec.coordinateSystem === 'spherical' && styles.sysChipActive,
                ]}
                onPress={() => switchPracticeSystem('spherical')}
              >
                <Text
                  style={[
                    styles.sysChipText,
                    studentSpec.coordinateSystem === 'spherical' && { color: '#FFFFFF' },
                  ]}
                >
                  Esféricas
                </Text>
              </TouchableOpacity>
            )}
          </View>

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

          <View style={styles.limitBlock}>
            <Text style={styles.varHeader}>Integrando f</Text>
            <TextInput
              style={[
                styles.input,
                focusedField === 'integrand' && { borderColor: COLORS.primary },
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
        </View>

        <TactilePressable style={styles.verifyBtn} onPress={handleVerify}>
          <Ionicons name="checkmark-done" size={20} color="#FFFFFF" />
          <Text style={styles.verifyBtnText}>Verificar mis límites</Text>
        </TactilePressable>

        {feedback && (
          <View
            style={[
              styles.feedbackBox,
              feedback.isCorrect ? styles.feedbackOk : styles.feedbackErr,
            ]}
          >
            <View style={styles.feedbackTitleRow}>
              <Ionicons
                name={feedback.isCorrect ? 'checkmark-circle' : 'alert-circle'}
                size={20}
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
                  <Text style={styles.nextBtnText}>Siguiente ejercicio →</Text>
                </TactilePressable>
              </>
            )}
          </View>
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
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Elegir ejercicio</Text>
              <TouchableOpacity
                style={styles.modalClose}
                onPress={() => setPickerVisible(false)}
              >
                <Ionicons name="close" size={20} color={COLORS.text} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalList}>
              {SOLID_EXERCISES_CATALOG.map((ex, idx) => {
                const active = idx === practiceExerciseIndex;
                const done = completedExerciseIds.includes(ex.id);
                return (
                  <TouchableOpacity
                    key={ex.id}
                    style={[styles.modalRow, active && styles.modalRowActive]}
                    onPress={() => {
                      setPracticeExerciseIndex(idx);
                      setPickerVisible(false);
                    }}
                  >
                    <Text style={styles.modalNum}>#{idx + 1}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.modalRowTitle}>{ex.title}</Text>
                      <Text style={styles.modalRowSub}>
                        {CATEGORY_LABELS[ex.category]} · Vol: {ex.exactVolumeLabel}
                      </Text>
                    </View>
                    {done && (
                      <Ionicons name="checkmark-circle" size={18} color={COLORS.success} />
                    )}
                  </TouchableOpacity>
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
    padding: 12,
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
    padding: 14,
    paddingBottom: 34,
  },
  progressCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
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
    paddingHorizontal: 10,
    minHeight: 40,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  pickerTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
    flex: 1,
    marginRight: 4,
  },
  navBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  navBtn: {
    width: 40,
    height: 40,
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
  progressTrack: {
    height: 6,
    backgroundColor: COLORS.border,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.success,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    marginBottom: 10,
  },
  prompt: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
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
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: COLORS.border,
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
  helperRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    marginBottom: 10,
  },
  helperBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 5,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.sm,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  helperBtnActive: {
    backgroundColor: COLORS.primaryBg,
    borderColor: COLORS.primary,
  },
  helperBtnText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  hintBox: {
    backgroundColor: 'rgba(251, 191, 36, 0.1)',
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.35)',
    padding: 10,
    marginBottom: 10,
    gap: 6,
  },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  hintText: {
    color: '#FDE68A',
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
  formTitle: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  sysRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 4,
  },
  sysChip: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.sm,
    minHeight: 38,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  sysChipActive: {
    backgroundColor: COLORS.primaryBg,
    borderColor: COLORS.primary,
  },
  sysChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  limitBlock: {
    marginTop: 10,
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
    gap: 8,
    backgroundColor: COLORS.successBg,
    borderRadius: RADII.md,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  verifyBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  feedbackBox: {
    borderRadius: RADII.md,
    padding: 12,
    borderWidth: 1,
    gap: 6,
  },
  feedbackOk: {
    backgroundColor: 'rgba(4, 120, 87, 0.16)',
    borderColor: 'rgba(52, 211, 153, 0.45)',
  },
  feedbackErr: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: 'rgba(239, 68, 68, 0.45)',
  },
  feedbackTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  feedbackMsg: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
    lineHeight: 19,
  },
  tipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  conceptRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 4,
  },
  conceptNote: {
    color: COLORS.primary,
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
  nextBtn: {
    marginTop: 6,
    backgroundColor: COLORS.primaryBg,
    borderRadius: RADII.sm,
    minHeight: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nextBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    maxHeight: '78%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  modalClose: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalList: {
    padding: 10,
  },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: RADII.md,
    marginBottom: 6,
    backgroundColor: COLORS.surfaceInset,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalRowActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.surfaceElevated,
  },
  modalNum: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '800',
    width: 28,
  },
  modalRowTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  modalRowSub: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
});
