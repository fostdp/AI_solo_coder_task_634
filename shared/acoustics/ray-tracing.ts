import type { OceanEnvironment } from './environment';
import {
  calculateReflectionCoefficient,
  calculateSurfaceReflection,
  calculateCurvature,
  calculateThorpAbsorption,
  applyBoundaryLoss,
  calculateTravelTime,
} from './physics';

export interface RayPoint {
  x: number;
  y: number;
  angle: number;
  intensity: number;
  phase: number;
}

export interface Ray {
  id: number;
  initialAngle: number;
  points: RayPoint[];
  travelTime: number;
  totalIntensity: number;
  bounces: number;
  status: 'active' | 'terminated' | 'escaped';
}

export interface RayTracingOptions {
  maxDistance?: number;
  maxBounces?: number;
  baseStepSize?: number;
  minStepSize?: number;
  intensityThreshold?: number;
  adaptiveStep?: boolean;
  gradientThreshold?: number;
}

const DEFAULT_OPTIONS: Required<RayTracingOptions> = {
  maxDistance: 10000,
  maxBounces: 5,
  baseStepSize: 10,
  minStepSize: 1,
  intensityThreshold: 0.001,
  adaptiveStep: true,
  gradientThreshold: 0.1,
};

export class RayTracer {
  private env: OceanEnvironment;
  private options: Required<RayTracingOptions>;

  constructor(env: OceanEnvironment, options: RayTracingOptions = {}) {
    this.env = env;
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  traceSingleRay(initialAngle: number, sourceDepth: number): Ray {
    const ray: Ray = {
      id: Math.random(),
      initialAngle,
      points: [],
      travelTime: 0,
      totalIntensity: 1.0,
      bounces: 0,
      status: 'active',
    };

    let x = 0;
    let y = sourceDepth;
    let angle = initialAngle;
    let intensity = 1.0;
    let phase = 0;

    ray.points.push({ x: 0, y: sourceDepth, angle, intensity, phase });

    while (x < this.options.maxDistance && 
           ray.bounces < this.options.maxBounces && 
           intensity > this.options.intensityThreshold) {
      const stepSize = this.calculateAdaptiveStepSize(y);
      const c = this.env.getSoundSpeed(y);
      const gradient = this.env.getSoundSpeedGradient(y);
      const curvature = calculateCurvature(c, gradient, angle);

      const dx = stepSize * Math.cos(angle);
      const dy = stepSize * Math.sin(angle);
      const newX = x + dx;
      const newY = y + dy;

      if (newY <= 0) {
        const result = this.handleSurfaceReflection(x, y, dx, dy, angle, intensity, phase, ray);
        if (!result) break;
        ({ x, y, angle, intensity, phase } = result);
        continue;
      }

      const bottomDepth = this.env.getWaterDepth(newX);
      if (newY >= bottomDepth) {
        const result = this.handleBottomReflection(x, y, dx, dy, newY, angle, intensity, phase, ray);
        if (!result) break;
        ({ x, y, angle, intensity, phase } = result);
        continue;
      }

      const cNext = this.env.getSoundSpeed(newY);
      const cAvg = (c + cNext) / 2;
      ray.travelTime += stepSize / cAvg;

      angle += curvature * stepSize;
      x = newX;
      y = newY;

      ray.points.push({ x, y, angle, intensity, phase });
    }

    const absorption = calculateThorpAbsorption(this.env.frequency, x);
    intensity = applyBoundaryLoss(intensity, absorption.lossdB);
    ray.totalIntensity = intensity;

    if (x >= this.options.maxDistance) {
      ray.status = 'escaped';
    } else if (intensity <= this.options.intensityThreshold) {
      ray.status = 'terminated';
    }

    ray.travelTime = calculateTravelTime(
      ray.points,
      (d) => this.env.getSoundSpeed(d)
    );

    return ray;
  }

  private calculateAdaptiveStepSize(depth: number): number {
    if (!this.options.adaptiveStep) {
      return this.options.baseStepSize;
    }

    const gradient = Math.abs(this.env.getSoundSpeedGradient(depth));
    
    if (gradient > this.options.gradientThreshold) {
      const reductionFactor = Math.min(1, (gradient - this.options.gradientThreshold) * 5);
      return Math.max(
        this.options.minStepSize,
        this.options.baseStepSize * (1 - reductionFactor * 0.8)
      );
    }

    return this.options.baseStepSize;
  }

  private handleSurfaceReflection(
    x: number,
    y: number,
    dx: number,
    dy: number,
    angle: number,
    intensity: number,
    phase: number,
    ray: Ray
  ): { x: number; y: number; angle: number; intensity: number; phase: number } | null {
    const t = -y / dy;
    const intersectX = x + t * dx;

    ray.points.push({ x: intersectX, y: 0, angle, intensity, phase });

    const reflection = calculateSurfaceReflection(angle, 5, this.env.frequency);
    intensity = applyBoundaryLoss(intensity, reflection.lossdB);
    angle = -angle;
    phase += reflection.phaseShift;
    ray.bounces++;

    ray.points.push({ x: intersectX, y: 0.1, angle, intensity, phase });

    return { x: intersectX, y: 0.1, angle, intensity, phase };
  }

  private handleBottomReflection(
    x: number,
    y: number,
    dx: number,
    dy: number,
    newY: number,
    angle: number,
    intensity: number,
    phase: number,
    ray: Ray
  ): { x: number; y: number; angle: number; intensity: number; phase: number } | null {
    const bottomDepth = this.env.getWaterDepth(x + dx);
    const t = (bottomDepth - y) / dy;
    const intersectX = x + t * dx;

    ray.points.push({ x: intersectX, y: bottomDepth, angle, intensity, phase });

    const reflection = calculateReflectionCoefficient(this.env, angle, this.env.frequency);
    intensity = applyBoundaryLoss(intensity, reflection.lossdB);
    angle = -angle;
    phase += reflection.phaseShift;
    ray.bounces++;

    ray.points.push({ x: intersectX, y: bottomDepth - 0.1, angle, intensity, phase });

    return { x: intersectX, y: bottomDepth - 0.1, angle, intensity, phase };
  }

  traceMultipleRays(
    sourceDepth: number,
    numRays: number,
    maxAngle: number = Math.PI / 3
  ): Ray[] {
    const rays: Ray[] = [];

    for (let i = 0; i < numRays; i++) {
      const angle = -maxAngle + (2 * maxAngle * i) / (numRays - 1);
      const ray = this.traceSingleRay(angle, sourceDepth);
      if (ray.points.length > 2) {
        rays.push(ray);
      }
    }

    return rays;
  }

  traceEigenrays(
    sourceDepth: number,
    targetDepth: number,
    targetDistance: number,
    numInitialRays: number = 100
  ): Ray[] {
    const rays = this.traceMultipleRays(sourceDepth, numInitialRays, Math.PI / 2);
    const eigenrays: Ray[] = [];

    for (const ray of rays) {
      for (let i = 0; i < ray.points.length - 1; i++) {
        const p1 = ray.points[i];
        const p2 = ray.points[i + 1];

        if (Math.abs(p1.x - targetDistance) < 50 || Math.abs(p2.x - targetDistance) < 50) {
          if ((p1.y - targetDepth) * (p2.y - targetDepth) <= 0) {
            eigenrays.push(ray);
            break;
          }
        }
      }
    }

    return eigenrays;
  }
}

export class RayBundle {
  private rays: Ray[];
  private env: OceanEnvironment;

