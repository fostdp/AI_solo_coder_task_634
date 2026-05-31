import type { OceanParams, AcousticResult, QuantitativeData } from './types.ts';
import type { GeoBounds, GeoReferencedData, NetCDFData, NetCDFVariable } from './geo-coordinates.ts';
import { GeoTransformer } from './geo-coordinates.ts';

export interface NetCDFSnapshot {
  id: string;
  name: string;
  timestamp: number;
  params: OceanParams;
  acousticData: AcousticResult;
  geoReference: GeoReferencedData;
}

export class NetCDFWriter {
  private geoTransformer: GeoTransformer;
  private compressionLevel: number;

  constructor(geoTransformer: GeoTransformer, compressionLevel: number = 5) {
    this.geoTransformer = geoTransformer;
    this.compressionLevel = compressionLevel;
  }

  createNetCDFData(
    snapshot: NetCDFSnapshot,
    tlData: number[][],
    rayPaths: { x: number; y: number; intensity: number }[][]
  ): NetCDFData {
    const { acousticData, geoReference, params } = snapshot;
    const { coordinates, resolution } = geoReference;

    const distanceAxis: number[] = [];
    const depthAxis: number[] = [];
    
    for (let i = 0; i <= 100; i++) {
      distanceAxis.push((i / 100) * 10000);
    }
    for (let i = 0; i <= 50; i++) {
      depthAxis.push((i / 50) * 5000);
    }

    const latAxis: number[] = [];
    const lonAxis: number[] = [];
    
    for (let i = 0; i <= 100; i++) {
      const x = (i / 100) * 10000;
      const coord = this.geoTransformer.toGlobal(x, 0);
      lonAxis.push(coord.longitude);
      latAxis.push(coord.latitude);
    }

    const variables: NetCDFVariable[] = [
      {
        name: 'distance',
        dimensions: ['distance'],
        type: 'float',
        attributes: {
          units: 'meters',
          long_name: 'Horizontal distance from source',
          standard_name: 'distance_from_source',
        },
        data: distanceAxis,
      },
      {
        name: 'depth',
        dimensions: ['depth'],
        type: 'float',
        attributes: {
          units: 'meters',
          long_name: 'Depth below sea surface',
          standard_name: 'depth',
          positive: 'down',
        },
        data: depthAxis,
      },
      {
        name: 'latitude',
        dimensions: ['distance'],
        type: 'float',
        attributes: {
          units: 'degrees_north',
          long_name: 'Latitude',
          standard_name: 'latitude',
        },
        data: latAxis,
      },
      {
        name: 'longitude',
        dimensions: ['distance'],
        type: 'float',
        attributes: {
          units: 'degrees_east',
          long_name: 'Longitude',
          standard_name: 'longitude',
        },
        data: lonAxis,
      },
      {
        name: 'sound_speed_profile',
        dimensions: ['depth'],
        type: 'float',
        attributes: {
          units: 'm/s',
          long_name: 'Sound speed in water',
          standard_name: 'sound_speed',
        },
        data: params.soundSpeedProfile.map(p => p.speed),
      },
      {
        name: 'transmission_loss',
        dimensions: ['depth', 'distance'],
        type: 'float',
        attributes: {
          units: 'dB',
          long_name: 'Transmission loss',
          standard_name: 'transmission_loss',
          source_frequency: params.frequency,
        },
        data: tlData,
      },
      {
        name: 'bathymetry',
        dimensions: ['distance'],
        type: 'float',
        attributes: {
          units: 'meters',
          long_name: 'Seafloor depth',
          standard_name: 'sea_floor_depth',
        },
        data: params.bathymetry.map(p => p.depth),
      },
    ];

    for (let i = 0; i < Math.min(rayPaths.length, 20); i++) {
      const ray = rayPaths[i];
      variables.push({
        name: `ray_${i}_x`,
        dimensions: [`ray_${i}_points`],
        type: 'float',
        attributes: {
          units: 'meters',
          long_name: `Ray ${i} X coordinate`,
        },
        data: ray.map(p => p.x),
      });
      variables.push({
        name: `ray_${i}_y`,
        dimensions: [`ray_${i}_points`],
        type: 'float',
        attributes: {
          units: 'meters',
          long_name: `Ray ${i} Y coordinate (depth)`,
        },
        data: ray.map(p => p.y),
      });
      variables.push({
        name: `ray_${i}_intensity`,
        dimensions: [`ray_${i}_points`],
        type: 'float',
        attributes: {
          units: '1',
          long_name: `Ray ${i} relative intensity`,
        },
        data: ray.map(p => p.intensity),
      });
    }

    const dimensions: Record<string, number> = {
      distance: 101,
      depth: 51,
    };
    
    for (let i = 0; i < Math.min(rayPaths.length, 20); i++) {
      dimensions[`ray_${i}_points`] = rayPaths[i].length;
    }

    return {
      dimensions,
      variables,
      globalAttributes: [
        { name: 'title', value: 'Underwater Acoustic Propagation Simulation' },
        { name: 'institution', value: 'Acoustic Simulation Platform' },
        { name: 'source', value: 'Numerical simulation' },
        { name: 'history', value: `Created on ${new Date().toISOString()}` },
        { name: 'references', value: 'Ray theory with bottom reflection' },
        { name: 'Conventions', value: 'CF-1.8' },
        { name: 'frequency', value: params.frequency },
        { name: 'source_depth', value: params.sourceDepth },
        { name: 'bottom_type', value: params.bottomType },
        { name: 'geospatial_lat_min', value: coordinates.minLat },
        { name: 'geospatial_lat_max', value: coordinates.maxLat },
        { name: 'geospatial_lon_min', value: coordinates.minLon },
        { name: 'geospatial_lon_max', value: coordinates.maxLon },
        { name: 'geospatial_vertical_min', value: 0 },
        { name: 'geospatial_vertical_max', value: 5000 },
      ],
    };
  }

  toJSON(netcdf: NetCDFData): object {
    return {
      version: '1.0',
      format: 'netcdf4-json',
      ...netcdf,
    };
  }

  downloadNetCDF(snapshot: NetCDFSnapshot, filename: string): void {
    const tlData = snapshot.acousticData.transmissionLoss;
    const rayPaths = snapshot.acousticData.rayPaths.map(ray =>
      ray.points.map(p => ({ ...p, intensity: ray.intensity || 1 }))
    );
    
    const netcdf = this.createNetCDFData(snapshot, tlData, rayPaths);
    const json = this.toJSON(netcdf);
    
    const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename.endsWith('.json') ? filename : `${filename}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
}

export function createDefaultGeoReference(
  originLat: number = 30.0,
  originLon: number = -150.0
): { geoReference: GeoReferencedData; transformer: GeoTransformer } {
  const transformer = new GeoTransformer({ latitude: originLat, longitude: originLon });
  const maxCoord = transformer.toGlobal(10000, 5000);
  
  return {
    geoReference: {
      coordinates: {
        minLat: Math.min(originLat, maxCoord.latitude),
        maxLat: Math.max(originLat, maxCoord.latitude),
        minLon: Math.min(originLon, maxCoord.longitude),
        maxLon: Math.max(originLon, maxCoord.longitude),
      },
      projection: 'EPSG:4326',
      epsgCode: 'EPSG:4326',
      resolution: {
        horizontal: 100,
        vertical: 100,
      },
    },
    transformer,
  };
}
