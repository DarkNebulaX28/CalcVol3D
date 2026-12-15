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
import { COLORS, MATH_FONT, RADII } from '../theme/tokens';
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
  { label: '+ Paraboloide', expr: 'z = 4 - x^2 - y^2', side: '<=' },
  { label: '+ Cilindro', expr: 'x^2 + y^2 <= 4', side: '<=' },
  { label: '+ Esfera', expr: 'rho <= 2', side: '<=' },
  { label: '+ Cono', expr: 'z >= sqrt(x^2 + y^2)', side: '>=' },
  { label: '+ Plano', expr: 'x + y + z <= 3', side: '<=' },
  { label: '+ Banda', expr: '0 <= z <= 4 - r^2', side: '<=' },
];

export function GeoGebraAlgebraList({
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
              !item.enabled && styles.rowCardMuted,
              isFocused && styles.rowCardFocused,
              error ? styles.rowCardError : null,
            ]}
          >
            <View style={styles.mainRow}>
              {/* GeoGebra-style visibility dot */}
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
                />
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
                      <Text style={styles.autoLabel} numberOfLines={1}>
                        {autoLabel}
                        {result?.kind === 'equation' || result?.kind === 'expression'
                          ? ` · ${
                              activeSide === '<='
                                ? sideLabels[0]
                                : activeSide === '>='
                                  ? sideLabels[1]
                                  : sideLabels[2]
                            }`
                          : ''}
                      </Text>
                    )}
                  </View>
                )}
              </TouchableOpacity>

              {/* Quick status badge when collapsed */}
              {!isFocused && (
                <TouchableOpacity
                  style={styles.editIconBtn}
                  onPress={() => onFocusRow(item.id)}
                  accessibilityLabel="Editar ecuación"
                >
                  <Ionicons name="create-outline" size={18} color={COLORS.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            {error && (
              <View style={styles.errorRow}>
                <Ionicons name="alert-circle-outline" size={14} color={COLORS.dangerText} />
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
                        <TouchableOpacity
                          key={side}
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
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                <View style={styles.rowActions}>
                  <TouchableOpacity
                    style={styles.actionIconBtn}
                    onPress={() => onDuplicateRow(item.id)}
                    accessibilityLabel="Duplicar ecuación"
                  >
                    <Ionicons name="copy-outline" size={17} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionIconBtn}
                    onPress={() => onRemoveRow(item.id)}
                    accessibilityLabel="Eliminar ecuación"
                  >
                    <Ionicons name="trash-outline" size={17} color={COLORS.dangerText} />
                  </TouchableOpacity>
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
          focusedId === null && styles.rowCardFocused,
          newExprError ? styles.rowCardError : null,
        ]}
      >
        <View style={styles.mainRow}>
          <View style={styles.plusWrap}>
            <Ionicons name="add-circle-outline" size={22} color={COLORS.primary} />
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
            placeholder="+ Entrada... (ej. z = 4 - x² - y² o 0 ≤ z ≤ 4)"
            placeholderTextColor={COLORS.textSubtle}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {newExprDraft.trim().length > 0 && (
            <TouchableOpacity style={styles.addCommitBtn} onPress={onCommitNew}>
              <Ionicons name="checkmark" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          )}
        </View>
        {newExprDraft.trim().length > 0 && (
          <Text style={styles.prettyPreview}>
            Vista: {formatMathPretty(newExprDraft)}
          </Text>
        )}
        {newExprError && (
          <View style={styles.errorRow}>
            <Ionicons name="alert-circle-outline" size={14} color={COLORS.dangerText} />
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
          <TactilePressable
            key={tpl.label}
            style={styles.templateChip}
            onPress={() => onAddTemplate(tpl.expr, tpl.side)}
          >
            <Text style={styles.templateText}>{tpl.label}</Text>
          </TactilePressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
    paddingBottom: 12,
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
    opacity: 0.65,
  },
  rowCardFocused: {
    borderColor: COLORS.primary,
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
  autoLabel: {
    color: COLORS.textSubtle,
    fontSize: 12,
    marginTop: 2,
  },
  input: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '600',
    fontFamily: MATH_FONT,
    paddingVertical: 4,
    flex: 1,
  },
  prettyPreview: {
    color: COLORS.primary,
    fontSize: 12,
    fontFamily: MATH_FONT,
    marginLeft: 46,
    marginTop: 2,
  },
  editIconBtn: {
    width: 38,
    height: 38,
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
    paddingVertical: 6,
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
    backgroundColor: 'rgba(167, 139, 250, 0.16)',
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: COLORS.purple,
  },
  bandPillText: {
    color: COLORS.purple,
    fontSize: 11,
    fontWeight: '700',
  },
  rowActions: {
    flexDirection: 'row',
    gap: 4,
  },
  actionIconBtn: {
    width: 38,
    height: 36,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceInset,
    justifyContent: 'center',
    alignItems: 'center',
  },
  newEntryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderStyle: 'dashed',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  plusWrap: {
    width: 38,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addCommitBtn: {
    width: 38,
    height: 36,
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
  templateChip: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.pill,
    paddingHorizontal: 13,
    minHeight: 36,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  templateText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '700',
  },
});
