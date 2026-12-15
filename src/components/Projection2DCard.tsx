import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { Projection2DData, ProjectionPlane } from '../domains/SolidGeometry';

interface Projection2DCardProps {
  projections: Record<ProjectionPlane, Projection2DData>;
  selectedPlane: ProjectionPlane;
  onSelectPlane: (plane: ProjectionPlane) => void;
}

const PLANES: ProjectionPlane[] = ['XY', 'XZ', 'YZ'];

export function Projection2DCard({
  projections,
  selectedPlane,
  onSelectPlane,
}: Projection2DCardProps) {
  const data = projections[selectedPlane];
  const size = 188;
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
      ? '#38BDF8'
      : selectedPlane === 'XZ'
        ? '#34D399'
        : '#FBBF24';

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
      <View style={styles.header}>
        <Text style={styles.title}>Proyección 2D (Contorno suave)</Text>
        <View style={styles.tabs}>
          {PLANES.map((pl) => (
            <TouchableOpacity
              key={pl}
              style={[styles.tab, selectedPlane === pl && styles.tabActive]}
              onPress={() => onSelectPlane(pl)}
            >
              <Text style={[styles.tabText, selectedPlane === pl && styles.tabTextActive]}>
                {pl}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.body}>
        <Svg width={size} height={size}>
          <Rect
            x={pad}
            y={pad}
            width={plotW}
            height={plotH}
            fill="#070B14"
            stroke="#334155"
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
              stroke="#64748B"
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
              stroke="#64748B"
              strokeWidth={1}
              strokeDasharray="3,3"
            />
          )}
          <SvgText x={pad + plotW / 2} y={size - 6} fill="#94A3B8" fontSize="11" textAnchor="middle">
            {data.uLabel} ∈ [{data.uMin.toFixed(1)}, {data.uMax.toFixed(1)}]
          </SvgText>
          <SvgText
            x={11}
            y={pad + plotH / 2}
            fill="#94A3B8"
            fontSize="11"
            textAnchor="middle"
            transform={`rotate(-90, 11, ${pad + plotH / 2})`}
          >
            {data.vLabel} ∈ [{data.vMin.toFixed(1)}, {data.vMax.toFixed(1)}]
          </SvgText>
        </Svg>

        <View style={styles.infoCol}>
          <Text style={styles.infoLabel}>Plano {selectedPlane}</Text>
          <Text style={styles.infoStat}>
            Área sombra ≈ {data.areaEstimate.toFixed(2)} u²
          </Text>
          <Text style={styles.infoHint}>
            Lee aquí los límites de {data.uLabel} y {data.vLabel} para plantear tu integral doble o los dos límites exteriores de la triple.
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
    padding: 12,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  tabs: {
    flexDirection: 'row',
    gap: 6,
  },
  tab: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#1E293B',
  },
  tabActive: {
    backgroundColor: '#0284C7',
  },
  tabText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '700',
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  body: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoCol: {
    flex: 1,
  },
  infoLabel: {
    color: '#38BDF8',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 4,
  },
  infoStat: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  infoHint: {
    color: '#94A3B8',
    fontSize: 12,
    lineHeight: 17,
  },
});
