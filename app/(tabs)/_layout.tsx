import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: '#0B1120' },
        headerTintColor: '#F8FAFC',
        headerTitleStyle: { fontWeight: '700', fontSize: 17 },
        tabBarStyle: {
          backgroundColor: '#0B1120',
          borderTopColor: '#1E293B',
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarActiveTintColor: '#38BDF8',
        tabBarInactiveTintColor: '#64748B',
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Sólido 3D',
          headerTitle: 'CalcVol 3D · Constructor de Sólidos',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="cube-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="integrals"
        options={{
          title: 'Integrales',
          headerTitle: 'Integrales Dobles y Triples',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="calculator-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Biblioteca',
          headerTitle: 'Biblioteca de Sólidos Clásicos',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="book-outline" size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="practice"
        options={{
          title: 'Práctica',
          headerTitle: 'Modo Práctica de Límites',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="school-outline" size={size} color={String(color)} />
          ),
        }}
      />
    </Tabs>
  );
}
