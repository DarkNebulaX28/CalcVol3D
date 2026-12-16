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
import { SegmentedControl, SegmentedItem } from '../../src/components/SegmentedControl';
import { SolidViewport3D } from '../../src/components/SolidViewport3D';
import { StepByStepGuide } from '../../src/components/StepByStepGuide';
import { SurfaceCard } from '../../src/components/SurfaceCard';
import { SurfaceIntegralsStudio } from '../../src/components/SurfaceIntegralsStudio';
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
import { useLineWorkspace } from '../../src/state/WorkspaceContext';
import { getDevicePerformanceProfile } from '../../src/theme/deviceTier';
import { COLORS, ICON_SIZE, MATH_FONT, RADII, SPACING, TYPOGRAPHY } from '../../src/theme/tokens';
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

const LINE_MODE_ITEMS: Array<SegmentedItem<LineIntegralMode>> = [
  { key: 'scalar', label: 'Escalar (∫ f ds)' },
  { key: 'vector', label: 'Vectorial (∫ F·dr)' },
];

type VectorTabSection = 'line' | 'surface';

const VECTOR_SECTION_ITEMS: Array<SegmentedItem<VectorTabSection>> = [
  { key: 'line', label: 'Línea (C)' },
  { key: 'surface', label: 'Superficie (S)' },
];

