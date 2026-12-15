import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ParsedConstraint } from '../domains/MathParser';
import { EquationItem } from '../state/WorkspaceContext';

interface EquationListEditorProps {
  parsedEquations: Array<{
    item: EquationItem;
    parsed: ParsedConstraint | null;
    error: string | null;
  }>;
  focusedId: string | null;
  onFocusId: (id: string) => void;
  onUpdate: (id: string, patch: Partial<EquationItem>) => void;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
  onAdd: (expr?: string) => void;
}

const TEMPLATES = [
  { label: '+ Paraboloide', expr: 'z <= 4 - x^2 - y^2' },
  { label: '+ Cilindro', expr: 'x^2 + y^2 <= 4' },
  { label: '+ Esfera', expr: 'rho <= 2' },
  { label: '+ Cono', expr: 'z >= sqrt(x^2 + y^2)' },
  { label: '+ Plano', expr: 'x + y + z <= 3' },
];

function cycleRelationOp(expr: string): string {
  if (expr.includes('<=')) return expr.replace('<=', '>=');
  if (expr.includes('>=')) return expr.replace('>=', '<=');
  if (expr.includes('=')) return expr.replace('=', '<=');
  return `${expr} <= 0`;
}

export function EquationListEditor({
  parsedEquations,
  focusedId,
  onFocusId,
  onUpdate,
  onToggle,
  onRemove,
  onAdd,
}: EquationListEditorProps) {
  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Ecuaciones / Desigualdades</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => onAdd('z >= 0')}>
          <Text style={styles.addBtnText}>+ Añadir</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.templateRow}
      >
        {TEMPLATES.map((tpl) => (
          <TouchableOpacity
            key={tpl.label}
            style={styles.templateChip}
            onPress={() => onAdd(tpl.expr)}
          >
            <Text style={styles.templateText}>{tpl.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {parsedEquations.map(({ item, parsed, error }) => {
        const isFocused = focusedId === item.id;
        const relLabel = parsed?.op === '>=' ? '≥' : parsed?.op === '<=' ? '≤' : '=';
        return (
          <View
            key={item.id}
            style={[
              styles.eqCard,
              isFocused && styles.eqCardFocused,
              error ? styles.eqCardError : null,
            ]}
          >
            <View style={styles.eqTopRow}>
              <View style={[styles.colorDot, { backgroundColor: item.color }]} />
              <TextInput
                style={styles.input}
                value={item.expr}
                onFocus={() => onFocusId(item.id)}
                onChangeText={(txt) => onUpdate(item.id, { expr: txt })}
                placeholder="Ej: z <= 4 - x^2 - y^2"
                placeholderTextColor="#64748B"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity
                style={styles.relBtn}
                onPress={() => onUpdate(item.id, { expr: cycleRelationOp(item.expr) })}
              >
                <Text style={styles.relBtnText}>{relLabel}</Text>
              </TouchableOpacity>
              <Switch
                value={item.enabled}
                onValueChange={() => onToggle(item.id)}
                trackColor={{ false: '#334155', true: '#0284C7' }}
                thumbColor="#F8FAFC"
              />
              {parsedEquations.length > 1 && (
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => onRemove(item.id)}
                >
                  <Text style={styles.deleteText}>✕</Text>
                </TouchableOpacity>
              )}
            </View>
            {item.label && !error && <Text style={styles.labelHint}>{item.label}</Text>}
            {error && <Text style={styles.errorText}>{error}</Text>}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionTitle: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
  },
  addBtn: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  templateRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  templateChip: {
    backgroundColor: '#1E293B',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#334155',
  },
  templateText: {
    color: '#93C5FD',
    fontSize: 12,
    fontWeight: '600',
  },
  eqCard: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 8,
  },
  eqCardFocused: {
    borderColor: '#38BDF8',
  },
  eqCardError: {
    borderColor: '#EF4444',
  },
  eqTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  colorDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
  },
  input: {
    flex: 1,
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '600',
    paddingVertical: 4,
  },
  relBtn: {
    backgroundColor: '#1E293B',
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#334155',
  },
  relBtnText: {
    color: '#38BDF8',
    fontSize: 13,
    fontWeight: '800',
  },
  deleteBtn: {
    paddingHorizontal: 5,
    paddingVertical: 4,
  },
  deleteText: {
    color: '#94A3B8',
    fontSize: 15,
    fontWeight: '700',
  },
  labelHint: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 4,
    marginLeft: 18,
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: 12,
    marginTop: 4,
    marginLeft: 18,
  },
});
