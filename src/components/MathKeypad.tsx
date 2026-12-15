import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const KEYS: Array<{ label: string; insert: string }> = [
  { label: 'x', insert: 'x' },
  { label: 'y', insert: 'y' },
  { label: 'z', insert: 'z' },
  { label: 'r', insert: 'r' },
  { label: 'θ', insert: 'theta' },
  { label: 'ρ', insert: 'rho' },
  { label: 'φ', insert: 'phi' },
  { label: '²', insert: '^2' },
  { label: '^', insert: '^' },
  { label: '√(', insert: 'sqrt(' },
  { label: '≤', insert: ' <= ' },
  { label: '≥', insert: ' >= ' },
  { label: '=', insert: ' = ' },
  { label: 'π', insert: 'pi' },
  { label: 'sin(', insert: 'sin(' },
  { label: 'cos(', insert: 'cos(' },
  { label: '(', insert: '(' },
  { label: ')', insert: ')' },
  { label: '+', insert: ' + ' },
  { label: '−', insert: ' - ' },
];

interface MathKeypadProps {
  onInsert: (token: string) => void;
  onBackspace?: () => void;
  onClear?: () => void;
  title?: string;
}

export function MathKeypad({
  onInsert,
  onBackspace,
  onClear,
  title = 'Teclado matemático',
}: MathKeypadProps) {
  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{title}</Text>
        <View style={styles.utilRow}>
          {onBackspace && (
            <TouchableOpacity style={styles.utilBtn} onPress={onBackspace}>
              <Text style={styles.utilText}>⌫</Text>
            </TouchableOpacity>
          )}
          {onClear && (
            <TouchableOpacity style={styles.utilBtn} onPress={onClear}>
              <Text style={styles.utilText}>Limpiar</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        contentContainerStyle={styles.row}
      >
        {KEYS.map((k) => (
          <TouchableOpacity
            key={k.label}
            style={styles.key}
            activeOpacity={0.7}
            onPress={() => onInsert(k.insert)}
          >
            <Text style={styles.keyText}>{k.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E293B',
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginBottom: 10,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  title: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  utilRow: {
    flexDirection: 'row',
    gap: 6,
  },
  utilBtn: {
    backgroundColor: '#1E293B',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#334155',
  },
  utilText: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    gap: 6,
  },
  key: {
    backgroundColor: '#1E293B',
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#334155',
    minWidth: 36,
    alignItems: 'center',
  },
  keyText: {
    color: '#E2E8F0',
    fontSize: 14,
    fontWeight: '600',
  },
});
