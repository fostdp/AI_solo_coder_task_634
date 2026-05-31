import type { OceanEnvironment } from './environment';

export interface ReflectionResult {
  reflectionCoefficient: number;
  transmissionCoefficient: number;
  phaseShift: number;
  lossdB: number;
}

export interface RefractionResult {
  refractedAngle: number;
  isTotalReflection: boolean;
  criticalAngle: number;
}

export interface AbsorptionResult {
  alpha: number;
  lossdB: number;
}

export function calculateReflectionCoefficient(
  env: OceanEnvironment,
  incidenceAngle: number,
  frequency: number
): ReflectionResult {
  const bottomParams = env.bottomModel.getParams();
  const cWater = env.getSoundSpeed(0);
  const cBottom = bottomParams.soundSpeed;
  const rhoWater = 1025;
  const rhoBottom = bottomParams.density;

  const sinTheta = Math.sin(incidenceAngle);
  const cosTheta = Math.cos(incidenceAngle);

  const criticalAngle = Math.asin(Math.min(1, cWater / cBottom));
  const sinTheta2 = (cWater / cBottom) * sinTheta;

  let reflectionCoefficient: number;
  let transmissionCoefficient: number;
  let phaseShift = 0;

  if (Math.abs(sinTheta) >= cWater / cBottom) {
    reflectionCoefficient = 1.0;
    transmissionCoefficient = 0;
    phaseShift = Math.atan2(
      Math.sqrt(sinTheta * sinTheta - (cWater / cBottom) ** 2),
      cosTheta
    );
  } else {
    const cosTheta2 = Math.sqrt(1 - sinTheta2 * sinTheta2);
    const impedanceRatio = (rhoBottom * cBottom) / (rhoWater * cWater);

    const numerator = impedanceRatio * cosTheta - cosTheta2;
    const denominator = impedanceRatio * cosTheta + cosTheta2;
    reflectionCoefficient = Math.abs(numerator / denominator);
    transmissionCoefficient = Math.sqrt(1 - reflectionCoefficient * reflectionCoefficient);
  }

  const frequencyEffect = 0.05 * (frequency / 1000) * bottomParams.attenuation;
  const angleEffect = 3 * Math.exp(-Math.abs(cosTheta) * 4);
  const baseLoss = -20 * Math.log10(reflectionCoefficient + 0.0001);
  const totalLoss = Math.max(0, baseLoss + frequencyEffect + angleEffect);

  return {
    reflectionCoefficient,
    transmissionCoefficient,
    phaseShift,
    lossdB: totalLoss,
  };
}

export function calculateRefraction(
  c1: number,
  c2: number,
  incidenceAngle: number
): RefractionResult {
  const criticalAngle = c2 > c1 ? Math.asin(c1 / c2) : Math.PI / 2;
  const sinRefracted = (c2 / c1) * Math.sin(incidenceAngle);

  if (Math.abs(sinRefracted) >= 1) {
    return {
      refractedAngle: Math.sign(incidenceAngle) * Math.PI / 2,
      isTotalReflection: true,
      criticalAngle,
    };
  }

  return {
    refractedAngle: Math.asin(sinRefracted),
    isTotalReflection: false,
    criticalAngle,
  };
}

export function calculateCurvature(
  soundSpeed: number,
  gradient: number,
  angle: number
): number {
  return gradient * Math.sin(angle) / soundSpeed;
}

export function calculateThorpAbsorption(
  frequency: number,
  distance: number,
  temperature: number = 4,
  salinity: number = 35,
  depth: number = 1000
): AbsorptionResult {
  const f = frequency / 1000;
  const f2 = f * f;

  const boricAcid = (0.106 * Math.exp(-(temperature - 18) / 25)) / 
    (1 + Math.exp(-(temperature - 18) / 25)) *
    (f2 * Math.exp(-depth / 1500)) / (f2 + 0.00015);

  const magnesiumSulfate = (0.52 * (1 + temperature / 43)) *
    (salinity / 35) *
    (f2 * Math.exp(-depth / 4000)) / (f2 + 40);

  const pureWater = 0.00049 * f2 * Math.exp(-temperature / 17);

  const alpha = boricAcid + magnesiumSulfate + pureWater;
  const lossdB = alpha * distance / 1000;

  return { alpha, lossdB };
}

export function calculateGeometricSpreading(
  distance: number,
  spreadingType: 'spherical' | 'cylindrical' | 'transition' = 'transition',
  transitionRange: number = 1000
): number {
  if (distance <= 0) return 0;

  switch (spreadingType) {
    case 'spherical':
      return 20 * Math.log10(distance);
    case 'cylindrical':
      return 10 * Math.log10(distance);
    case 'transition':
      if (distance <= transitionRange) {
        return 20 * Math.log10(distance);
      } else {
        const transitionLoss = 20 * Math.log10(transitionRange);
        const beyondLoss = 10 * Math.log10(distance / transitionRange);
        return transitionLoss + beyondLoss;
      }
  }
}

export function calculateSurfaceReflection(
  incidenceAngle: number,
  windSpeed: number = 5,
  frequency: number
): ReflectionResult {
  const roughness = 0.01 * windSpeed * windSpeed * frequency / 1500;
  const coherentComponent = Math.exp(-2 * Math.pow(Math.PI * roughness * Math.cos(incidenceAngle), 2));
  const reflectionCoefficient = Math.max(0.1, coherentComponent);
  
  const baseLoss = -20 * Math.log10(reflectionCoefficient);
  const windEffect = 0.5 * windSpeed;
  
  return {
    reflectionCoefficient,
    transmissionCoefficient: Math.sqrt(1 - reflectionCoefficient * reflectionCoefficient),
    phaseShift: Math.PI,
    lossdB: Math.max(0, baseLoss + windEffect),
  };
}

export function applyBoundaryLoss(
  intensity: number,
  lossdB: number
): number {
  return intensity * Math.pow(10, -lossdB / 20);
}

export function calculateRayPathLength(points: { x: number; y: number }[]): number {
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    length += Math.sqrt(dx * dx + dy * dy);
  }
  return length;
}

export function calculateTravelTime(
  points: { x: number; y: number }[],
  soundSpeedProfile: (depth: number) => number
): number {
  let time = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    const segmentLength = Math.sqrt(dx * dx + dy * dy);
    const avgDepth = (points[i].y + points[i - 1].y) / 2;
    const avgSpeed = soundSpeedProfile(avgDepth);
    time += segmentLength / avgSpeed;
  }
  return time;
}
