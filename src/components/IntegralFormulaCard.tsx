import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { IntegralResult, IntegralSpec } from '../domains/IntegralCalculus';
import { formatMathPretty } from '../domains/MathParser';
import { COLORS, MATH_FONT, RADII } from '../theme/tokens';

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

export function IntegralFormulaCard({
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
    const text = rawVal.trim() ? formatMathPretty(rawVal) : '?';
    if (!onSelectField) {
      return <Text style={[styles.boundText, { color: accent }]}>{text}</Text>;
    }
    return (
      <TouchableOpacity
        style={[
          styles.boundTouch,
          isFocused && { borderColor: accent, backgroundColor: `${accent}22` },
        ]}
        onPress={() => onSelectField(field)}
      >
        <Text style={[styles.boundText, { color: accent }]}>{text}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.card}>
      <Text style={styles.caption}>
        {hideResult ? 'Vista previa de tu integral' : 'Integral planteada'}
      </Text>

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

        <TouchableOpacity
          activeOpacity={onSelectField ? 0.75 : 1}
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
        </TouchableOpacity>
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
              <Ionicons name="alert-circle-outline" size={16} color={COLORS.dangerText} />
              <Text style={styles.errorText}>{result.error}</Text>
            </View>
          )}

          {result.warnings.map((w, idx) => (
            <View key={idx} style={styles.warningRow}>
              <Ionicons name="warning-outline" size={14} color={COLORS.warning} />
              <Text style={styles.warningText}>{w}</Text>
            </View>
          ))}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 12,
    marginBottom: 10,
  },
  caption: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  formulaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    minWidth: '100%',
  },
  intBlock: {
    alignItems: 'center',
    minWidth: 32,
  },
  boundTouch: {
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  boundText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: MATH_FONT,
  },
  intSymbol: {
    color: COLORS.text,
    fontSize: 28,
    lineHeight: 30,
    fontWeight: '300',
  },
  integrandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 4,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  integrandActive: {
    borderColor: COLORS.primary,
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
  },
  integrandText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '600',
    fontFamily: MATH_FONT,
  },
  jacBadge: {
    backgroundColor: 'rgba(251, 191, 36, 0.16)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: 4,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.45)',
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
    backgroundColor: 'rgba(4, 120, 87, 0.16)',
    borderRadius: RADII.md,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.4)',
  },
  resultLabel: {
    color: COLORS.success,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  resultValue: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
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
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderRadius: RADII.sm,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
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
