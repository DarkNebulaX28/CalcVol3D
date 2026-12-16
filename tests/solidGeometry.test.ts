import { describe, expect, it } from 'vitest';
import { IntegralSpec } from '../src/domains/IntegralCalculus';
import { parseConstraint } from '../src/domains/MathParser';
import {
  buildSolidFromConstraints,
  buildSolidFromIntegralSpec,
  computeSlice,
  computeSolidKeyMetrics,
  generateSolidVolumeSteps,
} from '../src/domains/SolidGeometry';

describe('SolidGeometry', () => {
  it('generates a closed non-empty mesh for a sphere via Marching Cubes', () => {
    const sphere = parseConstraint('x^2 + y^2 + z^2 <= 4', { color: '#38BDF8' });
    const model = buildSolidFromConstraints([sphere], {
      bounds: { minX: -2.5, maxX: 2.5, minY: -2.5, maxY: 2.5, minZ: -2.5, maxZ: 2.5 },
      resolution: 22,
    });

    expect(model.isEmpty).toBe(false);
    expect(model.solidMesh.vertexCount).toBeGreaterThan(100);
    expect(model.solidMesh.positions.length).toBe(model.solidMesh.vertexCount * 3);
    expect(model.solidMesh.normals.length).toBe(model.solidMesh.vertexCount * 3);
    expect(model.solidMesh.colors.length).toBe(model.solidMesh.vertexCount * 3);
    // Sphere r=2 volume is 32*pi/3 ≈ 33.51
    expect(model.volumeEstimate).toBeGreaterThan(28);
    expect(model.volumeEstimate).toBeLessThan(39);
  });

  it('generates projections XY, XZ, YZ and empty solid when constraints conflict', () => {
    const c1 = parseConstraint('z <= 4 - x^2 - y^2');
    const c2 = parseConstraint('z >= 0');
    const model = buildSolidFromConstraints([c1, c2], {
      bounds: { minX: -2.4, maxX: 2.4, minY: -2.4, maxY: 2.4, minZ: 0, maxZ: 4.4 },
      resolution: 20,
    });

    expect(model.projections.XY.areaEstimate).toBeGreaterThan(8);
    expect(model.projections.XZ.areaEstimate).toBeGreaterThan(6);
    expect(model.projections.YZ.areaEstimate).toBeGreaterThan(6);

    const impossible1 = parseConstraint('z <= 0');
    const impossible2 = parseConstraint('z >= 5');
    const emptyModel = buildSolidFromConstraints([impossible1, impossible2], {
      bounds: { minX: -2, maxX: 2, minY: -2, maxY: 2, minZ: 0, maxZ: 5 },
      resolution: 14,
    });
    expect(emptyModel.isEmpty).toBe(true);
  });

  it('computes cross-sectional slice area accurately for sphere at z = 0', () => {
    const sphere = parseConstraint('x^2 + y^2 + z^2 <= 4');
    const slice = computeSlice(
      [sphere],
      false,
      { minX: -2.5, maxX: 2.5, minY: -2.5, maxY: 2.5, minZ: -2.5, maxZ: 2.5 },
      'Z',
      0,
      36
    );

    // Circle of radius 2 has area 4*pi ≈ 12.566 (within ±5% thanks to Marching Squares 2D)
    expect(slice.areaEstimate).toBeGreaterThan(4 * Math.PI * 0.95);
    expect(slice.areaEstimate).toBeLessThan(4 * Math.PI * 1.05);
    expect(slice.mesh3D.vertexCount).toBeGreaterThan(20);
    expect(slice.contourLines3D.length).toBeGreaterThan(0);
  });

  it('produces smooth surface vertices, smooth normals, Marching Squares 2D, and fast build at res=34', () => {
    const sphere = parseConstraint('x^2 + y^2 + z^2 <= 4', { color: '#38BDF8' });
    const t0 = performance.now();
    const model = buildSolidFromConstraints([sphere], {
      bounds: { minX: -2.5, maxX: 2.5, minY: -2.5, maxY: 2.5, minZ: -2.5, maxZ: 2.5 },
      resolution: 34,
    });
    const elapsedMs = performance.now() - t0;
    expect(elapsedMs).toBeLessThan(1500);

    const { positions, normals, vertexCount } = model.solidMesh;
    expect(vertexCount).toBeGreaterThan(500);

    let accurateCount = 0;
    let normalDotSum = 0;
    for (let i = 0; i < vertexCount; i++) {
      const x = positions[i * 3];
      const y = positions[i * 3 + 1];
      const z = positions[i * 3 + 2];
      const r = Math.hypot(x, y, z);
      if (Math.abs(r - 2) < 0.025) {
        accurateCount++;
      }
      const nx = normals[i * 3];
      const ny = normals[i * 3 + 1];
      const nz = normals[i * 3 + 2];
      if (r > 1e-6) {
        normalDotSum += (nx * x + ny * y + nz * z) / r;
      }
    }

    expect(accurateCount / vertexCount).toBeGreaterThan(0.98);
    expect(normalDotSum / vertexCount).toBeGreaterThan(0.96);

    expect(model.projections.XY.contourSegments2D.length).toBeGreaterThan(0);
    expect(model.projections.XY.triangles2D.length).toBeGreaterThan(0);
  });

  it('builds solid meshes directly from IntegralSpec in cartesian, cylindrical and spherical', () => {
    const cylSpec: IntegralSpec = {
      dimension: 'triple',
      coordinateSystem: 'cylindrical',
      order: 'dz_dr_dtheta',
      integrand: '1',
      limits: {
        outerVar: 'theta',
        outerMin: '0',
        outerMax: '2*pi',
        middleVar: 'r',
        middleMin: '0',
        middleMax: '2',
        innerVar: 'z',
        innerMin: '0',
        innerMax: '4 - r^2',
      },
    };
    const cylSolid = buildSolidFromIntegralSpec(cylSpec, { steps: 14 });
    expect(cylSolid.isEmpty).toBe(false);
    expect(cylSolid.solidMesh.vertexCount).toBeGreaterThan(100);

    const sphSpec: IntegralSpec = {
      dimension: 'triple',
      coordinateSystem: 'spherical',
      order: 'drho_dphi_dtheta',
      integrand: '1',
      limits: {
        outerVar: 'theta',
        outerMin: '0',
        outerMax: '2*pi',
        middleVar: 'phi',
        middleMin: '0',
        middleMax: 'pi/4',
        innerVar: 'rho',
        innerMin: '0',
        innerMax: '2',
      },
    };
    const sphSolid = buildSolidFromIntegralSpec(sphSpec, { steps: 14 });
    expect(sphSolid.isEmpty).toBe(false);
    expect(sphSolid.projections.XY.areaEstimate).toBeGreaterThan(0);
  });

  it('builds smooth visible reference surface for pure "=" GeoGebra equations', () => {
    const surface = parseConstraint('z = 4 - x^2 - y^2', {
      defaultSide: '=',
      color: '#38BDF8',
    });
    const model = buildSolidFromConstraints([surface], {
      bounds: { minX: -2.5, maxX: 2.5, minY: -2.5, maxY: 2.5, minZ: 0, maxZ: 4.5 },
      resolution: 26,
    });

    expect(model.isEmpty).toBe(false);
    expect(model.referenceMeshes).toHaveLength(1);
    expect(model.referenceMeshes[0].vertexCount).toBeGreaterThan(100);
  });

  it('produces exact smooth intersection creaseEdges and XY projection for truncated paraboloid', () => {
    const roof = parseConstraint('z <= 4 - x^2 - y^2', { id: 'roof', color: '#38BDF8' });
    const floor = parseConstraint('z >= 0', { id: 'floor', color: '#34D399' });
    const model = buildSolidFromConstraints([roof, floor], {
      bounds: { minX: -2.4, maxX: 2.4, minY: -2.4, maxY: 2.4, minZ: 0, maxZ: 4.4 },
      resolution: 32,
    });

    expect(model.creaseEdges).toBeDefined();
    const creases = model.creaseEdges!;
    expect(creases.length).toBeGreaterThan(60);

    let validCreasePts = 0;
    const totalCreasePts = creases.length / 3;
    for (let i = 0; i < totalCreasePts; i++) {
      const x = creases[i * 3];
      const y = creases[i * 3 + 1];
      const z = creases[i * 3 + 2];
      if (Math.abs(z) < 0.01 && Math.abs(Math.hypot(x, y) - 2) < 0.025) {
        validCreasePts++;
      }
    }
    expect(validCreasePts / totalCreasePts).toBeGreaterThan(0.99);

    // XY projection area must be within ±3% of 4*pi and contour points on r=2
    const xy = model.projections.XY;
    expect(xy.areaEstimate).toBeGreaterThan(4 * Math.PI * 0.97);
    expect(xy.areaEstimate).toBeLessThan(4 * Math.PI * 1.03);

    const segs = xy.contourSegments2D;
    expect(segs.length).toBeGreaterThan(40);
    let validContourPts = 0;
    const totalContourPts = segs.length / 2;
    for (let i = 0; i < totalContourPts; i++) {
      const u = segs[i * 2];
      const v = segs[i * 2 + 1];
      if (Math.abs(Math.hypot(u, v) - 2) < 0.025) {
        validContourPts++;
      }
    }
    expect(validContourPts / totalContourPts).toBeGreaterThan(0.98);
  });

  it('generates 5 pedagogical volume steps for valid solids and 2 diagnostic steps when empty', () => {
    const roof = parseConstraint('z <= 4 - x^2 - y^2', { id: 'roof', color: '#38BDF8' });
    const floor = parseConstraint('z >= 0', { id: 'floor', color: '#34D399' });
    const model = buildSolidFromConstraints([roof, floor], {
      bounds: { minX: -2.4, maxX: 2.4, minY: -2.4, maxY: 2.4, minZ: 0, maxZ: 4.4 },
      resolution: 20,
    });

    const steps = generateSolidVolumeSteps({
      equations: [
        { pretty: 'z ≤ 4 − x² − y²', enabled: true },
        { pretty: 'z ≥ 0', enabled: true },
      ],
      firstOctant: false,
      solidModel: model,
      activeSource: 'equations',
      volumeHint: '≈ 8π',
    });

    expect(steps).toHaveLength(5);
    expect(steps[0].visualCue).toBeTruthy();
    expect(steps[0].actionId).toBe('toggle_refs');
    expect(steps[2].actionId).toBe('show_xy');
    expect(steps[3].actionId).toBe('enable_slice');
    expect(steps[4].formula).toContain('≈ 8π');

    const emptySteps = generateSolidVolumeSteps({
      equations: [{ pretty: 'z ≤ 0', enabled: true }],
      firstOctant: false,
      solidModel: { ...model, isEmpty: true, volumeEstimate: 0 },
      activeSource: 'equations',
    });
    expect(emptySteps).toHaveLength(2);
    expect(emptySteps[0].title).toContain('vacía');
  });

  it('preserves exact cone apex (no truncated tip) for cone + sphere of radius 1', () => {
    const sphere = parseConstraint('x^2 + y^2 + z^2 <= 1', { id: 'sph', color: '#38BDF8' });
    const cone = parseConstraint('z >= sqrt(x^2 + y^2)', { id: 'cone', color: '#34D399' });
    const bigBox = { minX: -2.4, maxX: 2.4, minY: -2.4, maxY: 2.4, minZ: 0, maxZ: 4.4 };

    const modelCart = buildSolidFromConstraints([sphere, cone], {
      bounds: bigBox,
      resolution: 32,
    });
    expect(modelCart.isEmpty).toBe(false);
    const metricsCart = computeSolidKeyMetrics(modelCart);
    expect(metricsCart.actualBounds.minZ).toBeLessThanOrEqual(0.01);
    expect(metricsCart.actualBounds.maxZ).toBeGreaterThan(0.96);
    expect(Math.abs(metricsCart.maxRadiusXY - Math.SQRT1_2)).toBeLessThan(0.05);

    const sph = parseConstraint('rho <= 1', { id: 's-rho', color: '#38BDF8' });
    const phiCone = parseConstraint('phi <= pi/4', { id: 's-phi', color: '#34D399' });
    const modelSph = buildSolidFromConstraints([sph, phiCone], {
      bounds: bigBox,
      resolution: 32,
    });
    expect(modelSph.isEmpty).toBe(false);
    const metricsSph = computeSolidKeyMetrics(modelSph);
    expect(metricsSph.actualBounds.minZ).toBeLessThanOrEqual(0.01);
    expect(metricsSph.actualBounds.maxZ).toBeGreaterThan(0.96);
  });

  it('computes accurate SolidKeyMetrics and 3D keyMarkers for truncated paraboloid', () => {
    const roof = parseConstraint('z <= 4 - x^2 - y^2', { id: 'roof', color: '#38BDF8' });
    const floor = parseConstraint('z >= 0', { id: 'floor', color: '#34D399' });
    const model = buildSolidFromConstraints([roof, floor], {
      bounds: { minX: -2.4, maxX: 2.4, minY: -2.4, maxY: 2.4, minZ: 0, maxZ: 4.4 },
      resolution: 28,
    });

    const m = computeSolidKeyMetrics(model);
    expect(m.isEmpty).toBe(false);
    expect(m.actualBounds.minZ).toBeCloseTo(0, 1);
    expect(m.actualBounds.maxZ).toBeGreaterThan(3.85);
    expect(m.maxRadiusXY).toBeCloseTo(2, 1);
    expect(m.surfaceArea).toBeGreaterThan(20);
    expect(m.keyMarkers.length).toBeGreaterThanOrEqual(2);
  });
});
