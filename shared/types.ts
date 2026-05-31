export type BottomType = 'mud' | 'sand' | 'rock' | 'gravel' | 'silt';

export interface BottomAcousticParams {
  type: BottomType;
  density: number;
  soundSpeed: number;
  attenuation: number;
  reflectivity: number;
}

export interface SoundSpeedPoint {
  depth: number;
  speed: number;
}

export interface BathymetryPoint {
  distance: number;
  depth: number;
}

export interface OceanParams {
  id?: number;
  frequency: number;
  sourceDepth: number;
  soundSpeedProfile: SoundSpeedPoint[];
  bathymetry: BathymetryPoint[];
  bottomType: BottomType;
  bottomAcousticParams: BottomAcousticParams;
  bottomLoss: number;
  surfaceLoss: number;
}

export interface ShadowZone {
  startDistance: number;
  endDistance: number;
  topDepth: number;
  bottomDepth: number;
  reason: 'refraction' | 'bottom_shadow' | 'caustic';
}

export interface ConvergenceZone {
  startDistance: number;
  endDistance: number;
  depth: number;
}

export interface RayPath {
  points: { x: number; y: number }[];
  travelTime: number;
  intensity: number;
  angle: number;
}

export interface TransmissionLossProfile {
  distance: number;
  depth: number;
  value: number;
}

export interface QuantitativeData {
  tlAtSourceDepth: { distance: number; value: number }[];
  tlAtSelectedDepths: { depth: number; values: { distance: number; value: number }[] }[];
  maxTL: number;
  minTL: number;
  avgTL: number;
  shadowZoneBoundaries: { startDistance: number; endDistance: number; depth: number }[];
}

export interface AcousticResult {
  params: OceanParams;
  transmissionLoss: number[][];
  arrivalTimes: number[];
  convergenceZones: ConvergenceZone[];
  shadowZones: ShadowZone[];
  rayPaths: RayPath[];
  maxDistance: number;
  maxDepth: number;
  quantitativeData: QuantitativeData;
}

export interface Snapshot {
  id?: number;
  name: string;
  createdAt: string;
  params: OceanParams;
  transmissionLoss: number[][];
  arrivalTimes: number[];
  convergenceZones: ConvergenceZone[];
  shadowZones: ShadowZone[];
  rayPaths: RayPath[];
  quantitativeData: QuantitativeData;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}
