import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ActionChip } from '../../src/components/ActionChip';
import { AnimatedProgressBar } from '../../src/components/AnimatedProgressBar';
import { SurfaceCard } from '../../src/components/SurfaceCard';
import { TactilePressable } from '../../src/components/TactilePressable';
import { CoordinateSystem } from '../../src/domains/IntegralCalculus';
import { formatMathPretty } from '../../src/domains/MathParser';
import { SOLID_EXERCISES_CATALOG, SolidExercise } from '../../src/domains/StudyExercises';
import { useLibraryWorkspace } from '../../src/state/WorkspaceContext';
import { CATEGORY_LABELS, COLORS, ICON_SIZE, MATH_FONT, RADII, SPACING, TYPOGRAPHY } from '../../src/theme/tokens';
import { useResponsiveLayout } from '../../src/theme/useResponsiveLayout';

type FilterType = 'all' | CoordinateSystem;

interface LibraryExerciseCardProps {
  item: SolidExercise;
  isDone: boolean;
  isGrid: boolean;
  onOpenStudio: (item: SolidExercise) => void;
  onOpenIntegral: (item: SolidExercise) => void;
  onOpenPractice: (id: string) => void;
}

const LibraryExerciseCard = React.memo(function LibraryExerciseCard({
  item,
  isDone,
  isGrid,
  onOpenStudio,
  onOpenIntegral,
  onOpenPractice,
}: LibraryExerciseCardProps) {
  return (
    <SurfaceCard
      accentColor={isDone ? COLORS.success : undefined}
      style={[styles.card, isGrid && styles.cardGrid]}
    >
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
        <View style={styles.volRow}>
          <Text style={styles.volLabel}>Volumen exacto</Text>
          <View style={styles.volPill}>
            <Text style={styles.volHighlight}>{item.exactVolumeLabel}</Text>
          </View>
        </View>
        <View style={styles.actions}>
          <TactilePressable
            style={styles.btnPrimary}
            onPress={() => onOpenStudio(item)}
          >
            <Ionicons name="cube-outline" size={ICON_SIZE.sm} color="#FFFFFF" />
            <Text style={styles.btnPrimaryText}>3D</Text>
          </TactilePressable>

          <TactilePressable
            style={styles.btnSecondary}
            onPress={() => onOpenIntegral(item)}
          >
            <Ionicons name="calculator-outline" size={ICON_SIZE.sm} color={COLORS.primary} />
            <Text style={styles.btnSecondaryText}>Integral</Text>
          </TactilePressable>

          <TactilePressable
            style={styles.btnSecondary}
            onPress={() => onOpenPractice(item.id)}
          >
            <Ionicons name="school-outline" size={ICON_SIZE.sm} color={COLORS.success} />
            <Text style={[styles.btnSecondaryText, { color: COLORS.success }]}>
              Practicar
            </Text>
          </TactilePressable>
        </View>
      </View>
    </SurfaceCard>
  );
});

