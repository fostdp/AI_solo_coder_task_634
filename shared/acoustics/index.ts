export * from './environment.ts';
export * from './physics.ts';
export * from './ray-tracing.ts';
export * from './acoustic-field.ts';
export * from './post-processor.ts';

import type { OceanParams } from '../types.ts';
import { OceanEnvironment } from './environment.ts';
import { AcousticFieldCalculator, type TransmissionLossGrid } from './acoustic-field.ts';
import { PostProcessor, type ConvergenceZone, type ShadowZone } from './post-processor.ts';
import type { Ray } from './ray-tracing.ts';

export interface AcousticComputationResult {
  transmissionLoss: TransmissionLossGrid;
  rays: Ray[];
  convergenceZones: ConvergenceZone[];
  shadowZones: ShadowZone[];
  minTL: number;
  maxTL: number;
  avgTL: number;
  computationTime: number;
}

export function computeAcousticField(
  params: OceanParams,
  options?: {
    gridResolution?: number;
    numRays?: number;
    maxAngle?: number;
  }
): AcousticComputationResult {
  const startTime = performance.now();

  const environment = new OceanEnvironment(
    params.soundSpeedProfile,
    params.bathymetry,
    params.bottomType,
    params.frequency,
    params.surfaceLoss
  );

  const calculator = new AcousticFieldCalculator(environment, {
    gridResolution: options?.gridResolution || 100,
    depthResolution: 50,
    numRays: options?.numRays || 100,
    maxAngle: options?.maxAngle || Math.PI / 3,
  });

  const tlGrid = calculator.calculateTransmissionLoss(params.sourceDepth);
  const rays = calculator.getRays(params.sourceDepth);

  const postProcessor = new PostProcessor(environment);
  const convergenceZones = postProcessor.detectConvergenceZones(tlGrid);
  const shadowZones = postProcessor.detectShadowZones(rays, tlGrid);

  let minTL = Infinity;
  let maxTL = -Infinity;
  let sumTL = 0;
  let count = 0;

  for (const row of tlGrid.data) {
    for (const tl of row) {
      minTL = Math.min(minTL, tl);
      maxTL = Math.max(maxTL, tl);
      sumTL += tl;
      count++;
    }
  }

  const avgTL = count > 0 ? sumTL / count : 0;

  const endTime = performance.now();

  return {
    transmissionLoss: tlGrid,
    rays,
    convergenceZones,
    shadowZones,
    minTL,
    maxTL,
    avgTL,
    computationTime: endTime - startTime,
  };
}

export { OceanEnvironment };
export { AcousticFieldCalculator };
export { PostProcessor };
