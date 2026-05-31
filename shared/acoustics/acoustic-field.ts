import type { OceanEnvironment } from './environment';
import { RayTracer, RayBundle, type Ray } from './ray-tracing';
import { calculateGeometricSpreading } from './physics';

export interface TransmissionLossGrid {
  data: number[][];
  depthSteps: number;
  distanceSteps: number;
  maxDepth: number;
  maxDistance: number;
}

export interface NormalModeResult {
  modeNumber: number;
  eigenvalue: number;
  eigenfunction: number[];
  phaseSpeed: number;
  groupSpeed: number;
}

export interface AcousticFieldOptions {
  gridResolution?: number;
  depthResolution?: number;
  numRays?: number;
  maxAngle?: number;
  includeNormalMode?: boolean;
  numModes?: number;
}

const DEFAULT_OPTIONS: Required<AcousticFieldOptions> = {
  gridResolution: 100,
  depthResolution: 50,
  numRays: 100,
  maxAngle: Math.PI / 3,
  includeNormalMode: true,
  numModes: 15,
};

export class AcousticFieldCalculator {
  private env: OceanEnvironment;
  private options: Required<AcousticFieldOptions>;
  private rayTracer: RayTracer;

  constructor(env: OceanEnvironment, options: AcousticFieldOptions = {}) {
    this.env = env;
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.rayTracer = new RayTracer(env, {
      maxDistance: this.options.gridResolution > 0 ? 
        (env.bathymetry.getMaxDistance() || 10000) : 10000,
    });
  }

  calculateTransmissionLoss(sourceDepth: number): TransmissionLossGrid {
    const rays = this.rayTracer.traceMultipleRays(
      sourceDepth,
      this.options.numRays,
      this.options.maxAngle
    );
    const rayBundle = new RayBundle(rays, this.env);

    const gridRes = this.options.gridResolution;
    const depthRes = this.options.depthResolution;
    const maxDist = this.env.bathymetry.getMaxDistance();
    const maxDepth = this.env.bathymetry.getMaxDepth();

    const tlData: number[][] = [];

    for (let d = 0; d <= depthRes; d++) {
      const depthRow: number[] = [];
      const depth = (d / depthRes) * maxDepth;

      for (let r = 0; r <= gridRes; r++) {
        const distance = (r / gridRes) * maxDist;
        let pressure = rayBundle.getIntensityAt(distance, depth, 150);

        if (this.options.includeNormalMode && pressure < 0.01) {
          const modePressure = this.calculateNormalModePressure(sourceDepth, depth, distance);
          pressure += 0.4 * Math.abs(modePressure);
        }

        const spreading = calculateGeometricSpreading(distance, 'transition');
        const totalPressure = pressure / (spreading > 0 ? Math.pow(10, spreading / 20) : 1);
        const tlDb = totalPressure > 0 ? -20 * Math.log10(totalPressure + 0.0001) : 120;
        depthRow.push(Math.min(120, Math.max(0, tlDb)));
      }
      tlData.push(depthRow);
    }

    return {
      data: tlData,
      depthSteps: depthRes,
      distanceSteps: gridRes,
      maxDepth,
      maxDistance: maxDist,
    };
  }

  calculateNormalModePressure(
    sourceDepth: number,
    receiverDepth: number,
    distance: number
  ): number {
    if (distance <= 0) return 0;

    const omega = 2 * Math.PI * this.env.frequency;
    const c0 = this.env.getSoundSpeed(sourceDepth);
    const k0 = omega / c0;
    const waterDepth = this.env.bathymetry.getDepth(distance);

    let pressure = 0;

    for (let m = 1; m <= this.options.numModes; m++) {
      const km = k0 * Math.sqrt(1 - Math.pow(m * Math.PI / (k0 * waterDepth), 2));
      if (isNaN(km) || km <= 0) continue;

      const phiM = Math.sin((m * Math.PI * receiverDepth) / waterDepth);
      const phiS = Math.sin((m * Math.PI * sourceDepth) / waterDepth);
      const amp = phiM * phiS;
      const phase = km * distance;
      const attenuation = Math.exp(-0.0005 * distance * m / this.options.numModes);

      pressure += amp * Math.cos(phase) * attenuation / Math.sqrt(distance + 1);
    }

    return pressure;
  }

  calculateNormalModes(maxDepth: number): NormalModeResult[] {
    const modes: NormalModeResult[] = [];
    const omega = 2 * Math.PI * this.env.frequency;
    const c0 = this.env.getSoundSpeed(0);
    const k0 = omega / c0;

    for (let m = 1; m <= this.options.numModes; m++) {
      const eigenvalue = k0 * Math.sqrt(1 - Math.pow(m * Math.PI / (k0 * maxDepth), 2));
      if (isNaN(eigenvalue) || eigenvalue <= 0) continue;

      const eigenfunction: number[] = [];
      for (let d = 0; d <= 100; d++) {
        const depth = (d / 100) * maxDepth;
        eigenfunction.push(Math.sin((m * Math.PI * depth) / maxDepth));
      }

      const phaseSpeed = omega / eigenvalue;
      const groupSpeed = phaseSpeed * Math.sqrt(1 - Math.pow(m * Math.PI / (k0 * maxDepth), 2));

      modes.push({
        modeNumber: m,
        eigenvalue,
        eigenfunction,
        phaseSpeed,
        groupSpeed,
      });
    }

    return modes;
  }

  getRays(sourceDepth: number): Ray[] {
    return this.rayTracer.traceMultipleRays(
      sourceDepth,
      this.options.numRays,
      this.options.maxAngle
    );
  }

  getRayBundle(sourceDepth: number): RayBundle {
    const rays = this.getRays(sourceDepth);
    return new RayBundle(rays, this.env);
  }

  getEnvironment(): OceanEnvironment {
    return this.env;
  }
}

export function calculateTLProfile(
  tlGrid: TransmissionLossGrid,
  depth: number
): { distance: number; value: number }[] {
  const depthIdx = Math.round((depth / tlGrid.maxDepth) * tlGrid.depthSteps);
  const clampedIdx = Math.max(0, Math.min(tlGrid.depthSteps, depthIdx));
  const row = tlGrid.data[clampedIdx];

  return row.map((value, i) => ({
    distance: (i / tlGrid.distanceSteps) * tlGrid.maxDistance,
    value,
  }));
}

export function calculateTLAtDepth(
  tlGrid: TransmissionLossGrid,
  distance: number,
  depth: number
): number {
  const depthIdx = Math.round((depth / tlGrid.maxDepth) * tlGrid.depthSteps);
  const distIdx = Math.round((distance / tlGrid.maxDistance) * tlGrid.distanceSteps);
  
  const clampedDepthIdx = Math.max(0, Math.min(tlGrid.depthSteps, depthIdx));
  const clampedDistIdx = Math.max(0, Math.min(tlGrid.distanceSteps, distIdx));

  return tlGrid.data[clampedDepthIdx][clampedDistIdx];
}

export function calculateTLStats(tlGrid: TransmissionLossGrid): {
  minTL: number;
  maxTL: number;
  avgTL: number;
} {
  let minTL = Infinity;
  let maxTL = -Infinity;
  let sumTL = 0;
  let count = 0;

  for (const row of tlGrid.data) {
    for (const value of row) {
      minTL = Math.min(minTL, value);
      maxTL = Math.max(maxTL, value);
      sumTL += value;
      count++;
    }
  }

  return {
    minTL,
    maxTL,
    avgTL: count > 0 ? sumTL / count : 0,
  };
}
