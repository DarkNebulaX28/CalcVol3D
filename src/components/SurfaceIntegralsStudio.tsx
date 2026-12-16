import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  formatMathPretty,
  insertAtCursor,
  smartBackspace,
} from '../domains/MathParser';
import {
  buildSurfaceIntegralVisual3D,
  evaluateSurfaceIntegral,
  SURFACE_INTEGRAL_PRESETS,
  SurfaceIntegralMode,
  SurfaceOrientation,
} from '../domains/SurfaceIntegrals';
import { useDebouncedValue } from '../state/useDebouncedValue';
import { useSurfaceWorkspace } from '../state/WorkspaceContext';
import { getDevicePerformanceProfile } from '../theme/deviceTier';
import { COLORS, ICON_SIZE, MATH_FONT, RADII, SPACING, TYPOGRAPHY } from '../theme/tokens';
import { useResponsiveLayout } from '../theme/useResponsiveLayout';
import { GeoGebraMathKeyboard } from './GeoGebraMathKeyboard';
import { SegmentedControl, SegmentedItem } from './SegmentedControl';
import { SolidViewport3D } from './SolidViewport3D';
import { StepByStepGuide } from './StepByStepGuide';
import { SurfaceCard } from './SurfaceCard';
import { TactilePressable } from './TactilePressable';

type SurfaceFieldKey =
  | 'xExpr'
  | 'yExpr'
  | 'zExpr'
  | 'uMin'
  | 'uMax'
  | 'vMin'
  | 'vMax'
  | 'scalarIntegrand'
  | 'pExpr'
  | 'qExpr'
  | 'rExpr';

const SURFACE_MODE_ITEMS: Array<SegmentedItem<SurfaceIntegralMode>> = [
  { key: 'flux', label: 'Flujo (∬ F·dS)' },
  { key: 'scalar', label: 'Escalar (∬ f dS)' },
];

const ORIENTATION_ITEMS: Array<SegmentedItem<SurfaceOrientation>> = [
  { key: 'positive', label: 'Normal + (rᵤ × rᵥ)' },
  { key: 'negative', label: 'Normal − (invertida)' },
];

