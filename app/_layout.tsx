import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { AppErrorBoundary } from '../src/components/AppErrorBoundary';
import { WorkspaceProvider } from '../src/state/WorkspaceContext';
import { COLORS } from '../src/theme/tokens';

export default function RootLayout() {
  const reducedMotion = useReducedMotion();

  return (
    <AppErrorBoundary>
      <WorkspaceProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: COLORS.bg },
            animation: reducedMotion ? 'fade' : 'default',
          }}
        >
          <Stack.Screen name="(tabs)" />
        </Stack>
      </WorkspaceProvider>
    </AppErrorBoundary>
  );
}
