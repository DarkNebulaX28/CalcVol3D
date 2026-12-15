import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { WorkspaceProvider } from '../src/state/WorkspaceContext';

export default function RootLayout() {
  return (
    <WorkspaceProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#090E1A' },
        }}
      >
        <Stack.Screen name="(tabs)" />
      </Stack>
    </WorkspaceProvider>
  );
}