export default function LineIntegralsScreen() {
  const [section, setSection] = useState<VectorTabSection>('line');
  const perfProfile = useMemo(() => getDevicePerformanceProfile(), []);
  const {
    lineIntegralSpec,
    setLineIntegralSpec,
    activeLinePresetId,
    loadLinePreset,
  } = useLineWorkspace();

  const [focusedField, setFocusedField] = useState<LineFieldKey>('xExpr');
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [useSystemKeyboard, setUseSystemKeyboard] = useState(false);
  const [viewportExpanded, setViewportExpanded] = useState(false);
  const [isInteracting3D, setIsInteracting3D] = useState(false);
  const { isSplitView, isTablet } = useResponsiveLayout();

  const cursorMapRef = useRef<Partial<Record<LineFieldKey, number>>>({});
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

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
    () => buildLineIntegralOverlay3D(lineDebounce.value, perfProfile.lineCurveSamples),
    [lineDebounce.value, perfProfile.lineCurveSamples]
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
    accentColor: string = COLORS.primary
  ) => {
    const val = getFieldValue(key);
    const isFocused = focusedField === key && keyboardVisible;
    return (
      <View style={styles.fieldRow}>
        <View style={[styles.fieldLabelPill, { borderColor: `${accentColor}66`, backgroundColor: `${accentColor}14` }]}>
          <Text style={[styles.fieldLabelText, { color: accentColor }]}>{label}</Text>
        </View>
        <TextInput
          style={[
            styles.mathInput,
            isFocused && { borderColor: accentColor, backgroundColor: COLORS.surfaceElevated },
          ]}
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
        <View style={[styles.legendDot, { backgroundColor: COLORS.primary }]} />
        <Text style={styles.legendText}>Curva C</Text>
      </View>
      <View style={styles.legendChip}>
        <View style={[styles.legendDot, { backgroundColor: COLORS.warning }]} />
        <Text style={styles.legendText}>Orientación r&apos;(t)</Text>
      </View>
      {lineIntegralSpec.mode === 'vector' ? (
        <>
          <View style={styles.legendChip}>
            <View style={[styles.legendDot, { backgroundColor: COLORS.success }]} />
            <Text style={styles.legendText}>+ Trabajo</Text>
          </View>
          <View style={styles.legendChip}>
            <View style={[styles.legendDot, { backgroundColor: COLORS.danger }]} />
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
    <SurfaceCard elevated style={styles.resultCard}>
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

      <View style={styles.resultValueBox}>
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
            <Ionicons name="checkmark-circle" size={ICON_SIZE.sm} color={COLORS.success} />
            <Text style={styles.conservativeText}>
              Circulación nula — compatible con campo conservativo
            </Text>
          </View>
        )}
    </SurfaceCard>
  ) : (
    <View style={styles.errorCard}>
      <Ionicons name="alert-circle" size={ICON_SIZE.md} color={COLORS.dangerText} />
      <Text style={styles.errorText}>{result.error}</Text>
    </View>
  );

  return (
    <View style={styles.screenShell}>
      <View style={styles.sectionSwitchWrap}>
        <SegmentedControl
          items={VECTOR_SECTION_ITEMS}
          value={section}
          compact
          onChange={setSection}
        />
      </View>

      {section === 'surface' ? (
        <SurfaceIntegralsStudio />
      ) : (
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
                  scaleTo={0.96}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                  onPress={() => {
                    loadLinePreset(preset);
                    lineDebounce.flush();
                  }}
                >
                  <View style={styles.presetHeader}>
                    <View
                      style={[
                        styles.presetBadgePill,
                        preset.mode === 'vector' && styles.presetBadgePillVec,
                      ]}
                    >
                      <Text
                        style={[
                          styles.presetBadge,
                          preset.mode === 'vector' && styles.presetBadgeVec,
                        ]}
                      >
                        {preset.mode === 'scalar' ? '∫ f ds' : '∫ F·dr'}
                      </Text>
                    </View>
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
          <SegmentedControl
            items={LINE_MODE_ITEMS}
            value={lineIntegralSpec.mode}
            onChange={switchMode}
          />

          {/* Live Result Card */}
          {!isSplitView && resultNode}

          {/* Key Numbers of Curve */}
          {result.isValid && result.metrics && (
            <SurfaceCard kicker="Geometría de trayectoria" title="Números clave de la curva C">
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
                X [{Number(result.metrics.actualBounds.minX.toFixed(2))},{' '}
                {Number(result.metrics.actualBounds.maxX.toFixed(2))}] · Y [
                {Number(result.metrics.actualBounds.minY.toFixed(2))},{' '}
                {Number(result.metrics.actualBounds.maxY.toFixed(2))}] · Z [
                {Number(result.metrics.actualBounds.minZ.toFixed(2))},{' '}
                {Number(result.metrics.actualBounds.maxZ.toFixed(2))}]
              </Text>
            </SurfaceCard>
          )}

          {/* Curve Parameterization Card */}
          <SurfaceCard kicker="Curva paramétrica" title="Parametrización r(t)">
            {renderMathInput('xExpr', 'x(t)', 'cos(t)', COLORS.axisX)}
            {renderMathInput('yExpr', 'y(t)', 'sin(t)', COLORS.axisY)}
            {renderMathInput('zExpr', 'z(t)', 't', COLORS.axisZ)}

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
          </SurfaceCard>

          {/* Integrand / Vector Field Card */}
          <SurfaceCard
            kicker={lineIntegralSpec.mode === 'scalar' ? 'Campo escalar' : 'Campo vectorial'}
            title={
              lineIntegralSpec.mode === 'scalar'
                ? 'Función f(x, y, z)'
                : 'F(x, y, z) = (P, Q, R)'
            }
          >
            {lineIntegralSpec.mode === 'scalar' ? (
              renderMathInput('scalarIntegrand', 'f', '1', COLORS.primary)
            ) : (
              <>
                {renderMathInput('pExpr', 'P (î)', '-y', COLORS.axisX)}
                {renderMathInput('qExpr', 'Q (ĵ)', 'x', COLORS.axisY)}
                {renderMathInput('rExpr', 'R (k̂)', '0', COLORS.axisZ)}
              </>
            )}
          </SurfaceCard>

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
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screenShell: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  sectionSwitchWrap: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    paddingBottom: 2,
    backgroundColor: COLORS.bg,
  },
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  rootSplit: {
    flexDirection: 'row',
  },
  leftSplitPane: {
    flex: 1,
    padding: SPACING.md,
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
    padding: SPACING.md,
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
    width: 156,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    gap: 4,
  },
  presetChipActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  presetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  presetBadgePill: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: RADII.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  presetBadgePillVec: {
    backgroundColor: COLORS.successSoft,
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
  resultCard: {
    marginBottom: 0,
    gap: 10,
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
    backgroundColor: COLORS.purpleSoft,
    borderWidth: 1,
    borderColor: COLORS.purpleBorder,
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
    backgroundColor: COLORS.surfaceInset,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  arcBadgeText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    fontFamily: MATH_FONT,
    fontVariant: ['tabular-nums'],
  },
  resultValueBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  resultValue: {
    ...TYPOGRAPHY.metricValue,
    fontSize: 22,
  },
  exactPill: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADII.pill,
    paddingHorizontal: 11,
    paddingVertical: 4,
  },
  exactText: {
    color: COLORS.primary,
    fontSize: 13.5,
    fontWeight: '800',
    fontFamily: MATH_FONT,
  },
  conservativeNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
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
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    borderRadius: RADII.md,
    padding: 12,
  },
  errorText: {
    color: COLORS.dangerText,
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  curveMetricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  curveMetricItem: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 2,
  },
  curveMetricLabel: {
    ...TYPOGRAPHY.kicker,
    fontSize: 10,
  },
  curveMetricVal: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: MATH_FONT,
    fontVariant: ['tabular-nums'],
  },
  curveBoundsText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontFamily: MATH_FONT,
    fontVariant: ['tabular-nums'],
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  fieldLabelPill: {
    minWidth: 68,
    minHeight: 40,
    borderRadius: RADII.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  fieldLabelText: {
    fontSize: 12,
    fontWeight: '800',
    fontFamily: MATH_FONT,
  },
  mathInput: {
    flex: 1,
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    color: COLORS.text,
    paddingHorizontal: 11,
    minHeight: 42,
    fontSize: 14,
    fontWeight: '600',
    fontFamily: MATH_FONT,
  },
  mathInputFocused: {
    borderColor: COLORS.borderFocus,
    backgroundColor: COLORS.surfaceElevated,
  },
  intervalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  intervalLabel: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '700',
    fontFamily: MATH_FONT,
  },
  boundInput: {
    flex: 1,
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    color: COLORS.text,
    paddingHorizontal: 10,
    minHeight: 40,
    fontSize: 14,
    fontWeight: '600',
    fontFamily: MATH_FONT,
    textAlign: 'center',
  },
});
