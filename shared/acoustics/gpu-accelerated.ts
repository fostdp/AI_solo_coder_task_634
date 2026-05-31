let GPU: any = null;
if (typeof window !== 'undefined') {
  try {
    GPU = require('gpu.js').GPU;
  } catch {
    GPU = null;
  }
}

export interface GPUAcousticOptions {
  workgroupSize?: [number, number];
  precision?: 'single' | 'half';
}

export class GPUAcousticCalculator {
  private gpu: GPU;
  private options: Required<GPUAcousticOptions>;

  constructor(options: GPUAcousticOptions = {}) {
    this.gpu = new GPU();
    this.options = {
      workgroupSize: [16, 16],
      precision: 'single',
      ...options,
    };
  }

  private createSoundSpeedKernel(
    sspPoints: number[][],
    maxDepth: number
  ) {
    const sspData = sspPoints.flat();
    const sspLength = sspPoints.length;

    return this.gpu.createKernel(function(
      depth: number,
      ssp: number[],
      sspLen: number
    ): number {
      const d = depth;
      
      if (d <= ssp[0]) {
        return ssp[1];
      }
      
      const maxIdx = sspLen - 1;
      if (d >= ssp[maxIdx * 2]) {
        return ssp[maxIdx * 2 + 1];
      }
      
      for (let i = 0; i < sspLen - 1; i++) {
        const depth1 = ssp[i * 2];
        const speed1 = ssp[i * 2 + 1];
        const depth2 = ssp[(i + 1) * 2];
        const speed2 = ssp[(i + 1) * 2 + 1];
        
        if (d >= depth1 && d <= depth2) {
          const t = (d - depth1) / (depth2 - depth1);
          return speed1 + t * (speed2 - speed1);
        }
      }
      
      return ssp[(sspLen - 1) * 2 + 1];
    }, {
      output: [1],
      precision: this.options.precision,
    });
  }

  private createTransmissionLossKernel(
    sspPoints: number[][],
    bathymetry: number[][],
    sourceDepth: number,
    frequency: number,
    maxDistance: number,
    maxDepth: number,
    bottomDensity: number,
    bottomSpeed: number
  ) {
    const sspData = sspPoints.flat();
    const bathyData = bathymetry.flat();

    return this.gpu.createKernel(function(
      gridSize: number[],
      ssp: number[],
      sspLen: number,
      bathy: number[],
      bathyLen: number,
      srcDepth: number,
      freq: number,
      maxDist: number,
      maxDep: number,
      rhoBottom: number,
      cBottom: number
    ): number {
      const x = this.thread.x;
      const y = this.thread.y;
      
      const distance = (x / gridSize[0]) * maxDist;
      const depth = (y / gridSize[1]) * maxDep;
      
      let tl = 0;
      
      const numRays = 20;
      for (let rayIdx = 0; rayIdx < numRays; rayIdx++) {
        const angle = -1.0 + (rayIdx / numRays) * 2.0;
        
        let rayX = 0;
        let rayY = srcDepth;
        let rayAngle = angle;
        let intensity = 1.0;
        let steps = 0;
        const maxSteps = 100;
        
        while (rayX < distance && steps < maxSteps && intensity > 0.001) {
          const stepSize = 50;
          
          let c = 1500;
          for (let i = 0; i < sspLen - 1; i++) {
            const d1 = ssp[i * 2];
            const s1 = ssp[i * 2 + 1];
            const d2 = ssp[(i + 1) * 2];
            const s2 = ssp[(i + 1) * 2 + 1];
            
            if (rayY >= d1 && rayY <= d2) {
              const t = (rayY - d1) / (d2 - d1);
              c = s1 + t * (s2 - s1);
              break;
            }
          }
          
          const dx = stepSize * Math.cos(rayAngle);
          const dy = stepSize * Math.sin(rayAngle);
          
          rayX += dx;
          rayY += dy;
          
          if (rayY <= 0) {
            rayY = 0;
            rayAngle = -rayAngle;
            intensity *= 0.95;
          }
          
          let bottomDepth = maxDep;
          for (let i = 0; i < bathyLen - 1; i++) {
            const dist1 = bathy[i * 2];
            const dep1 = bathy[i * 2 + 1];
            const dist2 = bathy[(i + 1) * 2];
            const dep2 = bathy[(i + 1) * 2 + 1];
            
            if (rayX >= dist1 && rayX <= dist2) {
              const t = (rayX - dist1) / (dist2 - dist1);
              bottomDepth = dep1 + t * (dep2 - dep1);
              break;
            }
          }
          
          if (rayY >= bottomDepth) {
            rayY = bottomDepth;
            rayAngle = -rayAngle;
            
            const impedanceRatio = (rhoBottom * cBottom) / (1025 * c);
            const cosTheta = Math.abs(Math.cos(rayAngle));
            let reflection = 1.0;
            
            if (Math.abs(Math.sin(rayAngle)) < c / cBottom) {
              const sinTheta2 = (c / cBottom) * Math.sin(rayAngle);
              const cosTheta2 = Math.sqrt(1 - sinTheta2 * sinTheta2);
              const num = impedanceRatio * cosTheta - cosTheta2;
              const den = impedanceRatio * cosTheta + cosTheta2;
              reflection = Math.abs(num / den);
            }
            
            intensity *= reflection;
          }
          
          const gradient = 0.01;
          const curvature = gradient * Math.sin(rayAngle) / c;
          rayAngle += curvature * stepSize;
          
          const spreading = 20 * Math.log10(rayX + 1);
          const alpha = (0.11 * freq * freq) / (1000000 + freq * freq) + 
                        (44 * freq * freq) / (4100000000 + freq * freq) + 
                        0.000000275 * freq * freq;
          const absorption = alpha * rayX / 1000;
          
          steps++;
        }
        
        const distToTarget = Math.sqrt(
          (rayX - distance) * (rayX - distance) + 
          (rayY - depth) * (rayY - depth)
        );
        
        if (distToTarget < 200) {
          tl += intensity * Math.exp(-distToTarget / 100);
        }
      }
      
      if (tl > 0) {
        return Math.min(120, -20 * Math.log10(tl + 0.0001));
      }
      return 100;
    }, {
      output: [100, 50],
      precision: this.options.precision,
      pipeline: true,
    });
  }

