/**
 * Centralized brand configuration.
 * Update this single file (along with app.json and assets/images/)
 * when assigning the final application name and logo.
 */
export const BRAND = {
  name: 'CalcVol 3D',
  shortName: 'CalcVol',
  tagline: 'Estudio interactivo 3D de Cálculo Vectorial',
  organization: 'NebulaX Studio',
  slug: 'calcvol3d',
  scheme: 'calcvol3d',
  version: '1.1.0',
  githubRepo: {
    owner: 'DarkNebulaX28',
    name: 'CalcVol3D',
    url: 'https://github.com/DarkNebulaX28/CalcVol3D',
  },
  /**
   * Set to true once the final custom logo is placed at assets/images/icon.png
   */
  useCustomLogo: true,
} as const;
