import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SolidKeyMetrics } from '../domains/SolidGeometry';
import { COLORS, ICON_SIZE, MATH_FONT, RADII, TYPOGRAPHY } from '../theme/tokens';
import { SurfaceCard } from './SurfaceCard';

export interface SolidMetricsCardProps {
  metrics: SolidKeyMetrics;
  volumeHint?: string | null;
}

function fmt(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return '0';
  if (Math.abs(n) < 1e-4) return '0';
  return Number(n.toFixed(digits)).toString();
}

function SolidMetricsCardBase({ metrics, volumeHint }: SolidMetricsCardProps) {
  if (metrics.isEmpty) return null;

  const { actualBounds: b, dimensions: d, centroid, projectionAreas } = metrics;
  const maxDim = Math.max(d.dx, d.dy, d.dz, 1e-4);

  const axisRows: Array<{
    axis: 'X' | 'Y' | 'Z';
    color: string;
    min: number;
    max: number;
    delta: number;
  }> = [
    { axis: 'X', color: COLORS.axisX, min: b.minX, max: b.maxX, delta: d.dx },
    { axis: 'Y', color: COLORS.axisY, min: b.minY, max: b.maxY, delta: d.dy },
    { axis: 'Z', color: COLORS.axisZ, min: b.minZ, max: b.maxZ, delta: d.dz },
  ];

  return (
    <SurfaceCard kicker="Telemetría geométrica" title="Números clave del sólido">
      {/* 4 primary scalar metrics */}
      <View style={styles.grid}>
        <View style={styles.metricBox}>
          <View style={styles.metricHead}>
            <Ionicons name="cube-outline" size={ICON_SIZE.xs} color={COLORS.primary} />
            <Text style={styles.metricLabel}>Volumen (V)</Text>
          </View>
          <Text style={styles.metricValue}>
            {metrics.volume > 0 ? `${fmt(metrics.volume, 3)} u³` : 'Superficie'}
          </Text>
          {volumeHint ? (
            <View style={styles.hintPill}>
              <Text style={styles.metricHint}>{volumeHint}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.metricBox}>
          <View style={styles.metricHead}>
            <Ionicons name="layers-outline" size={ICON_SIZE.xs} color={COLORS.purple} />
            <Text style={styles.metricLabel}>Área sup. (S)</Text>
          </View>
          <Text style={styles.metricValue}>{fmt(metrics.surfaceArea, 2)} u²</Text>
        </View>

        <View style={styles.metricBox}>
          <View style={styles.metricHead}>
            <Ionicons name="radio-button-on-outline" size={ICON_SIZE.xs} color={COLORS.success} />
            <Text style={styles.metricLabel}>Radio XY (rₘₐₓ)</Text>
          </View>
          <Text style={[styles.metricValue, { color: COLORS.success }]}>
            {fmt(metrics.maxRadiusXY, 2)} u
          </Text>
        </View>

        <View style={styles.metricBox}>
          <View style={styles.metricHead}>
            <Ionicons name="globe-outline" size={ICON_SIZE.xs} color={COLORS.primary} />
            <Text style={styles.metricLabel}>Radio 3D (ρₘₐₓ)</Text>
          </View>
          <Text style={[styles.metricValue, { color: COLORS.primary }]}>
            {fmt(metrics.maxRadius3D, 2)} u
          </Text>
        </View>
      </View>

      {/* Exact axis ranges with proportional span bar */}
      <View style={styles.rangesCol}>
        {axisRows.map((row) => {
          const pct = Math.max(8, Math.min(100, Math.round((row.delta / maxDim) * 100)));
          return (
            <View
              key={row.axis}
              style={[styles.rangeRow, { borderLeftColor: row.color }]}
            >
              <View
                pointerEvents="none"
                style={[
                  styles.rangeBarBg,
                  { width: `${pct}%`, backgroundColor: `${row.color}14` },
                ]}
              />
              <Text style={[styles.rangeAxis, { color: row.color }]}>{row.axis}</Text>
              <Text style={styles.rangeText}>
                [{fmt(row.min)}, {fmt(row.max)}]
              </Text>
              <Text style={styles.rangeDelta}>Δ{row.axis.toLowerCase()} = {fmt(row.delta)}</Text>
            </View>
          );
        })}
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
            <View key={m.id} style={[styles.markerChip, { borderColor: `${m.color}66` }]}>
              <View style={[styles.markerDot, { backgroundColor: m.color }]} />
              <Text style={styles.markerText}>
                {m.label} ({fmt(m.pos[0], 1)}, {fmt(m.pos[1], 1)}, {fmt(m.pos[2], 1)})
              </Text>
            </View>
          ))}
        </ScrollView>
      )}
    </SurfaceCard>
  );
}

export const SolidMetricsCard = React.memo(SolidMetricsCardBase);

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  metricBox: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    gap: 4,
  },
  metricHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metricLabel: {
    ...TYPOGRAPHY.kicker,
    fontSize: 10,
  },
  metricValue: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  hintPill: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primarySoft,
    borderRadius: RADII.xs,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  metricHint: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '700',
    fontFamily: MATH_FONT,
  },
  rangesCol: {
    gap: 6,
    marginBottom: 10,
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
    paddingVertical: 7,
    gap: 10,
    overflow: 'hidden',
    position: 'relative',
  },
  rangeBarBg: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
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
    paddingVertical: 8,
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
    marginTop: 10,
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
