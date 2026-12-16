import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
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
import { StepByStepGuide } from '../../src/components/StepByStepGuide';
import { TactilePressable } from '../../src/components/TactilePressable';
import {
  CoordinateSystem,
  evaluateIntegral,
  getVariablesForOrder,
  IntegralDimension,
  IntegralOrder,
  IntegralSpec,
} from '../../src/domains/IntegralCalculus';
import {
  formatMathPretty,
  insertAtCursor,
  smartBackspace,
} from '../../src/domains/MathParser';
import {
  buildSolidFromIntegralSpec,
  computeSolidKeyMetrics,
} from '../../src/domains/SolidGeometry';
import { useDebouncedValue } from '../../src/state/useDebouncedValue';
import { useWorkspace } from '../../src/state/WorkspaceContext';
import { COLORS, MATH_FONT, RADII } from '../../src/theme/tokens';
import { useResponsiveLayout } from '../../src/theme/useResponsiveLayout';

const ORDERS_BY_MODE: Record<
  IntegralDimension,
  Record<CoordinateSystem, Array<{ order: IntegralOrder; label: string }>>
> = {
  double: {
    cartesian: [
      { order: 'dy_dx', label: 'dy dx' },
      { order: 'dx_dy', label: 'dx dy' },
    ],
    cylindrical: [
      { order: 'dr_dtheta', label: 'r dr dθ' },
      { order: 'dtheta_dr', label: 'r dθ dr' },
    ],
    spherical: [{ order: 'dr_dtheta', label: 'r dr dθ' }],
  },
  triple: {
    cartesian: [
      { order: 'dz_dy_dx', label: 'dz dy dx' },
      { order: 'dz_dx_dy', label: 'dz dx dy' },
      { order: 'dy_dz_dx', label: 'dy dz dx' },
      { order: 'dy_dx_dz', label: 'dy dx dz' },
      { order: 'dx_dz_dy', label: 'dx dz dy' },
      { order: 'dx_dy_dz', label: 'dx dy dz' },
    ],
    cylindrical: [
      { order: 'dz_dr_dtheta', label: 'r dz dr dθ' },
      { order: 'dr_dz_dtheta', label: 'r dr dz dθ' },
    ],
    spherical: [{ order: 'drho_dphi_dtheta', label: 'ρ²sinφ dρ dφ dθ' }],
  },
};

