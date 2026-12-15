import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { AppErrorBoundary } from '../src/components/AppErrorBoundary';
import { WorkspaceProvider } from '../src/state/WorkspaceContext';

export default function RootLayout() {
  return (
    <AppErrorBoundary>
      <WorkspaceProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: '#080D1A' },
          }}
        >
          <Stack.Screen name="(tabs)" />
        </Stack>
      </WorkspaceProvider>
    </AppErrorBoundary>
  );
}
