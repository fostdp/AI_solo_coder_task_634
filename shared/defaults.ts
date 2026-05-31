import type { OceanParams, BottomType, BottomAcousticParams } from './types';

export const BOTTOM_ACOUSTIC_PARAMS: Record<BottomType, BottomAcousticParams> = {
  rock: {
    type: 'rock',
    density: 2600,
    soundSpeed: 3500,
    attenuation: 0.1,
    reflectivity: 0.9,
  },
  gravel: {
    type: 'gravel',
    density: 2200,
    soundSpeed: 2200,
    attenuation: 0.2,
    reflectivity: 0.7,
  },
  sand: {
    type: 'sand',
    density: 2000,
    soundSpeed: 1900,
    attenuation: 0.3,
    reflectivity: 0.5,
  },
  mud: {
    type: 'mud',
    density: 1600,
    soundSpeed: 1550,
    attenuation: 0.6,
    reflectivity: 0.25,
  },
  silt: {
    type: 'silt',
    density: 1500,
    soundSpeed: 1500,
    attenuation: 0.8,
    reflectivity: 0.1,
  },
};

export const DEFAULT_OCEAN_PARAMS: OceanParams = {
  frequency: 1000,
  sourceDepth: 100,
  soundSpeedProfile: [
    { depth: 0, speed: 1530 },
    { depth: 200, speed: 1500 },
    { depth: 500, speed: 1480 },
    { depth: 1000, speed: 1490 },
    { depth: 2000, speed: 1520 },
    { depth: 4000, speed: 1550 },
  ],
  bathymetry: generateBathymetry(10000, 4000),
  bottomType: 'mud',
  bottomAcousticParams: BOTTOM_ACOUSTIC_PARAMS.mud,
  bottomLoss: 5,
  surfaceLoss: 2,
};

export const SIMULATION_CONFIG = {
  maxDistance: 10000,
  maxDepth: 4000,
  numRays: 100,
  rayStepSize: 5,
  maxBounces: 5,
  gridResolution: 100,
  depthResolution: 50,
  minStepSize: 1,
  gradientThreshold: 0.1,
};

function generateBathymetry(maxDistance: number, maxDepth: number) {
  const points = [];
  const numPoints = 20;
  for (let i = 0; i <= numPoints; i++) {
    const distance = (i / numPoints) * maxDistance;
    const depth = maxDepth * (0.6 + 0.4 * Math.sin(distance / 2000)) + 100 * Math.sin(distance / 500);
    points.push({
      distance,
      depth: Math.max(500, Math.min(maxDepth, depth)),
    });
  }
  return points;
}

export function getDefaultBathymetry(maxDist: number, maxDep: number) {
  return generateBathymetry(maxDist, maxDep);
}
