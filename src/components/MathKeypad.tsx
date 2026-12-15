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
  { label: '-', insert: ' - ' },
];

interface MathKeypadProps {
  onInsert: (token: string) => void;
  title?: string;
}

export function MathKeypad({ onInsert, title = 'Teclado matemático' }: MathKeypadProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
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
  title: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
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
