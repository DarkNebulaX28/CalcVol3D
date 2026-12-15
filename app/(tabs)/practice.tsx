import React, { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { MathKeypad } from '../../src/components/MathKeypad';
import { SolidViewport3D } from '../../src/components/SolidViewport3D';
import {
  CoordinateSystem,
  getVariablesForOrder,
  IntegralOrder,
  IntegralSpec,
} from '../../src/domains/IntegralCalculus';
import { parseConstraint, ParsedConstraint } from '../../src/domains/MathParser';
import { buildSolidFromConstraints } from '../../src/domains/SolidGeometry';
import {
  SOLID_EXERCISES_CATALOG,
  VerificationFeedback,
  verifyStudentIntegral,
} from '../../src/domains/StudyExercises';
import { useWorkspace } from '../../src/state/WorkspaceContext';

type FieldKey =
  | 'outerMin'
  | 'outerMax'
  | 'middleMin'
  | 'middleMax'
  | 'innerMin'
  | 'innerMax'
  | 'integrand';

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
  const { completedExerciseIds, markExerciseCompleted } = useWorkspace();
  const [exIndex, setExIndex] = useState(0);
  const exercise = SOLID_EXERCISES_CATALOG[exIndex];

  const [studentSpec, setStudentSpec] = useState<IntegralSpec>(() =>
    makeBlankSpec(
      exercise.solutionIntegral.coordinateSystem,
      exercise.dimension,
      exercise.solutionIntegral.order
    )
  );
  const [focusedField, setFocusedField] = useState<FieldKey>('outerMin');
  const [hintLevel, setHintLevel] = useState(0);
  const [showXY, setShowXY] = useState(false);
  const [isInteracting3D, setIsInteracting3D] = useState(false);
  const [feedback, setFeedback] = useState<VerificationFeedback | null>(null);

  useEffect(() => {
    setStudentSpec(
      makeBlankSpec(
        exercise.solutionIntegral.coordinateSystem,
        exercise.dimension,
        exercise.solutionIntegral.order
      )
    );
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
      resolution: 24,
      firstOctant: exercise.firstOctant,
    });
  }, [exercise]);

  const updateField = (key: FieldKey, value: string) => {
    if (key === 'integrand') {
      setStudentSpec((p) => ({ ...p, integrand: value }));
      return;
    }
    setStudentSpec((p) => ({
      ...p,
      limits: { ...p.limits, [key]: value },
    }));
  };

  const handleInsert = (token: string) => {
    const cur =
      focusedField === 'integrand'
        ? studentSpec.integrand
        : studentSpec.limits[focusedField] ?? '';
    updateField(focusedField, `${cur}${token}`);
  };

  const handleBackspace = () => {
    const cur =
      focusedField === 'integrand'
        ? studentSpec.integrand
        : studentSpec.limits[focusedField] ?? '';
    if (cur.length > 0) {
      updateField(focusedField, cur.slice(0, -1));
    }
  };

  const handleClear = () => {
    updateField(focusedField, '');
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
  };

  const handleVerify = () => {
    const res = verifyStudentIntegral(exercise, studentSpec);
    setFeedback(res);
    if (res.isCorrect) {
      markExerciseCompleted(exercise.id);
    }
  };

  const revealSolution = () => {
    setStudentSpec(exercise.solutionIntegral);
    setHintLevel(exercise.hints.length);
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      scrollEnabled={!isInteracting3D}
      keyboardShouldPersistTaps="handled"
    >
      {/* Progress bar */}
      <View style={styles.progressCard}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressTitle}>
            Progreso: {completedExerciseIds.length} / {SOLID_EXERCISES_CATALOG.length} sólidos dominados
          </Text>
          <View style={styles.navBtns}>
            <TouchableOpacity
              style={styles.navBtn}
              onPress={() =>
                setExIndex((i) => (i - 1 + SOLID_EXERCISES_CATALOG.length) % SOLID_EXERCISES_CATALOG.length)
              }
            >
              <Text style={styles.navBtnText}>◀ Anterior</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.navBtn}
              onPress={() => setExIndex((i) => (i + 1) % SOLID_EXERCISES_CATALOG.length)}
            >
              <Text style={styles.navBtnText}>Siguiente ▶</Text>
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${(completedExerciseIds.length / SOLID_EXERCISES_CATALOG.length) * 100}%`,
              },
            ]}
          />
        </View>
      </View>

      {/* Exercise Prompt */}
      <View style={styles.card}>
        <View style={styles.titleRow}>
          <Text style={styles.exTitle}>
            #{exIndex + 1} · {exercise.title}
          </Text>
          {completedExerciseIds.includes(exercise.id) && (
            <Text style={styles.doneTag}>✓ Completado</Text>
          )}
        </View>
        <Text style={styles.prompt}>{exercise.prompt}</Text>
        <View style={styles.eqRow}>
          {exercise.equations.map((eq, i) => (
            <View key={i} style={styles.eqPill}>
              <View style={[styles.dot, { backgroundColor: eq.color }]} />
              <Text style={styles.eqText}>{eq.expr}</Text>
            </View>
          ))}
        </View>
      </View>

      <SolidViewport3D
        solidModel={exerciseSolid}
        showXY={showXY}
        height={235}
        subtitle={`Sistema sugerido: ${exercise.category}`}
        onInteractChange={setIsInteracting3D}
      />

      <View style={styles.helperRow}>
        <TouchableOpacity
          style={[styles.helperBtn, showXY && styles.helperBtnActive]}
          onPress={() => setShowXY((p) => !p)}
        >
          <Text style={styles.helperBtnText}>
            {showXY ? 'Ocultar sombra XY' : 'Ver sombra XY'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.helperBtn}
          onPress={() => setHintLevel((h) => Math.min(exercise.hints.length, h + 1))}
        >
          <Text style={styles.helperBtnText}>
            Pedir pista ({hintLevel}/{exercise.hints.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.helperBtn} onPress={revealSolution}>
          <Text style={styles.helperBtnText}>Ver solución</Text>
        </TouchableOpacity>
      </View>

      {hintLevel > 0 && (
        <View style={styles.hintBox}>
          {exercise.hints.slice(0, hintLevel).map((h, i) => (
            <Text key={i} style={styles.hintText}>
              💡 Pista {i + 1}: {h}
            </Text>
          ))}
        </View>
      )}

      {/* Student Limits Form */}
      <View style={styles.card}>
        <Text style={styles.formTitle}>
          Plantea tu integral ({studentSpec.order.replaceAll('_', ' ')})
        </Text>
        <View style={styles.sysRow}>
          <TouchableOpacity
            style={[
              styles.sysChip,
              studentSpec.coordinateSystem === 'cartesian' && styles.sysChipActive,
            ]}
            onPress={() => switchPracticeSystem('cartesian')}
          >
            <Text style={styles.sysChipText}>Cartesianas</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.sysChip,
              studentSpec.coordinateSystem === 'cylindrical' && styles.sysChipActive,
            ]}
            onPress={() => switchPracticeSystem('cylindrical')}
          >
            <Text style={styles.sysChipText}>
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
              <Text style={styles.sysChipText}>Esféricas</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.limitRow}>
          <Text style={styles.varTag}>Externo ({studentSpec.limits.outerVar})</Text>
          <TextInput
            style={[styles.input, focusedField === 'outerMin' && styles.inputFocused]}
            value={studentSpec.limits.outerMin}
            onFocus={() => setFocusedField('outerMin')}
            onChangeText={(t) => updateField('outerMin', t)}
            placeholder="min"
            placeholderTextColor="#64748B"
            autoCapitalize="none"
          />
          <Text style={styles.toText}>a</Text>
          <TextInput
            style={[styles.input, focusedField === 'outerMax' && styles.inputFocused]}
            value={studentSpec.limits.outerMax}
            onFocus={() => setFocusedField('outerMax')}
            onChangeText={(t) => updateField('outerMax', t)}
            placeholder="max"
            placeholderTextColor="#64748B"
            autoCapitalize="none"
          />
        </View>

        <View style={styles.limitRow}>
          <Text style={styles.varTag}>Medio ({studentSpec.limits.middleVar})</Text>
          <TextInput
            style={[styles.input, focusedField === 'middleMin' && styles.inputFocused]}
            value={studentSpec.limits.middleMin}
            onFocus={() => setFocusedField('middleMin')}
            onChangeText={(t) => updateField('middleMin', t)}
            placeholder="min"
            placeholderTextColor="#64748B"
            autoCapitalize="none"
          />
          <Text style={styles.toText}>a</Text>
          <TextInput
            style={[styles.input, focusedField === 'middleMax' && styles.inputFocused]}
            value={studentSpec.limits.middleMax}
            onFocus={() => setFocusedField('middleMax')}
            onChangeText={(t) => updateField('middleMax', t)}
            placeholder="max"
            placeholderTextColor="#64748B"
            autoCapitalize="none"
          />
        </View>

        {studentSpec.dimension === 'triple' && (
          <View style={styles.limitRow}>
            <Text style={styles.varTag}>Interno ({studentSpec.limits.innerVar})</Text>
            <TextInput
              style={[styles.input, focusedField === 'innerMin' && styles.inputFocused]}
              value={studentSpec.limits.innerMin ?? ''}
              onFocus={() => setFocusedField('innerMin')}
              onChangeText={(t) => updateField('innerMin', t)}
              placeholder="min"
              placeholderTextColor="#64748B"
              autoCapitalize="none"
            />
            <Text style={styles.toText}>a</Text>
            <TextInput
              style={[styles.input, focusedField === 'innerMax' && styles.inputFocused]}
              value={studentSpec.limits.innerMax ?? ''}
              onFocus={() => setFocusedField('innerMax')}
              onChangeText={(t) => updateField('innerMax', t)}
              placeholder="max"
              placeholderTextColor="#64748B"
              autoCapitalize="none"
            />
          </View>
        )}

        <View style={styles.limitRow}>
          <Text style={styles.varTag}>Integrando f</Text>
          <TextInput
            style={[styles.input, focusedField === 'integrand' && styles.inputFocused]}
            value={studentSpec.integrand}
            onFocus={() => setFocusedField('integrand')}
            onChangeText={(t) => updateField('integrand', t)}
            placeholder="1"
            placeholderTextColor="#64748B"
            autoCapitalize="none"
          />
        </View>
      </View>

      <MathKeypad
        onInsert={handleInsert}
        onBackspace={handleBackspace}
        onClear={handleClear}
      />

      <TouchableOpacity style={styles.verifyBtn} onPress={handleVerify}>
        <Text style={styles.verifyBtnText}>Verificar mis límites</Text>
      </TouchableOpacity>

      {feedback && (
        <View
          style={[
            styles.feedbackBox,
            feedback.isCorrect ? styles.feedbackOk : styles.feedbackErr,
          ]}
        >
          <Text style={styles.feedbackMsg}>{feedback.message}</Text>
          {feedback.diagnosticTips.map((tip, i) => (
            <Text key={i} style={styles.tipText}>
              • {tip}
            </Text>
          ))}
          {feedback.isCorrect && (
            <Text style={styles.conceptNote}>📘 {exercise.conceptNote}</Text>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#090E1A',
  },
  content: {
    padding: 14,
    paddingBottom: 34,
  },
  progressCard: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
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
  progressTitle: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  navBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  navBtn: {
    backgroundColor: '#1E293B',
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  navBtnText: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '700',
  },
  progressTrack: {
    height: 6,
    backgroundColor: '#1E293B',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#10B981',
  },
  card: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
    padding: 12,
    marginBottom: 10,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  exTitle: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '800',
    flex: 1,
  },
  doneTag: {
    color: '#34D399',
    fontSize: 12,
    fontWeight: '700',
  },
  prompt: {
    color: '#CBD5E1',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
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
    backgroundColor: '#090E1A',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  eqText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
  },
  helperRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  helperBtn: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: 9,
    paddingVertical: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  helperBtnActive: {
    backgroundColor: '#0284C7',
    borderColor: '#38BDF8',
  },
  helperBtnText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '700',
  },
  hintBox: {
    backgroundColor: 'rgba(251, 191, 36, 0.1)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.35)',
    padding: 10,
    marginBottom: 10,
    gap: 4,
  },
  hintText: {
    color: '#FDE68A',
    fontSize: 12,
    lineHeight: 17,
  },
  formTitle: {
    color: '#38BDF8',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  sysRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 6,
  },
  sysChip: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: 8,
    paddingVertical: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  sysChipActive: {
    backgroundColor: '#0284C7',
    borderColor: '#38BDF8',
  },
  sysChipText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '700',
  },
  limitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 7,
  },
  varTag: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '700',
    width: 96,
  },
  input: {
    flex: 1,
    backgroundColor: '#090E1A',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
    color: '#F8FAFC',
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    fontWeight: '600',
  },
  inputFocused: {
    borderColor: '#38BDF8',
  },
  toText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '700',
  },
  verifyBtn: {
    backgroundColor: '#10B981',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginBottom: 12,
  },
  verifyBtnText: {
    color: '#052E16',
    fontSize: 15,
    fontWeight: '800',
  },
  feedbackBox: {
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    gap: 5,
  },
  feedbackOk: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderColor: 'rgba(16, 185, 129, 0.45)',
  },
  feedbackErr: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: 'rgba(239, 68, 68, 0.45)',
  },
  feedbackMsg: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  tipText: {
    color: '#CBD5E1',
    fontSize: 12,
    lineHeight: 17,
  },
  conceptNote: {
    color: '#93C5FD',
    fontSize: 12,
    marginTop: 4,
    lineHeight: 17,
  },
});
