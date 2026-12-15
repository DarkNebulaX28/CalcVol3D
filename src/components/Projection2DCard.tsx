import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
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
  const size = 180;
  const pad = 26;
  const plotW = size - pad * 2;
  const plotH = size - pad * 2;

  const cellW = data.cols > 0 ? plotW / data.cols : 0;
  const cellH = data.rows > 0 ? plotH / data.rows : 0;

  const zeroU =
    data.uMax > data.uMin
      ? pad + ((0 - data.uMin) / (data.uMax - data.uMin)) * plotW
      : pad;
  const zeroV =
    data.vMax > data.vMin
      ? pad + plotH - ((0 - data.vMin) / (data.vMax - data.vMin)) * plotH
      : pad + plotH;

  const fillColor =
    selectedPlane === 'XY'
      ? '#38BDF8'
      : selectedPlane === 'XZ'
        ? '#34D399'
        : '#FBBF24';

  const cells: React.ReactNode[] = [];
  for (let r = 0; r < data.rows; r++) {
    for (let c = 0; c < data.cols; c++) {
      if (data.grid[r * data.cols + c] === 1) {
        const x = pad + c * cellW;
        const y = pad + plotH - (r + 1) * cellH;
        cells.push(
          <Rect
            key={`${r}-${c}`}
            x={x}
            y={y}
            width={Math.ceil(cellW)}
            height={Math.ceil(cellH)}
            fill={fillColor}
            fillOpacity={0.55}
          />
        );
      }
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>Proyección 2D (Sombra)</Text>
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
            fill="#0B1220"
            stroke="#334155"
            strokeWidth={1}
          />
          {cells}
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
            Usa esta sombra para leer los límites de {data.uLabel} y {data.vLabel} al plantear la integral doble o los dos límites exteriores de la triple.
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
    fontSize: 14,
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
