import { Dimensions, PixelRatio, Platform } from 'react-native';
import {
  computeDevicePerformanceProfile,
  DevicePerformanceProfile,
} from './deviceTierProfile';

export { computeDevicePerformanceProfile };
export type {
  DeviceHardwareSignals,
  DevicePerformanceProfile,
  DeviceTier,
} from './deviceTierProfile';

let cachedProfile: DevicePerformanceProfile | null = null;

export function getDevicePerformanceProfile(): DevicePerformanceProfile {
  if (cachedProfile) return cachedProfile;

  let os = 'web';
  let pixelRatio = 2;
  let screenWidth = 390;
  let screenHeight = 844;

  try {
    os = Platform?.OS ?? 'web';
    pixelRatio = typeof PixelRatio?.get === 'function' ? PixelRatio.get() : 2;
    const win =
      typeof Dimensions?.get === 'function' ? Dimensions.get('window') : null;
    if (win && win.width > 0 && win.height > 0) {
      screenWidth = win.width;
      screenHeight = win.height;
    }
  } catch {
    // Safe fallback for Node/Vitest environment
  }

  let hardwareConcurrency: number | undefined;
  let deviceMemoryGb: number | undefined;
  if (typeof navigator !== 'undefined') {
    if (typeof navigator.hardwareConcurrency === 'number') {
      hardwareConcurrency = navigator.hardwareConcurrency;
    }
    const navWithMem = navigator as { deviceMemory?: number };
    if (typeof navWithMem.deviceMemory === 'number') {
      deviceMemoryGb = navWithMem.deviceMemory;
    }
  }

  cachedProfile = computeDevicePerformanceProfile({
    os,
    pixelRatio,
    screenWidth,
    screenHeight,
    hardwareConcurrency,
    deviceMemoryGb,
  });
  return cachedProfile;
}
