import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { CoordinateSystem } from '../domains/IntegralCalculus';
import { COLORS, MATH_FONT, RADII } from '../theme/tokens';
import { useResponsiveLayout } from '../theme/useResponsiveLayout';

type KeyboardTab = '123' | 'fx' | 'greek';

interface KeyDef {
  label: string;
  insert: string;
  cursorBack?: number;
  variant?: 'default' | 'op' | 'var' | 'primary' | 'danger';
}

interface GeoGebraMathKeyboardProps {
  visible: boolean;
  mode: 'equations' | 'integral' | 'line';
  coordSystem?: CoordinateSystem;
  onInsert: (token: string, cursorBackOffset?: number) => void;
  onBackspace: () => void;
  onClear: () => void;
  onMoveCursor: (delta: -1 | 1) => void;
  onSubmit: () => void;
  onHide: () => void;
  useSystemKeyboard: boolean;
  onToggleSystemKeyboard: () => void;
}

function GeoGebraMathKeyboardBase({
  visible,
  mode,
  coordSystem = 'cartesian',
  onInsert,
  onBackspace,
  onClear,
  onMoveCursor,
  onSubmit,
  onHide,
  useSystemKeyboard,
  onToggleSystemKeyboard,
}: GeoGebraMathKeyboardProps) {
  const [tab, setTab] = useState<KeyboardTab>('123');
  const [mounted, setMounted] = useState(visible);
  const { isCompactLandscape, keyboardMaxWidth } = useResponsiveLayout();

  const slideY = useRef(new Animated.Value(visible ? 0 : 280)).current;
  const opacity = useRef(new Animated.Value(visible ? 1 : 0)).current;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.parallel([
        Animated.timing(slideY, {
          toValue: 0,
          duration: 210,
          easing: Easing.bezier(0.32, 0.72, 0, 1),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideY, {
          toValue: 260,
          duration: 170,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible, opacity, slideY]);

  if (!mounted) return null;

  const leftRows123: KeyDef[][] =
    mode === 'equations'
      ? [
          [
            { label: 'x', insert: 'x', variant: 'var' },
            { label: 'y', insert: 'y', variant: 'var' },
            { label: 'z', insert: 'z', variant: 'var' },
            { label: 'π', insert: 'pi', variant: 'var' },
          ],
          [
            { label: 'x²', insert: '^2', variant: 'op' },
            { label: 'xⁿ', insert: '^', variant: 'op' },
            { label: '√( )', insert: 'sqrt()', cursorBack: 1, variant: 'op' },
            { label: 'r', insert: 'r', variant: 'var' },
          ],
          [
            { label: '≤', insert: ' <= ', variant: 'op' },
            { label: '≥', insert: ' >= ', variant: 'op' },
            { label: '=', insert: ' = ', variant: 'op' },
            { label: 'θ', insert: 'theta', variant: 'var' },
          ],
          [
            { label: '(', insert: '(', variant: 'default' },
            { label: ')', insert: ')', variant: 'default' },
            { label: 'ρ', insert: 'rho', variant: 'var' },
            { label: 'φ', insert: 'phi', variant: 'var' },
          ],
        ]
      : mode === 'line'
        ? [
            [
              { label: 't', insert: 't', variant: 'var' },
              { label: 'x', insert: 'x', variant: 'var' },
              { label: 'y', insert: 'y', variant: 'var' },
              { label: 'z', insert: 'z', variant: 'var' },
            ],
            [
              { label: 'x²', insert: '^2', variant: 'op' },
              { label: 'xⁿ', insert: '^', variant: 'op' },
              { label: '√( )', insert: 'sqrt()', cursorBack: 1, variant: 'op' },
              { label: 'π', insert: 'pi', variant: 'var' },
            ],
            [
              { label: 'sin(', insert: 'sin()', cursorBack: 1, variant: 'op' },
              { label: 'cos(', insert: 'cos()', cursorBack: 1, variant: 'op' },
              { label: '2π', insert: '2*pi', variant: 'var' },
              { label: 'π/2', insert: 'pi/2', variant: 'var' },
            ],
            [
              { label: '(', insert: '(', variant: 'default' },
              { label: ')', insert: ')', variant: 'default' },
              { label: '−', insert: '-', variant: 'op' },
              { label: 'Limpiar', insert: '__CLEAR__', variant: 'danger' },
            ],
          ]
        : [
          coordSystem === 'spherical'
            ? [
                { label: 'ρ', insert: 'rho', variant: 'var' },
                { label: 'φ', insert: 'phi', variant: 'var' },
                { label: 'θ', insert: 'theta', variant: 'var' },
                { label: 'π', insert: 'pi', variant: 'var' },
              ]
            : coordSystem === 'cylindrical'
              ? [
                  { label: 'r', insert: 'r', variant: 'var' },
                  { label: 'θ', insert: 'theta', variant: 'var' },
                  { label: 'z', insert: 'z', variant: 'var' },
                  { label: 'π', insert: 'pi', variant: 'var' },
                ]
              : [
                  { label: 'x', insert: 'x', variant: 'var' },
                  { label: 'y', insert: 'y', variant: 'var' },
                  { label: 'z', insert: 'z', variant: 'var' },
                  { label: 'π', insert: 'pi', variant: 'var' },
                ],
          [
            { label: 'x²', insert: '^2', variant: 'op' },
            { label: 'xⁿ', insert: '^', variant: 'op' },
            { label: '√( )', insert: 'sqrt()', cursorBack: 1, variant: 'op' },
            { label: '2π', insert: '2*pi', variant: 'var' },
          ],
          [
            { label: 'π/2', insert: 'pi/2', variant: 'var' },
            { label: 'π/4', insert: 'pi/4', variant: 'var' },
            { label: 'sin(', insert: 'sin()', cursorBack: 1, variant: 'op' },
            { label: 'cos(', insert: 'cos()', cursorBack: 1, variant: 'op' },
          ],
          [
            { label: '(', insert: '(', variant: 'default' },
            { label: ')', insert: ')', variant: 'default' },
            { label: '−', insert: '-', variant: 'op' },
            { label: 'Limpiar', insert: '__CLEAR__', variant: 'danger' },
          ],
        ];

  const rightNumpad: Array<Array<KeyDef | { action: 'backspace' | 'submit'; label: string }>> = [
    [
      { label: '7', insert: '7' },
      { label: '8', insert: '8' },
      { label: '9', insert: '9' },
      { label: '÷', insert: '/', variant: 'op' },
    ],
    [
      { label: '4', insert: '4' },
      { label: '5', insert: '5' },
      { label: '6', insert: '6' },
      { label: '×', insert: '*', variant: 'op' },
    ],
    [
      { label: '1', insert: '1' },
      { label: '2', insert: '2' },
      { label: '3', insert: '3' },
      { label: '−', insert: ' - ', variant: 'op' },
    ],
    [
      { label: '0', insert: '0' },
      { label: '.', insert: '.' },
      { action: 'backspace', label: '⌫' },
      { label: '+', insert: ' + ', variant: 'op' },
    ],
  ];

  const fxRows: KeyDef[][] = [
    [
      { label: 'sin( )', insert: 'sin()', cursorBack: 1 },
      { label: 'cos( )', insert: 'cos()', cursorBack: 1 },
      { label: 'tan( )', insert: 'tan()', cursorBack: 1 },
      { label: '√( )', insert: 'sqrt()', cursorBack: 1 },
    ],
    [
      { label: 'asin( )', insert: 'asin()', cursorBack: 1 },
      { label: 'acos( )', insert: 'acos()', cursorBack: 1 },
      { label: 'atan( )', insert: 'atan()', cursorBack: 1 },
      { label: '|x|', insert: 'abs()', cursorBack: 1 },
    ],
    [
      { label: 'ln( )', insert: 'ln()', cursorBack: 1 },
      { label: 'exp( )', insert: 'exp()', cursorBack: 1 },
      { label: 'x² + y²', insert: 'x^2 + y^2', variant: 'var' },
      { label: 'x²+y²+z²', insert: 'x^2 + y^2 + z^2', variant: 'var' },
    ],
    [
      { label: 'min(,)', insert: 'min(,)', cursorBack: 2 },
      { label: 'max(,)', insert: 'max(,)', cursorBack: 2 },
      { label: 'Limpiar', insert: '__CLEAR__', variant: 'danger' },
      { label: '↵ Listo', insert: '__SUBMIT__', variant: 'primary' },
    ],
  ];

  const greekRows: KeyDef[][] = [
    [
      { label: 'θ', insert: 'theta', variant: 'var' },
      { label: 'ρ', insert: 'rho', variant: 'var' },
      { label: 'φ', insert: 'phi', variant: 'var' },
      { label: 'π', insert: 'pi', variant: 'var' },
    ],
    [
      { label: '2π', insert: '2*pi', variant: 'var' },
      { label: 'π/2', insert: 'pi/2', variant: 'var' },
      { label: 'π/4', insert: 'pi/4', variant: 'var' },
      { label: 'π/3', insert: 'pi/3', variant: 'var' },
    ],
    [
      { label: 'π/6', insert: 'pi/6', variant: 'var' },
      { label: 'e', insert: 'e', variant: 'var' },
      { label: 'x³', insert: '^3', variant: 'op' },
      { label: 'r²', insert: 'r^2', variant: 'var' },
    ],
    [
      { label: '≤', insert: ' <= ', variant: 'op' },
      { label: '≥', insert: ' >= ', variant: 'op' },
      { label: '=', insert: ' = ', variant: 'op' },
      { label: '↵ Listo', insert: '__SUBMIT__', variant: 'primary' },
    ],
  ];

  const handleKeyPress = (def: KeyDef) => {
    if (def.insert === '__CLEAR__') {
      onClear();
      return;
    }
    if (def.insert === '__SUBMIT__') {
      onSubmit();
      return;
    }
    onInsert(def.insert, def.cursorBack ?? 0);
  };

  const renderKeyStyle = (variant?: KeyDef['variant']) => {
    if (variant === 'var') return styles.keyVar;
    if (variant === 'op') return styles.keyOp;
    if (variant === 'primary') return styles.keyPrimary;
    if (variant === 'danger') return styles.keyDanger;
    return styles.keyDefault;
  };

  return (
    <Animated.View
      style={[
        styles.dock,
        isCompactLandscape && styles.dockCompact,
        {
          opacity,
          transform: [{ translateY: slideY }],
        },
      ]}
    >
      <View
        style={[
          styles.innerWrap,
          keyboardMaxWidth ? { maxWidth: keyboardMaxWidth } : undefined,
        ]}
      >
      {/* Top toolbar */}
      <View style={styles.toolbar}>
        <View style={styles.tabs}>
          {(
            [
              { key: '123', label: '123' },
              { key: 'fx', label: 'f(x)' },
              { key: 'greek', label: 'αβγ' },
            ] as Array<{ key: KeyboardTab; label: string }>
          ).map((t) => (
            <TouchableOpacity
              key={t.key}
              style={[styles.tabBtn, tab === t.key && styles.tabBtnActive]}
              onPress={() => setTab(t.key)}
            >
              <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.navActions}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => onMoveCursor(-1)}
            accessibilityLabel="Mover cursor a la izquierda"
          >
            <Ionicons name="chevron-back" size={18} color={COLORS.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => onMoveCursor(1)}
            accessibilityLabel="Mover cursor a la derecha"
          >
            <Ionicons name="chevron-forward" size={18} color={COLORS.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.iconBtn, useSystemKeyboard && styles.iconBtnActive]}
            onPress={onToggleSystemKeyboard}
            accessibilityLabel="Alternar teclado del sistema"
          >
            <Ionicons
              name="keypad-outline"
              size={17}
              color={useSystemKeyboard ? COLORS.primary : COLORS.textSecondary}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={onHide}
            accessibilityLabel="Ocultar teclado"
          >
            <Ionicons name="chevron-down" size={19} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Main grid */}
      {tab === '123' ? (
        <View style={styles.splitGrid}>
          <View style={styles.leftBlock}>
            {leftRows123.map((row, rIdx) => (
              <View key={rIdx} style={styles.keyRow}>
                {row.map((k) => (
                  <TouchableOpacity
                    key={k.label}
                    style={[
                      styles.keyBase,
                      isCompactLandscape && styles.keyBaseCompact,
                      renderKeyStyle(k.variant),
                    ]}
                    activeOpacity={0.7}
                    onPress={() => handleKeyPress(k)}
                  >
                    <Text
                      style={[
                        styles.keyText,
                        k.variant === 'var' && styles.keyTextVar,
                        k.variant === 'danger' && styles.keyTextDanger,
                      ]}
                      numberOfLines={1}
                    >
                      {k.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            ))}
          </View>

          <View style={styles.rightBlock}>
            {rightNumpad.map((row, rIdx) => (
              <View key={rIdx} style={styles.keyRow}>
                {row.map((item) => {
                  if ('action' in item) {
                    return (
                      <TouchableOpacity
                        key={item.action}
                        style={[
                          styles.keyBase,
                          isCompactLandscape && styles.keyBaseCompact,
                          styles.keyOp,
                        ]}
                        activeOpacity={0.7}
                        onPress={onBackspace}
                      >
                        <Ionicons name="backspace-outline" size={18} color={COLORS.text} />
                      </TouchableOpacity>
                    );
                  }
                  return (
                    <TouchableOpacity
                      key={item.label}
                      style={[
                        styles.keyBase,
                        isCompactLandscape && styles.keyBaseCompact,
                        renderKeyStyle(item.variant),
                      ]}
                      activeOpacity={0.7}
                      onPress={() => handleKeyPress(item)}
                    >
                      <Text style={styles.keyText}>{item.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>

          <TouchableOpacity
            style={[styles.enterCol, isCompactLandscape && styles.enterColCompact]}
            activeOpacity={0.75}
            onPress={onSubmit}
            accessibilityLabel="Confirmar entrada"
          >
            <Ionicons name="return-down-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.fullGrid}>
          {(tab === 'fx' ? fxRows : greekRows).map((row, rIdx) => (
            <View key={rIdx} style={styles.keyRow}>
              {row.map((k) => (
                <TouchableOpacity
                  key={k.label}
                  style={[
                    styles.keyBase,
                    isCompactLandscape && styles.keyBaseCompact,
                    renderKeyStyle(k.variant),
                  ]}
                  activeOpacity={0.7}
                  onPress={() => handleKeyPress(k)}
                >
                  <Text
                    style={[
                      styles.keyText,
                      k.variant === 'var' && styles.keyTextVar,
                      k.variant === 'primary' && styles.keyTextPrimary,
                      k.variant === 'danger' && styles.keyTextDanger,
                    ]}
                    numberOfLines={1}
                  >
                    {k.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          ))}
        </View>
      )}
      </View>
    </Animated.View>
  );
}

export const GeoGebraMathKeyboard = React.memo(GeoGebraMathKeyboardBase);

const styles = StyleSheet.create({
  dock: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderStrong,
    paddingHorizontal: 8,
    paddingTop: 6,
    paddingBottom: 8,
  },
  dockCompact: {
    paddingTop: 4,
    paddingBottom: 4,
  },
  innerWrap: {
    width: '100%',
    alignSelf: 'center',
  },
  keyBaseCompact: {
    minHeight: 34,
  },
  enterColCompact: {
    minHeight: 34,
  },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  tabs: {
    flexDirection: 'row',
    gap: 5,
  },
  tabBtn: {
    paddingHorizontal: 13,
    minHeight: 34,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: COLORS.primaryBg,
  },
  tabText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  navActions: {
    flexDirection: 'row',
    gap: 4,
  },
  iconBtn: {
    width: 38,
    height: 34,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconBtnActive: {
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  splitGrid: {
    flexDirection: 'row',
    gap: 5,
  },
  leftBlock: {
    flex: 1.05,
    gap: 5,
  },
  rightBlock: {
    flex: 1,
    gap: 5,
  },
  fullGrid: {
    gap: 5,
  },
  keyRow: {
    flexDirection: 'row',
    gap: 5,
  },
  keyBase: {
    flex: 1,
    minHeight: 42,
    borderRadius: RADII.sm,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  keyDefault: {
    backgroundColor: COLORS.surfaceElevated,
    borderColor: COLORS.borderStrong,
  },
  keyVar: {
    backgroundColor: '#13263E',
    borderColor: '#1E4068',
  },
  keyOp: {
    backgroundColor: '#1A2438',
    borderColor: COLORS.borderStrong,
  },
  keyPrimary: {
    backgroundColor: COLORS.primaryBg,
    borderColor: COLORS.primary,
  },
  keyDanger: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderColor: 'rgba(239, 68, 68, 0.45)',
  },
  keyText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
    fontFamily: MATH_FONT,
  },
  keyTextVar: {
    color: COLORS.primary,
  },
  keyTextPrimary: {
    color: '#FFFFFF',
  },
  keyTextDanger: {
    color: COLORS.dangerText,
    fontSize: 12,
  },
  enterCol: {
    width: 42,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.primaryBg,
    borderWidth: 1,
    borderColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