  constructor(rays: Ray[], env: OceanEnvironment) {
    this.rays = rays;
    this.env = env;
  }

  getRays(): Ray[] {
    return [...this.rays];
  }

  getActiveRays(): Ray[] {
    return this.rays.filter(r => r.status !== 'terminated');
  }

  getRayCount(): number {
    return this.rays.length;
  }

  getIntensityAt(distance: number, depth: number, kernelWidth: number = 100): number {
    let totalIntensity = 0;

    for (const ray of this.rays) {
      for (let i = 0; i < ray.points.length - 1; i++) {
        const p1 = ray.points[i];
        const p2 = ray.points[i + 1];

        if (Math.abs(p1.x - distance) < kernelWidth || Math.abs(p2.x - distance) < kernelWidth) {
          const distToRay = Math.abs(
            (p2.y - p1.y) * distance - (p2.x - p1.x) * depth + p2.x * p1.y - p2.y * p1.x
          ) / Math.sqrt(Math.pow(p2.y - p1.y, 2) + Math.pow(p2.x - p1.x, 2));

          if (distToRay < kernelWidth) {
            const rayDistance = Math.sqrt(
              Math.pow(distance - p1.x, 2) + Math.pow(depth - p1.y, 2)
            );
            const spreadingFactor = 1 / (rayDistance + 1);
            totalIntensity += p1.intensity * Math.exp(-distToRay / (kernelWidth / 2)) * spreadingFactor;
          }
        }
      }
    }

    return totalIntensity;
  }

  getArrivalTimes(targetDistance: number): number[] {
    const times: number[] = [];

    for (const ray of this.rays) {
      for (let i = 0; i < ray.points.length - 1; i++) {
        const p1 = ray.points[i];
        const p2 = ray.points[i + 1];

        if ((p1.x - targetDistance) * (p2.x - targetDistance) <= 0) {
          const t = (targetDistance - p1.x) / (p2.x - p1.x || 1);
          const segmentTime = t * (ray.travelTime / ray.points.length);
          times.push(segmentTime);
          break;
        }
      }
    }

    return times.sort((a, b) => a - b);
  }

  getTotalTravelTime(): number[] {
    return this.rays
      .filter(r => r.points.length > 2)
      .map(r => r.travelTime)
      .sort((a, b) => a - b);
  }
}
