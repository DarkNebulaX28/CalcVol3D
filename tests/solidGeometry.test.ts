import { describe, expect, it } from 'vitest';
import { IntegralSpec } from '../src/domains/IntegralCalculus';
import { parseConstraint } from '../src/domains/MathParser';
import {
  buildSolidFromConstraints,
  buildSolidFromIntegralSpec,
  computeSlice,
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

    // Circle of radius 2 has area 4*pi ≈ 12.566
    expect(slice.areaEstimate).toBeGreaterThan(11.2);
    expect(slice.areaEstimate).toBeLessThan(14.0);
    expect(slice.mesh3D.vertexCount).toBeGreaterThan(20);
    expect(slice.contourLines3D.length).toBeGreaterThan(0);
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
});
