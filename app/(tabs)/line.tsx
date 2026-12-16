import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { GeoGebraMathKeyboard } from '../../src/components/GeoGebraMathKeyboard';
import { SolidViewport3D } from '../../src/components/SolidViewport3D';
import { StepByStepGuide } from '../../src/components/StepByStepGuide';
import { TactilePressable } from '../../src/components/TactilePressable';
import {
  buildLineIntegralOverlay3D,
  evaluateLineIntegral,
  LINE_INTEGRAL_PRESETS,
  LineIntegralMode,
} from '../../src/domains/LineIntegrals';
import {
  formatMathPretty,
  insertAtCursor,
  smartBackspace,
} from '../../src/domains/MathParser';
import { useDebouncedValue } from '../../src/state/useDebouncedValue';
import { useWorkspace } from '../../src/state/WorkspaceContext';
import { COLORS, MATH_FONT, RADII } from '../../src/theme/tokens';
import { useResponsiveLayout } from '../../src/theme/useResponsiveLayout';

type LineFieldKey =
  | 'xExpr'
  | 'yExpr'
  | 'zExpr'
  | 'tMin'
  | 'tMax'
  | 'scalarIntegrand'
  | 'pExpr'
  | 'qExpr'
  | 'rExpr';

export default function LineIntegralsScreen() {
  const {
    lineIntegralSpec,
    setLineIntegralSpec,
    activeLinePresetId,
    loadLinePreset,
  } = useWorkspace();

  const [focusedField, setFocusedField] = useState<LineFieldKey>('xExpr');
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [useSystemKeyboard, setUseSystemKeyboard] = useState(false);
  const [viewportExpanded, setViewportExpanded] = useState(false);
  const [isInteracting3D, setIsInteracting3D] = useState(false);
  const { isSplitView, isTablet } = useResponsiveLayout();

  const cursorMapRef = useRef<Partial<Record<LineFieldKey, number>>>({});
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  // Prevent orphaned focusedField when switching between scalar and vector
  useEffect(() => {
    if (
      lineIntegralSpec.mode === 'scalar' &&
      (focusedField === 'pExpr' || focusedField === 'qExpr' || focusedField === 'rExpr')
    ) {
      setFocusedField('scalarIntegrand');
    } else if (
      lineIntegralSpec.mode === 'vector' &&
      focusedField === 'scalarIntegrand'
    ) {
      setFocusedField('pExpr');
    }
  }, [lineIntegralSpec.mode, focusedField]);

  const lineDebounce = useDebouncedValue(lineIntegralSpec, 280);

  const result = useMemo(
    () => evaluateLineIntegral(lineDebounce.value),
    [lineDebounce.value]
  );

  const lineOverlay = useMemo(
    () => buildLineIntegralOverlay3D(lineDebounce.value, 96),
    [lineDebounce.value]
  );

  const getFieldValue = (key: LineFieldKey): string => {
    switch (key) {
      case 'xExpr':
        return lineIntegralSpec.curve.xExpr;
      case 'yExpr':
        return lineIntegralSpec.curve.yExpr;
      case 'zExpr':
        return lineIntegralSpec.curve.zExpr;
      case 'tMin':
        return lineIntegralSpec.curve.tMin;
      case 'tMax':
        return lineIntegralSpec.curve.tMax;
      case 'scalarIntegrand':
        return lineIntegralSpec.scalarIntegrand;
      case 'pExpr':
        return lineIntegralSpec.vectorField.pExpr;
      case 'qExpr':
        return lineIntegralSpec.vectorField.qExpr;
      case 'rExpr':
        return lineIntegralSpec.vectorField.rExpr;
    }
  };

  const setFieldValue = (key: LineFieldKey, val: string) => {
    setLineIntegralSpec((prev) => {
      if (key === 'scalarIntegrand') {
        return { ...prev, scalarIntegrand: val };
      }
      if (key === 'pExpr' || key === 'qExpr' || key === 'rExpr') {
        return {
          ...prev,
          vectorField: { ...prev.vectorField, [key]: val },
        };
      }
      return {
        ...prev,
        curve: { ...prev.curve, [key]: val },
      };
    });
  };

  const handleFieldFocus = (key: LineFieldKey) => {
    setFocusedField(key);
    setKeyboardVisible(true);
    const val = getFieldValue(key);
    if (cursorMapRef.current[key] === undefined) {
      cursorMapRef.current[key] = val.length;
    }
  };

  const handleInsertToken = (token: string, cursorBackOffset = 0) => {
    const cur = getFieldValue(focusedField);
    const pos = cursorMapRef.current[focusedField] ?? cur.length;
    const { text, cursor } = insertAtCursor(cur, pos, token, cursorBackOffset);
    cursorMapRef.current[focusedField] = cursor;
    setFieldValue(focusedField, text);
  };

  const handleBackspace = () => {
    const cur = getFieldValue(focusedField);
    const pos = cursorMapRef.current[focusedField] ?? cur.length;
    const { text, cursor } = smartBackspace(cur, pos);
    cursorMapRef.current[focusedField] = cursor;
    setFieldValue(focusedField, text);
  };

  const handleClear = () => {
    cursorMapRef.current[focusedField] = 0;
    setFieldValue(focusedField, '');
  };

  const handleMoveCursor = (delta: -1 | 1) => {
    const cur = getFieldValue(focusedField);
    const pos = cursorMapRef.current[focusedField] ?? cur.length;
    cursorMapRef.current[focusedField] = Math.max(0, Math.min(cur.length, pos + delta));
  };

  const handleSubmitField = () => {
    lineDebounce.flush();
    const order: LineFieldKey[] =
      lineIntegralSpec.mode === 'scalar'
        ? ['xExpr', 'yExpr', 'zExpr', 'tMin', 'tMax', 'scalarIntegrand']
        : ['xExpr', 'yExpr', 'zExpr', 'tMin', 'tMax', 'pExpr', 'qExpr', 'rExpr'];
    const idx = order.indexOf(focusedField);
    if (idx >= 0 && idx < order.length - 1) {
      setFocusedField(order[idx + 1]);
    } else {
      setKeyboardVisible(false);
    }
  };

  const switchMode = (mode: LineIntegralMode) => {
    setLineIntegralSpec((prev) => ({ ...prev, mode }));
    lineDebounce.flush();
  };

  const viewportSubtitle = result.isValid
    ? `${lineIntegralSpec.mode === 'scalar' ? '∫ f ds' : '∫ F·dr'} ≈ ${Number(result.value.toFixed(3))}`
    : 'Curva 3D';

  const renderMathInput = (
    key: LineFieldKey,
    label: string,
    placeholder: string,
    accentColor = COLORS.primary
  ) => {
    const val = getFieldValue(key);
    const isFocused = focusedField === key && keyboardVisible;
    return (
      <View style={styles.fieldRow}>
        <View style={[styles.fieldLabelPill, { borderColor: accentColor }]}>
          <Text style={[styles.fieldLabelText, { color: accentColor }]}>{label}</Text>
        </View>
        <TextInput
          style={[styles.mathInput, isFocused && styles.mathInputFocused]}
          value={isFocused ? val : formatMathPretty(val)}
          placeholder={placeholder}
          placeholderTextColor={COLORS.textSubtle}
          autoCapitalize="none"
          autoCorrect={false}
          showSoftInputOnFocus={useSystemKeyboard}
          onFocus={() => handleFieldFocus(key)}
          onSelectionChange={(e) => {
            cursorMapRef.current[key] = e.nativeEvent.selection.start;
          }}
          onChangeText={(txt) => setFieldValue(key, txt)}
        />
      </View>
    );
  };

  const legendNode = (
    <View style={styles.legendRow}>
      <View style={styles.legendChip}>
        <View style={[styles.legendDot, { backgroundColor: '#38BDF8' }]} />
        <Text style={styles.legendText}>Curva C</Text>
      </View>
      <View style={styles.legendChip}>
        <View style={[styles.legendDot, { backgroundColor: '#FBBF24' }]} />
        <Text style={styles.legendText}>Orientación r&apos;(t)</Text>
      </View>
      {lineIntegralSpec.mode === 'vector' ? (
        <>
          <View style={styles.legendChip}>
            <View style={[styles.legendDot, { backgroundColor: '#34D399' }]} />
            <Text style={styles.legendText}>+ Trabajo</Text>
          </View>
          <View style={styles.legendChip}>
            <View style={[styles.legendDot, { backgroundColor: '#FB7185' }]} />
            <Text style={styles.legendText}>− Trabajo</Text>
          </View>
        </>
      ) : (
        <View style={styles.legendChip}>
          <View style={[styles.legendDot, { backgroundColor: 'rgba(56, 189, 248, 0.55)' }]} />
          <Text style={styles.legendText}>Cortina: f(r(t))</Text>
        </View>
      )}
    </View>
  );

  const resultNode = result.isValid ? (
    <View style={styles.resultCard}>
      <View style={styles.resultTopRow}>
        <Text style={styles.resultNotation}>
          {lineIntegralSpec.mode === 'scalar'
            ? result.isClosedCurve
              ? '∮_C f(x,y,z) ds'
              : '∫_C f(x,y,z) ds'
            : result.isClosedCurve
              ? '∮_C F · dr'
              : '∫_C F · dr'}
        </Text>
        <View style={styles.resultBadges}>
          {result.isClosedCurve && (
            <View style={styles.closedBadge}>
              <Text style={styles.closedBadgeText}>Curva cerrada</Text>
            </View>
          )}
          <View style={styles.arcBadge}>
            <Text style={styles.arcBadgeText}>
              L ≈ {result.arcLength.toFixed(4)}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.resultValueRow}>
        <Text style={styles.resultValue}>
          ≈ {result.value.toFixed(5)}
        </Text>
        {result.formattedExactHint && (
          <View style={styles.exactPill}>
            <Text style={styles.exactText}>
              {result.formattedExactHint}
            </Text>
          </View>
        )}
      </View>

      {lineIntegralSpec.mode === 'vector' &&
        result.isClosedCurve &&
        Math.abs(result.value) < 1e-4 && (
          <View style={styles.conservativeNote}>
            <Ionicons name="checkmark-circle" size={15} color={COLORS.success} />
            <Text style={styles.conservativeText}>
              Circulación nula — compatible con campo conservativo
            </Text>
          </View>
        )}
    </View>
  ) : (
    <View style={styles.errorCard}>
      <Ionicons name="alert-circle" size={18} color={COLORS.dangerText} />
      <Text style={styles.errorText}>{result.error}</Text>
    </View>
  );

  return (
    <View style={[styles.root, isSplitView && styles.rootSplit]}>
      {isSplitView && (
        <View style={[styles.leftSplitPane, isTablet && { flex: 1.18 }]}>
          <SolidViewport3D
            lineOverlay={lineOverlay}
            keyMarkers={result.metrics?.keyMarkers}
            fillContainer={true}
            subtitle={viewportSubtitle}
            isUpdating={lineDebounce.isPending}
            onInteractChange={setIsInteracting3D}
          />
          {legendNode}
          {resultNode}
        </View>
      )}

      <View style={isSplitView ? styles.rightSplitPane : styles.stackedPane}>
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          scrollEnabled={!isInteracting3D}
        >
          {!isSplitView && (
            <>
              <SolidViewport3D
                lineOverlay={lineOverlay}
                keyMarkers={result.metrics?.keyMarkers}
                height={viewportExpanded ? 360 : 240}
                subtitle={viewportSubtitle}
                isUpdating={lineDebounce.isPending}
                isExpanded={viewportExpanded}
                onToggleExpand={() => setViewportExpanded((v) => !v)}
                onInteractChange={setIsInteracting3D}
              />
              {legendNode}
            </>
          )}

          {/* Classic Presets Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.presetsStrip}
        >
          {LINE_INTEGRAL_PRESETS.map((preset) => {
            const active = activeLinePresetId === preset.id;
            return (
              <TactilePressable
                key={preset.id}
                style={[styles.presetChip, active && styles.presetChipActive]}
                onPress={() => {
                  loadLinePreset(preset);
                  lineDebounce.flush();
                }}
              >
                <View style={styles.presetHeader}>
                  <Text style={[styles.presetBadge, preset.mode === 'vector' && styles.presetBadgeVec]}>
                    {preset.mode === 'scalar' ? '∫ f ds' : '∫ F·dr'}
                  </Text>
                </View>
                <Text style={[styles.presetTitle, active && styles.presetTitleActive]}>
                  {preset.title}
                </Text>
                <Text style={styles.presetSub} numberOfLines={1}>
                  {preset.subtitle}
                </Text>
              </TactilePressable>
            );
          })}
        </ScrollView>

        {/* Scalar vs Vector Mode Switch */}
        <View style={styles.modeSwitch}>
          <TactilePressable
            style={[
              styles.modeBtn,
              lineIntegralSpec.mode === 'scalar' && styles.modeBtnActive,
            ]}
            onPress={() => switchMode('scalar')}
          >
            <Text
              style={[
                styles.modeBtnText,
                lineIntegralSpec.mode === 'scalar' && styles.modeBtnTextActive,
              ]}
            >
              Escalar (∫ f ds)
            </Text>
          </TactilePressable>
          <TactilePressable
            style={[
              styles.modeBtn,
              lineIntegralSpec.mode === 'vector' && styles.modeBtnActive,
            ]}
            onPress={() => switchMode('vector')}
          >
            <Text
              style={[
                styles.modeBtnText,
                lineIntegralSpec.mode === 'vector' && styles.modeBtnTextActive,
              ]}
            >
              Vectorial (∫ F·dr)
            </Text>
          </TactilePressable>
        </View>

        {/* Live Result Card */}
        {!isSplitView && resultNode}

        {/* Key Numbers of Curve */}
        {result.isValid && result.metrics && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Números clave de la curva C</Text>
            <View style={styles.curveMetricsGrid}>
              <View style={styles.curveMetricItem}>
                <Text style={styles.curveMetricLabel}>Inicio r(a)</Text>
                <Text style={[styles.curveMetricVal, { color: COLORS.success }]}>
                  ({Number(result.metrics.startPoint[0].toFixed(2))},{' '}
                  {Number(result.metrics.startPoint[1].toFixed(2))},{' '}
                  {Number(result.metrics.startPoint[2].toFixed(2))})
                </Text>
              </View>
              <View style={styles.curveMetricItem}>
                <Text style={styles.curveMetricLabel}>Fin r(b)</Text>
                <Text style={[styles.curveMetricVal, { color: COLORS.pink }]}>
                  ({Number(result.metrics.endPoint[0].toFixed(2))},{' '}
                  {Number(result.metrics.endPoint[1].toFixed(2))},{' '}
                  {Number(result.metrics.endPoint[2].toFixed(2))})
                </Text>
              </View>
              <View style={styles.curveMetricItem}>
                <Text style={styles.curveMetricLabel}>Longitud L</Text>
                <Text style={styles.curveMetricVal}>
                  {Number(result.arcLength.toFixed(4))} u
                </Text>
              </View>
              <View style={styles.curveMetricItem}>
                <Text style={styles.curveMetricLabel}>Rapidez ‖r&apos;‖</Text>
                <Text style={styles.curveMetricVal}>
                  [{Number(result.metrics.minSpeed.toFixed(2))},{' '}
                  {Number(result.metrics.maxSpeed.toFixed(2))}]
                </Text>
              </View>
            </View>
            <Text style={styles.curveBoundsText}>
              Rangos: X [{Number(result.metrics.actualBounds.minX.toFixed(2))},{' '}
              {Number(result.metrics.actualBounds.maxX.toFixed(2))}] · Y [
              {Number(result.metrics.actualBounds.minY.toFixed(2))},{' '}
              {Number(result.metrics.actualBounds.maxY.toFixed(2))}] · Z [
              {Number(result.metrics.actualBounds.minZ.toFixed(2))},{' '}
              {Number(result.metrics.actualBounds.maxZ.toFixed(2))}]
            </Text>
          </View>
        )}

        {/* Curve Parameterization Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Parametrización de la curva r(t)</Text>
          {renderMathInput('xExpr', 'x(t) =', 'cos(t)', '#F87171')}
          {renderMathInput('yExpr', 'y(t) =', 'sin(t)', '#34D399')}
          {renderMathInput('zExpr', 'z(t) =', 't', '#38BDF8')}

          <View style={styles.intervalRow}>
            <Text style={styles.intervalLabel}>t ∈ [</Text>
            <TextInput
              style={[
                styles.boundInput,
                focusedField === 'tMin' && keyboardVisible && styles.mathInputFocused,
              ]}
              value={
                focusedField === 'tMin' && keyboardVisible
                  ? lineIntegralSpec.curve.tMin
                  : formatMathPretty(lineIntegralSpec.curve.tMin)
              }
              placeholder="0"
              placeholderTextColor={COLORS.textSubtle}
              autoCapitalize="none"
              autoCorrect={false}
              showSoftInputOnFocus={useSystemKeyboard}
              onFocus={() => handleFieldFocus('tMin')}
              onSelectionChange={(e) => {
                cursorMapRef.current.tMin = e.nativeEvent.selection.start;
              }}
              onChangeText={(txt) => setFieldValue('tMin', txt)}
            />
            <Text style={styles.intervalLabel}>,</Text>
            <TextInput
              style={[
                styles.boundInput,
                focusedField === 'tMax' && keyboardVisible && styles.mathInputFocused,
              ]}
              value={
                focusedField === 'tMax' && keyboardVisible
                  ? lineIntegralSpec.curve.tMax
                  : formatMathPretty(lineIntegralSpec.curve.tMax)
              }
              placeholder="2*pi"
              placeholderTextColor={COLORS.textSubtle}
              autoCapitalize="none"
              autoCorrect={false}
              showSoftInputOnFocus={useSystemKeyboard}
              onFocus={() => handleFieldFocus('tMax')}
              onSelectionChange={(e) => {
                cursorMapRef.current.tMax = e.nativeEvent.selection.start;
              }}
              onChangeText={(txt) => setFieldValue('tMax', txt)}
            />
            <Text style={styles.intervalLabel}>]</Text>
          </View>
        </View>

        {/* Integrand / Vector Field Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            {lineIntegralSpec.mode === 'scalar'
              ? 'Función escalar f(x, y, z)'
              : 'Campo vectorial F(x, y, z) = (P, Q, R)'}
          </Text>
          {lineIntegralSpec.mode === 'scalar' ? (
            renderMathInput('scalarIntegrand', 'f =', '1', COLORS.primary)
          ) : (
            <>
              {renderMathInput('pExpr', 'P (î) =', '-y', '#F87171')}
              {renderMathInput('qExpr', 'Q (ĵ) =', 'x', '#34D399')}
              {renderMathInput('rExpr', 'R (k̂) =', '0', '#38BDF8')}
            </>
          )}
        </View>

        {/* Step by Step Guide */}
        {result.isValid && result.steps.length > 0 && (
          <StepByStepGuide
            title="Procedimiento de integral de línea"
            steps={result.steps}
            defaultExpanded={true}
            defaultMode="guided"
          />
        )}
      </ScrollView>

      <GeoGebraMathKeyboard
        visible={keyboardVisible}
        mode="line"
        onInsert={handleInsertToken}
        onBackspace={handleBackspace}
        onClear={handleClear}
        onMoveCursor={handleMoveCursor}
        onSubmit={handleSubmitField}
        onHide={() => {
          lineDebounce.flush();
          setKeyboardVisible(false);
        }}
        useSystemKeyboard={useSystemKeyboard}
        onToggleSystemKeyboard={() => setUseSystemKeyboard((v) => !v)}
      />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  rootSplit: {
    flexDirection: 'row',
  },
  leftSplitPane: {
    flex: 1,
    padding: 12,
    gap: 10,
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
    padding: 12,
    gap: 10,
    paddingBottom: 28,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  legendChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  presetsStrip: {
    gap: 8,
    paddingVertical: 2,
  },
  presetChip: {
    width: 152,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    gap: 3,
  },
  presetChipActive: {
    borderColor: COLORS.primary,
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
  },
  presetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  presetBadge: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: '800',
    fontFamily: MATH_FONT,
  },
  presetBadgeVec: {
    color: COLORS.success,
  },
  presetTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  presetTitleActive: {
    color: '#FFFFFF',
  },
  presetSub: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBtnActive: {
    backgroundColor: COLORS.primaryBg,
  },
  modeBtnText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  modeBtnTextActive: {
    color: '#FFFFFF',
  },
  resultCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 12,
    gap: 8,
  },
  resultTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  resultNotation: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '700',
    fontFamily: MATH_FONT,
  },
  resultBadges: {
    flexDirection: 'row',
    gap: 6,
  },
  closedBadge: {
    backgroundColor: 'rgba(167, 139, 250, 0.16)',
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  closedBadgeText: {
    color: COLORS.purple,
    fontSize: 11,
    fontWeight: '700',
  },
  arcBadge: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  arcBadgeText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  resultValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  resultValue: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  exactPill: {
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  exactText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '800',
    fontFamily: MATH_FONT,
  },
  conservativeNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(52, 211, 153, 0.14)',
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  conservativeText: {
    color: COLORS.success,
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: COLORS.danger,
    borderRadius: RADII.md,
    padding: 12,
  },
  errorText: {
    color: COLORS.dangerText,
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 8,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fieldLabelPill: {
    minWidth: 68,
    height: 40,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  fieldLabelText: {
    fontSize: 13,
    fontWeight: '800',
    fontFamily: MATH_FONT,
  },
  mathInput: {
    flex: 1,
    height: 40,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceInset,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    color: COLORS.text,
    paddingHorizontal: 12,
    fontSize: 15,
    fontFamily: MATH_FONT,
  },
  mathInputFocused: {
    borderColor: COLORS.primary,
    backgroundColor: '#0A1628',
  },
  intervalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  intervalLabel: {
    color: COLORS.textSecondary,
    fontSize: 15,
    fontWeight: '700',
    fontFamily: MATH_FONT,
  },
  boundInput: {
    flex: 1,
    height: 38,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceInset,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    color: COLORS.text,
    paddingHorizontal: 10,
    textAlign: 'center',
    fontSize: 14,
    fontFamily: MATH_FONT,
  },
  curveMetricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  curveMetricItem: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 8,
    gap: 2,
  },
  curveMetricLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  curveMetricVal: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: MATH_FONT,
    fontVariant: ['tabular-nums'],
  },
  curveBoundsText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontFamily: MATH_FONT,
    fontVariant: ['tabular-nums'],
  },
});
