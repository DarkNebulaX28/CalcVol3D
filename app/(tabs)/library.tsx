import { Ionicons } from '@expo/vector-icons';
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
import { TactilePressable } from '../../src/components/TactilePressable';
import { CoordinateSystem } from '../../src/domains/IntegralCalculus';
import { formatMathPretty } from '../../src/domains/MathParser';
import { SOLID_EXERCISES_CATALOG, SolidExercise } from '../../src/domains/StudyExercises';
import { useWorkspace } from '../../src/state/WorkspaceContext';
import { CATEGORY_LABELS, COLORS, MATH_FONT, RADII } from '../../src/theme/tokens';
import { useResponsiveLayout } from '../../src/theme/useResponsiveLayout';

type FilterType = 'all' | CoordinateSystem;

export default function LibraryScreen() {
  const router = useRouter();
  const {
    loadExerciseIntoStudio,
    loadExerciseIntoIntegral,
    openExerciseInPractice,
    completedExerciseIds,
  } = useWorkspace();
  const [filter, setFilter] = useState<FilterType>('all');
  const [search, setSearch] = useState('');
  const { gridColumns, contentMaxWidth } = useResponsiveLayout();

  const filters: Array<{ key: FilterType; label: string }> = [
    { key: 'all', label: `Todos (${SOLID_EXERCISES_CATALOG.length})` },
    { key: 'cartesian', label: 'Cartesianas' },
    { key: 'cylindrical', label: 'Cilíndricas' },
    { key: 'spherical', label: 'Esféricas' },
  ];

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
      <View style={[styles.card, gridColumns > 1 && styles.cardGrid]}>
        <View style={styles.cardHeader}>
          <Text style={styles.title}>{item.title}</Text>
          <View style={styles.badges}>
            {isDone && (
              <View style={styles.doneBadge}>
                <Ionicons name="checkmark-circle" size={13} color={COLORS.success} />
                <Text style={styles.doneText}>Resuelto</Text>
              </View>
            )}
            <View style={styles.catBadge}>
              <Text style={styles.catText}>{CATEGORY_LABELS[item.category]}</Text>
            </View>
          </View>
        </View>

        <Text style={styles.prompt}>{item.prompt}</Text>

        <View style={styles.eqList}>
          {item.equations.map((eq, i) => (
            <View key={i} style={styles.eqPill}>
              <View style={[styles.dot, { backgroundColor: eq.color }]} />
              <Text style={styles.eqText}>{formatMathPretty(eq.expr)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.footer}>
          <Text style={styles.volText}>
            Volumen exacto:{' '}
            <Text style={styles.volHighlight}>{item.exactVolumeLabel}</Text>
          </Text>
          <View style={styles.actions}>
            <TactilePressable
              style={styles.btnPrimary}
              onPress={() => {
                loadExerciseIntoStudio(item);
                router.push('/(tabs)');
              }}
            >
              <Ionicons name="cube-outline" size={15} color="#FFFFFF" />
              <Text style={styles.btnPrimaryText}>3D</Text>
            </TactilePressable>

            <TactilePressable
              style={styles.btnSecondary}
              onPress={() => {
                loadExerciseIntoIntegral(item);
                router.push('/(tabs)/integrals');
              }}
            >
              <Ionicons name="calculator-outline" size={15} color={COLORS.primary} />
              <Text style={styles.btnSecondaryText}>Integral</Text>
            </TactilePressable>

            <TactilePressable
              style={styles.btnSecondary}
              onPress={() => {
                openExerciseInPractice(item.id);
                router.push('/(tabs)/practice');
              }}
            >
              <Ionicons name="school-outline" size={15} color={COLORS.success} />
              <Text style={[styles.btnSecondaryText, { color: COLORS.success }]}>
                Practicar
              </Text>
            </TactilePressable>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.innerContainer, { maxWidth: contentMaxWidth }]}>
      <View style={styles.topControls}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={17} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar sólido (ej. paraboloide, cono, Steinmetz)..."
            placeholderTextColor={COLORS.textSubtle}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')} hitSlop={6}>
              <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.filterRow}>
          {filters.map((f) => (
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
        key={`lib-cols-${gridColumns}`}
        data={filtered}
        numColumns={gridColumns}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        columnWrapperStyle={gridColumns > 1 ? styles.columnWrap : undefined}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="search-outline" size={32} color={COLORS.textSubtle} />
            <Text style={styles.emptyTitle}>Sin coincidencias</Text>
            <Text style={styles.emptySub}>
              No encontramos sólidos con ese nombre o sistema.
            </Text>
            <TactilePressable
              style={styles.resetFilterBtn}
              onPress={() => {
                setSearch('');
                setFilter('all');
              }}
            >
              <Text style={styles.resetFilterText}>Limpiar filtros</Text>
            </TactilePressable>
          </View>
        }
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
  innerContainer: {
    flex: 1,
    width: '100%',
    alignSelf: 'center',
  },
  columnWrap: {
    gap: 12,
  },
  cardGrid: {
    flex: 1,
  },
  topControls: {
    padding: 14,
    paddingBottom: 6,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 12,
    minHeight: 44,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
    paddingVertical: 6,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  filterChip: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.pill,
    paddingHorizontal: 13,
    minHeight: 36,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  filterActive: {
    backgroundColor: COLORS.primaryBg,
    borderColor: COLORS.primary,
  },
  filterText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  filterTextActive: {
    color: '#FFFFFF',
  },
  listContent: {
    padding: 14,
    paddingTop: 8,
    paddingBottom: 28,
    gap: 12,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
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
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
    flex: 1,
  },
  badges: {
    flexDirection: 'row',
    gap: 6,
  },
  catBadge: {
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  catText: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  doneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(52, 211, 153, 0.14)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.sm,
  },
  doneText: {
    color: COLORS.success,
    fontSize: 11,
    fontWeight: '700',
  },
  prompt: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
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
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.sm,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  eqText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '600',
    fontFamily: MATH_FONT,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
    gap: 10,
  },
  volText: {
    color: COLORS.textMuted,
    fontSize: 13,
  },
  volHighlight: {
    color: COLORS.success,
    fontWeight: '800',
    fontFamily: MATH_FONT,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  btnPrimary: {
    flex: 1,
    flexDirection: 'row',
    gap: 5,
    backgroundColor: COLORS.primaryBg,
    borderRadius: RADII.sm,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimaryText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  btnSecondary: {
    flex: 1,
    flexDirection: 'row',
    gap: 5,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.sm,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  btnSecondaryText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 44,
    paddingHorizontal: 20,
    gap: 8,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  emptySub: {
    color: COLORS.textMuted,
    fontSize: 13,
    textAlign: 'center',
  },
  resetFilterBtn: {
    marginTop: 6,
    backgroundColor: COLORS.primaryBg,
    borderRadius: RADII.sm,
    paddingHorizontal: 16,
    minHeight: 40,
    justifyContent: 'center',
  },
  resetFilterText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
