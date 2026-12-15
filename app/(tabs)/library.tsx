import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CoordinateSystem } from '../../src/domains/IntegralCalculus';
import { SOLID_EXERCISES_CATALOG, SolidExercise } from '../../src/domains/StudyExercises';
import { useWorkspace } from '../../src/state/WorkspaceContext';

type FilterType = 'all' | CoordinateSystem;

const FILTERS: Array<{ key: FilterType; label: string }> = [
  { key: 'all', label: 'Todos (12)' },
  { key: 'cartesian', label: 'Cartesianas' },
  { key: 'cylindrical', label: 'Cilíndricas' },
  { key: 'spherical', label: 'Esféricas' },
];

export default function LibraryScreen() {
  const router = useRouter();
  const { loadExerciseIntoStudio, loadExerciseIntoIntegral, completedExerciseIds } =
    useWorkspace();
  const [filter, setFilter] = useState<FilterType>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SOLID_EXERCISES_CATALOG.filter((ex) => {
      if (filter !== 'all' && ex.category !== filter) return false;
      if (!q) return true;
      return (
        ex.title.toLowerCase().includes(q) ||
        ex.prompt.toLowerCase().includes(q) ||
        ex.equations.some((e) => e.expr.toLowerCase().includes(q))
      );
    });
  }, [filter, search]);

  const renderItem = ({ item }: { item: SolidExercise }) => {
    const isDone = completedExerciseIds.includes(item.id);
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.title}>{item.title}</Text>
          <View style={styles.badges}>
            {isDone && (
              <View style={styles.doneBadge}>
                <Text style={styles.doneText}>✓ Resuelto</Text>
              </View>
            )}
            <View style={styles.catBadge}>
              <Text style={styles.catText}>
                {item.category === 'cartesian'
                  ? 'Cartesiana'
                  : item.category === 'cylindrical'
                    ? 'Cilíndrica'
                    : 'Esférica'}
              </Text>
            </View>
          </View>
        </View>

        <Text style={styles.prompt}>{item.prompt}</Text>

        <View style={styles.eqList}>
          {item.equations.map((eq, i) => (
            <View key={i} style={styles.eqPill}>
              <View style={[styles.dot, { backgroundColor: eq.color }]} />
              <Text style={styles.eqText}>{eq.expr}</Text>
            </View>
          ))}
        </View>

        <View style={styles.footer}>
          <Text style={styles.volText}>
            Volumen exacto: <Text style={styles.volHighlight}>{item.exactVolumeLabel}</Text>
          </Text>
          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.btnPrimary}
              onPress={() => {
                loadExerciseIntoStudio(item);
                router.push('/(tabs)');
              }}
            >
              <Text style={styles.btnPrimaryText}>Explorar 3D</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.btnSecondary}
              onPress={() => {
                loadExerciseIntoIntegral(item);
                router.push('/(tabs)/integrals');
              }}
            >
              <Text style={styles.btnSecondaryText}>Ver Integral</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <View style={styles.topControls}>
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar sólido (ej. paraboloide, cono, Steinmetz)..."
          placeholderTextColor="#64748B"
        />
        <View style={styles.filterRow}>
          {FILTERS.map((f) => (
            <TouchableOpacity
              key={f.key}
              style={[styles.filterChip, filter === f.key && styles.filterActive]}
              onPress={() => setFilter(f.key)}
            >
              <Text
                style={[
                  styles.filterText,
                  filter === f.key && styles.filterTextActive,
                ]}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={styles.empty}>No se encontraron sólidos con ese filtro.</Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#090E1A',
  },
  topControls: {
    padding: 14,
    paddingBottom: 6,
  },
  searchInput: {
    backgroundColor: '#0F172A',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1E293B',
    color: '#F8FAFC',
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    marginBottom: 10,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  filterChip: {
    backgroundColor: '#1E293B',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  filterActive: {
    backgroundColor: '#0284C7',
  },
  filterText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '700',
  },
  filterTextActive: {
    color: '#FFFFFF',
  },
  listContent: {
    padding: 14,
    paddingTop: 6,
    paddingBottom: 28,
    gap: 12,
  },
  card: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
    padding: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 6,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '800',
    flex: 1,
  },
  badges: {
    flexDirection: 'row',
    gap: 6,
  },
  catBadge: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  catText: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '700',
  },
  doneBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  doneText: {
    color: '#34D399',
    fontSize: 11,
    fontWeight: '700',
  },
  prompt: {
    color: '#CBD5E1',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 10,
  },
  eqList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  eqPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#090E1A',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  eqText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    paddingTop: 10,
    gap: 8,
  },
  volText: {
    color: '#94A3B8',
    fontSize: 13,
  },
  volHighlight: {
    color: '#34D399',
    fontWeight: '800',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  btnPrimary: {
    flex: 1,
    backgroundColor: '#0284C7',
    borderRadius: 9,
    paddingVertical: 9,
    alignItems: 'center',
  },
  btnPrimaryText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  btnSecondary: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: 9,
    paddingVertical: 9,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  btnSecondaryText: {
    color: '#93C5FD',
    fontSize: 13,
    fontWeight: '700',
  },
  empty: {
    color: '#64748B',
    textAlign: 'center',
    marginTop: 40,
  },
});