  calculateTransmissionLossGPU(
    params: OceanParams
  ): Promise<number[][]> {
    return new Promise((resolve) => {
      const sspPoints = params.soundSpeedProfile.map(p => [p.depth, p.speed]);
      const bathyPoints = params.bathymetry.map(p => [p.distance, p.depth]);
      
      const kernel = this.createTransmissionLossKernel(
        sspPoints,
        bathyPoints,
        params.sourceDepth,
        params.frequency,
        10000,
        5000,
        params.bottomAcousticParams.density,
        params.bottomAcousticParams.soundSpeed
      );

      const sspData = sspPoints.flat();
      const bathyData = bathyPoints.flat();

      const result = kernel(
        [100, 50],
        sspData,
        sspPoints.length,
        bathyData,
        bathyPoints.length,
        params.sourceDepth,
        params.frequency,
        10000,
        5000,
        params.bottomAcousticParams.density,
        params.bottomAcousticParams.soundSpeed
      ) as Float32Array;

      const grid: number[][] = [];
      for (let y = 0; y < 50; y++) {
        const row: number[] = [];
        for (let x = 0; x < 100; x++) {
          row.push(result[y * 100 + x]);
        }
        grid.push(row);
      }

      resolve(grid);
    });
  }

  createRayTracingKernel(
    params: OceanParams,
    numRays: number = 100
  ) {
    const sspPoints = params.soundSpeedProfile.map(p => [p.depth, p.speed]);
    const bathyPoints = params.bathymetry.map(p => [p.distance, p.depth]);

    return this.gpu.createKernel(function(
      initialAngles: number[],
      ssp: number[],
      sspLen: number,
      bathy: number[],
      bathyLen: number,
      srcDepth: number,
      maxDist: number,
      rhoBottom: number,
      cBottom: number,
      maxSteps: number
    ): number[] {
      const rayIdx = this.thread.x;
      const angle = initialAngles[rayIdx];
      
      let rayX = 0;
      let rayY = srcDepth;
      let rayAngle = angle;
      let intensity = 1.0;
      
      const points: number[] = [];
      
      for (let step = 0; step < maxSteps && rayX < maxDist && intensity > 0.001; step++) {
        points[step * 3] = rayX;
        points[step * 3 + 1] = rayY;
        points[step * 3 + 2] = intensity;
        
        const stepSize = 20;
        
        let c = 1500;
        for (let i = 0; i < sspLen - 1; i++) {
          const d1 = ssp[i * 2];
          const s1 = ssp[i * 2 + 1];
          const d2 = ssp[(i + 1) * 2];
          const s2 = ssp[(i + 1) * 2 + 1];
          
          if (rayY >= d1 && rayY <= d2) {
            const t = (rayY - d1) / (d2 - d1);
            c = s1 + t * (s2 - s1);
            break;
          }
        }
        
        const dx = stepSize * Math.cos(rayAngle);
        const dy = stepSize * Math.sin(rayAngle);
        
        rayX += dx;
        rayY += dy;
        
        if (rayY <= 0) {
          rayY = 0;
          rayAngle = -rayAngle;
          intensity *= 0.95;
        }
        
        let bottomDepth = 5000;
        for (let i = 0; i < bathyLen - 1; i++) {
          const dist1 = bathy[i * 2];
          const dep1 = bathy[i * 2 + 1];
          const dist2 = bathy[(i + 1) * 2];
          const dep2 = bathy[(i + 1) * 2 + 1];
          
          if (rayX >= dist1 && rayX <= dist2) {
            const t = (rayX - dist1) / (dist2 - dist1);
            bottomDepth = dep1 + t * (dep2 - dep1);
            break;
          }
        }
        
        if (rayY >= bottomDepth) {
          rayY = bottomDepth;
          rayAngle = -rayAngle;
          
          const impedanceRatio = (rhoBottom * cBottom) / (1025 * c);
          const cosTheta = Math.abs(Math.cos(rayAngle));
          
          if (Math.abs(Math.sin(rayAngle)) < c / cBottom) {
            const sinTheta2 = (c / cBottom) * Math.sin(rayAngle);
            const cosTheta2 = Math.sqrt(1 - sinTheta2 * sinTheta2);
            const num = impedanceRatio * cosTheta - cosTheta2;
            const den = impedanceRatio * cosTheta + cosTheta2;
            intensity *= Math.abs(num / den);
          }
        }
        
        const gradient = 0.01;
        const curvature = gradient * Math.sin(rayAngle) / c;
        rayAngle += curvature * stepSize;
      }
      
      return points;
    }, {
      output: [numRays],
      outputToTexture: false,
    });
  }

  destroy(): void {
    this.gpu.destroy();
  }
}

export function isGPUAvailable(): boolean {
  try {
    const gpu = new GPU();
    const kernel = gpu.createKernel(function(a: number, b: number): number {
      return a + b;
    }, { output: [1] });
    const result = kernel(1, 2) as Float32Array;
    gpu.destroy();
    return result[0] === 3;
  } catch {
    return false;
  }
}
