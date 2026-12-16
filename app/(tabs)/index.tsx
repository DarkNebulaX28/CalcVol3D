import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { GeoGebraAlgebraList } from '../../src/components/GeoGebraAlgebraList';
import { GeoGebraMathKeyboard } from '../../src/components/GeoGebraMathKeyboard';
import { PrecisionSlider } from '../../src/components/PrecisionSlider';
import { Projection2DCard } from '../../src/components/Projection2DCard';
import { SolidMetricsCard } from '../../src/components/SolidMetricsCard';
import { SolidViewport3D } from '../../src/components/SolidViewport3D';
import { StepByStepGuide } from '../../src/components/StepByStepGuide';
import { TactilePressable } from '../../src/components/TactilePressable';
import { detectClosedFormHint } from '../../src/domains/IntegralCalculus';
import { insertAtCursor, smartBackspace } from '../../src/domains/MathParser';
import {
  computeSolidKeyMetrics,
  generateSolidVolumeSteps,
  ProjectionPlane,
  SliceAxis,
} from '../../src/domains/SolidGeometry';
import { SOLID_EXERCISES_CATALOG } from '../../src/domains/StudyExercises';
import { MeshQuality, SideMode, useWorkspace } from '../../src/state/WorkspaceContext';
import { COLORS, RADII } from '../../src/theme/tokens';
import { useResponsiveLayout } from '../../src/theme/useResponsiveLayout';

type StudioTab = 'algebra' | 'slices' | 'steps' | 'settings';

