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
import { ActionChip } from '../../src/components/ActionChip';
import { GeoGebraAlgebraList } from '../../src/components/GeoGebraAlgebraList';
import { GeoGebraMathKeyboard } from '../../src/components/GeoGebraMathKeyboard';
import { PrecisionSlider } from '../../src/components/PrecisionSlider';
import { Projection2DCard } from '../../src/components/Projection2DCard';
import { SegmentedControl, SegmentedItem } from '../../src/components/SegmentedControl';
import { SolidMetricsCard } from '../../src/components/SolidMetricsCard';
import { SolidViewport3D } from '../../src/components/SolidViewport3D';
import { StepByStepGuide } from '../../src/components/StepByStepGuide';
import { SurfaceCard } from '../../src/components/SurfaceCard';
import { TactilePressable } from '../../src/components/TactilePressable';
import { useAppUpdates } from '../../src/components/UpdateBannerModal';
import { BRAND } from '../../src/config/brand';
import { detectClosedFormHint } from '../../src/domains/IntegralCalculus';
import { insertAtCursor, smartBackspace } from '../../src/domains/MathParser';
import {
  computeSolidKeyMetrics,
  generateSolidVolumeSteps,
  ProjectionPlane,
  SliceAxis,
} from '../../src/domains/SolidGeometry';
import { SOLID_EXERCISES_CATALOG } from '../../src/domains/StudyExercises';
import { MeshQuality, SideMode, useStudioWorkspace } from '../../src/state/WorkspaceContext';
import { getDevicePerformanceProfile } from '../../src/theme/deviceTier';
import { COLORS, ICON_SIZE, MATH_FONT, RADII, SPACING, TYPOGRAPHY } from '../../src/theme/tokens';
import { useResponsiveLayout } from '../../src/theme/useResponsiveLayout';

type StudioTab = 'algebra' | 'slices' | 'steps' | 'settings';

const SLICE_AXES: Array<{ key: SliceAxis; label: string }> = [
  { key: 'X', label: 'Eje X' },
  { key: 'Y', label: 'Eje Y' },
  { key: 'Z', label: 'Eje Z' },
];

const MESH_QUALITIES: Array<{ key: MeshQuality; label: string }> = [
  { key: 'fast', label: 'Rápida 24³' },
  { key: 'high', label: 'Alta 32³' },
  { key: 'ultra', label: 'Ultra 40³' },
];