export function SurfaceIntegralsStudio() {
  const perfProfile = useMemo(() => getDevicePerformanceProfile(), []);
  const {
    surfaceIntegralSpec,
    setSurfaceIntegralSpec,
    activeSurfacePresetId,
    loadSurfacePreset,
  } = useSurfaceWorkspace();

  const [focusedField, setFocusedField] = useState<SurfaceFieldKey>('xExpr');
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [useSystemKeyboard, setUseSystemKeyboard] = useState(false);
  const [viewportExpanded, setViewportExpanded] = useState(false);
  const [isInteracting3D, setIsInteracting3D] = useState(false);
  const { isSplitView, isTablet } = useResponsiveLayout();

  const cursorMapRef = useRef<Partial<Record<SurfaceFieldKey, number>>>({});
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  useEffect(() => {
    if (
      surfaceIntegralSpec.mode === 'scalar' &&
      (focusedField === 'pExpr' || focusedField === 'qExpr' || focusedField === 'rExpr')
    ) {
      setFocusedField('scalarIntegrand');
    } else if (
      surfaceIntegralSpec.mode === 'flux' &&
      focusedField === 'scalarIntegrand'
    ) {
      setFocusedField('pExpr');
    }
  }, [surfaceIntegralSpec.mode, focusedField]);

  const surfaceDebounce = useDebouncedValue(surfaceIntegralSpec, 280);

  const result = useMemo(
    () => evaluateSurfaceIntegral(surfaceDebounce.value),
    [surfaceDebounce.value]
  );

  const visual = useMemo(() => {
    const gridU = Math.min(24, Math.max(16, Math.round(perfProfile.practiceSolidResolution * 0.78)));
    const gridV = Math.min(28, Math.max(18, Math.round(perfProfile.practiceSolidResolution * 0.85)));
    return buildSurfaceIntegralVisual3D(surfaceDebounce.value, gridU, gridV);
  }, [surfaceDebounce.value, perfProfile.practiceSolidResolution]);

  const getFieldValue = (key: SurfaceFieldKey): string => {
    switch (key) {
      case 'xExpr':
        return surfaceIntegralSpec.surface.xExpr;
      case 'yExpr':
        return surfaceIntegralSpec.surface.yExpr;
      case 'zExpr':
        return surfaceIntegralSpec.surface.zExpr;
      case 'uMin':
        return surfaceIntegralSpec.surface.uMin;
      case 'uMax':
        return surfaceIntegralSpec.surface.uMax;
      case 'vMin':
        return surfaceIntegralSpec.surface.vMin;
      case 'vMax':
        return surfaceIntegralSpec.surface.vMax;
      case 'scalarIntegrand':
        return surfaceIntegralSpec.scalarIntegrand;
      case 'pExpr':
        return surfaceIntegralSpec.vectorField.pExpr;
      case 'qExpr':
        return surfaceIntegralSpec.vectorField.qExpr;
      case 'rExpr':
        return surfaceIntegralSpec.vectorField.rExpr;
    }
  };

  const setFieldValue = (key: SurfaceFieldKey, value: string) => {
    setSurfaceIntegralSpec((prev) => {
      if (key === 'scalarIntegrand') {
        return { ...prev, scalarIntegrand: value };
      }
      if (key === 'pExpr' || key === 'qExpr' || key === 'rExpr') {
        return {
          ...prev,
          vectorField: { ...prev.vectorField, [key]: value },
        };
      }
      return {
        ...prev,
        surface: { ...prev.surface, [key]: value },
      };
    });
  };

  const handleFocusField = (field: SurfaceFieldKey) => {
    setFocusedField(field);
    setKeyboardVisible(true);
    if (cursorMapRef.current[field] === undefined) {
      cursorMapRef.current[field] = getFieldValue(field).length;
    }
  };

  const handleInsertToken = (token: string, cursorBackOffset = 0) => {
    const cur = getFieldValue(focusedField);
    const pos = cursorMapRef.current[focusedField] ?? cur.length;
    const res = insertAtCursor(cur, pos, token, cursorBackOffset);
    cursorMapRef.current[focusedField] = res.cursor;
    setFieldValue(focusedField, res.text);
  };

  const handleBackspace = () => {
    const cur = getFieldValue(focusedField);
    const pos = cursorMapRef.current[focusedField] ?? cur.length;
    const res = smartBackspace(cur, pos);
    cursorMapRef.current[focusedField] = res.cursor;
    setFieldValue(focusedField, res.text);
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

  const renderField = (
    key: SurfaceFieldKey,
    label: string,
    accentColor: string = COLORS.primary,
    flexOne = false
  ) => {
    const isFocused = focusedField === key && keyboardVisible;
    const val = getFieldValue(key);
    return (
      <View
        key={key}
        style={[
          styles.fieldBox,
          flexOne && { flex: 1 },
          isFocused && { borderColor: accentColor, backgroundColor: COLORS.surfaceElevated },
        ]}
      >
        <Text style={[styles.fieldLabel, { color: accentColor }]}>{label}</Text>
        <TextInput
          style={styles.fieldInput}
          value={val}
          onChangeText={(txt) => {
            setFieldValue(key, txt);
            cursorMapRef.current[key] = txt.length;
          }}
          onFocus={() => handleFocusField(key)}
          onSelectionChange={(e) => {
            cursorMapRef.current[key] = e.nativeEvent.selection.end;
          }}
          showSoftInputOnFocus={useSystemKeyboard}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="0"
          placeholderTextColor={COLORS.textSubtle}
        />
      </View>
    );
  };

  const viewportSubtitle = result.isValid
    ? `${surfaceIntegralSpec.mode === 'flux' ? '∬ F·dS' : '∬ f dS'} ≈ ${result.value.toFixed(3)}`
    : undefined;

  const legendNode = (
    <View style={styles.legendRow}>
      <View style={styles.legendChip}>
        <View style={[styles.legendDot, { backgroundColor: COLORS.primary }]} />
        <Text style={styles.legendText}>Superficie S</Text>
      </View>
      <View style={styles.legendChip}>
        <View style={[styles.legendDot, { backgroundColor: COLORS.warning }]} />
        <Text style={styles.legendText}>Normal n̂</Text>
      </View>
      {surfaceIntegralSpec.mode === 'flux' && (
        <>
          <View style={styles.legendChip}>
            <View style={[styles.legendDot, { backgroundColor: COLORS.success }]} />
            <Text style={styles.legendText}>+ Flujo</Text>
          </View>
          <View style={styles.legendChip}>
            <View style={[styles.legendDot, { backgroundColor: COLORS.danger }]} />
            <Text style={styles.legendText}>− Flujo</Text>
          </View>
        </>
      )}
    </View>
  );

  const resultNode = result.isValid ? (
    <SurfaceCard elevated style={styles.resultCard}>
      <View style={styles.resultTopRow}>
        <Text style={styles.resultNotation}>
          {surfaceIntegralSpec.mode === 'flux' ? '∬_S F · dS' : '∬_S f(x,y,z) dS'}
        </Text>
        <View style={styles.areaBadge}>
          <Text style={styles.areaBadgeText}>
            Área ≈ {result.surfaceArea.toFixed(4)}
          </Text>
        </View>
      </View>

      <View style={styles.resultValueBox}>
        <Text style={styles.resultValue}>≈ {result.value.toFixed(5)}</Text>
        {result.formattedExactHint && (
          <View style={styles.exactPill}>
            <Text style={styles.exactText}>{result.formattedExactHint}</Text>
          </View>
        )}
      </View>
    </SurfaceCard>
  ) : (
    <View style={styles.errorCard}>
      <Ionicons name="alert-circle" size={ICON_SIZE.md} color={COLORS.dangerText} />
      <Text style={styles.errorText}>{result.error}</Text>
    </View>
  );

  return (
    <View style={[styles.root, isSplitView && styles.rootSplit]}>
      {isSplitView && (
        <View style={[styles.leftSplitPane, isTablet && { flex: 1.18 }]}>
          <SolidViewport3D
            solidModel={visual.solidModel}
            lineOverlay={visual.overlay}
            keyMarkers={result.metrics?.keyMarkers}
            fillContainer={true}
            subtitle={viewportSubtitle}
            isUpdating={surfaceDebounce.isPending}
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
                solidModel={visual.solidModel}
                lineOverlay={visual.overlay}
                keyMarkers={result.metrics?.keyMarkers}
                height={viewportExpanded ? 360 : 240}
                subtitle={viewportSubtitle}
                isUpdating={surfaceDebounce.isPending}
                isExpanded={viewportExpanded}
                onToggleExpand={() => setViewportExpanded((v) => !v)}
                onInteractChange={setIsInteracting3D}
              />
              {legendNode}
            </>
          )}

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.presetsStrip}
          >
            {SURFACE_INTEGRAL_PRESETS.map((preset) => {
              const active = activeSurfacePresetId === preset.id;
              return (
                <TactilePressable
                  key={preset.id}
                  scaleTo={0.96}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                  onPress={() => {
                    loadSurfacePreset(preset);
                    surfaceDebounce.flush();
                  }}
                >
                  <View style={styles.presetHeader}>
                    <View
                      style={[
                        styles.presetBadgePill,
                        preset.mode === 'flux' && styles.presetBadgePillFlux,
                      ]}
                    >
                      <Text
                        style={[
                          styles.presetBadge,
                          preset.mode === 'flux' && styles.presetBadgeFlux,
                        ]}
                      >
                        {preset.mode === 'flux' ? '∬ F·dS' : '∬ f dS'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.presetTitle} numberOfLines={1}>
                    {preset.title}
                  </Text>
                  <Text style={styles.presetSub} numberOfLines={1}>
                    {preset.subtitle}
                  </Text>
                </TactilePressable>
              );
            })}
          </ScrollView>

          <View style={styles.controlsGap}>
            <SegmentedControl
              items={SURFACE_MODE_ITEMS}
              value={surfaceIntegralSpec.mode}
              accentColor={
                surfaceIntegralSpec.mode === 'flux' ? COLORS.successBg : COLORS.primaryBg
              }
              onChange={(mode) => setSurfaceIntegralSpec((p) => ({ ...p, mode }))}
            />
            <SegmentedControl
              items={ORIENTATION_ITEMS}
              value={surfaceIntegralSpec.orientation}
              accentColor={COLORS.warningBg}
              compact
              onChange={(orientation) =>
                setSurfaceIntegralSpec((p) => ({ ...p, orientation }))
              }
            />
          </View>

          {!isSplitView && resultNode}

          {result.warnings.length > 0 && (
            <View style={styles.warnCard}>
              <Ionicons name="warning-outline" size={ICON_SIZE.sm} color={COLORS.warning} />
              <Text style={styles.warnText}>{result.warnings.join(' ')}</Text>
            </View>
          )}

          <SurfaceCard
            kicker="Superficie paramétrica"
            title="r(u, v) = (x(u, v), y(u, v), z(u, v))"
          >
            <View style={styles.stackGap}>
              {renderField('xExpr', 'x(u, v) =', COLORS.axisX)}
              {renderField('yExpr', 'y(u, v) =', COLORS.axisY)}
              {renderField('zExpr', 'z(u, v) =', COLORS.axisZ)}
              <View style={styles.rowGap}>
                {renderField('uMin', 'u mín', COLORS.purple, true)}
                {renderField('uMax', 'u máx', COLORS.purple, true)}
              </View>
              <View style={styles.rowGap}>
                {renderField('vMin', 'v mín', COLORS.pink, true)}
                {renderField('vMax', 'v máx', COLORS.pink, true)}
              </View>
            </View>
          </SurfaceCard>

          <SurfaceCard
            kicker={
              surfaceIntegralSpec.mode === 'flux'
                ? 'Campo vectorial en ℝ³'
                : 'Integrando escalar'
            }
            title={
              surfaceIntegralSpec.mode === 'flux'
                ? 'F(x, y, z) = (P, Q, R)'
                : 'Densidad f(x, y, z)'
            }
          >
            {surfaceIntegralSpec.mode === 'flux' ? (
              <View style={styles.stackGap}>
                {renderField('pExpr', 'P =', COLORS.axisX)}
                {renderField('qExpr', 'Q =', COLORS.axisY)}
                {renderField('rExpr', 'R =', COLORS.axisZ)}
              </View>
            ) : (
              renderField('scalarIntegrand', 'f(x, y, z) =', COLORS.primary)
            )}
          </SurfaceCard>

          {result.isValid && result.steps.length > 0 && (
            <StepByStepGuide
              title={`Desarrollo paso a paso (${surfaceIntegralSpec.orientation === 'positive' ? 'Normal +' : 'Normal −'})`}
              steps={result.steps}
              defaultExpanded={true}
            />
          )}

          {result.isValid && (
            <View style={styles.previewMathBar}>
              <Text style={styles.previewMathText}>
                r(u,v) = ({formatMathPretty(surfaceIntegralSpec.surface.xExpr)},{' '}
                {formatMathPretty(surfaceIntegralSpec.surface.yExpr)},{' '}
                {formatMathPretty(surfaceIntegralSpec.surface.zExpr)})
              </Text>
            </View>
          )}
        </ScrollView>

        <GeoGebraMathKeyboard
          visible={keyboardVisible}
          mode="surface"
          onInsert={handleInsertToken}
          onBackspace={handleBackspace}
          onClear={handleClear}
          onMoveCursor={handleMoveCursor}
          onSubmit={() => {
            surfaceDebounce.flush();
            setKeyboardVisible(false);
          }}
          onHide={() => setKeyboardVisible(false)}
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
    padding: SPACING.md,
    gap: SPACING.md,
  },
  leftSplitPane: {
    flex: 1,
    gap: SPACING.sm,
  },
  rightSplitPane: {
    flex: 1,
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  stackedPane: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: SPACING.md,
    paddingBottom: 28,
    gap: SPACING.md,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 2,
  },
  legendChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  legendText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: '600',
  },
  presetsStrip: {
    gap: 8,
    paddingVertical: 2,
  },
  presetChip: {
    width: 162,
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
  presetBadgePillFlux: {
    backgroundColor: COLORS.successSoft,
  },
  presetBadge: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: '800',
    fontFamily: MATH_FONT,
  },
  presetBadgeFlux: {
    color: COLORS.success,
  },
  presetTitle: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '700',
  },
  presetSub: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  controlsGap: {
    gap: 8,
  },
  resultCard: {
    gap: 10,
  },
  resultTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  resultNotation: {
    color: COLORS.textSecondary,
    fontFamily: MATH_FONT,
    fontSize: 13.5,
    fontWeight: '700',
  },
  areaBadge: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  areaBadgeText: {
    color: COLORS.textSecondary,
    fontFamily: MATH_FONT,
    fontSize: 11,
    fontWeight: '700',
  },
  resultValueBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  resultValue: {
    ...TYPOGRAPHY.metricValue,
    fontSize: 22,
    fontFamily: MATH_FONT,
  },
  exactPill: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  exactText: {
    color: COLORS.primary,
    fontFamily: MATH_FONT,
    fontSize: 13,
    fontWeight: '800',
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    borderRadius: RADII.md,
    padding: 12,
  },
  errorText: {
    flex: 1,
    color: COLORS.dangerText,
    fontSize: 12.5,
    fontWeight: '600',
  },
  warnCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.warningSoft,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    borderRadius: RADII.md,
    padding: 10,
  },
  warnText: {
    flex: 1,
    color: COLORS.warning,
    fontSize: 12,
    fontWeight: '600',
  },
  stackGap: {
    gap: 8,
  },
  rowGap: {
    flexDirection: 'row',
    gap: 8,
  },
  fieldBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surfaceInset,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    minHeight: 42,
  },
  fieldLabel: {
    fontFamily: MATH_FONT,
    fontSize: 12.5,
    fontWeight: '700',
  },
  fieldInput: {
    flex: 1,
    color: COLORS.text,
    fontFamily: MATH_FONT,
    fontSize: 13.5,
    fontWeight: '600',
    paddingVertical: 8,
  },
  previewMathBar: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    padding: 10,
  },
  previewMathText: {
    color: COLORS.textMuted,
    fontFamily: MATH_FONT,
    fontSize: 11.5,
  },
});
