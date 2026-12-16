import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { AppErrorBoundary } from '../src/components/AppErrorBoundary';
import { AppSplashIntro } from '../src/components/AppSplashIntro';
import { UpdateProvider } from '../src/components/UpdateBannerModal';
import { WorkspaceProvider } from '../src/state/WorkspaceContext';
import { COLORS } from '../src/theme/tokens';

export default function RootLayout() {
  const reducedMotion = useReducedMotion();
  const [showSplashIntro, setShowSplashIntro] = useState(true);

  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <AppErrorBoundary>
      <WorkspaceProvider>
        <UpdateProvider>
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
          {showSplashIntro && (
            <AppSplashIntro onFinish={() => setShowSplashIntro(false)} />
          )}
        </UpdateProvider>
      </WorkspaceProvider>
    </AppErrorBoundary>
  );
}
