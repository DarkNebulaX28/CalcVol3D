export type DeviceTier = 'low' | 'balanced' | 'high';

export interface DeviceHardwareSignals {
  os: string;
  pixelRatio: number;
  screenWidth: number;
  screenHeight: number;
  hardwareConcurrency?: number;
  deviceMemoryGb?: number;
}

export interface DevicePerformanceProfile {
  tier: DeviceTier;
  label: string;
  defaultQuality: 'fast' | 'high';
  maxDpr: number;
  sliceResolution: number;
  integralPreviewSteps: number;
  lineCurveSamples: number;
  practiceSolidResolution: number;
  equationDebounceMs: number;
}

const PROFILES: Record<DeviceTier, DevicePerformanceProfile> = {
  low: {
    tier: 'low',
    label: 'Modo ligero',
    defaultQuality: 'fast',
    maxDpr: 1.5,
    sliceResolution: 32,
    integralPreviewSteps: 16,
    lineCurveSamples: 64,
    practiceSolidResolution: 20,
    equationDebounceMs: 520,
  },
  balanced: {
    tier: 'balanced',
    label: 'Equilibrado',
    defaultQuality: 'high',
    maxDpr: 2.0,
    sliceResolution: 38,
    integralPreviewSteps: 20,
    lineCurveSamples: 80,
    practiceSolidResolution: 24,
    equationDebounceMs: 420,
  },
  high: {
    tier: 'high',
    label: 'Alto rendimiento',
    defaultQuality: 'high',
    maxDpr: 2.25,
    sliceResolution: 44,
    integralPreviewSteps: 24,
    lineCurveSamples: 96,
    practiceSolidResolution: 26,
    equationDebounceMs: 360,
  },
};

export function computeDevicePerformanceProfile(
  signals: DeviceHardwareSignals
): DevicePerformanceProfile {
  const {
    os,
    pixelRatio,
    screenWidth,
    screenHeight,
    hardwareConcurrency,
    deviceMemoryGb,
  } = signals;

  const minSide = Math.min(
    Math.max(1, screenWidth),
    Math.max(1, screenHeight)
  );

  const isLow =
    (deviceMemoryGb !== undefined && deviceMemoryGb <= 4) ||
    (hardwareConcurrency !== undefined && hardwareConcurrency <= 4) ||
    (os === 'android' &&
      (pixelRatio < 2 || (pixelRatio <= 2 && minSide < 390)));

  if (isLow) {
    return PROFILES.low;
  }

  const isHigh =
    os === 'ios' ||
    (hardwareConcurrency !== undefined &&
      hardwareConcurrency >= 8 &&
      (deviceMemoryGb === undefined || deviceMemoryGb >= 8)) ||
    (os === 'android' && pixelRatio >= 2.75 && minSide >= 390);

  return isHigh ? PROFILES.high : PROFILES.balanced;
}
