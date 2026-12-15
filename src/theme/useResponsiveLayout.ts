import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { computeLayoutProfile, LayoutProfile } from './layoutProfile';

export { computeLayoutProfile };
export type { LayoutProfile };

export function useResponsiveLayout(): LayoutProfile {
  const { width, height } = useWindowDimensions();
  return useMemo(() => computeLayoutProfile(width, height), [width, height]);
}
