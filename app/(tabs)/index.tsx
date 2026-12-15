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
import { PrecisionSlider } from '../../src/components/PrecisionSlider';
import { Projection2DCard } from '../../src/components/Projection2DCard';
import { SolidViewport3D } from '../../src/components/SolidViewport3D';
import { ProjectionPlane, SliceAxis } from '../../src/domains/SolidGeometry';
import { SOLID_EXERCISES_CATALOG } from '../../src/domains/StudyExercises';
import { MeshQuality, useWorkspace } from '../../src/state/WorkspaceContext';

type StudioTab = 'equations' | 'slices' | 'settings';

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
    applyDomainScale,
    setActiveSource,
    updateViewOptions,
    loadExerciseIntoStudio,
  } = useWorkspace();

  const [focusedEqId, setFocusedEqId] = useState<string | null>(
    equations[0]?.id ?? null
  );
  const [studioTab, setStudioTab] = useState<StudioTab>('equations');
  const [isExpanded3D, setIsExpanded3D] = useState(false);
  const [isInteracting3D, setIsInteracting3D] = useState(false);

  const getTargetEquation = () => {
    const targetId = focusedEqId ?? equations[0]?.id;
    return targetId ? equations.find((e) => e.id === targetId) : undefined;
  };

  const handleInsertToken = (token: string) => {
    const eq = getTargetEquation();
    if (!eq) return;
    updateEquation(eq.id, { expr: `${eq.expr}${token}` });
  };

  const handleBackspace = () => {
    const eq = getTargetEquation();
    if (!eq || eq.expr.length === 0) return;
    updateEquation(eq.id, { expr: eq.expr.slice(0, -1) });
  };

  const handleClear = () => {
    const eq = getTargetEquation();
    if (!eq) return;
    updateEquation(eq.id, { expr: '' });
  };

  const toggleProjection = (plane: ProjectionPlane) => {
    if (plane === 'XY') {
      updateViewOptions({ showXY: !viewOptions.showXY, activeProjectionCard: 'XY' });
    } else if (plane === 'XZ') {
      updateViewOptions({ showXZ: !viewOptions.showXZ, activeProjectionCard: 'XZ' });
    } else {
      updateViewOptions({ showYZ: !viewOptions.showYZ, activeProjectionCard: 'YZ' });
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

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      scrollEnabled={!isInteracting3D}
      keyboardShouldPersistTaps="handled"
    >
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
        height={isExpanded3D ? 395 : 275}
        isExpanded={isExpanded3D}
        onToggleExpand={() => setIsExpanded3D((p) => !p)}
        onInteractChange={setIsInteracting3D}
      />

      {/* Segmented internal tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, studioTab === 'equations' && styles.tabBtnActive]}
          onPress={() => setStudioTab('equations')}
        >
          <Text
            style={[
              styles.tabBtnText,
              studioTab === 'equations' && styles.tabBtnTextActive,
            ]}
          >
            Ecuaciones ({equations.filter((e) => e.enabled).length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, studioTab === 'slices' && styles.tabBtnActive]}
          onPress={() => setStudioTab('slices')}
        >
          <Text
            style={[
              styles.tabBtnText,
              studioTab === 'slices' && styles.tabBtnTextActive,
            ]}
          >
            Cortes y Sombras
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, studioTab === 'settings' && styles.tabBtnActive]}
          onPress={() => setStudioTab('settings')}
        >
          <Text
            style={[
              styles.tabBtnText,
              studioTab === 'settings' && styles.tabBtnTextActive,
            ]}
          >
            Escala y Calidad
          </Text>
        </TouchableOpacity>
      </View>

      {studioTab === 'equations' && (
        <View>
          <MathKeypad
            onInsert={handleInsertToken}
            onBackspace={handleBackspace}
            onClear={handleClear}
          />
          <EquationListEditor
            parsedEquations={parsedEquations}
            focusedId={focusedEqId}
            onFocusId={setFocusedEqId}
            onUpdate={updateEquation}
            onToggle={toggleEquation}
            onRemove={removeEquation}
            onAdd={addEquation}
          />
        </View>
      )}

      {studioTab === 'slices' && (
        <View>
          <View style={styles.toolbarCard}>
            <Text style={styles.toolbarLabel}>Proyecciones en planos coordenados</Text>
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
                        const mn =
                          ax === 'X' ? bounds.minX : ax === 'Y' ? bounds.minY : bounds.minZ;
                        const mx =
                          ax === 'X' ? bounds.maxX : ax === 'Y' ? bounds.maxY : bounds.maxZ;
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

                <PrecisionSlider
                  min={axisMin}
                  max={axisMax}
                  step={0.05}
                  value={viewOptions.sliceValue}
                  label={`Plano ${viewOptions.sliceAxis.toLowerCase()} = c`}
                  onChange={(val) => updateViewOptions({ sliceValue: val })}
                  onInteractChange={setIsInteracting3D}
                />
              </View>
            )}
          </View>

          <Projection2DCard
            projections={solidModel.projections}
            selectedPlane={viewOptions.activeProjectionCard ?? 'XY'}
            onSelectPlane={(plane) =>
              updateViewOptions({ activeProjectionCard: plane })
            }
          />
        </View>
      )}

      {studioTab === 'settings' && (
        <View style={styles.toolbarCard}>
          <Text style={styles.toolbarLabel}>Calidad de malla 3D (Suavizado)</Text>
          <View style={styles.chipRow}>
            {(
              [
                { key: 'fast', label: 'Rápida (24³)' },
                { key: 'high', label: 'Alta (32³)' },
                { key: 'ultra', label: 'Ultra (40³)' },
              ] as Array<{ key: MeshQuality; label: string }>
            ).map((q) => (
              <TouchableOpacity
                key={q.key}
                style={[styles.chip, viewOptions.quality === q.key && styles.chipActive]}
                onPress={() => updateViewOptions({ quality: q.key })}
              >
                <Text
                  style={[
                    styles.chipText,
                    viewOptions.quality === q.key && styles.chipTextActive,
                  ]}
                >
                  {q.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.toolbarLabel, { marginTop: 14 }]}>
            Tamaño de la caja (Dominio X, Y)
          </Text>
          <View style={styles.chipRow}>
            {[2.5, 3.5, 5, 8].map((r) => (
              <TouchableOpacity
                key={r}
                style={[
                  styles.chip,
                  Math.abs(bounds.maxX - r) < 0.25 && styles.chipActive,
                ]}
                onPress={() => applyDomainScale(r)}
              >
                <Text style={styles.chipText}>±{r}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Restringir al 1er Octante (x,y,z ≥ 0)</Text>
            <Switch
              value={firstOctant}
              onValueChange={setFirstOctant}
              trackColor={{ false: '#334155', true: '#D97706' }}
              thumbColor="#F8FAFC"
            />
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Mostrar caja delimitadora</Text>
            <Switch
              value={viewOptions.showWireframe}
              onValueChange={(v) => updateViewOptions({ showWireframe: v })}
              trackColor={{ false: '#334155', true: '#0284C7' }}
              thumbColor="#F8FAFC"
            />
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Superficies completas translúcidas</Text>
            <Switch
              value={viewOptions.showReferenceSurfaces}
              onValueChange={(v) => updateViewOptions({ showReferenceSurfaces: v })}
              trackColor={{ false: '#334155', true: '#0284C7' }}
              thumbColor="#F8FAFC"
            />
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#080D1A',
  },
  content: {
    padding: 14,
    paddingBottom: 34,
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
    fontWeight: '800',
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
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: '#1E293B',
    marginBottom: 10,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: '#0284C7',
  },
  tabBtnText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '700',
  },
  tabBtnTextActive: {
    color: '#FFFFFF',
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
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#334155',
  },
  chipActive: {
    backgroundColor: '#0284C7',
    borderColor: '#38BDF8',
  },
  chipText: {
    color: '#CBD5E1',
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
    marginTop: 14,
    paddingTop: 12,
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
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  switchLabel: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
    paddingRight: 8,
  },
});