export default function LibraryScreen() {
  const router = useRouter();
  const {
    loadExerciseIntoStudio,
    loadExerciseIntoIntegral,
    openExerciseInPractice,
    completedExerciseIds,
  } = useLibraryWorkspace();
  const [filter, setFilter] = useState<FilterType>('all');
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const { gridColumns, contentMaxWidth } = useResponsiveLayout();

  const completedSet = useMemo(
    () => new Set(completedExerciseIds),
    [completedExerciseIds]
  );

  const handleOpenStudio = useCallback(
    (item: SolidExercise) => {
      loadExerciseIntoStudio(item);
      router.push('/(tabs)');
    },
    [loadExerciseIntoStudio, router]
  );

  const handleOpenIntegral = useCallback(
    (item: SolidExercise) => {
      loadExerciseIntoIntegral(item);
      router.push('/(tabs)/integrals');
    },
    [loadExerciseIntoIntegral, router]
  );

  const handleOpenPractice = useCallback(
    (id: string) => {
      openExerciseInPractice(id);
      router.push('/(tabs)/practice');
    },
    [openExerciseInPractice, router]
  );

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

  const progressRatio =
    SOLID_EXERCISES_CATALOG.length > 0
      ? completedExerciseIds.length / SOLID_EXERCISES_CATALOG.length
      : 0;

  const renderItem = useCallback(
    ({ item }: { item: SolidExercise }) => (
      <LibraryExerciseCard
        item={item}
        isDone={completedSet.has(item.id)}
        isGrid={gridColumns > 1}
        onOpenStudio={handleOpenStudio}
        onOpenIntegral={handleOpenIntegral}
        onOpenPractice={handleOpenPractice}
      />
    ),
    [completedSet, gridColumns, handleOpenStudio, handleOpenIntegral, handleOpenPractice]
  );

  return (
    <View style={styles.screen}>
      <View style={[styles.innerContainer, { maxWidth: contentMaxWidth }]}>
        <View style={styles.topControls}>
          {/* Mastery summary strip */}
          <View style={styles.masteryStrip}>
            <View style={styles.masteryTextRow}>
              <Text style={styles.masteryKicker}>Progreso del catálogo</Text>
              <Text style={styles.masteryCount}>
                {completedExerciseIds.length}/{SOLID_EXERCISES_CATALOG.length} dominados
              </Text>
            </View>
            <AnimatedProgressBar progress={progressRatio} color={COLORS.success} height={4} />
          </View>

          <View style={[styles.searchBox, searchFocused && styles.searchBoxFocused]}>
            <Ionicons
              name="search-outline"
              size={ICON_SIZE.md}
              color={searchFocused ? COLORS.primary : COLORS.textMuted}
            />
            <TextInput
              style={styles.searchInput}
              value={search}
              onChangeText={setSearch}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              placeholder="Buscar sólido (ej. paraboloide, cono, Steinmetz)..."
              placeholderTextColor={COLORS.textSubtle}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch('')} hitSlop={8}>
                <Ionicons name="close-circle" size={ICON_SIZE.md} color={COLORS.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.filterRow}>
            {filters.map((f) => (
              <ActionChip
                key={f.key}
                label={f.label}
                compact
                active={filter === f.key}
                onPress={() => setFilter(f.key)}
              />
            ))}
          </View>
        </View>

        <FlatList
          key={`lib-cols-${gridColumns}`}
          data={filtered}
          numColumns={gridColumns}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={5}
          removeClippedSubviews={Platform.OS !== 'web'}
          columnWrapperStyle={gridColumns > 1 ? styles.columnWrap : undefined}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="search-outline" size={28} color={COLORS.primary} />
              </View>
              <Text style={styles.emptyTitle}>Sin coincidencias</Text>
              <Text style={styles.emptySub}>
                No encontramos sólidos con ese nombre o sistema de coordenadas.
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
    padding: SPACING.md + 2,
    paddingBottom: 6,
    gap: 10,
  },
  masteryStrip: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 6,
  },
  masteryTextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  masteryKicker: {
    ...TYPOGRAPHY.kicker,
  },
  masteryCount: {
    color: COLORS.success,
    fontSize: 12,
    fontWeight: '800',
    fontFamily: MATH_FONT,
    fontVariant: ['tabular-nums'],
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
  },
  searchBoxFocused: {
    borderColor: COLORS.borderFocus,
    backgroundColor: COLORS.surfaceElevated,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13.5,
    paddingVertical: 6,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  listContent: {
    padding: SPACING.md + 2,
    paddingTop: 8,
    paddingBottom: 28,
    gap: 12,
  },
  card: {
    marginBottom: 0,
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
    letterSpacing: -0.2,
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
    borderRadius: RADII.xs,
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
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.xs,
  },
  doneText: {
    color: COLORS.success,
    fontSize: 11,
    fontWeight: '700',
  },
  prompt: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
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
  volRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  volLabel: {
    ...TYPOGRAPHY.kicker,
  },
  volPill: {
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  volHighlight: {
    color: COLORS.success,
    fontSize: 13,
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
    minHeight: 42,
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
    minHeight: 42,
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
    paddingVertical: 48,
    paddingHorizontal: 20,
    gap: 8,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    ...TYPOGRAPHY.sectionTitle,
  },
  emptySub: {
    ...TYPOGRAPHY.bodySmall,
    textAlign: 'center',
    maxWidth: 280,
  },
  resetFilterBtn: {
    marginTop: 6,
    backgroundColor: COLORS.primaryBg,
    borderRadius: RADII.sm,
    paddingHorizontal: 18,
    minHeight: 42,
    justifyContent: 'center',
  },
  resetFilterText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
