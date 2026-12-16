import { Tabs } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, RADII } from '../theme/tokens';
import { useResponsiveLayout } from '../theme/useResponsiveLayout';
import { TactilePressable } from './TactilePressable';

type BottomTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

export function AppTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  const { isCompactLandscape, isTablet } = useResponsiveLayout();
  const horizontal = isCompactLandscape || isTablet;

  return (
    <View
      style={[
        styles.bar,
        {
          paddingTop: isCompactLandscape ? 4 : 6,
          paddingBottom: Math.max(isCompactLandscape ? 4 : 8, insets.bottom),
          paddingHorizontal: Math.max(8, insets.left, insets.right),
        },
      ]}
    >
      <View
        accessibilityRole="tablist"
        style={[
          styles.tablist,
          isTablet && styles.tablistTablet,
        ]}
      >
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const descriptor = descriptors[route.key];
          const { options } = descriptor;

          const labelText =
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : options.title ?? route.name;

          const color = focused ? COLORS.primary : COLORS.textSubtle;

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          const onLongPress = () => {
            emitter.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          const accessibilityLabel =
            options.tabBarAccessibilityLabel ?? labelText;

          if (horizontal) {
            return (
              <TactilePressable
                key={route.key}
                onPress={onPress}
                onLongPress={onLongPress}
                hitSlop={4}
                scaleTo={0.96}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={accessibilityLabel}
                style={[
                  styles.itemHorizontal,
                  { height: isCompactLandscape ? 36 : 40 },
                  focused && styles.itemHorizontalActive,
                ]}
              >
                {options.tabBarIcon?.({
                  focused,
                  color,
                  size: isCompactLandscape ? 17 : 19,
                })}
                <Text
                  style={[
                    styles.labelHorizontal,
                    {
                      color,
                      fontSize: isTablet ? 12.5 : 11.5,
                      fontWeight: focused ? '800' : '600',
                    },
                  ]}
                  numberOfLines={1}
                >
                  {labelText}
                </Text>
              </TactilePressable>
            );
          }

          return (
            <TactilePressable
              key={route.key}
              onPress={onPress}
              onLongPress={onLongPress}
              hitSlop={4}
              scaleTo={0.96}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={accessibilityLabel}
              style={styles.itemPortrait}
            >
              <View style={[styles.iconPill, focused && styles.iconPillActive]}>
                {options.tabBarIcon?.({
                  focused,
                  color,
                  size: 20,
                })}
              </View>
              <Text
                style={[
                  styles.labelPortrait,
                  {
                    color,
                    fontWeight: focused ? '800' : '600',
                  },
                ]}
                numberOfLines={1}
              >
                {labelText}
              </Text>
            </TactilePressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  tablist: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    alignSelf: 'center',
    gap: 4,
  },
  tablistTablet: {
    maxWidth: 760,
  },
  itemPortrait: {
    flex: 1,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  iconPill: {
    width: 48,
    height: 28,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  iconPillActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryBorder,
  },
  labelPortrait: {
    fontSize: 10.5,
    letterSpacing: 0.1,
  },
  itemHorizontal: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  itemHorizontalActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryBorder,
  },
  labelHorizontal: {
    letterSpacing: 0.1,
  },
});
