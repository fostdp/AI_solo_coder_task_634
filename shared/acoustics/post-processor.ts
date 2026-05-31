import type { OceanEnvironment } from './environment';
import type { Ray } from './ray-tracing';
import type { TransmissionLossGrid } from './acoustic-field';

export interface ConvergenceZone {
  startDistance: number;
  endDistance: number;
  centerDistance: number;
  width: number;
  minTL: number;
  depthRange: { min: number; max: number };
}

export interface ShadowZone {
  startDistance: number;
  endDistance: number;
  topDepth: number;
  bottomDepth: number;
  reason: 'refraction' | 'bottom_shadow' | 'caustic';
}

export interface Caustic {
  distance: number;
  depth: number;
  type: 'upper' | 'lower' | 'caustic';
  intensity: number;
}

export class PostProcessor {
  private env: OceanEnvironment;

  constructor(env: OceanEnvironment) {
    this.env = env;
  }

  detectConvergenceZones(
    tlGrid: TransmissionLossGrid,
    tlThreshold: number = 70
  ): ConvergenceZone[] {
    const zones: ConvergenceZone[] = [];
    const { data, maxDistance, depthSteps, maxDepth } = tlGrid;

    for (let depthIdx = 0; depthIdx <= depthSteps; depthIdx++) {
      const depth = (depthIdx / depthSteps) * maxDepth;
      const row = data[depthIdx];

      let inZone = false;
      let zoneStart = 0;
      let minTLInZone = Infinity;
      let zoneStartIdx = 0;

      for (let distIdx = 0; distIdx < row.length; distIdx++) {
        const distance = (distIdx / row.length) * maxDistance;
        const tl = row[distIdx];

        if (!inZone && tl < tlThreshold) {
          inZone = true;
          zoneStart = distance;
          zoneStartIdx = distIdx;
          minTLInZone = tl;
        } else if (inZone && tl < minTLInZone) {
          minTLInZone = Math.min(minTLInZone, tl);
        } else if (inZone && tl >= tlThreshold + 5) {
          inZone = false;
          const endDist = (distIdx / row.length) * maxDistance;
          const width = endDist - zoneStart;

          if (width > 500 && this.isConvergenceZone(tlGrid, zoneStartIdx, distIdx, depthIdx)) {
            zones.push({
              startDistance: zoneStart,
              endDistance: endDist,
              centerDistance: (zoneStart + endDist) / 2,
              width,
              minTL: minTLInZone,
              depthRange: { min: depth - 50, max: depth + 50 },
            });
          }
        }
        if (inZone) {
          minTLInZone = Math.min(minTLInZone, tl);
        }
      }
    }

    return this.mergeOverlappingZones(zones);
  }

  private isConvergenceZone(
    tlGrid: TransmissionLossGrid,
    startIdx: number,
    endIdx: number,
    depthIdx: number
  ): boolean {
    const tlThreshold = 70;
    const { data, depthSteps, maxDepth } = tlGrid;
    let lowTLCount = 0;
    const windowSize = 5;

    for (let di = startIdx; di <= endIdx; di++) {
      for (let d = Math.max(0, depthIdx - windowSize); d <= Math.min(depthSteps, depthIdx + windowSize); d++) {
          if (data[d][di] < tlThreshold) {
            lowTLCount++;
          }
      }
    }

    const totalChecked = (endIdx - startIdx + 1) * (windowSize * 2 + 1);
    return lowTLCount / totalChecked > 0.6;
  }

  private mergeOverlappingZones(zones: ConvergenceZone[]): ConvergenceZone[] {
    if (zones.length === 0) return [];

    const sorted = [...zones].sort((a, b) => a.startDistance - b.startDistance);
    const merged: ConvergenceZone[] = [];

    let current = sorted[0];

    for (let i = 1; i < sorted.length; i++) {
      const next = sorted[i];

      if (next.startDistance <= current.endDistance + 500) {
        current = {
          startDistance: Math.min(current.startDistance, next.startDistance),
          endDistance: Math.max(current.endDistance, next.endDistance),
          centerDistance: (current.startDistance + current.endDistance) / 2,
          width: current.endDistance - current.startDistance,
          minTL: Math.min(current.minTL, next.minTL),
          depthRange: {
            min: Math.min(current.depthRange.min, next.depthRange.min),
            max: Math.max(current.depthRange.max, next.depthRange.max),
          },
        };
      } else {
        merged.push(current);
        current = next;
      }
    }

    merged.push(current);
    return merged;
  }

  detectShadowZones(
    rays: Ray[],
    tlGrid: TransmissionLossGrid,
    tlThreshold: number = 80
  ): ShadowZone[] {
    const shadowZones: ShadowZone[] = [];
    const { data, maxDistance, depthSteps, maxDepth } = tlGrid;

    for (let depthIdx = 0; depthIdx <= depthSteps; depthIdx++) {
      const depth = (depthIdx / depthSteps) * maxDepth;
      const row = data[depthIdx];

      let inShadow = false;
      let shadowStart = 0;
      let maxTLInShadow = -Infinity;

      for (let distIdx = 0; distIdx < row.length; distIdx++) {
        const distance = (distIdx / row.length) * maxDistance;
        const tl = row[distIdx];

        if (!inShadow && tl > tlThreshold) {
          inShadow = true;
          shadowStart = distance;
          maxTLInShadow = tl;
        } else if (inShadow && tl > maxTLInShadow) {
          maxTLInShadow = tl;
        } else if (inShadow && tl <= tlThreshold - 10) {
          inShadow = false;
          const endDist = (distIdx / row.length) * maxDistance;

          if (endDist - shadowStart > 300) {
            const reason = this.classifyShadowZone(rays, shadowStart, endDist, depth);
            if (reason) {
              shadowZones.push({
                startDistance: shadowStart,
                endDistance: endDist,
                topDepth: Math.max(0, depth - 50),
                bottomDepth: Math.min(maxDepth, depth + 50),
                reason,
              });
            }
          }
        }
      }
    }

    return this.mergeShadowZones(shadowZones);
  }

