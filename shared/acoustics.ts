import type { OceanParams, RayPath, ConvergenceZone, ShadowZone, AcousticResult, QuantitativeData } from './types';
import { SIMULATION_CONFIG } from './defaults';
import {
  OceanEnvironment,
  SoundSpeedProfile,
  Bathymetry,
  BottomModel,
  calculateReflectionCoefficient,
  calculateThorpAbsorption as thorpAbsorption,
  AcousticFieldCalculator,
  PostProcessor,
  calculateTLProfile,
  calculateTLStats,
} from './acoustics/index';
import type { Ray } from './acoustics/ray-tracing';

export {
  OceanEnvironment,
  SoundSpeedProfile,
  Bathymetry,
  BottomModel,
  AcousticFieldCalculator,
  PostProcessor,
};

export function calculateSoundSpeed(depth: number, profile: { depth: number; speed: number }[]): number {
  const ssp = new SoundSpeedProfile(profile, { adaptiveSampling: false });
  return ssp.getSoundSpeed(depth);
}

export function calculateSoundSpeedGradient(depth: number, profile: { depth: number; speed: number }[]): number {
  const ssp = new SoundSpeedProfile(profile, { adaptiveSampling: false });
  return ssp.getGradient(depth);
}

export function getBathymetryDepth(distance: number, bathymetry: { distance: number; depth: number }[]): number {
  const bathy = new Bathymetry(bathymetry);
  return bathy.getDepth(distance);
}

export function calculateThorpAbsorption(frequency: number, distance: number): number {
  const result = thorpAbsorption(frequency, distance);
  return result.lossdB;
}

export function calculateBottomReflectionLoss(
  params: OceanParams,
  angle: number,
  frequency: number
): number {
  const env = new OceanEnvironment(
    params.soundSpeedProfile,
    params.bathymetry,
    params.bottomType,
    frequency,
    params.surfaceLoss
  );

  const result = calculateReflectionCoefficient(env, angle, frequency);
  return result.lossdB;
}

export function calculateAdaptiveStepSize(
  depth: number,
  profile: { depth: number; speed: number }[]
): number {
  const gradient = Math.abs(calculateSoundSpeedGradient(depth, profile));
  const baseStep = SIMULATION_CONFIG.rayStepSize;
  const minStep = SIMULATION_CONFIG.minStepSize;
  const threshold = SIMULATION_CONFIG.gradientThreshold;

  if (gradient > threshold) {
    const stepReduction = Math.min(1, (gradient - threshold) / threshold);
    return Math.max(minStep, baseStep * (1 - stepReduction * 0.8));
  }

  return baseStep;
}

function convertRayToRayPath(ray: Ray): RayPath {
  return {
    points: ray.points.map(p => ({ x: p.x, y: p.y })),
    travelTime: ray.travelTime,
    intensity: ray.totalIntensity,
    angle: ray.initialAngle,
  };
}

export function traceRay(
  params: OceanParams,
  initialAngle: number,
  maxDistance: number,
  maxDepth: number
): RayPath {
  const env = new OceanEnvironment(
    params.soundSpeedProfile,
    params.bathymetry,
    params.bottomType,
    params.frequency,
    params.surfaceLoss
  );

  const calculator = new AcousticFieldCalculator(env, {
    gridResolution: SIMULATION_CONFIG.gridResolution,
    numRays: 1,
    maxAngle: Math.abs(initialAngle) + 0.1,
  });

  const rays = calculator.getRays(params.sourceDepth);
  if (rays.length === 0) {
    return { points: [{ x: 0, y: params.sourceDepth }], travelTime: 0, intensity: 0, angle: initialAngle };
  }

  return convertRayToRayPath(rays[0]);
}

export function calculateRayTheory(params: OceanParams): RayPath[] {
  const env = new OceanEnvironment(
    params.soundSpeedProfile,
    params.bathymetry,
    params.bottomType,
    params.frequency,
    params.surfaceLoss
  );

  const calculator = new AcousticFieldCalculator(env, {
    gridResolution: SIMULATION_CONFIG.gridResolution,
    depthResolution: SIMULATION_CONFIG.depthResolution,
    numRays: SIMULATION_CONFIG.numRays,
    maxAngle: Math.PI / 3,
  });

  const rays = calculator.getRays(params.sourceDepth);
  return rays.map(convertRayToRayPath);
}

export function calculateNormalMode(
  params: OceanParams,
  distance: number,
  depth: number
): number {
  const env = new OceanEnvironment(
    params.soundSpeedProfile,
    params.bathymetry,
    params.bottomType,
    params.frequency,
    params.surfaceLoss
  );

  const calculator = new AcousticFieldCalculator(env);
  return calculator.calculateNormalModePressure(params.sourceDepth, depth, distance);
}

export function calculateTransmissionLoss(
  params: OceanParams,
  rays: RayPath[]
): number[][] {
  const env = new OceanEnvironment(
    params.soundSpeedProfile,
    params.bathymetry,
    params.bottomType,
    params.frequency,
    params.surfaceLoss
  );

  const calculator = new AcousticFieldCalculator(env, {
    gridResolution: SIMULATION_CONFIG.gridResolution,
    depthResolution: SIMULATION_CONFIG.depthResolution,
    numRays: SIMULATION_CONFIG.numRays,
    maxAngle: Math.PI / 3,
  });

  const tlGrid = calculator.calculateTransmissionLoss(params.sourceDepth);
  return tlGrid.data;
}

