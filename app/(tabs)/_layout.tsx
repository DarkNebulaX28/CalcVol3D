import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandMark } from '../../src/components/BrandMark';
import { COLORS } from '../../src/theme/tokens';
import { useResponsiveLayout } from '../../src/theme/useResponsiveLayout';

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { isCompactLandscape, isTablet } = useResponsiveLayout();

  return (
    <Tabs
      screenOptions={{
        headerStyle: {
          backgroundColor: COLORS.surface,
          ...(isCompactLandscape ? { height: 48 } : {}),
        },
        headerTintColor: COLORS.text,
        headerTitleStyle: {
          fontWeight: '800',
          fontSize: isCompactLandscape ? 15 : 17,
        },
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          height: (isCompactLandscape ? 46 : 58) + insets.bottom,
          paddingBottom: Math.max(isCompactLandscape ? 4 : 8, insets.bottom),
          paddingTop: isCompactLandscape ? 3 : 6,
        },
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textSubtle,
        tabBarLabelPosition: isCompactLandscape || isTablet ? 'beside-icon' : 'below-icon',
        tabBarItemStyle: isTablet ? { maxWidth: 180 } : undefined,
        tabBarLabelStyle: {
          fontSize: isTablet ? 12 : 10.5,
          fontWeight: '700',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Sólido',
          headerTitle: () => <BrandMark size={26} showName />,
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'cube' : 'cube-outline'}
              size={size}
              color={String(color)}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="integrals"
        options={{
          title: 'Integrales',
          headerTitle: 'Integrales Dobles y Triples',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'calculator' : 'calculator-outline'}
              size={size}
              color={String(color)}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="line"
        options={{
          title: 'Línea',
          headerTitle: 'Integrales de Línea',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'analytics' : 'analytics-outline'}
              size={size}
              color={String(color)}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Biblioteca',
          headerTitle: 'Sólidos Clásicos',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'book' : 'book-outline'}
              size={size}
              color={String(color)}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="practice"
        options={{
          title: 'Práctica',
          headerTitle: 'Práctica de Límites',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'school' : 'school-outline'}
              size={size}
              color={String(color)}
            />
          ),
        }}
      />
    </Tabs>
  );
}
