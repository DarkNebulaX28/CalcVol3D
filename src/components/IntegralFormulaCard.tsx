import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { IntegralResult, IntegralSpec } from '../domains/IntegralCalculus';

interface IntegralFormulaCardProps {
  spec: IntegralSpec;
  result: IntegralResult;
}

function pretty(s: string): string {
  return s
    .replaceAll('theta', 'θ')
    .replaceAll('rho', 'ρ')
    .replaceAll('phi', 'φ')
    .replaceAll('pi', 'π');
}

export function IntegralFormulaCard({ spec, result }: IntegralFormulaCardProps) {
  const { limits, dimension, integrand, order } = spec;
  const diffStr = pretty(order.replaceAll('_', ' '));
  const jac = result.jacobianExpression === '1' ? '' : result.jacobianExpression;

  return (
    <View style={styles.card}>
      <Text style={styles.caption}>Integral planteada</Text>

      <View style={styles.formulaRow}>
        <View style={styles.intBlock}>
          <Text style={styles.boundText}>{pretty(limits.outerMax)}</Text>
          <Text style={styles.intSymbol}>∫</Text>
          <Text style={styles.boundText}>{pretty(limits.outerMin)}</Text>
        </View>

        <View style={styles.intBlock}>
          <Text style={styles.boundText}>{pretty(limits.middleMax)}</Text>
          <Text style={styles.intSymbol}>∫</Text>
          <Text style={styles.boundText}>{pretty(limits.middleMin)}</Text>
        </View>

        {dimension === 'triple' && (
          <View style={styles.intBlock}>
            <Text style={styles.boundText}>{pretty(limits.innerMax ?? '1')}</Text>
            <Text style={styles.intSymbol}>∫</Text>
            <Text style={styles.boundText}>{pretty(limits.innerMin ?? '0')}</Text>
          </View>
        )}

        <View style={styles.integrandWrap}>
          <Text style={styles.integrandText}>({pretty(integrand || '1')})</Text>
          {jac !== '' && (
            <View style={styles.jacBadge}>
              <Text style={styles.jacText}>· {jac}</Text>
            </View>
          )}
          <Text style={styles.diffText}> {diffStr}</Text>
        </View>
      </View>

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
          <Text style={styles.errorText}>{result.error}</Text>
        </View>
      )}

      {result.warnings.map((w, idx) => (
        <Text key={idx} style={styles.warningText}>
          ⚠ {w}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
    padding: 14,
    marginBottom: 12,
  },
  caption: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  formulaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: '#090E1A',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  intBlock: {
    alignItems: 'center',
    minWidth: 28,
  },
  boundText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '600',
  },
  intSymbol: {
    color: '#F8FAFC',
    fontSize: 28,
    lineHeight: 30,
    fontWeight: '300',
  },
  integrandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginLeft: 4,
  },
  integrandText: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '600',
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
    color: '#FBBF24',
    fontSize: 14,
    fontWeight: '700',
  },
  diffText: {
    color: '#94A3B8',
    fontSize: 15,
    fontWeight: '600',
  },
  resultBox: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  resultLabel: {
    color: '#6EE7B7',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  resultValue: {
    color: '#ECFDF5',
    fontSize: 22,
    fontWeight: '800',
  },
  hintPill: {
    backgroundColor: '#065F46',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  hintPillText: {
    color: '#D1FAE5',
    fontSize: 16,
    fontWeight: '800',
  },
  errorBox: {
    marginTop: 10,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: 13,
  },
  warningText: {
    marginTop: 8,
    color: '#FBBF24',
    fontSize: 12,
  },
});
