export interface GeoCoordinates {
  latitude: number;
  longitude: number;
}

export interface GeoBounds {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
}

export interface GeoReferencedData {
  coordinates: GeoBounds;
  projection: string;
  epsgCode?: string;
  resolution: {
    horizontal: number;
    vertical: number;
  };
}

export interface NetCDFVariable {
  name: string;
  dimensions: string[];
  type: 'float' | 'int' | 'short' | 'byte' | 'char';
  attributes: Record<string, string | number>;
  data: number[] | number[][] | number[][][];
}

export interface NetCDFAttribute {
  name: string;
  value: string | number;
}

export interface NetCDFData {
  dimensions: Record<string, number>;
  variables: NetCDFVariable[];
  globalAttributes: NetCDFAttribute[];
}

export function latLonToDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  
  return R * c;
}

export function distanceToLatLon(
  lat0: number,
  lon0: number,
  dx: number,
  dy: number
): GeoCoordinates {
  const R = 6371000;
  const dLat = dy / R;
  const dLon = dx / (R * Math.cos(lat0 * Math.PI / 180));
  
  return {
    latitude: lat0 + dLat * 180 / Math.PI,
    longitude: lon0 + dLon * 180 / Math.PI,
  };
}

export function generateGeoBathymetry(
  bounds: GeoBounds,
  resolution: number = 100
): { coordinates: number[][]; depths: number[] } {
  const coordinates: number[][] = [];
  const depths: number[] = [];
  
  const latStep = (bounds.maxLat - bounds.minLat) / resolution;
  const lonStep = (bounds.maxLon - bounds.minLon) / resolution;
  
  for (let i = 0; i <= resolution; i++) {
    const lat = bounds.minLat + i * latStep;
    for (let j = 0; j <= resolution; j++) {
      const lon = bounds.minLon + j * lonStep;
      
      const centerLat = (bounds.minLat + bounds.maxLat) / 2;
      const centerLon = (bounds.minLon + bounds.maxLon) / 2;
      const dist = Math.sqrt(
        Math.pow(lat - centerLat, 2) + Math.pow(lon - centerLon, 2)
      );
      
      let depth = 1000 + 2000 * Math.sin(dist * 100) * Math.cos((lat - centerLat) * 50);
      depth = Math.max(100, Math.min(5000, depth));
      
      coordinates.push([lat, lon]);
      depths.push(depth);
    }
  }
  
  return { coordinates, depths };
}

export class GeoTransformer {
  private origin: GeoCoordinates;
  private epsgCode: string;

  constructor(origin: GeoCoordinates, epsgCode: string = 'EPSG:4326') {
    this.origin = origin;
    this.epsgCode = epsgCode;
  }

  toGlobal(x: number, y: number): GeoCoordinates {
    return distanceToLatLon(this.origin.latitude, this.origin.longitude, x, -y);
  }

  toLocal(lat: number, lon: number): { x: number; y: number } {
    const dx = latLonToDistance(this.origin.latitude, this.origin.longitude, this.origin.latitude, lon);
    const dy = latLonToDistance(this.origin.latitude, this.origin.longitude, lat, this.origin.longitude);
    
    const xSign = lon >= this.origin.longitude ? 1 : -1;
    const ySign = lat <= this.origin.latitude ? 1 : -1;
    
    return {
      x: dx * xSign,
      y: dy * ySign,
    };
  }

  getOrigin(): GeoCoordinates {
    return { ...this.origin };
  }

  getEPSGCode(): string {
    return this.epsgCode;
  }
}
