import React, { useMemo } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Projection2DData, ProjectionPlane } from '../domains/SolidGeometry';
import { COLORS, MATH_FONT, RADII } from '../theme/tokens';
import { SegmentedControl } from './SegmentedControl';
import { SurfaceCard } from './SurfaceCard';

interface Projection2DCardProps {
  projections: Record<ProjectionPlane, Projection2DData>;
  selectedPlane: ProjectionPlane;
  onSelectPlane: (plane: ProjectionPlane) => void;
}

const PLANE_ITEMS: Array<{ key: ProjectionPlane; label: string }> = [
  { key: 'XY', label: 'Plano XY' },
  { key: 'XZ', label: 'Plano XZ' },
  { key: 'YZ', label: 'Plano YZ' },
];

function Projection2DCardBase({
  projections,
  selectedPlane,
  onSelectPlane,
}: Projection2DCardProps) {
  const { width } = useWindowDimensions();
  const isCompact = width < 400;
  const data = projections[selectedPlane];
  const size = isCompact ? 166 : 186;
  const pad = 26;
  const plotW = size - pad * 2;
  const plotH = size - pad * 2;

  const spanU = data.uMax - data.uMin || 1;
  const spanV = data.vMax - data.vMin || 1;

  const zeroU = pad + ((0 - data.uMin) / spanU) * plotW;
  const zeroV = pad + plotH - ((0 - data.vMin) / spanV) * plotH;

  const fillColor =
    selectedPlane === 'XY'
      ? COLORS.planeXY
      : selectedPlane === 'XZ'
        ? COLORS.planeXZ
        : COLORS.planeYZ;

  const activeTabBg =
    selectedPlane === 'XY'
      ? COLORS.primaryBg
      : selectedPlane === 'XZ'
        ? COLORS.successBg
        : COLORS.warningBg;

  const { trianglesPath, contourPath } = useMemo(() => {
    const tris = data.triangles2D;
    const triParts: string[] = [];
    for (let i = 0; i + 5 < tris.length; i += 6) {
      const x1 = (pad + ((tris[i] - data.uMin) / spanU) * plotW).toFixed(1);
      const y1 = (pad + plotH - ((tris[i + 1] - data.vMin) / spanV) * plotH).toFixed(1);
      const x2 = (pad + ((tris[i + 2] - data.uMin) / spanU) * plotW).toFixed(1);
      const y2 = (pad + plotH - ((tris[i + 3] - data.vMin) / spanV) * plotH).toFixed(1);
      const x3 = (pad + ((tris[i + 4] - data.uMin) / spanU) * plotW).toFixed(1);
      const y3 = (pad + plotH - ((tris[i + 5] - data.vMin) / spanV) * plotH).toFixed(1);
      triParts.push(`M${x1} ${y1}L${x2} ${y2}L${x3} ${y3}Z`);
    }

    const segs = data.contourSegments2D;
    const segParts: string[] = [];
    for (let i = 0; i + 3 < segs.length; i += 4) {
      const x1 = (pad + ((segs[i] - data.uMin) / spanU) * plotW).toFixed(1);
      const y1 = (pad + plotH - ((segs[i + 1] - data.vMin) / spanV) * plotH).toFixed(1);
      const x2 = (pad + ((segs[i + 2] - data.uMin) / spanU) * plotW).toFixed(1);
      const y2 = (pad + plotH - ((segs[i + 3] - data.vMin) / spanV) * plotH).toFixed(1);
      segParts.push(`M${x1} ${y1}L${x2} ${y2}`);
    }

    return {
      trianglesPath: triParts.join(' '),
      contourPath: segParts.join(' '),
    };
  }, [data.triangles2D, data.contourSegments2D, data.uMin, data.vMin, spanU, spanV, plotW, plotH, pad]);

  const gridFractions = [0.25, 0.5, 0.75];

  return (
    <SurfaceCard
      kicker="Sombra ortogonal"
      title="Proyección 2D del sólido"
    >
      <SegmentedControl
        items={PLANE_ITEMS}
        value={selectedPlane}
        onChange={onSelectPlane}
        accentColor={activeTabBg}
        compact
        style={styles.tabs}
      />

      <View style={[styles.body, isCompact && styles.bodyCompact]}>
        <Svg width={size} height={size}>
          <Rect
            x={pad}
            y={pad}
            width={plotW}
            height={plotH}
            rx={6}
            fill={COLORS.surfaceInset}
            stroke={COLORS.borderStrong}
            strokeWidth={1}
          />
          {gridFractions.map((f) => (
            <React.Fragment key={f}>
              <Line
                x1={pad + plotW * f}
                y1={pad}
                x2={pad + plotW * f}
                y2={pad + plotH}
                stroke={COLORS.border}
                strokeWidth={0.75}
              />
              <Line
                x1={pad}
                y1={pad + plotH * f}
                x2={pad + plotW}
                y2={pad + plotH * f}
                stroke={COLORS.border}
                strokeWidth={0.75}
              />
            </React.Fragment>
          ))}
          {trianglesPath.length > 0 && (
            <Path d={trianglesPath} fill={fillColor} fillOpacity={0.35} />
          )}
          {contourPath.length > 0 && (
            <Path
              d={contourPath}
              stroke={fillColor}
              strokeWidth={2}
              strokeLinecap="round"
              fill="none"
            />
          )}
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
          <View style={[styles.statPill, { borderColor: `${fillColor}55`, backgroundColor: `${fillColor}14` }]}>
            <Text style={[styles.infoStat, { color: fillColor }]}>
              {data.areaEstimate > 0
                ? `Área ≈ ${data.areaEstimate.toFixed(2)} u²`
                : 'Sin sombra en este plano'}
            </Text>
          </View>
          <Text style={styles.infoHint}>
            Usa esta sombra para leer los límites de {data.uLabel} y {data.vLabel} al plantear tu integral doble o los dos límites exteriores de la triple.
          </Text>
        </View>
      </View>
    </SurfaceCard>
  );
}

export const Projection2DCard = React.memo(Projection2DCardBase);

const styles = StyleSheet.create({
  tabs: {
    marginBottom: 12,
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
    gap: 8,
  },
  statPill: {
    alignSelf: 'flex-start',
    borderRadius: RADII.sm,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  infoStat: {
    fontSize: 13.5,
    fontWeight: '800',
    fontFamily: MATH_FONT,
    fontVariant: ['tabular-nums'],
  },
  infoHint: {
    color: COLORS.textMuted,
    fontSize: 12.5,
    lineHeight: 18,
  },
});
