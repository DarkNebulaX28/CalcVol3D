import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { EquationListEditor } from '../../src/components/EquationListEditor';
import { MathKeypad } from '../../src/components/MathKeypad';
import { Projection2DCard } from '../../src/components/Projection2DCard';
import { SolidViewport3D } from '../../src/components/SolidViewport3D';
import { ProjectionPlane, SliceAxis } from '../../src/domains/SolidGeometry';
import { SOLID_EXERCISES_CATALOG } from '../../src/domains/StudyExercises';
import { useWorkspace } from '../../src/state/WorkspaceContext';

export default function SolidStudioScreen() {
  const {
    equations,
    parsedEquations,
    firstOctant,
    bounds,
    activeSource,
    viewOptions,
    solidModel,
    sliceData,
    activeExerciseTitle,
    addEquation,
    updateEquation,
    removeEquation,
    toggleEquation,
    setFirstOctant,
    setActiveSource,
    updateViewOptions,
    loadExerciseIntoStudio,
  } = useWorkspace();

  const [focusedEqId, setFocusedEqId] = useState<string | null>(
    equations[0]?.id ?? null
  );
  const [showProjCard, setShowProjCard] = useState(true);

  const handleInsertToken = (token: string) => {
    const targetId = focusedEqId ?? equations[0]?.id;
    if (!targetId) return;
    const eq = equations.find((e) => e.id === targetId);
    if (!eq) return;
    updateEquation(targetId, { expr: `${eq.expr}${token}` });
  };

  const toggleProjection = (plane: ProjectionPlane) => {
    if (plane === 'XY') {
      updateViewOptions({
        showXY: !viewOptions.showXY,
        activeProjectionCard: 'XY',
      });
    } else if (plane === 'XZ') {
      updateViewOptions({
        showXZ: !viewOptions.showXZ,
        activeProjectionCard: 'XZ',
      });
    } else {
      updateViewOptions({
        showYZ: !viewOptions.showYZ,
        activeProjectionCard: 'YZ',
      });
    }
  };

  const axisMin =
    viewOptions.sliceAxis === 'X'
      ? bounds.minX
      : viewOptions.sliceAxis === 'Y'
        ? bounds.minY
        : bounds.minZ;
  const axisMax =
    viewOptions.sliceAxis === 'X'
      ? bounds.maxX
      : viewOptions.sliceAxis === 'Y'
        ? bounds.maxY
        : bounds.maxZ;

  const stepSlice = (delta: number) => {
    const next = Math.max(axisMin, Math.min(axisMax, viewOptions.sliceValue + delta));
    updateViewOptions({ sliceValue: Number(next.toFixed(2)) });
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {activeSource === 'integral' && (
        <View style={styles.sourceBanner}>
          <Text style={styles.sourceText}>
            Mostrando sólido generado desde los límites de tu integral.
          </Text>
          <TouchableOpacity onPress={() => setActiveSource('equations')}>
            <Text style={styles.sourceAction}>Volver a ecuaciones</Text>
          </TouchableOpacity>
        </View>
      )}

      {activeExerciseTitle && activeSource === 'equations' && (
        <View style={styles.titleRow}>
          <Text style={styles.activeTitle}>{activeExerciseTitle}</Text>
          <TouchableOpacity
            style={styles.quickBtn}
            onPress={() => {
              const idx = Math.floor(Math.random() * SOLID_EXERCISES_CATALOG.length);
              loadExerciseIntoStudio(SOLID_EXERCISES_CATALOG[idx]);
            }}
          >
            <Text style={styles.quickBtnText}>Otro ejemplo</Text>
          </TouchableOpacity>
        </View>
      )}

      <SolidViewport3D
        solidModel={solidModel}
        showXY={viewOptions.showXY}
        showXZ={viewOptions.showXZ}
        showYZ={viewOptions.showYZ}
        showWireframe={viewOptions.showWireframe}
        sliceData={sliceData}
        clipAtSlice={viewOptions.clipAtSlice}
        height={295}
      />

      {/* Visualization controls bar */}
      <View style={styles.toolbarCard}>
        <Text style={styles.toolbarLabel}>Proyecciones y opciones visuales</Text>
        <View style={styles.chipRow}>
          <TouchableOpacity
            style={[styles.chip, viewOptions.showXY && styles.chipActive]}
            onPress={() => toggleProjection('XY')}
          >
            <Text style={[styles.chipText, viewOptions.showXY && styles.chipTextActive]}>
              Sombra XY
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.chip, viewOptions.showXZ && styles.chipActive]}
            onPress={() => toggleProjection('XZ')}
          >
            <Text style={[styles.chipText, viewOptions.showXZ && styles.chipTextActive]}>
              Sombra XZ
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.chip, viewOptions.showYZ && styles.chipActive]}
            onPress={() => toggleProjection('YZ')}
          >
            <Text style={[styles.chipText, viewOptions.showYZ && styles.chipTextActive]}>
              Sombra YZ
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.chip, firstOctant && styles.chipAmber]}
            onPress={() => setFirstOctant(!firstOctant)}
          >
            <Text style={[styles.chipText, firstOctant && styles.chipTextActive]}>
              1er Octante
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.chip, viewOptions.showReferenceSurfaces && styles.chipActive]}
            onPress={() =>
              updateViewOptions({
                showReferenceSurfaces: !viewOptions.showReferenceSurfaces,
              })
            }
          >
            <Text
              style={[
                styles.chipText,
                viewOptions.showReferenceSurfaces && styles.chipTextActive,
              ]}
            >
              Superficies
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.sliceHeader}>
          <View style={styles.sliceLeft}>
            <Text style={styles.sliceTitle}>Corte transversal (Slice)</Text>
            {sliceData && (
              <Text style={styles.sliceStat}>
                Área A({viewOptions.sliceAxis.toLowerCase()}={viewOptions.sliceValue.toFixed(2)}) ≈{' '}
                {sliceData.areaEstimate.toFixed(2)} u²
              </Text>
            )}
          </View>
          <Switch
            value={viewOptions.sliceEnabled}
            onValueChange={(v) => updateViewOptions({ sliceEnabled: v })}
            trackColor={{ false: '#334155', true: '#EA580C' }}
            thumbColor="#F8FAFC"
          />
        </View>

        {viewOptions.sliceEnabled && (
          <View style={styles.sliceControls}>
            <View style={styles.axisRow}>
              {(['X', 'Y', 'Z'] as SliceAxis[]).map((ax) => (
                <TouchableOpacity
                  key={ax}
                  style={[
                    styles.axisBtn,
                    viewOptions.sliceAxis === ax && styles.axisBtnActive,
                  ]}
                  onPress={() => {
                    const mn = ax === 'X' ? bounds.minX : ax === 'Y' ? bounds.minY : bounds.minZ;
                    const mx = ax === 'X' ? bounds.maxX : ax === 'Y' ? bounds.maxY : bounds.maxZ;
                    updateViewOptions({
                      sliceAxis: ax,
                      sliceValue: Number(((mn + mx) * 0.5).toFixed(2)),
                    });
                  }}
                >
                  <Text
                    style={[
                      styles.axisBtnText,
                      viewOptions.sliceAxis === ax && styles.chipTextActive,
                    ]}
                  >
                    Eje {ax}
                  </Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={[
                  styles.axisBtn,
                  viewOptions.clipAtSlice && styles.clipBtnActive,
                ]}
                onPress={() =>
                  updateViewOptions({ clipAtSlice: !viewOptions.clipAtSlice })
                }
              >
                <Text
                  style={[
                    styles.axisBtnText,
                    viewOptions.clipAtSlice && styles.chipTextActive,
                  ]}
                >
                  Cortar sólido
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.stepperRow}>
              <TouchableOpacity style={styles.stepBtn} onPress={() => stepSlice(-0.4)}>
                <Text style={styles.stepBtnText}>−0.4</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.stepBtn} onPress={() => stepSlice(-0.15)}>
                <Text style={styles.stepBtnText}>−0.15</Text>
              </TouchableOpacity>
              <View style={styles.sliceValBox}>
                <Text style={styles.sliceValText}>
                  {viewOptions.sliceAxis.toLowerCase()} = {viewOptions.sliceValue.toFixed(2)}
                </Text>
              </View>
              <TouchableOpacity style={styles.stepBtn} onPress={() => stepSlice(0.15)}>
                <Text style={styles.stepBtnText}>+0.15</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.stepBtn} onPress={() => stepSlice(0.4)}>
                <Text style={styles.stepBtnText}>+0.4</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      <TouchableOpacity
        style={styles.projToggle}
        onPress={() => setShowProjCard((p) => !p)}
      >
        <Text style={styles.projToggleText}>
          {showProjCard ? 'Ocultar tarjeta de proyección 2D ▲' : 'Mostrar proyección 2D para límites ▼'}
        </Text>
      </TouchableOpacity>

      {showProjCard && (
        <Projection2DCard
          projections={solidModel.projections}
          selectedPlane={viewOptions.activeProjectionCard ?? 'XY'}
          onSelectPlane={(plane) =>
            updateViewOptions({ activeProjectionCard: plane })
          }
        />
      )}

      <MathKeypad onInsert={handleInsertToken} />

      <EquationListEditor
        parsedEquations={parsedEquations}
        focusedId={focusedEqId}
        onFocusId={setFocusedEqId}
        onUpdate={updateEquation}
        onToggle={toggleEquation}
        onRemove={removeEquation}
        onAdd={addEquation}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#090E1A',
  },
  content: {
    padding: 14,
    paddingBottom: 32,
  },
  sourceBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(2, 132, 199, 0.16)',
    borderColor: '#0284C7',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  sourceText: {
    color: '#BAE6FD',
    fontSize: 12,
    flex: 1,
  },
  sourceAction: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 8,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  activeTitle: {
    color: '#E2E8F0',
    fontSize: 15,
    fontWeight: '700',
  },
  quickBtn: {
    backgroundColor: '#1E293B',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#334155',
  },
  quickBtnText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '600',
  },
  toolbarCard: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E293B',
    padding: 12,
    marginBottom: 10,
  },
  toolbarLabel: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  chip: {
    backgroundColor: '#1E293B',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#334155',
  },
  chipActive: {
    backgroundColor: '#0284C7',
    borderColor: '#38BDF8',
  },
  chipAmber: {
    backgroundColor: '#D97706',
    borderColor: '#FBBF24',
  },
  chipText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  sliceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  sliceLeft: {
    flex: 1,
  },
  sliceTitle: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
  sliceStat: {
    color: '#FB923C',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  sliceControls: {
    marginTop: 10,
    gap: 8,
  },
  axisRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  axisBtn: {
    backgroundColor: '#1E293B',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  axisBtnActive: {
    backgroundColor: '#EA580C',
  },
  clipBtnActive: {
    backgroundColor: '#7C3AED',
  },
  axisBtnText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '700',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepBtn: {
    backgroundColor: '#1E293B',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#334155',
  },
  stepBtnText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
  },
  sliceValBox: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: '#090E1A',
    borderRadius: 8,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#334155',
  },
  sliceValText: {
    color: '#FB923C',
    fontSize: 13,
    fontWeight: '700',
  },
  projToggle: {
    alignItems: 'center',
    paddingVertical: 6,
    marginBottom: 6,
  },
  projToggleText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '600',
  },
});
