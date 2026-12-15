export interface LayoutProfile {
  width: number;
  height: number;
  isLandscape: boolean;
  isTablet: boolean;
  isCompactLandscape: boolean;
  isSplitView: boolean;
  gridColumns: 1 | 2 | 3;
  contentMaxWidth: number;
  keyboardMaxWidth?: number;
}

/**
 * Pure responsive breakpoint computation for phones (portrait & landscape),
 * tablets, and desktop/web viewports.
 */
export function computeLayoutProfile(width: number, height: number): LayoutProfile {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const isLandscape = safeW > safeH;
  const isTablet = Math.min(safeW, safeH) >= 600 || safeW >= 900;
  const isCompactLandscape = isLandscape && safeH < 480;
  const isSplitView = safeW >= 720 || (isLandscape && safeW >= 620);
  const gridColumns: 1 | 2 | 3 = safeW >= 1100 ? 3 : safeW >= 680 ? 2 : 1;
  const contentMaxWidth = isTablet ? 1160 : 860;
  const keyboardMaxWidth = safeW >= 720 ? 620 : undefined;

  return {
    width: safeW,
    height: safeH,
    isLandscape,
    isTablet,
    isCompactLandscape,
    isSplitView,
    gridColumns,
    contentMaxWidth,
    keyboardMaxWidth,
  };
}
