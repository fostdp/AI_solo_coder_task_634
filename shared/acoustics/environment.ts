import type { SoundSpeedPoint, BathymetryPoint, BottomType, BottomAcousticParams } from '../types';
import { BOTTOM_ACOUSTIC_PARAMS } from '../defaults';

export interface SoundSpeedProfileOptions {
  adaptiveSampling?: boolean;
  minPointSpacing?: number;
  maxPointSpacing?: number;
  gradientThreshold?: number;
}

export class SoundSpeedProfile {
  private points: SoundSpeedPoint[];
  private options: Required<SoundSpeedProfileOptions>;
  private adaptivePoints: SoundSpeedPoint[];

  constructor(points: SoundSpeedPoint[], options: SoundSpeedProfileOptions = {}) {
    this.points = [...points].sort((a, b) => a.depth - b.depth);
    this.options = {
      adaptiveSampling: true,
      minPointSpacing: 5,
      maxPointSpacing: 100,
      gradientThreshold: 0.05,
      ...options,
    };
    this.adaptivePoints = this.generateAdaptiveProfile();
  }

  getSoundSpeed(depth: number): number {
    if (depth <= this.points[0].depth) return this.points[0].speed;
    if (depth >= this.points[this.points.length - 1].depth) {
      return this.points[this.points.length - 1].speed;
    }

    for (let i = 0; i < this.points.length - 1; i++) {
      if (depth >= this.points[i].depth && depth <= this.points[i + 1].depth) {
        const t = (depth - this.points[i].depth) / (this.points[i + 1].depth - this.points[i].depth);
        return this.points[i].speed + t * (this.points[i + 1].speed - this.points[i].speed);
      }
    }
    return this.points[this.points.length - 1].speed;
  }

  getGradient(depth: number, deltaDepth: number = 1): number {
    const c1 = this.getSoundSpeed(depth - deltaDepth);
    const c2 = this.getSoundSpeed(depth + deltaDepth);
    return (c2 - c1) / (2 * deltaDepth);
  }

  getSecondDerivative(depth: number, deltaDepth: number = 5): number {
    const c1 = this.getSoundSpeed(depth - deltaDepth);
    const c2 = this.getSoundSpeed(depth);
    const c3 = this.getSoundSpeed(depth + deltaDepth);
    return (c3 - 2 * c2 + c1) / (deltaDepth * deltaDepth);
  }

  private generateAdaptiveProfile(): SoundSpeedPoint[] {
    if (!this.options.adaptiveSampling) {
      return [...this.points];
    }

    const adaptive: SoundSpeedPoint[] = [];
    const minDepth = this.points[0].depth;
    const maxDepth = this.points[this.points.length - 1].depth;

    let depth = minDepth;
    adaptive.push({ depth, speed: this.getSoundSpeed(depth) });

    while (depth < maxDepth) {
      const gradient = Math.abs(this.getGradient(depth));
      const secondDeriv = Math.abs(this.getSecondDerivative(depth));

      let spacing = this.options.maxPointSpacing;

      if (gradient > this.options.gradientThreshold) {
        const reductionFactor = Math.min(1, (gradient - this.options.gradientThreshold) * 5);
        spacing = this.options.maxPointSpacing * (1 - reductionFactor * 0.8);
      }

      if (secondDeriv > 0.001) {
        spacing *= 0.5;
      }

      spacing = Math.max(this.options.minPointSpacing, spacing);
      depth = Math.min(maxDepth, depth + spacing);
      adaptive.push({ depth, speed: this.getSoundSpeed(depth) });
    }

    return adaptive;
  }

  getAdaptivePoints(): SoundSpeedPoint[] {
    return [...this.adaptivePoints];
  }

  getOriginalPoints(): SoundSpeedPoint[] {
    return [...this.points];
  }

  getMinDepth(): number {
    return this.points[0].depth;
  }

  getMaxDepth(): number {
    return this.points[this.points.length - 1].depth;
  }

  getSOFARDepth(): number | null {
    let minSpeed = Infinity;
    let SOFARDepth: number | null = null;

    for (let depth = this.getMinDepth(); depth <= this.getMaxDepth(); depth += 10) {
      const speed = this.getSoundSpeed(depth);
      if (speed < minSpeed) {
        minSpeed = speed;
        SOFARDepth = depth;
      }
    }

    return SOFARDepth;
  }

  getCriticalAngle(bottomSoundSpeed: number): number {
    const surfaceSpeed = this.getSoundSpeed(0);
    if (bottomSoundSpeed <= surfaceSpeed) {
      return Math.PI / 2;
    }
    return Math.asin(surfaceSpeed / bottomSoundSpeed);
  }
}

export interface BathymetryOptions {
  smooth?: boolean;
  smoothingIterations?: number;
}

