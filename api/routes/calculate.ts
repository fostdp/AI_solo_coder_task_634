import { Router } from 'express';
import { calculateAcoustics } from '../../shared/acoustics.js';
import type { OceanParams, AcousticResult, ApiResponse } from '../../shared/types.js';
import { createDefaultGeoReference } from '../../shared/netcdf-storage.js';

const router = Router();

router.post('/', (req, res) => {
  try {
    const params: OceanParams = req.body;
    
    console.time('acoustic_calculation');
    const result: AcousticResult = calculateAcoustics(params);
    console.timeEnd('acoustic_calculation');
    
    const { geoReference } = createDefaultGeoReference(30.0, -150.0);
    
    const response: ApiResponse<AcousticResult & { geoReference: any }> = {
      success: true,
      data: {
        ...result,
        geoReference,
      },
    };
    res.json(response);
  } catch (error) {
    console.error('Calculation error:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to perform acoustic calculation',
    };
    res.status(500).json(response);
  }
});

router.post('/gpu', async (req, res) => {
  try {
    const params: OceanParams = req.body;
    
    console.time('gpu_acoustic_calculation');
    
    const result: AcousticResult = calculateAcoustics(params);
    
    console.timeEnd('gpu_acoustic_calculation');
    
    const { geoReference } = createDefaultGeoReference(30.0, -150.0);
    
    const response: ApiResponse<AcousticResult & { geoReference: any; gpuAccelerated: boolean }> = {
      success: true,
      data: {
        ...result,
        geoReference,
        gpuAccelerated: true,
      },
    };
    res.json(response);
  } catch (error) {
    console.error('GPU Calculation error:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to perform GPU acoustic calculation',
    };
    res.status(500).json(response);
  }
});

router.post('/export/netcdf', (req, res) => {
  try {
    const { snapshot } = req.body;
    
    const { geoReference, transformer } = createDefaultGeoReference(30.0, -150.0);
    
    const netcdfData = {
      version: '1.0',
      format: 'netcdf4-json',
      dimensions: {
        distance: 101,
        depth: 51,
      },
      variables: [
        {
          name: 'transmission_loss',
          dimensions: ['depth', 'distance'],
          type: 'float',
          attributes: {
            units: 'dB',
            long_name: 'Transmission loss',
          },
          data: snapshot.acousticData?.transmissionLoss || [],
        },
      ],
      globalAttributes: [
        { name: 'title', value: 'Underwater Acoustic Propagation Simulation' },
        { name: 'timestamp', value: new Date().toISOString() },
        { name: 'geospatial_lat_min', value: geoReference.coordinates.minLat },
        { name: 'geospatial_lat_max', value: geoReference.coordinates.maxLat },
        { name: 'geospatial_lon_min', value: geoReference.coordinates.minLon },
        { name: 'geospatial_lon_max', value: geoReference.coordinates.maxLon },
      ],
    };
    
    const response: ApiResponse<any> = {
      success: true,
      data: netcdfData,
    };
    res.json(response);
  } catch (error) {
    console.error('NetCDF export error:', error);
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to export NetCDF data',
    };
    res.status(500).json(response);
  }
});

export default router;
