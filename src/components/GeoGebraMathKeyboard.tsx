import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { CoordinateSystem } from '../domains/IntegralCalculus';
import { DURATION, EASE_OUT, EASE_SHEET } from '../theme/motion';
import { COLORS, ICON_SIZE, MATH_FONT, RADII } from '../theme/tokens';
import { useResponsiveLayout } from '../theme/useResponsiveLayout';
import { SegmentedControl } from './SegmentedControl';
import { TactilePressable } from './TactilePressable';

type KeyboardTab = '123' | 'fx' | 'greek';

interface KeyDef {
  label: string;
  insert: string;
  cursorBack?: number;
  variant?: 'default' | 'op' | 'var' | 'primary' | 'danger';
}

interface GeoGebraMathKeyboardProps {
  visible: boolean;
  mode: 'equations' | 'integral' | 'line' | 'surface';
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

const KEYBOARD_TABS: Array<{ key: KeyboardTab; label: string }> = [
  { key: '123', label: '123' },
  { key: 'fx', label: 'f(x)' },
  { key: 'greek', label: 'αβγ' },
];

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
  const reducedMotion = useReducedMotion();

  const slideY = useSharedValue(visible ? 0 : 280);
  const opacity = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      if (reducedMotion) {
        slideY.set(0);
        opacity.set(withTiming(1, { duration: 140, easing: EASE_OUT }));
      } else {
        slideY.set(withTiming(0, { duration: 210, easing: EASE_SHEET }));
        opacity.set(withTiming(1, { duration: 170, easing: EASE_OUT }));
      }
    } else {
      if (reducedMotion) {
        opacity.set(
          withTiming(0, { duration: 120, easing: EASE_OUT }, (finished) => {
            if (finished) scheduleOnRN(setMounted, false);
          })
        );
      } else {
        slideY.set(withTiming(260, { duration: DURATION.exit, easing: EASE_OUT }));
        opacity.set(
          withTiming(0, { duration: 150, easing: EASE_OUT }, (finished) => {
            if (finished) scheduleOnRN(setMounted, false);
          })
        );
      }
    }
  }, [visible, reducedMotion, opacity, slideY]);

  const dockAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateY: slideY.get() }],
  }));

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
        : mode === 'surface'
          ? [
              [
                { label: 'u', insert: 'u', variant: 'var' },
                { label: 'v', insert: 'v', variant: 'var' },
                { label: 'x', insert: 'x', variant: 'var' },
                { label: 'y', insert: 'y', variant: 'var' },
              ],
              [
                { label: 'z', insert: 'z', variant: 'var' },
                { label: 'x²', insert: '^2', variant: 'op' },
                { label: 'xⁿ', insert: '^', variant: 'op' },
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

  const rightNumpad: Array<Array<KeyDef | { action: 'backspace'; label: string }>> = [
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
        dockAnimatedStyle,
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
          <SegmentedControl
            items={KEYBOARD_TABS}
            value={tab}
            onChange={setTab}
            compact
            style={styles.tabsSegment}
          />

          <View style={styles.navActions}>
            <TactilePressable
              style={styles.iconBtn}
              hitSlop={6}
              scaleTo={0.92}
              onPress={() => onMoveCursor(-1)}
              accessibilityLabel="Mover cursor a la izquierda"
            >
              <Ionicons name="chevron-back" size={ICON_SIZE.md} color={COLORS.textSecondary} />
            </TactilePressable>
            <TactilePressable
              style={styles.iconBtn}
              hitSlop={6}
              scaleTo={0.92}
              onPress={() => onMoveCursor(1)}
              accessibilityLabel="Mover cursor a la derecha"
            >
              <Ionicons name="chevron-forward" size={ICON_SIZE.md} color={COLORS.textSecondary} />
            </TactilePressable>
            <TactilePressable
              style={[styles.iconBtn, useSystemKeyboard && styles.iconBtnActive]}
              hitSlop={6}
              scaleTo={0.92}
              onPress={onToggleSystemKeyboard}
              accessibilityLabel="Alternar teclado del sistema"
            >
              <Ionicons
                name="keypad-outline"
                size={16}
                color={useSystemKeyboard ? COLORS.primary : COLORS.textSecondary}
              />
            </TactilePressable>
            <TactilePressable
              style={styles.iconBtn}
              hitSlop={6}
              scaleTo={0.92}
              onPress={onHide}
              accessibilityLabel="Ocultar teclado"
            >
              <Ionicons name="chevron-down" size={ICON_SIZE.md} color={COLORS.textMuted} />
            </TactilePressable>
          </View>
        </View>

        {/* Main grid */}
        {tab === '123' ? (
          <View style={styles.splitGrid}>
            <View style={styles.leftBlock}>
              {leftRows123.map((row, rIdx) => (
                <View key={rIdx} style={styles.keyRow}>
                  {row.map((k) => (
                    <TactilePressable
                      key={k.label}
                      scaleTo={0.94}
                      hitSlop={2}
                      style={[
                        styles.keyBase,
                        isCompactLandscape && styles.keyBaseCompact,
                        renderKeyStyle(k.variant),
                      ]}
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
                    </TactilePressable>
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
                        <TactilePressable
                          key={item.action}
                          scaleTo={0.94}
                          hitSlop={2}
                          style={[
                            styles.keyBase,
                            isCompactLandscape && styles.keyBaseCompact,
                            styles.keyOp,
                          ]}
                          onPress={onBackspace}
                          accessibilityLabel="Borrar carácter"
                        >
                          <Ionicons name="backspace-outline" size={ICON_SIZE.md} color={COLORS.text} />
                        </TactilePressable>
                      );
                    }
                    return (
                      <TactilePressable
                        key={item.label}
                        scaleTo={0.94}
                        hitSlop={2}
                        style={[
                          styles.keyBase,
                          isCompactLandscape && styles.keyBaseCompact,
                          renderKeyStyle(item.variant),
                        ]}
                        onPress={() => handleKeyPress(item)}
                      >
                        <Text style={styles.keyText}>{item.label}</Text>
                      </TactilePressable>
                    );
                  })}
                </View>
              ))}
            </View>

            <TactilePressable
              scaleTo={0.95}
              hitSlop={2}
              style={[styles.enterCol, isCompactLandscape && styles.enterColCompact]}
              onPress={onSubmit}
              accessibilityLabel="Confirmar entrada"
            >
              <Ionicons name="return-down-back" size={22} color="#FFFFFF" />
            </TactilePressable>
          </View>
        ) : (
          <View style={styles.fullGrid}>
            {(tab === 'fx' ? fxRows : greekRows).map((row, rIdx) => (
              <View key={rIdx} style={styles.keyRow}>
                {row.map((k) => (
                  <TactilePressable
                    key={k.label}
                    scaleTo={0.94}
                    hitSlop={2}
                    style={[
                      styles.keyBase,
                      isCompactLandscape && styles.keyBaseCompact,
                      renderKeyStyle(k.variant),
                    ]}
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
                  </TactilePressable>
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
    paddingTop: 7,
    paddingBottom: 9,
  },
  dockCompact: {
    paddingTop: 4,
    paddingBottom: 5,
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
    marginBottom: 7,
    gap: 8,
  },
  tabsSegment: {
    flex: 1,
    maxWidth: 210,
  },
  navActions: {
    flexDirection: 'row',
    gap: 4,
  },
  iconBtn: {
    width: 38,
    height: 36,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconBtnActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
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
    borderBottomWidth: 2,
  },
  keyDefault: {
    backgroundColor: COLORS.surfaceElevated,
    borderColor: COLORS.borderStrong,
  },
  keyVar: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryBorder,
  },
  keyOp: {
    backgroundColor: COLORS.surfaceFloating,
    borderColor: COLORS.borderStrong,
  },
  keyPrimary: {
    backgroundColor: COLORS.primaryBg,
    borderColor: COLORS.primary,
  },
  keyDanger: {
    backgroundColor: COLORS.dangerSoft,
    borderColor: COLORS.dangerBorder,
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
    width: 44,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.primaryBg,
    borderWidth: 1,
    borderBottomWidth: 2,
    borderColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
