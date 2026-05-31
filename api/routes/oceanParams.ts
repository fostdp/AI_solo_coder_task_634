import { Router } from 'express';
import { insertOceanParams, getOceanParams, getAllOceanParams } from '../db.js';
import type { OceanParams, ApiResponse } from '../../shared/types.js';

const router = Router();

router.get('/', (_req, res) => {
  try {
    const params = getAllOceanParams();
    const response: ApiResponse<typeof params> = {
      success: true,
      data: params,
    };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch ocean parameters',
    };
    res.status(500).json(response);
  }
});

router.get('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const params = getOceanParams(id);
    
    if (!params) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Ocean parameters not found',
      };
      return res.status(404).json(response);
    }
    
    const response: ApiResponse<typeof params> = {
      success: true,
      data: params,
    };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch ocean parameters',
    };
    res.status(500).json(response);
  }
});

router.post('/', (req, res) => {
  try {
    const params: OceanParams = req.body;
    const id = insertOceanParams(params);
    
    const response: ApiResponse<{ id: number }> = {
      success: true,
      data: { id },
    };
    res.status(201).json(response);
  } catch (error) {
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to save ocean parameters',
    };
    res.status(500).json(response);
  }
});

export default router;
