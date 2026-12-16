import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SolidKeyMetrics } from '../domains/SolidGeometry';
import { COLORS, MATH_FONT, RADII } from '../theme/tokens';

export interface SolidMetricsCardProps {
  metrics: SolidKeyMetrics;
  volumeHint?: string | null;
}

function fmt(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return '0';
  if (Math.abs(n) < 1e-4) return '0';
  return Number(n.toFixed(digits)).toString();
}

export function SolidMetricsCard({ metrics, volumeHint }: SolidMetricsCardProps) {
  if (metrics.isEmpty) return null;

  const { actualBounds: b, dimensions: d, centroid, projectionAreas } = metrics;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Números clave del sólido</Text>

      {/* 4 primary scalar metrics */}
      <View style={styles.grid}>
        <View style={styles.metricBox}>
          <Text style={styles.metricLabel}>Volumen (V)</Text>
          <Text style={styles.metricValue}>
            {metrics.volume > 0 ? `${fmt(metrics.volume, 3)} u³` : 'Superficie'}
          </Text>
          {volumeHint ? <Text style={styles.metricHint}>{volumeHint}</Text> : null}
        </View>

        <View style={styles.metricBox}>
          <Text style={styles.metricLabel}>Área sup. (S)</Text>
          <Text style={styles.metricValue}>{fmt(metrics.surfaceArea, 2)} u²</Text>
        </View>

        <View style={styles.metricBox}>
          <Text style={styles.metricLabel}>Radio XY (rₘₐₓ)</Text>
          <Text style={[styles.metricValue, { color: COLORS.success }]}>
            {fmt(metrics.maxRadiusXY, 2)} u
          </Text>
        </View>

        <View style={styles.metricBox}>
          <Text style={styles.metricLabel}>Radio 3D (ρₘₐₓ)</Text>
          <Text style={[styles.metricValue, { color: COLORS.primary }]}>
            {fmt(metrics.maxRadius3D, 2)} u
          </Text>
        </View>
      </View>

      {/* Exact axis ranges */}
      <View style={styles.rangesCol}>
        <View style={[styles.rangeRow, { borderLeftColor: '#F87171' }]}>
          <Text style={[styles.rangeAxis, { color: '#F87171' }]}>X</Text>
          <Text style={styles.rangeText}>
            [{fmt(b.minX)}, {fmt(b.maxX)}]
          </Text>
          <Text style={styles.rangeDelta}>Δx = {fmt(d.dx)}</Text>
        </View>
        <View style={[styles.rangeRow, { borderLeftColor: '#34D399' }]}>
          <Text style={[styles.rangeAxis, { color: '#34D399' }]}>Y</Text>
          <Text style={styles.rangeText}>
            [{fmt(b.minY)}, {fmt(b.maxY)}]
          </Text>
          <Text style={styles.rangeDelta}>Δy = {fmt(d.dy)}</Text>
        </View>
        <View style={[styles.rangeRow, { borderLeftColor: '#38BDF8' }]}>
          <Text style={[styles.rangeAxis, { color: '#38BDF8' }]}>Z</Text>
          <Text style={styles.rangeText}>
            [{fmt(b.minZ)}, {fmt(b.maxZ)}]
          </Text>
          <Text style={styles.rangeDelta}>Δz = {fmt(d.dz)}</Text>
        </View>
      </View>

      {/* Centroid + Projections */}
      <View style={styles.metaBox}>
        <Text style={styles.metaText}>
          Centroide ≈ ({fmt(centroid[0])}, {fmt(centroid[1])}, {fmt(centroid[2])})
        </Text>
        <Text style={styles.metaText}>
          Sombras: XY ≈ {fmt(projectionAreas.xy)} · XZ ≈ {fmt(projectionAreas.xz)} · YZ ≈{' '}
          {fmt(projectionAreas.yz)} u²
        </Text>
      </View>

      {/* Key 3D markers */}
      {metrics.keyMarkers.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.markersRow}
        >
          {metrics.keyMarkers.map((m) => (
            <View key={m.id} style={[styles.markerChip, { borderColor: m.color }]}>
              <View style={[styles.markerDot, { backgroundColor: m.color }]} />
              <Text style={styles.markerText}>
                {m.label} en ({fmt(m.pos[0], 1)}, {fmt(m.pos[1], 1)}, {fmt(m.pos[2], 1)})
              </Text>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    marginBottom: 10,
    gap: 10,
  },
  title: {
    color: COLORS.text,
    fontSize: 14.5,
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metricBox: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 9,
    gap: 2,
  },
  metricLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  metricValue: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  metricHint: {
    color: COLORS.primary,
    fontSize: 11.5,
    fontWeight: '700',
    fontFamily: MATH_FONT,
  },
  rangesCol: {
    gap: 6,
  },
  rangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderLeftWidth: 3,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 10,
  },
  rangeAxis: {
    fontSize: 12,
    fontWeight: '800',
    width: 14,
  },
  rangeText: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: MATH_FONT,
    fontVariant: ['tabular-nums'],
    flex: 1,
  },
  rangeDelta: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    fontWeight: '700',
    fontFamily: MATH_FONT,
    fontVariant: ['tabular-nums'],
  },
  metaBox: {
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 3,
  },
  metaText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontFamily: MATH_FONT,
    fontVariant: ['tabular-nums'],
  },
  markersRow: {
    gap: 6,
  },
  markerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.pill,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  markerDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  markerText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    fontFamily: MATH_FONT,
    fontVariant: ['tabular-nums'],
  },
});