export default function SolidStudioScreen() {
  const router = useRouter();
  const perfProfile = useMemo(() => getDevicePerformanceProfile(), []);
  const { isChecking, lastResult, checkManually, openUpdateModal } = useAppUpdates();
  const {
    equations,
    parsedEquations,
    firstOctant,
    bounds,
    activeSource,
    activeIntegralSpec,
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
  } = useStudioWorkspace();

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
        integralSpec: activeIntegralSpec ?? undefined,
        volumeHint,
      }),
    [parsedEquations, firstOctant, solidModel, sliceData, activeSource, activeIntegralSpec, volumeHint]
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

  const studioTabs: Array<SegmentedItem<StudioTab>> = useMemo(
    () => [
      { key: 'algebra', label: 'Álgebra', icon: 'list-outline', badge: equations.length },
      { key: 'slices', label: 'Cortes', icon: 'layers-outline' },
      { key: 'steps', label: 'Pasos', icon: 'footsteps-outline' },
      { key: 'settings', label: 'Ajustes', icon: 'options-outline' },
    ],
    [equations.length]
  );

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
            <View style={styles.statusDot} />
            <Text style={styles.activeTitle} numberOfLines={1}>
              {activeSource === 'integral'
                ? 'Vista desde Integral'
                : activeExerciseTitle ?? 'Sólido personalizado'}
            </Text>
            {firstOctant && activeSource === 'equations' && (
              <TactilePressable
                style={styles.octantBadge}
                hitSlop={4}
                onPress={() => setFirstOctant(false)}
                accessibilityLabel="Desactivar restricción al primer octante"
              >
                <Text style={styles.octantBadgeText}>1er Octante</Text>
                <Ionicons name="close" size={12} color={COLORS.warning} />
              </TactilePressable>
            )}
          </View>

          <View style={styles.headerActions}>
            <TactilePressable
              style={[styles.miniIconBtn, !canUndo && styles.miniIconDisabled]}
              disabled={!canUndo}
              hitSlop={6}
              scaleTo={0.92}
              onPress={undo}
              accessibilityLabel="Deshacer"
            >
              <Ionicons name="arrow-undo-outline" size={17} color={COLORS.textSecondary} />
            </TactilePressable>
            <TactilePressable
              style={[styles.miniIconBtn, !canRedo && styles.miniIconDisabled]}
              disabled={!canRedo}
              hitSlop={6}
              scaleTo={0.92}
              onPress={redo}
              accessibilityLabel="Rehacer"
            >
              <Ionicons name="arrow-redo-outline" size={17} color={COLORS.textSecondary} />
            </TactilePressable>
            <ActionChip
              label="Ejemplo"
              icon="shuffle-outline"
              compact
              onPress={() => {
                const others = SOLID_EXERCISES_CATALOG.filter(
                  (e) => e.title !== activeExerciseTitle
                );
                const pick = others[Math.floor(Math.random() * others.length)];
                loadExerciseIntoStudio(pick);
              }}
            />
            <TactilePressable
              style={styles.integralBtn}
              hitSlop={4}
              onPress={() => router.push('/(tabs)/integrals')}
            >
              <Text style={styles.integralBtnText}>Integral</Text>
              <Ionicons name="arrow-forward" size={13} color="#FFFFFF" />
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
        <View style={styles.tabBarWrap}>
          <SegmentedControl
            items={studioTabs}
            value={studioTab}
            onChange={(t) => {
              setStudioTab(t);
              if (t !== 'algebra') setKeyboardVisible(false);
            }}
            compact
          />
        </View>

        <ScrollView
          style={styles.bottomScroll}
          contentContainerStyle={styles.bottomContent}
          scrollEnabled={!isInteracting3D}
          keyboardShouldPersistTaps="handled"
        >
          {activeSource === 'integral' && (
            <View style={styles.sourceBanner}>
              <View style={styles.sourceTextWrap}>
                <Ionicons name="information-circle-outline" size={ICON_SIZE.md} color={COLORS.primary} />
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
                  Toca el círculo de color para mostrar u ocultar
                </Text>
                {equations.length > 0 && (
                  <TouchableOpacity onPress={clearEquations} hitSlop={8}>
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
              <SurfaceCard
                kicker="Planos y secciones"
                title="Proyecciones y plano de corte"
              >
                <View style={styles.chipRow}>
                  <ActionChip
                    label="Sombra XY"
                    active={viewOptions.showXY}
                    accentColor={COLORS.planeXY}
                    activeBg={COLORS.primarySoft}
                    onPress={() => toggleProjection('XY')}
                  />
                  <ActionChip
                    label="Sombra XZ"
                    active={viewOptions.showXZ}
                    accentColor={COLORS.planeXZ}
                    activeBg={COLORS.successSoft}
                    onPress={() => toggleProjection('XZ')}
                  />
                  <ActionChip
                    label="Sombra YZ"
                    active={viewOptions.showYZ}
                    accentColor={COLORS.planeYZ}
                    activeBg={COLORS.warningSoft}
                    onPress={() => toggleProjection('YZ')}
                  />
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
                    trackColor={{ false: COLORS.surfaceElevated, true: COLORS.sliceBg }}
                    thumbColor={COLORS.text}
                  />
                </View>

                {viewOptions.sliceEnabled && activeSource === 'equations' && (
                  <View style={styles.sliceControls}>
                    <View style={styles.sliceAxisRow}>
                      <SegmentedControl
                        items={SLICE_AXES}
                        value={viewOptions.sliceAxis}
                        accentColor={COLORS.sliceBg}
                        compact
                        style={styles.axisSegment}
                        onChange={(ax) => {
                          const mn =
                            ax === 'X' ? bounds.minX : ax === 'Y' ? bounds.minY : bounds.minZ;
                          const mx =
                            ax === 'X' ? bounds.maxX : ax === 'Y' ? bounds.maxY : bounds.maxZ;
                          updateViewOptions({
                            sliceAxis: ax,
                            sliceValue: Number(((mn + mx) * 0.5).toFixed(2)),
                          });
                        }}
                      />
                      <ActionChip
                        label="Cortar sólido"
                        icon="cut-outline"
                        compact
                        active={viewOptions.clipAtSlice}
                        accentColor={COLORS.purple}
                        activeBg={COLORS.purpleSoft}
                        onPress={() =>
                          updateViewOptions({ clipAtSlice: !viewOptions.clipAtSlice })
                        }
                      />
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
              </SurfaceCard>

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
                title="Construcción y volumen"
                steps={volumeSteps}
                defaultExpanded={true}
                defaultMode="guided"
                onStepAction={handleVolumeStepAction}
              />
            </View>
          )}

          {studioTab === 'settings' && (
            <>
            <SurfaceCard
              kicker="Motor gráfico"
              title="Calidad y dominio 3D"
              rightSlot={
                <View style={styles.perfPill}>
                  <Ionicons name="speedometer-outline" size={12} color={COLORS.primary} />
                  <Text style={styles.perfPillText}>
                    {perfProfile.label} · {perfProfile.maxDpr}×
                  </Text>
                </View>
              }
            >
              <Text style={styles.settingSubLabel}>Calidad de malla 3D (Suavizado)</Text>
              <SegmentedControl
                items={MESH_QUALITIES}
                value={viewOptions.quality}
                compact
                onChange={(q) => updateViewOptions({ quality: q })}
              />

              <Text style={[styles.settingSubLabel, { marginTop: 14 }]}>
                Tamaño de la caja (Dominio X, Y)
              </Text>
              <View style={styles.chipRow}>
                {[2.5, 3.5, 5, 8].map((r) => {
                  const active = Math.abs(bounds.maxX - r) < 0.25;
                  return (
                    <ActionChip
                      key={r}
                      label={`±${r}`}
                      mono
                      compact
                      active={active}
                      onPress={() => applyDomainScale(r)}
                    />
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
                  trackColor={{ false: COLORS.surfaceElevated, true: COLORS.warningBg }}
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
                  trackColor={{ false: COLORS.surfaceElevated, true: COLORS.primaryBg }}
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
                  trackColor={{ false: COLORS.surfaceElevated, true: COLORS.primaryBg }}
                  thumbColor={COLORS.text}
                />
              </View>
            </SurfaceCard>

            <SurfaceCard
              kicker="GitHub Releases"
              title="Actualizaciones de la app"
              style={{ marginTop: SPACING.md }}
            >
              <Text style={styles.switchSub}>
                Versión instalada: {BRAND.name} v{BRAND.version} · {BRAND.organization}
              </Text>
              {lastResult && lastResult.status === 'up-to-date' && (
                <Text style={[styles.switchSub, { color: COLORS.success, marginTop: 6 }]}>
                  Estás usando la última versión publicada.
                </Text>
              )}
              {lastResult && lastResult.status === 'update-available' && lastResult.latest && (
                <Text style={[styles.switchSub, { color: COLORS.primary, marginTop: 6 }]}>
                  Disponible v{lastResult.latest.version} en GitHub Releases.
                </Text>
              )}
              {lastResult && lastResult.status === 'error' && (
                <Text style={[styles.switchSub, { color: COLORS.textMuted, marginTop: 6 }]}>
                  {lastResult.error}
                </Text>
              )}
              <View style={[styles.chipRow, { marginTop: 12 }]}>
                <ActionChip
                  label={isChecking ? 'Buscando...' : 'Buscar actualizaciones'}
                  icon="refresh-outline"
                  active={true}
                  onPress={() => {
                    if (!isChecking) void checkManually();
                  }}
                />
                {lastResult?.status === 'update-available' && (
                  <ActionChip
                    label="Ver descarga APK"
                    icon="download-outline"
                    accentColor={COLORS.success}
                    onPress={openUpdateModal}
                  />
                )}
              </View>
            </SurfaceCard>
            </>
          )}
        </ScrollView>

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
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
  },
  headerStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
    gap: SPACING.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.success,
  },
  activeTitle: {
    ...TYPOGRAPHY.sectionTitle,
    flexShrink: 1,
  },
  octantBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.warningSoft,
    borderColor: COLORS.warningBorder,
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
  integralBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primaryBg,
    borderRadius: RADII.pill,
    paddingHorizontal: 11,
    height: 34,
    justifyContent: 'center',
  },
  integralBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  tabBarWrap: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
  },
  bottomScroll: {
    flex: 1,
  },
  bottomContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm + 2,
    paddingBottom: SPACING.xxl,
  },
  algebraHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
    paddingHorizontal: 2,
  },
  algebraHint: {
    ...TYPOGRAPHY.caption,
  },
  clearLink: {
    color: COLORS.dangerText,
    fontSize: 12,
    fontWeight: '700',
  },
  sourceBanner: {
    backgroundColor: COLORS.surfaceElevated,
    borderColor: COLORS.primaryBorder,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },
  sourceTextWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sourceText: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    flex: 1,
  },
  sourceBackBtn: {
    backgroundColor: COLORS.primaryBg,
    borderRadius: RADII.sm,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sourceAction: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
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
    marginTop: 12,
    gap: 10,
  },
  sliceAxisRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  axisSegment: {
    flex: 1,
    minWidth: 190,
  },
  settingSubLabel: {
    ...TYPOGRAPHY.kicker,
    marginBottom: 8,
  },
  perfPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  perfPillText: {
    color: COLORS.primary,
    fontSize: 10.5,
    fontWeight: '700',
    fontFamily: MATH_FONT,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  switchInfo: {
    flex: 1,
    paddingRight: 10,
  },
  switchLabel: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '700',
  },
  switchSub: {
    color: COLORS.textSubtle,
    fontSize: 11.5,
    marginTop: 2,
  },
});