export class Bathymetry {
  private points: BathymetryPoint[];
  private options: Required<BathymetryOptions>;

  constructor(points: BathymetryPoint[], options: BathymetryOptions = {}) {
    this.points = [...points].sort((a, b) => a.distance - b.distance);
    this.options = {
      smooth: false,
      smoothingIterations: 2,
      ...options,
    };

    if (this.options.smooth) {
      this.points = this.smoothBathymetry();
    }
  }

  getDepth(distance: number): number {
    if (distance <= this.points[0].distance) return this.points[0].depth;
    if (distance >= this.points[this.points.length - 1].distance) {
      return this.points[this.points.length - 1].depth;
    }

    for (let i = 0; i < this.points.length - 1; i++) {
      if (distance >= this.points[i].distance && distance <= this.points[i + 1].distance) {
        const t = (distance - this.points[i].distance) / (this.points[i + 1].distance - this.points[i].distance);
        return this.points[i].depth + t * (this.points[i + 1].depth - this.points[i].depth);
      }
    }
    return this.points[this.points.length - 1].depth;
  }

  getSlope(distance: number, deltaDist: number = 10): number {
    const d1 = this.getDepth(distance - deltaDist);
    const d2 = this.getDepth(distance + deltaDist);
    return (d2 - d1) / (2 * deltaDist);
  }

  private smoothBathymetry(): BathymetryPoint[] {
    let smoothed = [...this.points];
    
    for (let iter = 0; iter < this.options.smoothingIterations; iter++) {
      const next = [...smoothed];
      for (let i = 1; i < smoothed.length - 1; i++) {
        next[i].depth = (smoothed[i - 1].depth + 2 * smoothed[i].depth + smoothed[i + 1].depth) / 4;
      }
      smoothed = next;
    }
    
    return smoothed;
  }

  getMinDistance(): number {
    return this.points[0].distance;
  }

  getMaxDistance(): number {
    return this.points[this.points.length - 1].distance;
  }

  getMinDepth(): number {
    return Math.min(...this.points.map(p => p.depth));
  }

  getMaxDepth(): number {
    return Math.max(...this.points.map(p => p.depth));
  }

  getPoints(): BathymetryPoint[] {
    return [...this.points];
  }
}

export class BottomModel {
  private type: BottomType;
  private params: BottomAcousticParams;

  constructor(type: BottomType, customParams?: Partial<BottomAcousticParams>) {
    this.type = type;
    this.params = {
      ...BOTTOM_ACOUSTIC_PARAMS[type],
      ...customParams,
    };
  }

  getType(): BottomType {
    return this.type;
  }

  getParams(): BottomAcousticParams {
    return { ...this.params };
  }

  getDensity(): number {
    return this.params.density;
  }

  getSoundSpeed(): number {
    return this.params.soundSpeed;
  }

  getAttenuation(): number {
    return this.params.attenuation;
  }

  getReflectivity(): number {
    return this.params.reflectivity;
  }

  getImpedance(): number {
    return this.params.density * this.params.soundSpeed;
  }

  updateParams(params: Partial<BottomAcousticParams>): void {
    this.params = { ...this.params, ...params };
  }
}

export class OceanEnvironment {
  public soundSpeedProfile: SoundSpeedProfile;
  public bathymetry: Bathymetry;
  public bottomModel: BottomModel;
  public surfaceLoss: number;
  public frequency: number;

  constructor(
    sspPoints: SoundSpeedPoint[],
    bathymetryPoints: BathymetryPoint[],
    bottomType: BottomType,
    frequency: number,
    surfaceLoss: number = 2,
    sspOptions?: SoundSpeedProfileOptions,
    bathyOptions?: BathymetryOptions
  ) {
    this.soundSpeedProfile = new SoundSpeedProfile(sspPoints, sspOptions);
    this.bathymetry = new Bathymetry(bathymetryPoints, bathyOptions);
    this.bottomModel = new BottomModel(bottomType);
    this.frequency = frequency;
    this.surfaceLoss = surfaceLoss;
  }

  getWaterDepth(distance: number): number {
    return this.bathymetry.getDepth(distance);
  }

  getSoundSpeed(depth: number): number {
    return this.soundSpeedProfile.getSoundSpeed(depth);
  }

  getSoundSpeedGradient(depth: number): number {
    return this.soundSpeedProfile.getGradient(depth);
  }

  getBottomImpedance(): number {
    return this.bottomModel.getImpedance();
  }

  getWaterImpedance(depth: number = 0): number {
    return 1025 * this.getSoundSpeed(depth);
  }

  getImpedanceRatio(depth: number = 0): number {
    return this.getBottomImpedance() / this.getWaterImpedance(depth);
  }
}