  private classifyShadowZone(
    rays: Ray[],
    startDist: number,
    endDist: number,
    depth: number
  ): ShadowZone['reason'] | null {
    const centerDist = (startDist + endDist) / 2;

    const nearSurfaceRays = rays.filter(r => {
      const lastPoint = r.points[r.points.length - 1];
      return lastPoint.x > centerDist - 500 && lastPoint.y < 100;
    });

    const raysPassingThrough = rays.filter(r => {
      return r.points.some(p =>
        p.x >= startDist && p.x <= endDist && Math.abs(p.y - depth) < 100);
    });

    if (raysPassingThrough.length === 0) {
      if (nearSurfaceRays.length > 0) {
        return 'refraction';
      }
      return 'bottom_shadow';
    }

    return null;
  }

  private mergeShadowZones(zones: ShadowZone[]): ShadowZone[] {
    if (zones.length === 0) return [];

    const sorted = [...zones].sort((a, b) => a.startDistance - b.startDistance);
    const merged: ShadowZone[] = [];

    for (const zone of sorted) {
      const existing = merged.find(z =>
        Math.abs(z.startDistance - zone.startDistance) < 500 &&
        Math.abs(z.endDistance - zone.endDistance) < 500);

      if (!existing) {
        merged.push(zone);
      }
    }

    return merged;
  }

  detectCaustics(
    rays: Ray[],
    tlGrid: TransmissionLossGrid,
    intensityThreshold: number = 10
  ): Caustic[] {
    const caustics: Caustic[] = [];
    const { maxDistance, maxDepth } = tlGrid;

    for (let i = 0; i < rays.length - 1; i++) {
      const ray1 = rays[i];
      const ray2 = rays[i + 1];

      if (ray1.points.length < 3 || ray2.points.length < 3) continue;

      for (let j = 1; j < Math.min(ray1.points.length, ray2.points.length); j++) {
        const p1 = ray1.points[j];
        const p2 = ray2.points[j];

        if (Math.abs(p1.angle - p2.angle) < 0.01 &&
            Math.abs(p1.x - p2.x) < 100) {
          const intensity = p1.intensity + p2.intensity;
          if (intensity > intensityThreshold) {
            caustics.push({
              distance: (p1.x + p2.x) / 2,
              depth: (p1.y + p2.y) / 2,
              type: 'caustic',
              intensity,
            });
          }
        }
      }
    }

    return caustics;
  }

  findShadowBoundaries(
    tlGrid: TransmissionLossGrid
  ): { refraction: ShadowZone[]; bottom: ShadowZone[] } {
    const rays: ShadowZone[] = [];
    const bottomShadows: ShadowZone[] = [];
    const { data, maxDistance, depthSteps, maxDepth } = tlGrid;

    for (let depthIdx = Math.floor(depthSteps * 0.3); depthIdx <= Math.floor(depthSteps * 0.7); depthIdx++) {
      const row = data[depthIdx];
      let inShadow = false;
      let shadowStart = 0;

      for (let distIdx = 0; distIdx < row.length; distIdx++) {
        const tl = row[distIdx];
        const distance = (distIdx / row.length) * maxDistance;

        if (!inShadow && tl > 85) {
          inShadow = true;
          shadowStart = distance;
        } else if (inShadow && tl <= 75) {
          inShadow = false;
          const endDist = (distIdx / row.length) * maxDistance;

          if (endDist - shadowStart > 500) {
            const depth = (depthIdx / depthSteps) * maxDepth;

            if (this.isRefractionShadow(shadowStart, depth)) {
              rays.push({
                startDistance: shadowStart,
                endDistance: endDist,
                topDepth: Math.max(0, depth - 100),
                bottomDepth: Math.min(maxDepth, depth + 100),
                reason: 'refraction',
              });
            } else {
              bottomShadows.push({
                startDistance: shadowStart,
                endDistance: endDist,
                topDepth: Math.max(0, depth - 100),
                bottomDepth: Math.min(maxDepth, depth + 100),
                reason: 'bottom_shadow',
              });
            }
          }
        }
      }
    }

    return {
      refraction: rays,
      bottom: bottomShadows,
    };
  }

  private isRefractionShadow(startDistance: number, depth: number): boolean {
    const ssp = this.env.soundSpeedProfile;
    const gradient = ssp.getGradient(depth);
    
    if (gradient < -0.05 && startDistance > 500) {
      return true;
    }
    return false;
  }
}

export function extractQuantitativeData(
  tlGrid: TransmissionLossGrid,
  convergenceZones: ConvergenceZone[],
  shadowZones: ShadowZone[]
) {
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
  const depth100mIdx = Math.floor(tlGrid.depthSteps * 0.2);
  const tlAt100m = tlGrid.data[depth100mIdx];

  return {
    minTL,
    maxTL,
    avgTL,
    convergenceZones,
    shadowZones,
    depthResolution: tlGrid.depthSteps,
    distanceResolution: tlGrid.distanceSteps,
    sampleTLAt100m: tlAt100m,
  };
}
