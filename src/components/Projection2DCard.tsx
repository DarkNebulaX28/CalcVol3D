import React from 'react';
import { StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import Svg, { Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { Projection2DData, ProjectionPlane } from '../domains/SolidGeometry';
import { COLORS, RADII } from '../theme/tokens';

interface Projection2DCardProps {
  projections: Record<ProjectionPlane, Projection2DData>;
  selectedPlane: ProjectionPlane;
  onSelectPlane: (plane: ProjectionPlane) => void;
}

const PLANES: Array<{ key: ProjectionPlane; color: string }> = [
  { key: 'XY', color: COLORS.planeXY },
  { key: 'XZ', color: COLORS.planeXZ },
  { key: 'YZ', color: COLORS.planeYZ },
];

export function Projection2DCard({
  projections,
  selectedPlane,
  onSelectPlane,
}: Projection2DCardProps) {
  const { width } = useWindowDimensions();
  const isCompact = width < 400;
  const data = projections[selectedPlane];
  const size = isCompact ? 166 : 184;
  const pad = 26;
  const plotW = size - pad * 2;
  const plotH = size - pad * 2;

  const spanU = data.uMax - data.uMin || 1;
  const spanV = data.vMax - data.vMin || 1;

  const mapU = (u: number) => pad + ((u - data.uMin) / spanU) * plotW;
  const mapV = (v: number) => pad + plotH - ((v - data.vMin) / spanV) * plotH;

  const zeroU = mapU(0);
  const zeroV = mapV(0);

  const fillColor =
    selectedPlane === 'XY'
      ? COLORS.planeXY
      : selectedPlane === 'XZ'
        ? COLORS.planeXZ
        : COLORS.planeYZ;

  const polygons: React.ReactNode[] = [];
  const tris = data.triangles2D;
  for (let i = 0; i + 5 < tris.length; i += 6) {
    const x1 = mapU(tris[i]).toFixed(1);
    const y1 = mapV(tris[i + 1]).toFixed(1);
    const x2 = mapU(tris[i + 2]).toFixed(1);
    const y2 = mapV(tris[i + 3]).toFixed(1);
    const x3 = mapU(tris[i + 4]).toFixed(1);
    const y3 = mapV(tris[i + 5]).toFixed(1);
    polygons.push(
      <Polygon
        key={`t-${i}`}
        points={`${x1},${y1} ${x2},${y2} ${x3},${y3}`}
        fill={fillColor}
        fillOpacity={0.38}
      />
    );
  }

  const contourLines: React.ReactNode[] = [];
  const segs = data.contourSegments2D;
  for (let i = 0; i + 3 < segs.length; i += 4) {
    contourLines.push(
      <Line
        key={`c-${i}`}
        x1={mapU(segs[i]).toFixed(1)}
        y1={mapV(segs[i + 1]).toFixed(1)}
        x2={mapU(segs[i + 2]).toFixed(1)}
        y2={mapV(segs[i + 3]).toFixed(1)}
        stroke={fillColor}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Proyección 2D (Sombra del sólido)</Text>
      <View style={styles.tabs}>
        {PLANES.map((pl) => {
          const active = selectedPlane === pl.key;
          return (
            <TouchableOpacity
              key={pl.key}
              style={[
                styles.tab,
                active && {
                  backgroundColor: `${pl.color}26`,
                  borderColor: pl.color,
                },
              ]}
              onPress={() => onSelectPlane(pl.key)}
            >
              <Text
                style={[
                  styles.tabText,
                  active && { color: pl.color },
                ]}
              >
                Plano {pl.key}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={[styles.body, isCompact && styles.bodyCompact]}>
        <Svg width={size} height={size}>
          <Rect
            x={pad}
            y={pad}
            width={plotW}
            height={plotH}
            fill={COLORS.surfaceInset}
            stroke={COLORS.borderStrong}
            strokeWidth={1}
          />
          {polygons}
          {contourLines}
          {zeroU >= pad && zeroU <= pad + plotW && (
            <Line
              x1={zeroU}
              y1={pad}
              x2={zeroU}
              y2={pad + plotH}
              stroke={COLORS.textSubtle}
              strokeWidth={1}
              strokeDasharray="3,3"
            />
          )}
          {zeroV >= pad && zeroV <= pad + plotH && (
            <Line
              x1={pad}
              y1={zeroV}
              x2={pad + plotW}
              y2={zeroV}
              stroke={COLORS.textSubtle}
              strokeWidth={1}
              strokeDasharray="3,3"
            />
          )}
          <SvgText x={pad + plotW / 2} y={size - 6} fill={COLORS.textMuted} fontSize="11" textAnchor="middle">
            {data.uLabel} ∈ [{data.uMin.toFixed(1)}, {data.uMax.toFixed(1)}]
          </SvgText>
          <SvgText
            x={11}
            y={pad + plotH / 2}
            fill={COLORS.textMuted}
            fontSize="11"
            textAnchor="middle"
            transform={`rotate(-90, 11, ${pad + plotH / 2})`}
          >
            {data.vLabel} ∈ [{data.vMin.toFixed(1)}, {data.vMax.toFixed(1)}]
          </SvgText>
        </Svg>

        <View style={styles.infoCol}>
          <Text style={[styles.infoStat, { color: fillColor }]}>
            {data.areaEstimate > 0
              ? `Área sombra ≈ ${data.areaEstimate.toFixed(2)} u²`
              : 'Sin sombra en este plano'}
          </Text>
          <Text style={styles.infoHint}>
            Usa esta sombra para leer los límites de {data.uLabel} y {data.vLabel} al plantear tu integral doble o los dos límites exteriores de la triple.
          </Text>
        </View>
      </View>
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
    marginBottom: 12,
  },
  title: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
  },
  tabs: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  tab: {
    flex: 1,
    minHeight: 36,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  body: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bodyCompact: {
    flexDirection: 'column',
    alignItems: 'center',
  },
  infoCol: {
    flex: 1,
  },
  infoStat: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 4,
    fontVariant: ['tabular-nums'],
  },
  infoHint: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
});