export default function SolidStudioScreen() {
  const router = useRouter();
  const {
    equations,
    parsedEquations,
    firstOctant,
    bounds,
    activeSource,
    integralSpec,
    viewOptions,
    solidModel,
    isBuildingSolid,
    sliceData,
    activeExerciseTitle,
    canUndo,
    canRedo,
    addEquation,
    commitNewEquation,
    updateEquation,
    flushEquations,
    setEquationSide,
    duplicateEquation,
    removeEquation,
    toggleEquation,
    clearEquations,
    undo,
    redo,
    setFirstOctant,
    applyDomainScale,
    setActiveSource,
    updateViewOptions,
    loadExerciseIntoStudio,
  } = useWorkspace();

  // null means the "+ Entrada..." row is active; string means an existing equation row
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [useSystemKeyboard, setUseSystemKeyboard] = useState(false);
  const [newExprDraft, setNewExprDraft] = useState('');
  const [newExprError, setNewExprError] = useState<string | null>(null);

  const cursorMapRef = useRef<Record<string, number>>({});
  const newCursorRef = useRef(0);

  const [studioTab, setStudioTab] = useState<StudioTab>('algebra');
  const [isExpanded3D, setIsExpanded3D] = useState(false);
  const [isInteracting3D, setIsInteracting3D] = useState(false);
  const { isSplitView, isTablet } = useResponsiveLayout();

  // Keep focusedId synchronized if equations are deleted or replaced externally
  useEffect(() => {
    if (focusedId !== null && !equations.some((e) => e.id === focusedId)) {
      setFocusedId(null);
    }
  }, [equations, focusedId]);

  const handleFocusRow = (id: string | null) => {
    setFocusedId(id);
    setKeyboardVisible(true);
    if (id !== null) {
      const eq = equations.find((e) => e.id === id);
      if (eq && cursorMapRef.current[id] === undefined) {
        cursorMapRef.current[id] = eq.expr.length;
      }
    }
  };

  const handleInsertToken = (token: string, cursorBackOffset = 0) => {
    if (focusedId === null) {
      const res = insertAtCursor(newExprDraft, newCursorRef.current, token, cursorBackOffset);
      newCursorRef.current = res.cursor;
      setNewExprDraft(res.text);
      setNewExprError(null);
      return;
    }
    const eq = equations.find((e) => e.id === focusedId);
    if (!eq) return;
    const cur = cursorMapRef.current[eq.id] ?? eq.expr.length;
    const res = insertAtCursor(eq.expr, cur, token, cursorBackOffset);
    cursorMapRef.current[eq.id] = res.cursor;
    updateEquation(eq.id, { expr: res.text });
  };

  const handleBackspace = () => {
    if (focusedId === null) {
      const res = smartBackspace(newExprDraft, newCursorRef.current);
      newCursorRef.current = res.cursor;
      setNewExprDraft(res.text);
      setNewExprError(null);
      return;
    }
    const eq = equations.find((e) => e.id === focusedId);
    if (!eq) return;
    const cur = cursorMapRef.current[eq.id] ?? eq.expr.length;
    const res = smartBackspace(eq.expr, cur);
    cursorMapRef.current[eq.id] = res.cursor;
    updateEquation(eq.id, { expr: res.text });
  };

  const handleClear = () => {
    if (focusedId === null) {
      setNewExprDraft('');
      newCursorRef.current = 0;
      setNewExprError(null);
      return;
    }
    const eq = equations.find((e) => e.id === focusedId);
    if (!eq) return;
    cursorMapRef.current[eq.id] = 0;
    updateEquation(eq.id, { expr: '' });
  };

  const handleMoveCursor = (delta: -1 | 1) => {
    if (focusedId === null) {
      newCursorRef.current = Math.max(
        0,
        Math.min(newExprDraft.length, newCursorRef.current + delta)
      );
      return;
    }
    const eq = equations.find((e) => e.id === focusedId);
    if (!eq) return;
    const cur = cursorMapRef.current[eq.id] ?? eq.expr.length;
    cursorMapRef.current[eq.id] = Math.max(0, Math.min(eq.expr.length, cur + delta));
  };

  const handleCommitNew = () => {
    if (!newExprDraft.trim()) {
      setKeyboardVisible(false);
      return;
    }
    const res = commitNewEquation(newExprDraft, '=');
    if (res.ok) {
      setNewExprDraft('');
      newCursorRef.current = 0;
      setNewExprError(null);
      setFocusedId(null);
    } else {
      setNewExprError(res.error ?? 'Revisa la sintaxis.');
    }
  };

  const handleKeyboardSubmit = () => {
    flushEquations();
    if (focusedId === null) {
      handleCommitNew();
    } else {
      setFocusedId(null);
      setKeyboardVisible(false);
    }
  };

  const handleAddTemplate = (expr: string, side: SideMode) => {
    const newId = addEquation(expr, side);
    cursorMapRef.current[newId] = expr.length;
    setFocusedId(newId);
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

  const volumeHint = useMemo(
    () =>
      solidModel.volumeEstimate > 0
        ? detectClosedFormHint(solidModel.volumeEstimate)
        : null,
    [solidModel.volumeEstimate]
  );

  const solidMetrics = useMemo(
    () => computeSolidKeyMetrics(solidModel),
    [solidModel]
  );

  const volumeSteps = useMemo(
    () =>
      generateSolidVolumeSteps({
        equations: parsedEquations.map((pe) => ({
          pretty: pe.pretty,
          label: pe.autoLabel,
          enabled: pe.item.enabled,
        })),
        firstOctant,
        solidModel,
        sliceData,
        activeSource,
        integralSpec,
        volumeHint,
      }),
    [parsedEquations, firstOctant, solidModel, sliceData, activeSource, integralSpec, volumeHint]
  );

  const handleVolumeStepAction = (actionId: string) => {
    if (actionId === 'toggle_refs') {
      updateViewOptions({ showReferenceSurfaces: !viewOptions.showReferenceSurfaces });
    } else if (actionId === 'show_xy') {
      updateViewOptions({ showXY: true, activeProjectionCard: 'XY' });
    } else if (actionId === 'enable_slice') {
      updateViewOptions({ sliceEnabled: true });
    } else if (actionId === 'open_integrals') {
      router.push('/(tabs)/integrals');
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

  const viewportHeight = isExpanded3D ? 385 : keyboardVisible ? 200 : 260;

  return (
    <View style={[styles.screen, isSplitView && styles.screenSplit]}>
      {/* Fixed Top Header + 3D Canvas (Left Pane in Split View) */}
      <View
        style={[
          styles.topSection,
          isSplitView && { flex: isTablet ? 1.25 : 1.05, paddingBottom: 10 },
        ]}
      >
        <View style={styles.headerStrip}>
          <View style={styles.headerLeft}>
            <Text style={styles.activeTitle} numberOfLines={1}>
              {activeSource === 'integral'
                ? 'Vista desde Integral'
                : activeExerciseTitle ?? 'Sólido personalizado'}
            </Text>
            {firstOctant && activeSource === 'equations' && (
              <TactilePressable
                style={styles.octantBadge}
                onPress={() => setFirstOctant(false)}
              >
                <Text style={styles.octantBadgeText}>1er Octante ×</Text>
              </TactilePressable>
            )}
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              style={[styles.miniIconBtn, !canUndo && styles.miniIconDisabled]}
              disabled={!canUndo}
              onPress={undo}
              accessibilityLabel="Deshacer"
            >
              <Ionicons name="arrow-undo-outline" size={17} color={COLORS.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.miniIconBtn, !canRedo && styles.miniIconDisabled]}
              disabled={!canRedo}
              onPress={redo}
              accessibilityLabel="Rehacer"
            >
              <Ionicons name="arrow-redo-outline" size={17} color={COLORS.textSecondary} />
            </TouchableOpacity>
            <TactilePressable
              style={styles.exampleBtn}
              onPress={() => {
                const others = SOLID_EXERCISES_CATALOG.filter(
                  (e) => e.title !== activeExerciseTitle
                );
                const pick = others[Math.floor(Math.random() * others.length)];
                loadExerciseIntoStudio(pick);
              }}
            >
              <Ionicons name="shuffle-outline" size={14} color={COLORS.primary} />
              <Text style={styles.exampleBtnText}>Ejemplo</Text>
            </TactilePressable>
            <TactilePressable
              style={styles.integralBtn}
              onPress={() => router.push('/(tabs)/integrals')}
            >
              <Text style={styles.integralBtnText}>Integral →</Text>
            </TactilePressable>
          </View>
        </View>

        <SolidViewport3D
          solidModel={solidModel}
          keyMarkers={solidMetrics.keyMarkers}
          showXY={viewOptions.showXY}
          showXZ={viewOptions.showXZ}
          showYZ={viewOptions.showYZ}
          showWireframe={viewOptions.showWireframe}
          sliceData={sliceData}
          clipAtSlice={viewOptions.clipAtSlice}
          height={viewportHeight}
          fillContainer={isSplitView}
          isUpdating={isBuildingSolid}
          isExpanded={isExpanded3D}
          onToggleExpand={
            isSplitView
              ? undefined
              : () => {
                  setIsExpanded3D((p) => !p);
                  setKeyboardVisible(false);
                }
          }
          onInteractChange={(interacting) => {
            setIsInteracting3D(interacting);
            if (interacting && keyboardVisible) {
              setKeyboardVisible(false);
            }
          }}
        />
      </View>

      {/* Right Pane in Split View / Bottom Section in Portrait */}
      <View style={isSplitView ? styles.rightSplitPane : styles.stackedRightPane}>
      {/* Segmented internal tabs */}
      <View style={styles.tabBarWrap}>
        <View style={styles.tabBar}>
          {(
            [
              { key: 'algebra', label: `Álgebra (${equations.length})`, icon: 'list-outline' },
              { key: 'slices', label: 'Cortes', icon: 'layers-outline' },
              { key: 'steps', label: 'Pasos', icon: 'footsteps-outline' },
              { key: 'settings', label: 'Ajustes', icon: 'options-outline' },
            ] as Array<{ key: StudioTab; label: string; icon: keyof typeof Ionicons.glyphMap }>
          ).map((t) => {
            const active = studioTab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
                onPress={() => {
                  setStudioTab(t.key);
                  if (t.key !== 'algebra') setKeyboardVisible(false);
                }}
              >
                <Ionicons
                  name={t.icon}
                  size={15}
                  color={active ? '#FFFFFF' : COLORS.textMuted}
                />
                <Text style={[styles.tabBtnText, active && styles.tabBtnTextActive]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Scrollable Bottom Panel */}
      <ScrollView
        style={styles.bottomScroll}
        contentContainerStyle={styles.bottomContent}
        scrollEnabled={!isInteracting3D}
        keyboardShouldPersistTaps="handled"
      >
        {activeSource === 'integral' && (
          <View style={styles.sourceBanner}>
            <View style={styles.sourceTextWrap}>
              <Ionicons name="information-circle-outline" size={18} color={COLORS.primary} />
              <Text style={styles.sourceText}>
                Mostrando el sólido construido desde los límites de la pestaña Integrales.
              </Text>
            </View>
            <TactilePressable
              style={styles.sourceBackBtn}
              onPress={() => setActiveSource('equations')}
            >
              <Text style={styles.sourceAction}>Volver a ecuaciones</Text>
            </TactilePressable>
          </View>
        )}

        {studioTab === 'algebra' && (
          <View>
            <View style={styles.algebraHeader}>
              <Text style={styles.algebraHint}>
                Toca el círculo de color para mostrar/ocultar
              </Text>
              {equations.length > 0 && (
                <TouchableOpacity onPress={clearEquations} hitSlop={6}>
                  <Text style={styles.clearLink}>Limpiar todo</Text>
                </TouchableOpacity>
              )}
            </View>
            <GeoGebraAlgebraList
              entries={parsedEquations}
              focusedId={focusedId}
              newExprDraft={newExprDraft}
              newExprError={newExprError}
              useSystemKeyboard={useSystemKeyboard}
              onFocusRow={handleFocusRow}
              onChangeRowExpr={(id, text) => updateEquation(id, { expr: text })}
              onSelectionChangeRow={(id, cursor) => {
                cursorMapRef.current[id] = cursor;
              }}
              onToggleRow={toggleEquation}
              onSetSide={setEquationSide}
              onDuplicateRow={duplicateEquation}
              onRemoveRow={removeEquation}
              onChangeNewDraft={(txt) => {
                setNewExprDraft(txt);
                setNewExprError(null);
              }}
              onSelectionChangeNew={(cursor) => {
                newCursorRef.current = cursor;
              }}
              onCommitNew={handleCommitNew}
              onAddTemplate={handleAddTemplate}
            />
          </View>
        )}

        {studioTab === 'slices' && (
          <View>
            <View style={styles.toolbarCard}>
              <Text style={styles.toolbarLabel}>Proyecciones en planos coordenados</Text>
              <View style={styles.chipRow}>
                <TouchableOpacity
                  style={[
                    styles.chip,
                    viewOptions.showXY && {
                      backgroundColor: 'rgba(56, 189, 248, 0.2)',
                      borderColor: COLORS.planeXY,
                    },
                  ]}
                  onPress={() => toggleProjection('XY')}
                >
                  <Text
                    style={[
                      styles.chipText,
                      viewOptions.showXY && { color: COLORS.planeXY },
                    ]}
                  >
                    Sombra XY
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.chip,
                    viewOptions.showXZ && {
                      backgroundColor: 'rgba(52, 211, 153, 0.2)',
                      borderColor: COLORS.planeXZ,
                    },
                  ]}
                  onPress={() => toggleProjection('XZ')}
                >
                  <Text
                    style={[
                      styles.chipText,
                      viewOptions.showXZ && { color: COLORS.planeXZ },
                    ]}
                  >
                    Sombra XZ
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.chip,
                    viewOptions.showYZ && {
                      backgroundColor: 'rgba(251, 191, 36, 0.2)',
                      borderColor: COLORS.planeYZ,
                    },
                  ]}
                  onPress={() => toggleProjection('YZ')}
                >
                  <Text
                    style={[
                      styles.chipText,
                      viewOptions.showYZ && { color: COLORS.planeYZ },
                    ]}
                  >
                    Sombra YZ
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.sliceHeader}>
                <View style={styles.sliceLeft}>
                  <Text style={styles.sliceTitle}>Plano de corte (Slice)</Text>
                  {activeSource !== 'equations' ? (
                    <Text style={styles.sliceMuted}>
                      Disponible en modo Ecuaciones
                    </Text>
                  ) : (
                    sliceData && (
                      <Text style={styles.sliceStat}>
                        Área A({viewOptions.sliceAxis.toLowerCase()}={viewOptions.sliceValue.toFixed(2)}) ≈{' '}
                        {sliceData.areaEstimate.toFixed(2)} u²
                      </Text>
                    )
                  )}
                </View>
                <Switch
                  value={viewOptions.sliceEnabled}
                  disabled={activeSource !== 'equations'}
                  onValueChange={(v) => updateViewOptions({ sliceEnabled: v })}
                  trackColor={{ false: COLORS.borderStrong, true: COLORS.sliceBg }}
                  thumbColor={COLORS.text}
                />
              </View>

              {viewOptions.sliceEnabled && activeSource === 'equations' && (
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

        {studioTab === 'steps' && (
          <View>
            <SolidMetricsCard metrics={solidMetrics} volumeHint={volumeHint} />
            <StepByStepGuide
              title="Cómo se construye y calcula este volumen"
              steps={volumeSteps}
              defaultExpanded={true}
              defaultMode="guided"
              onStepAction={handleVolumeStepAction}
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
              {[2.5, 3.5, 5, 8].map((r) => {
                const active = Math.abs(bounds.maxX - r) < 0.25;
                return (
                  <TouchableOpacity
                    key={r}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => applyDomainScale(r)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      ±{r}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.switchRow}>
              <View style={styles.switchInfo}>
                <Text style={styles.switchLabel}>Restringir al 1er Octante</Text>
                <Text style={styles.switchSub}>Recorta el sólido a x ≥ 0, y ≥ 0, z ≥ 0</Text>
              </View>
              <Switch
                value={firstOctant}
                onValueChange={setFirstOctant}
                trackColor={{ false: COLORS.borderStrong, true: COLORS.warningBg }}
                thumbColor={COLORS.text}
              />
            </View>

            <View style={styles.switchRow}>
              <View style={styles.switchInfo}>
                <Text style={styles.switchLabel}>Caja delimitadora</Text>
                <Text style={styles.switchSub}>Muestra los bordes del dominio 3D</Text>
              </View>
              <Switch
                value={viewOptions.showWireframe}
                onValueChange={(v) => updateViewOptions({ showWireframe: v })}
                trackColor={{ false: COLORS.borderStrong, true: COLORS.primaryBg }}
                thumbColor={COLORS.text}
              />
            </View>

            <View style={styles.switchRow}>
              <View style={styles.switchInfo}>
                <Text style={styles.switchLabel}>Superficies completas translúcidas</Text>
                <Text style={styles.switchSub}>Muestra las ecuaciones padre sin recortar</Text>
              </View>
              <Switch
                value={viewOptions.showReferenceSurfaces}
                onValueChange={(v) => updateViewOptions({ showReferenceSurfaces: v })}
                trackColor={{ false: COLORS.borderStrong, true: COLORS.primaryBg }}
                thumbColor={COLORS.text}
              />
            </View>
          </View>
        )}
      </ScrollView>

      {/* Docked GeoGebra Math Keyboard */}
      <GeoGebraMathKeyboard
        visible={keyboardVisible && studioTab === 'algebra'}
        mode="equations"
        onInsert={handleInsertToken}
        onBackspace={handleBackspace}
        onClear={handleClear}
        onMoveCursor={handleMoveCursor}
        onSubmit={handleKeyboardSubmit}
        onHide={() => {
          flushEquations();
          setKeyboardVisible(false);
        }}
        useSystemKeyboard={useSystemKeyboard}
        onToggleSystemKeyboard={() => setUseSystemKeyboard((p) => !p)}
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
  screenSplit: {
    flexDirection: 'row',
  },
  stackedRightPane: {
    flex: 1,
  },
  rightSplitPane: {
    flex: 1,
    borderLeftWidth: 1,
    borderLeftColor: COLORS.border,
  },
  topSection: {
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  headerStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  activeTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
    flexShrink: 1,
  },
  octantBadge: {
    backgroundColor: 'rgba(180, 83, 9, 0.25)',
    borderColor: COLORS.warning,
    borderWidth: 1,
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  octantBadgeText: {
    color: COLORS.warning,
    fontSize: 11,
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  miniIconBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  miniIconDisabled: {
    opacity: 0.35,
  },
  exampleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.sm,
    paddingHorizontal: 9,
    height: 34,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  exampleBtnText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  integralBtn: {
    backgroundColor: COLORS.primaryBg,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    height: 34,
    justifyContent: 'center',
  },
  integralBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  tabBarWrap: {
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    minHeight: 36,
    flexDirection: 'row',
    gap: 5,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBtnActive: {
    backgroundColor: COLORS.primaryBg,
  },
  tabBtnText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  tabBtnTextActive: {
    color: '#FFFFFF',
  },
  bottomScroll: {
    flex: 1,
  },
  bottomContent: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 24,
  },
  algebraHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  algebraHint: {
    color: COLORS.textSubtle,
    fontSize: 12,
  },
  clearLink: {
    color: COLORS.dangerText,
    fontSize: 12,
    fontWeight: '700',
  },
  sourceBanner: {
    backgroundColor: COLORS.surfaceElevated,
    borderColor: COLORS.primary,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
    marginBottom: 10,
    gap: 8,
  },
  sourceTextWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sourceText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    flex: 1,
  },
  sourceBackBtn: {
    backgroundColor: COLORS.primaryBg,
    borderRadius: RADII.sm,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sourceAction: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  toolbarCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    marginBottom: 10,
  },
  toolbarLabel: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.pill,
    paddingHorizontal: 13,
    minHeight: 36,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  chipActive: {
    backgroundColor: COLORS.primaryBg,
    borderColor: COLORS.primary,
  },
  chipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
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
    borderTopColor: COLORS.border,
  },
  sliceLeft: {
    flex: 1,
  },
  sliceTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  sliceMuted: {
    color: COLORS.textSubtle,
    fontSize: 12,
    marginTop: 2,
  },
  sliceStat: {
    color: COLORS.slice,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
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
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    minHeight: 36,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  axisBtnActive: {
    backgroundColor: COLORS.sliceBg,
    borderColor: COLORS.slice,
  },
  clipBtnActive: {
    backgroundColor: COLORS.purpleBg,
    borderColor: COLORS.purple,
  },
  axisBtnText: {
    color: COLORS.textSecondary,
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
    borderTopColor: COLORS.border,
  },
  switchInfo: {
    flex: 1,
    paddingRight: 10,
  },
  switchLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  switchSub: {
    color: COLORS.textSubtle,
    fontSize: 11,
    marginTop: 2,
  },
});
