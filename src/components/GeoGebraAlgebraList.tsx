import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { formatMathPretty } from '../domains/MathParser';
import { ParsedEquationEntry, SideMode } from '../state/WorkspaceContext';
import { COLORS, ICON_SIZE, MATH_FONT, RADII, SPACING } from '../theme/tokens';
import { ActionChip } from './ActionChip';
import { TactilePressable } from './TactilePressable';

interface GeoGebraAlgebraListProps {
  entries: ParsedEquationEntry[];
  focusedId: string | null; // null = "+ Entrada..." new input
  newExprDraft: string;
  newExprError: string | null;
  useSystemKeyboard: boolean;
  onFocusRow: (id: string | null) => void;
  onChangeRowExpr: (id: string, text: string) => void;
  onSelectionChangeRow: (id: string, cursor: number) => void;
  onToggleRow: (id: string) => void;
  onSetSide: (id: string, side: SideMode) => void;
  onDuplicateRow: (id: string) => void;
  onRemoveRow: (id: string) => void;
  onChangeNewDraft: (text: string) => void;
  onSelectionChangeNew: (cursor: number) => void;
  onCommitNew: () => void;
  onAddTemplate: (expr: string, sideMode: SideMode) => void;
}

const TEMPLATES: Array<{ label: string; expr: string; side: SideMode }> = [
  { label: 'Paraboloide', expr: 'z = 4 - x^2 - y^2', side: '<=' },
  { label: 'Cilindro', expr: 'x^2 + y^2 <= 4', side: '<=' },
  { label: 'Esfera', expr: 'rho <= 2', side: '<=' },
  { label: 'Cono', expr: 'z >= sqrt(x^2 + y^2)', side: '>=' },
  { label: 'Plano', expr: 'x + y + z <= 3', side: '<=' },
  { label: 'Banda', expr: '0 <= z <= 4 - r^2', side: '<=' },
];