export default function IntegralsScreen() {
  const router = useRouter();
  const { integralSpec, setIntegralSpec, viewCurrentIntegralIn3D } = useWorkspace();
  const [focusedField, setFocusedField] = useState<FormulaFieldKey>('middleMax');
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [useSystemKeyboard, setUseSystemKeyboard] = useState(false);
  const [showPreview3D, setShowPreview3D] = useState(true);
  const [isInteracting3D, setIsInteracting3D] = useState(false);
  const { isSplitView, isTablet } = useResponsiveLayout();

  const cursorMapRef = useRef<Partial<Record<FormulaFieldKey, number>>>({});

  // Prevent orphaned focusedField when switching between double and triple
  useEffect(() => {
    if (
      integralSpec.dimension === 'double' &&
      (focusedField === 'innerMin' || focusedField === 'innerMax')
    ) {
      setFocusedField('middleMax');
    }
  }, [integralSpec.dimension, focusedField]);

  const evalDebounce = useDebouncedValue(integralSpec, 220);
  const previewDebounce = useDebouncedValue(integralSpec, 450);

  const result = useMemo(
    () => evaluateIntegral(evalDebounce.value),
    [evalDebounce.value]
  );

  const previewSolid = useMemo(() => {
    if (!showPreview3D) return null;
    try {
      return buildSolidFromIntegralSpec(previewDebounce.value, { steps: 22 });
    } catch {
      return null;
    }
  }, [previewDebounce.value, showPreview3D]);

  const previewMetrics = useMemo(
    () => (previewSolid && !previewSolid.isEmpty ? computeSolidKeyMetrics(previewSolid) : null),
    [previewSolid]
  );

  const flushAll = () => {
    evalDebounce.flush();
    previewDebounce.flush();
  };

  const switchMode = (dim: IntegralDimension, sys: CoordinateSystem) => {
    const effectiveSys: CoordinateSystem =
      dim === 'double' && sys === 'spherical' ? 'cylindrical' : sys;
    const defaultOrder = ORDERS_BY_MODE[dim][effectiveSys][0].order;
    const vars = getVariablesForOrder(defaultOrder);

    let defaultLimits: IntegralSpec['limits'] = {
      outerVar: vars.outerVar,
      outerMin: '0',
      outerMax: '2',
      middleVar: vars.middleVar,
      middleMin: '0',
      middleMax: '2',
      innerVar: vars.innerVar,
      innerMin: '0',
      innerMax: '4 - x^2 - y^2',
    };

    if (effectiveSys === 'cylindrical') {
      defaultLimits = {
        outerVar: vars.outerVar,
        outerMin: '0',
        outerMax: '2*pi',
        middleVar: vars.middleVar,
        middleMin: '0',
        middleMax: '2',
        innerVar: vars.innerVar,
        innerMin: '0',
        innerMax: '4 - r^2',
      };
    } else if (effectiveSys === 'spherical') {
      defaultLimits = {
        outerVar: 'theta',
        outerMin: '0',
        outerMax: '2*pi',
        middleVar: 'phi',
        middleMin: '0',
        middleMax: 'pi/4',
        innerVar: 'rho',
        innerMin: '0',
        innerMax: '2',
      };
    }

    setIntegralSpec({
      dimension: dim,
      coordinateSystem: effectiveSys,
      order: defaultOrder,
      integrand: '1',
      limits: defaultLimits,
    });
  };

  const switchOrder = (order: IntegralOrder) => {
    const vars = getVariablesForOrder(order);
    setIntegralSpec((prev) => ({
      ...prev,
      order,
      limits: {
        ...prev.limits,
        outerVar: vars.outerVar,
        middleVar: vars.middleVar,
        innerVar: vars.innerVar,
      },
    }));
  };

  const getFieldValue = (key: FormulaFieldKey): string => {
    if (key === 'integrand') return integralSpec.integrand;
    return integralSpec.limits[key] ?? '';
  };

  const updateLimit = (key: FormulaFieldKey, value: string) => {
    if (key === 'integrand') {
      setIntegralSpec((prev) => ({ ...prev, integrand: value }));
      return;
    }
    setIntegralSpec((prev) => ({
      ...prev,
      limits: {
        ...prev.limits,
        [key]: value,
      },
    }));
  };

  const handleFocusField = (field: FormulaFieldKey) => {
    setFocusedField(field);
    setKeyboardVisible(true);
    if (cursorMapRef.current[field] === undefined) {
      cursorMapRef.current[field] = getFieldValue(field).length;
    }
  };

  const handleKeypadInsert = (token: string, cursorBackOffset = 0) => {
    const curVal = getFieldValue(focusedField);
    const curPos = cursorMapRef.current[focusedField] ?? curVal.length;
    const res = insertAtCursor(curVal, curPos, token, cursorBackOffset);
    cursorMapRef.current[focusedField] = res.cursor;
    updateLimit(focusedField, res.text);
  };

  const handleKeypadBackspace = () => {
    const curVal = getFieldValue(focusedField);
    const curPos = cursorMapRef.current[focusedField] ?? curVal.length;
    const res = smartBackspace(curVal, curPos);
    cursorMapRef.current[focusedField] = res.cursor;
    updateLimit(focusedField, res.text);
  };

  const handleKeypadClear = () => {
    cursorMapRef.current[focusedField] = 0;
    updateLimit(focusedField, '');
  };

  const handleMoveCursor = (delta: -1 | 1) => {
    const curVal = getFieldValue(focusedField);
    const curPos = cursorMapRef.current[focusedField] ?? curVal.length;
    cursorMapRef.current[focusedField] = Math.max(
      0,
      Math.min(curVal.length, curPos + delta)
    );
  };

  const handleKeypadSubmit = () => {
    flushAll();
    const orderSeq: FormulaFieldKey[] =
      integralSpec.dimension === 'triple'
        ? ['outerMin', 'outerMax', 'middleMin', 'middleMax', 'innerMin', 'innerMax', 'integrand']
        : ['outerMin', 'outerMax', 'middleMin', 'middleMax', 'integrand'];
    const idx = orderSeq.indexOf(focusedField);
    if (idx >= 0 && idx < orderSeq.length - 1) {
      handleFocusField(orderSeq[idx + 1]);
    } else {
      setKeyboardVisible(false);
    }
  };

  const availableOrders =
    ORDERS_BY_MODE[integralSpec.dimension][integralSpec.coordinateSystem];

  const renderLimitPair = (
    title: string,
    accent: string,
    minKey: FormulaFieldKey,
    maxKey: FormulaFieldKey
  ) => (
    <View style={styles.limitBlock}>
      <Text style={[styles.varHeader, { color: accent }]}>{title}</Text>
      <View style={styles.pairRow}>
        <TextInput
          style={[
            styles.input,
            focusedField === minKey && { borderColor: accent },
          ]}
          value={getFieldValue(minKey)}
          showSoftInputOnFocus={useSystemKeyboard}
          onFocus={() => handleFocusField(minKey)}
          onChangeText={(t) => updateLimit(minKey, t)}
          onSelectionChange={(e) => {
            cursorMapRef.current[minKey] = e.nativeEvent.selection.start;
          }}
          placeholder="límite inf."
          placeholderTextColor={COLORS.textSubtle}
          autoCapitalize="none"
        />
        <Text style={styles.toText}>≤ {formatMathPretty(title.split('(')[1]?.replace(')', '') || '')} ≤</Text>
        <TextInput
          style={[
            styles.input,
            focusedField === maxKey && { borderColor: accent },
          ]}
          value={getFieldValue(maxKey)}
          showSoftInputOnFocus={useSystemKeyboard}
          onFocus={() => handleFocusField(maxKey)}
          onChangeText={(t) => updateLimit(maxKey, t)}
          onSelectionChange={(e) => {
            cursorMapRef.current[maxKey] = e.nativeEvent.selection.start;
          }}
          placeholder="límite sup."
          placeholderTextColor={COLORS.textSubtle}
          autoCapitalize="none"
        />
      </View>
    </View>
  );

  const formulaNode = (
    <IntegralFormulaCard
      spec={integralSpec}
      result={result}
      activeField={focusedField}
      onSelectField={handleFocusField}
    />
  );

  const controlsContent = (
    <>
      {!isSplitView && formulaNode}

      {/* Mode & System Selectors */}
        <View style={styles.card}>
          <View style={styles.row}>
            {(['double', 'triple'] as IntegralDimension[]).map((dim) => (
              <TouchableOpacity
                key={dim}
                style={[styles.segBtn, integralSpec.dimension === dim && styles.segActive]}
                onPress={() => switchMode(dim, integralSpec.coordinateSystem)}
              >
                <Text
                  style={[
                    styles.segText,
                    integralSpec.dimension === dim && styles.segTextActive,
                  ]}
                >
                  {dim === 'double' ? '∬ Doble' : '∭ Triple'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={[styles.row, { marginTop: 8 }]}>
            <TouchableOpacity
              style={[
                styles.segBtn,
                integralSpec.coordinateSystem === 'cartesian' && styles.segActive,
              ]}
              onPress={() => switchMode(integralSpec.dimension, 'cartesian')}
            >
              <Text
                style={[
                  styles.segText,
                  integralSpec.coordinateSystem === 'cartesian' && styles.segTextActive,
                ]}
              >
                Cartesianas
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.segBtn,
                integralSpec.coordinateSystem === 'cylindrical' && styles.segActive,
              ]}
              onPress={() => switchMode(integralSpec.dimension, 'cylindrical')}
            >
              <Text
                style={[
                  styles.segText,
                  integralSpec.coordinateSystem === 'cylindrical' && styles.segTextActive,
                ]}
              >
                {integralSpec.dimension === 'double' ? 'Polares' : 'Cilíndricas'}
              </Text>
            </TouchableOpacity>
            {integralSpec.dimension === 'triple' && (
              <TouchableOpacity
                style={[
                  styles.segBtn,
                  integralSpec.coordinateSystem === 'spherical' && styles.segActive,
                ]}
                onPress={() => switchMode('triple', 'spherical')}
              >
                <Text
                  style={[
                    styles.segText,
                    integralSpec.coordinateSystem === 'spherical' && styles.segTextActive,
                  ]}
                >
                  Esféricas
                </Text>
              </TouchableOpacity>
            )}
          </View>

          <Text style={[styles.label, { marginTop: 10 }]}>Orden de integración</Text>
          <View style={styles.orderRow}>
            {availableOrders.map((o) => (
              <TouchableOpacity
                key={o.order}
                style={[
                  styles.orderChip,
                  integralSpec.order === o.order && styles.orderChipActive,
                ]}
                onPress={() => switchOrder(o.order)}
              >
                <Text
                  style={[
                    styles.orderText,
                    integralSpec.order === o.order && styles.segTextActive,
                  ]}
                >
                  {o.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Wide stacked limits editor */}
        <View style={styles.card}>
          <Text style={styles.label}>Límites de integración e integrando</Text>

          {renderLimitPair(
            `Externo (${formatMathPretty(integralSpec.limits.outerVar)})`,
            COLORS.primary,
            'outerMin',
            'outerMax'
          )}

          {renderLimitPair(
            `Medio (${formatMathPretty(integralSpec.limits.middleVar)})`,
            COLORS.purple,
            'middleMin',
            'middleMax'
          )}

          {integralSpec.dimension === 'triple' &&
            renderLimitPair(
              `Interno (${formatMathPretty(integralSpec.limits.innerVar ?? 'z')})`,
              COLORS.success,
              'innerMin',
              'innerMax'
            )}

          <View style={styles.limitBlock}>
            <Text style={styles.varHeader}>Integrando f (usa 1 para volumen)</Text>
            <TextInput
              style={[
                styles.input,
                focusedField === 'integrand' && { borderColor: COLORS.primary },
              ]}
              value={integralSpec.integrand}
              showSoftInputOnFocus={useSystemKeyboard}
              onFocus={() => handleFocusField('integrand')}
              onChangeText={(t) => updateLimit('integrand', t)}
              onSelectionChange={(e) => {
                cursorMapRef.current.integrand = e.nativeEvent.selection.start;
              }}
              placeholder="1"
              placeholderTextColor={COLORS.textSubtle}
              autoCapitalize="none"
            />
          </View>
        </View>

        {/* Actions */}
        <View style={styles.actionRow}>
          <TactilePressable
            style={styles.primaryBtn}
            onPress={() => {
              viewCurrentIntegralIn3D();
              router.push('/(tabs)');
            }}
          >
            <Ionicons name="cube-outline" size={18} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>Visualizar en 3D</Text>
          </TactilePressable>

          <TactilePressable
            style={styles.secondaryBtn}
            onPress={() => {
              setShowPreview3D((p) => !p);
              setKeyboardVisible(false);
            }}
          >
            <Ionicons
              name={showPreview3D ? 'eye-off-outline' : 'eye-outline'}
              size={18}
              color={COLORS.primary}
            />
            <Text style={styles.secondaryBtnText}>
              {showPreview3D ? 'Ocultar' : 'Vista rápida'}
            </Text>
          </TactilePressable>
        </View>

        {!isSplitView && showPreview3D && previewSolid && (
          <View style={{ marginBottom: 12 }}>
            <SolidViewport3D
              solidModel={previewSolid}
              keyMarkers={previewMetrics?.keyMarkers}
              height={215}
              subtitle="Sólido desde tus límites"
              isUpdating={previewDebounce.isPending}
              onInteractChange={(interacting) => {
                setIsInteracting3D(interacting);
                if (interacting) setKeyboardVisible(false);
              }}
            />
            {previewMetrics && (
              <View style={styles.previewStatsRow}>
                <Text style={styles.previewStatText}>
                  X: [{Number(previewMetrics.actualBounds.minX.toFixed(2))},{' '}
                  {Number(previewMetrics.actualBounds.maxX.toFixed(2))}]
                </Text>
                <Text style={styles.previewStatText}>
                  Y: [{Number(previewMetrics.actualBounds.minY.toFixed(2))},{' '}
                  {Number(previewMetrics.actualBounds.maxY.toFixed(2))}]
                </Text>
                <Text style={styles.previewStatText}>
                  Z: [{Number(previewMetrics.actualBounds.minZ.toFixed(2))},{' '}
                  {Number(previewMetrics.actualBounds.maxZ.toFixed(2))}]
                </Text>
                <Text style={[styles.previewStatText, { color: COLORS.success }]}>
                  rₘₐₓ ≈ {Number(previewMetrics.maxRadiusXY.toFixed(2))}
                </Text>
              </View>
            )}
          </View>
        )}

        <StepByStepGuide
          title="Procedimiento de integración"
          steps={result.steps}
          defaultExpanded={true}
          defaultMode="guided"
          onStepAction={(id) => {
            if (id === 'toggle_preview') {
              setShowPreview3D((p) => !p);
              setKeyboardVisible(false);
            }
          }}
        />
    </>
  );

  return (
    <View style={[styles.screen, isSplitView && styles.screenSplit]}>
      {isSplitView && (
        <View style={[styles.leftSplitPane, isTablet && { flex: 1.15 }]}>
          {showPreview3D && previewSolid && (
            <View style={styles.splitViewportWrap}>
              <SolidViewport3D
                solidModel={previewSolid}
                keyMarkers={previewMetrics?.keyMarkers}
                fillContainer={true}
                subtitle="Sólido desde tus límites"
                isUpdating={previewDebounce.isPending}
                onInteractChange={(interacting) => {
                  setIsInteracting3D(interacting);
                  if (interacting) setKeyboardVisible(false);
                }}
              />
            </View>
          )}
          {formulaNode}
        </View>
      )}

      <View style={isSplitView ? styles.rightSplitPane : styles.stackedPane}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          scrollEnabled={!isInteracting3D}
          keyboardShouldPersistTaps="handled"
        >
          {controlsContent}
        </ScrollView>

        <GeoGebraMathKeyboard
          visible={keyboardVisible}
          mode="integral"
          coordSystem={integralSpec.coordinateSystem}
          onInsert={handleKeypadInsert}
          onBackspace={handleKeypadBackspace}
          onClear={handleKeypadClear}
          onMoveCursor={handleMoveCursor}
          onSubmit={handleKeypadSubmit}
          onHide={() => {
            flushAll();
            setKeyboardVisible(false);
          }}
          useSystemKeyboard={useSystemKeyboard}
          onToggleSystemKeyboard={() => setUseSystemKeyboard((p) => !p)}
        />
      </View>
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
    gap: 10,
  },
  splitViewportWrap: {
    flex: 1,
    minHeight: 200,
  },
  stackedPane: {
    flex: 1,
  },
  previewStatsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  previewStatText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    fontFamily: MATH_FONT,
    fontVariant: ['tabular-nums'],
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
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    marginBottom: 10,
  },
  label: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  segBtn: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.sm,
    minHeight: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  segActive: {
    backgroundColor: COLORS.primaryBg,
    borderColor: COLORS.primary,
  },
  segText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  segTextActive: {
    color: '#FFFFFF',
  },
  orderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  orderChip: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.sm,
    paddingHorizontal: 11,
    minHeight: 36,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  orderChipActive: {
    backgroundColor: COLORS.purpleBg,
    borderColor: COLORS.purple,
  },
  orderText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    fontFamily: MATH_FONT,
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
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 7,
    backgroundColor: COLORS.primaryBg,
    borderRadius: RADII.md,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.md,
    paddingHorizontal: 16,
    minHeight: 46,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '700',
  },
});