export function findConvergenceZones(
  params: OceanParams,
  rays: RayPath[]
): ConvergenceZone[] {
  const env = new OceanEnvironment(
    params.soundSpeedProfile,
    params.bathymetry,
    params.bottomType,
    params.frequency,
    params.surfaceLoss
  );

  const calculator = new AcousticFieldCalculator(env, {
    gridResolution: SIMULATION_CONFIG.gridResolution,
    depthResolution: SIMULATION_CONFIG.depthResolution,
  });

  const tlGrid = calculator.calculateTransmissionLoss(params.sourceDepth);
  const postProcessor = new PostProcessor(env);
  const zones = postProcessor.detectConvergenceZones(tlGrid);

  return zones.map(z => ({
    startDistance: z.startDistance,
    endDistance: z.endDistance,
    depth: (z.depthRange.min + z.depthRange.max) / 2,
  }));
}

export function findShadowZones(
  params: OceanParams,
  rays: RayPath[],
  transmissionLoss: number[][]
): ShadowZone[] {
  const env = new OceanEnvironment(
    params.soundSpeedProfile,
    params.bathymetry,
    params.bottomType,
    params.frequency,
    params.surfaceLoss
  );

  const postProcessor = new PostProcessor(env);
  
  const boundaries = postProcessor.findShadowBoundaries({
    data: transmissionLoss,
    depthSteps: SIMULATION_CONFIG.depthResolution,
    distanceSteps: SIMULATION_CONFIG.gridResolution,
    maxDepth: SIMULATION_CONFIG.maxDepth,
    maxDistance: SIMULATION_CONFIG.maxDistance,
  });

  return [...boundaries.refraction, ...boundaries.bottom];
}

export function calculateQuantitativeData(
  params: OceanParams,
  transmissionLoss: number[][],
  shadowZones: ShadowZone[]
): QuantitativeData {
  const tlGrid = {
    data: transmissionLoss,
    depthSteps: SIMULATION_CONFIG.depthResolution,
    distanceSteps: SIMULATION_CONFIG.gridResolution,
    maxDepth: SIMULATION_CONFIG.maxDepth,
    maxDistance: SIMULATION_CONFIG.maxDistance,
  };

  const sourceDepthIdx = Math.floor((params.sourceDepth / SIMULATION_CONFIG.maxDepth) * SIMULATION_CONFIG.depthResolution);
  const tlAtSourceDepth: { distance: number; value: number }[] = [];

  for (let r = 0; r <= SIMULATION_CONFIG.gridResolution; r++) {
    const distance = (r / SIMULATION_CONFIG.gridResolution) * SIMULATION_CONFIG.maxDistance;
    tlAtSourceDepth.push({
      distance,
      value: transmissionLoss[Math.min(sourceDepthIdx, SIMULATION_CONFIG.depthResolution)][r],
    });
  }

  const selectedDepths = [100, 500, 1000, 2000, 3000];
  const tlAtSelectedDepths: { depth: number; values: { distance: number; value: number }[] }[] = [];

  for (const depth of selectedDepths) {
    const depthIdx = Math.floor((depth / SIMULATION_CONFIG.maxDepth) * SIMULATION_CONFIG.depthResolution);
    const values: { distance: number; value: number }[] = [];

    for (let r = 0; r <= SIMULATION_CONFIG.gridResolution; r++) {
      const distance = (r / SIMULATION_CONFIG.gridResolution) * SIMULATION_CONFIG.maxDistance;
      values.push({
        distance,
        value: transmissionLoss[Math.min(depthIdx, SIMULATION_CONFIG.depthResolution)][r],
      });
    }

    tlAtSelectedDepths.push({ depth, values });
  }

  const stats = calculateTLStats(tlGrid);

  const shadowZoneBoundaries = shadowZones.map(zone => ({
    startDistance: zone.startDistance,
    endDistance: zone.endDistance,
    depth: (zone.topDepth + zone.bottomDepth) / 2,
  }));

  return {
    tlAtSourceDepth,
    tlAtSelectedDepths,
    maxTL: stats.maxTL,
    minTL: stats.minTL,
    avgTL: stats.avgTL,
    shadowZoneBoundaries,
  };
}

export function calculateArrivalTimes(rays: RayPath[]): number[] {
  return rays
    .filter(r => r.points.length > 2)
    .map(r => r.travelTime)
    .sort((a, b) => a - b);
}

export function calculateAcoustics(params: OceanParams): AcousticResult {
  const env = new OceanEnvironment(
    params.soundSpeedProfile,
    params.bathymetry,
    params.bottomType,
    params.frequency,
    params.surfaceLoss
  );

  const calculator = new AcousticFieldCalculator(env, {
    gridResolution: SIMULATION_CONFIG.gridResolution,
    depthResolution: SIMULATION_CONFIG.depthResolution,
    numRays: SIMULATION_CONFIG.numRays,
    maxAngle: Math.PI / 3,
  });

  const tlGrid = calculator.calculateTransmissionLoss(params.sourceDepth);
  const rays = calculator.getRays(params.sourceDepth);
  const rayPaths = rays.map(convertRayToRayPath);

  const postProcessor = new PostProcessor(env);
  const convergenceZonesRaw = postProcessor.detectConvergenceZones(tlGrid);
  const shadowZones = postProcessor.detectShadowZones(rays, tlGrid);

  const convergenceZones = convergenceZonesRaw.map(z => ({
    startDistance: z.startDistance,
    endDistance: z.endDistance,
    depth: (z.depthRange.min + z.depthRange.max) / 2,
  }));

  const arrivalTimes = calculateArrivalTimes(rayPaths);
  const quantitativeData = calculateQuantitativeData(params, tlGrid.data, shadowZones);

  return {
    params,
    transmissionLoss: tlGrid.data,
    arrivalTimes,
    convergenceZones,
    shadowZones,
    rayPaths,
    maxDistance: SIMULATION_CONFIG.maxDistance,
    maxDepth: SIMULATION_CONFIG.maxDepth,
    quantitativeData,
  };
}