function GeoGebraAlgebraListBase({
  entries,
  focusedId,
  newExprDraft,
  newExprError,
  useSystemKeyboard,
  onFocusRow,
  onChangeRowExpr,
  onSelectionChangeRow,
  onToggleRow,
  onSetSide,
  onDuplicateRow,
  onRemoveRow,
  onChangeNewDraft,
  onSelectionChangeNew,
  onCommitNew,
  onAddTemplate,
}: GeoGebraAlgebraListProps) {
  return (
    <View style={styles.container}>
      {entries.map((entry) => {
        const { item, result, pretty, autoLabel, error } = entry;
        const isFocused = focusedId === item.id;
        const sideLabels = result?.sideLabels ?? ['Debajo ≤', 'Arriba ≥', 'Superficie ='];
        const activeSide =
          result?.kind === 'inequality'
            ? (result.effectiveSide as SideMode)
            : item.sideMode ?? '=';

        return (
          <View
            key={item.id}
            style={[
              styles.rowCard,
              item.enabled && { borderLeftWidth: 3, borderLeftColor: item.color },
              !item.enabled && styles.rowCardMuted,
              isFocused && styles.rowCardFocused,
              error ? styles.rowCardError : null,
            ]}
          >
            <View style={styles.mainRow}>
              {/* GeoGebra-style visibility toggle dot */}
              <TactilePressable
                onPress={() => onToggleRow(item.id)}
                hitSlop={6}
                scaleTo={0.9}
                style={styles.dotHit}
                accessibilityLabel={
                  item.enabled ? 'Ocultar superficie' : 'Mostrar superficie'
                }
              >
                <View
                  style={[
                    styles.dotCircle,
                    {
                      borderColor: item.color,
                      backgroundColor: item.enabled ? item.color : 'transparent',
                    },
                  ]}
                >
                  {!item.enabled && (
                    <View style={[styles.dotInner, { backgroundColor: `${item.color}44` }]} />
                  )}
                </View>
              </TactilePressable>

              {/* Expression display / editor */}
              <TouchableOpacity
                style={styles.exprCol}
                activeOpacity={0.85}
                onPress={() => onFocusRow(item.id)}
              >
                {isFocused ? (
                  <View>
                    <TextInput
                      style={styles.input}
                      value={item.expr}
                      showSoftInputOnFocus={useSystemKeyboard}
                      onFocus={() => onFocusRow(item.id)}
                      onChangeText={(txt) => onChangeRowExpr(item.id, txt)}
                      onSelectionChange={(e) =>
                        onSelectionChangeRow(item.id, e.nativeEvent.selection.start)
                      }
                      placeholder="Ej: z = 4 - x^2 - y^2"
                      placeholderTextColor={COLORS.textSubtle}
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoFocus
                    />
                    {pretty !== item.expr && !error && (
                      <Text style={styles.prettyPreview} numberOfLines={1}>
                        {pretty}
                      </Text>
                    )}
                  </View>
                ) : (
                  <View>
                    <Text
                      style={[styles.prettyExpr, !item.enabled && styles.prettyExprMuted]}
                      numberOfLines={1}
                    >
                      {pretty || item.expr}
                    </Text>
                    {autoLabel && !error && (
                      <View style={styles.metaRow}>
                        <Text style={styles.autoLabel} numberOfLines={1}>
                          {autoLabel}
                        </Text>
                        {(result?.kind === 'equation' || result?.kind === 'expression') && (
                          <View style={styles.sideMiniPill}>
                            <Text style={styles.sideMiniText}>
                              {activeSide === '<='
                                ? sideLabels[0]
                                : activeSide === '>='
                                  ? sideLabels[1]
                                  : sideLabels[2]}
                            </Text>
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                )}
              </TouchableOpacity>

              {!isFocused && (
                <TactilePressable
                  style={styles.editIconBtn}
                  hitSlop={6}
                  scaleTo={0.92}
                  onPress={() => onFocusRow(item.id)}
                  accessibilityLabel="Editar ecuación"
                >
                  <Ionicons name="create-outline" size={ICON_SIZE.md} color={COLORS.textMuted} />
                </TactilePressable>
              )}
            </View>

            {error && (
              <View style={styles.errorRow}>
                <Ionicons name="alert-circle-outline" size={ICON_SIZE.xs} color={COLORS.dangerText} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {/* Contextual action bar ONLY on focused row */}
            {isFocused && (
              <View style={styles.contextBar}>
                {result?.kind === 'chained' ? (
                  <View style={styles.bandPill}>
                    <Text style={styles.bandPillText}>Banda acotada</Text>
                  </View>
                ) : (
                  <View style={styles.sideGroup}>
                    {(['<=', '>=', '='] as SideMode[]).map((side, idx) => {
                      const active = activeSide === side;
                      return (
                        <TactilePressable
                          key={side}
                          hitSlop={4}
                          scaleTo={0.96}
                          style={[styles.sideBtn, active && styles.sideBtnActive]}
                          onPress={() => onSetSide(item.id, side)}
                        >
                          <Text
                            style={[
                              styles.sideBtnText,
                              active && styles.sideBtnTextActive,
                            ]}
                          >
                            {sideLabels[idx]}
                          </Text>
                        </TactilePressable>
                      );
                    })}
                  </View>
                )}

                <View style={styles.rowActions}>
                  <TactilePressable
                    style={styles.actionIconBtn}
                    hitSlop={4}
                    scaleTo={0.92}
                    onPress={() => onDuplicateRow(item.id)}
                    accessibilityLabel="Duplicar ecuación"
                  >
                    <Ionicons name="copy-outline" size={16} color={COLORS.textSecondary} />
                  </TactilePressable>
                  <TactilePressable
                    style={[styles.actionIconBtn, styles.deleteIconBtn]}
                    hitSlop={4}
                    scaleTo={0.92}
                    onPress={() => onRemoveRow(item.id)}
                    accessibilityLabel="Eliminar ecuación"
                  >
                    <Ionicons name="trash-outline" size={16} color={COLORS.dangerText} />
                  </TactilePressable>
                </View>
              </View>
            )}
          </View>
        );
      })}

      {/* GeoGebra-style "+ Entrada..." bar */}
      <View
        style={[
          styles.newEntryCard,
          focusedId === null && styles.newEntryCardFocused,
          newExprError ? styles.rowCardError : null,
        ]}
      >
        <View style={styles.mainRow}>
          <View style={styles.plusWrap}>
            <Ionicons name="add-circle" size={22} color={COLORS.primary} />
          </View>
          <TextInput
            style={styles.input}
            value={newExprDraft}
            showSoftInputOnFocus={useSystemKeyboard}
            onFocus={() => onFocusRow(null)}
            onChangeText={onChangeNewDraft}
            onSelectionChange={(e) =>
              onSelectionChangeNew(e.nativeEvent.selection.start)
            }
            onSubmitEditing={onCommitNew}
            placeholder="Nueva ecuación (ej. z = 4 - x² - y²)"
            placeholderTextColor={COLORS.textSubtle}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {newExprDraft.trim().length > 0 && (
            <TactilePressable
              style={styles.addCommitBtn}
              hitSlop={4}
              onPress={onCommitNew}
              accessibilityLabel="Agregar ecuación"
            >
              <Ionicons name="checkmark" size={18} color="#FFFFFF" />
            </TactilePressable>
          )}
        </View>
        {newExprDraft.trim().length > 0 && (
          <View style={styles.previewPill}>
            <Text style={styles.prettyPreview}>
              {formatMathPretty(newExprDraft)}
            </Text>
          </View>
        )}
        {newExprError && (
          <View style={styles.errorRow}>
            <Ionicons name="alert-circle-outline" size={ICON_SIZE.xs} color={COLORS.dangerText} />
            <Text style={styles.errorText}>{newExprError}</Text>
          </View>
        )}
      </View>

      {/* Quick templates */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        contentContainerStyle={styles.templateRow}
      >
        {TEMPLATES.map((tpl) => (
          <ActionChip
            key={tpl.label}
            label={tpl.label}
            icon="add"
            compact
            onPress={() => onAddTemplate(tpl.expr, tpl.side)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

export const GeoGebraAlgebraList = React.memo(GeoGebraAlgebraListBase);

const styles = StyleSheet.create({
  container: {
    gap: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  rowCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  rowCardMuted: {
    opacity: 0.6,
  },
  rowCardFocused: {
    borderColor: COLORS.borderFocus,
    backgroundColor: COLORS.surfaceElevated,
  },
  rowCardError: {
    borderColor: COLORS.danger,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 42,
  },
  dotHit: {
    width: 38,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dotCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  exprCol: {
    flex: 1,
    justifyContent: 'center',
    minHeight: 38,
  },
  prettyExpr: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
    fontFamily: MATH_FONT,
  },
  prettyExprMuted: {
    color: COLORS.textMuted,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
  },
  autoLabel: {
    color: COLORS.textSubtle,
    fontSize: 11.5,
    fontWeight: '600',
    flexShrink: 1,
  },
  sideMiniPill: {
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.xs,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  sideMiniText: {
    color: COLORS.textSecondary,
    fontSize: 10.5,
    fontWeight: '700',
  },
  input: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '600',
    fontFamily: MATH_FONT,
    paddingVertical: 4,
    flex: 1,
  },
  previewPill: {
    alignSelf: 'flex-start',
    marginLeft: 46,
    marginTop: 4,
    backgroundColor: COLORS.primarySoft,
    borderRadius: RADII.xs,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  prettyPreview: {
    color: COLORS.primary,
    fontSize: 12,
    fontFamily: MATH_FONT,
    fontWeight: '700',
  },
  editIconBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    marginLeft: 46,
  },
  errorText: {
    color: COLORS.dangerText,
    fontSize: 12,
    flex: 1,
  },
  contextBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 6,
  },
  sideGroup: {
    flexDirection: 'row',
    gap: 5,
    flex: 1,
    flexWrap: 'wrap',
  },
  sideBtn: {
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.sm,
    paddingHorizontal: 9,
    minHeight: 34,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  sideBtnActive: {
    backgroundColor: COLORS.primaryBg,
    borderColor: COLORS.primary,
  },
  sideBtnText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  sideBtnTextActive: {
    color: '#FFFFFF',
  },
  bandPill: {
    backgroundColor: COLORS.purpleSoft,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: COLORS.purpleBorder,
  },
  bandPillText: {
    color: COLORS.purple,
    fontSize: 11,
    fontWeight: '700',
  },
  rowActions: {
    flexDirection: 'row',
    gap: 5,
  },
  actionIconBtn: {
    width: 38,
    height: 36,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceInset,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteIconBtn: {
    backgroundColor: COLORS.dangerSoft,
    borderColor: COLORS.dangerBorder,
  },
  newEntryCard: {
    backgroundColor: COLORS.surfaceInset,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderStyle: 'dashed',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  newEntryCardFocused: {
    borderStyle: 'solid',
    borderColor: COLORS.borderFocus,
    backgroundColor: COLORS.surfaceElevated,
  },
  plusWrap: {
    width: 38,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addCommitBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.successBg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  templateRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
});
