import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { IntegralResult, IntegralSpec } from '../domains/IntegralCalculus';
import { formatMathPretty } from '../domains/MathParser';
import { COLORS, ICON_SIZE, MATH_FONT, RADII, TYPOGRAPHY } from '../theme/tokens';
import { SurfaceCard } from './SurfaceCard';
import { TactilePressable } from './TactilePressable';

export type FormulaFieldKey =
  | 'outerMin'
  | 'outerMax'
  | 'middleMin'
  | 'middleMax'
  | 'innerMin'
  | 'innerMax'
  | 'integrand';

interface IntegralFormulaCardProps {
  spec: IntegralSpec;
  result?: IntegralResult;
  hideResult?: boolean;
  activeField?: FormulaFieldKey;
  onSelectField?: (field: FormulaFieldKey) => void;
}

function IntegralFormulaCardBase({
  spec,
  result,
  hideResult = false,
  activeField,
  onSelectField,
}: IntegralFormulaCardProps) {
  const { limits, dimension, integrand, order } = spec;
  const diffStr = formatMathPretty(order.replaceAll('_', ' '));
  const jac =
    result && result.jacobianExpression !== '1'
      ? formatMathPretty(result.jacobianExpression)
      : '';

  const renderBound = (field: FormulaFieldKey, rawVal: string, accent: string) => {
    const isFocused = activeField === field;
    const isEmpty = !rawVal.trim();
    const text = isEmpty ? '?' : formatMathPretty(rawVal);

    if (!onSelectField) {
      return <Text style={[styles.boundText, { color: accent }]}>{text}</Text>;
    }
    return (
      <TactilePressable
        hitSlop={4}
        scaleTo={0.94}
        style={[
          styles.boundTouch,
          isEmpty && styles.boundEmpty,
          isFocused && { borderColor: accent, backgroundColor: `${accent}26` },
        ]}
        onPress={() => onSelectField(field)}
        accessibilityLabel={`Editar límite ${field}`}
      >
        <Text style={[styles.boundText, { color: accent }]}>{text}</Text>
      </TactilePressable>
    );
  };

  return (
    <SurfaceCard
      elevated
      kicker={hideResult ? 'Vista previa en vivo' : 'Integral planteada'}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.formulaRow}
      >
        <View style={styles.intBlock}>
          {renderBound('outerMax', limits.outerMax, COLORS.primary)}
          <Text style={styles.intSymbol}>∫</Text>
          {renderBound('outerMin', limits.outerMin, COLORS.primary)}
        </View>

        <View style={styles.intBlock}>
          {renderBound('middleMax', limits.middleMax, COLORS.purple)}
          <Text style={styles.intSymbol}>∫</Text>
          {renderBound('middleMin', limits.middleMin, COLORS.purple)}
        </View>

        {dimension === 'triple' && (
          <View style={styles.intBlock}>
            {renderBound('innerMax', limits.innerMax ?? '', COLORS.success)}
            <Text style={styles.intSymbol}>∫</Text>
            {renderBound('innerMin', limits.innerMin ?? '', COLORS.success)}
          </View>
        )}

        <TactilePressable
          disabled={!onSelectField}
          scaleTo={0.98}
          onPress={() => onSelectField?.('integrand')}
          style={[
            styles.integrandWrap,
            activeField === 'integrand' && styles.integrandActive,
          ]}
        >
          <Text style={styles.integrandText}>
            ({formatMathPretty(integrand || '1')})
          </Text>
          {jac !== '' && (
            <View style={styles.jacBadge}>
              <Text style={styles.jacText}>· {jac}</Text>
            </View>
          )}
          <Text style={styles.diffText}> {diffStr}</Text>
        </TactilePressable>
      </ScrollView>

      {!hideResult && result && (
        <>
          {result.isValid ? (
            <View style={styles.resultBox}>
              <View>
                <Text style={styles.resultLabel}>Valor numérico</Text>
                <Text style={styles.resultValue}>{result.value.toFixed(5)}</Text>
              </View>
              {result.formattedExactHint && (
                <View style={styles.hintPill}>
                  <Text style={styles.hintPillText}>{result.formattedExactHint}</Text>
                </View>
              )}
            </View>
          ) : (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle-outline" size={ICON_SIZE.sm} color={COLORS.dangerText} />
              <Text style={styles.errorText}>{result.error}</Text>
            </View>
          )}

          {result.warnings.map((w, idx) => (
            <View key={idx} style={styles.warningRow}>
              <Ionicons name="warning-outline" size={ICON_SIZE.xs} color={COLORS.warning} />
              <Text style={styles.warningText}>{w}</Text>
            </View>
          ))}
        </>
      )}
    </SurfaceCard>
  );
}

export const IntegralFormulaCard = React.memo(IntegralFormulaCardBase);

const styles = StyleSheet.create({
  formulaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    minWidth: '100%',
  },
  intBlock: {
    alignItems: 'center',
    minWidth: 34,
    gap: 2,
  },
  boundTouch: {
    borderRadius: RADII.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  boundEmpty: {
    borderStyle: 'dashed',
    borderColor: COLORS.borderStrong,
  },
  boundText: {
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: MATH_FONT,
  },
  intSymbol: {
    color: COLORS.text,
    fontSize: 30,
    lineHeight: 32,
    fontWeight: '300',
  },
  integrandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  integrandActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  integrandText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '600',
    fontFamily: MATH_FONT,
  },
  jacBadge: {
    backgroundColor: COLORS.warningSoft,
    borderRadius: RADII.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: 5,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
  },
  jacText: {
    color: COLORS.warning,
    fontSize: 14,
    fontWeight: '700',
    fontFamily: MATH_FONT,
  },
  diffText: {
    color: COLORS.textMuted,
    fontSize: 15,
    fontWeight: '600',
    fontFamily: MATH_FONT,
  },
  resultBox: {
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.successSoft,
    borderRadius: RADII.md,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
  },
  resultLabel: {
    ...TYPOGRAPHY.kicker,
    color: COLORS.success,
    marginBottom: 2,
  },
  resultValue: {
    ...TYPOGRAPHY.metricValue,
    fontSize: 22,
  },
  hintPill: {
    backgroundColor: COLORS.successBg,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  hintPillText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    fontFamily: MATH_FONT,
  },
  errorBox: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerSoft,
    borderRadius: RADII.sm,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
  },
  errorText: {
    color: COLORS.dangerText,
    fontSize: 12,
    flex: 1,
  },
  warningRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  warningText: {
    color: COLORS.warning,
    fontSize: 12,
    flex: 1,
  },
});
