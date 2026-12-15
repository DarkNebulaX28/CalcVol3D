import { describe, expect, it } from 'vitest';
import { computeLayoutProfile } from '../src/theme/layoutProfile';

describe('Responsive layout profile', () => {
  it('configures portrait phone correctly (390x844)', () => {
    const p = computeLayoutProfile(390, 844);
    expect(p.isLandscape).toBe(false);
    expect(p.isTablet).toBe(false);
    expect(p.isCompactLandscape).toBe(false);
    expect(p.isSplitView).toBe(false);
    expect(p.gridColumns).toBe(1);
    expect(p.keyboardMaxWidth).toBeUndefined();
  });

  it('configures landscape phone with split view & compact keyboard (844x390)', () => {
    const p = computeLayoutProfile(844, 390);
    expect(p.isLandscape).toBe(true);
    expect(p.isTablet).toBe(false);
    expect(p.isCompactLandscape).toBe(true);
    expect(p.isSplitView).toBe(true);
    expect(p.gridColumns).toBe(2);
    expect(p.keyboardMaxWidth).toBe(620);
  });

  it('configures portrait tablet with 2-column grid and split view (768x1024)', () => {
    const p = computeLayoutProfile(768, 1024);
    expect(p.isLandscape).toBe(false);
    expect(p.isTablet).toBe(true);
    expect(p.isCompactLandscape).toBe(false);
    expect(p.isSplitView).toBe(true);
    expect(p.gridColumns).toBe(2);
    expect(p.keyboardMaxWidth).toBe(620);
    expect(p.contentMaxWidth).toBe(1160);
  });

  it('configures landscape tablet / desktop with 3-column grid (1194x834)', () => {
    const p = computeLayoutProfile(1194, 834);
    expect(p.isLandscape).toBe(true);
    expect(p.isTablet).toBe(true);
    expect(p.isCompactLandscape).toBe(false);
    expect(p.isSplitView).toBe(true);
    expect(p.gridColumns).toBe(3);
  });
});
