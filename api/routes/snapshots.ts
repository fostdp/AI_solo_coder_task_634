import { Router } from 'express';
import { insertSnapshot, getSnapshot, getAllSnapshots, deleteSnapshot } from '../db.js';
import type { Snapshot, ApiResponse } from '../../shared/types.js';

const router = Router();

router.get('/', (_req, res) => {
  try {
    const snapshots = getAllSnapshots();
    const response: ApiResponse<typeof snapshots> = {
      success: true,
      data: snapshots,
    };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch snapshots',
    };
    res.status(500).json(response);
  }
});

router.get('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const snapshot = getSnapshot(id);
    
    if (!snapshot) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Snapshot not found',
      };
      return res.status(404).json(response);
    }
    
    const response: ApiResponse<typeof snapshot> = {
      success: true,
      data: snapshot,
    };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch snapshot',
    };
    res.status(500).json(response);
  }
});

router.post('/', (req, res) => {
  try {
    const snapshot: Omit<Snapshot, 'id'> = req.body;
    const id = insertSnapshot(snapshot);
    
    const response: ApiResponse<{ id: number }> = {
      success: true,
      data: { id },
    };
    res.status(201).json(response);
  } catch (error) {
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to save snapshot',
    };
    res.status(500).json(response);
  }
});

router.delete('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const deleted = deleteSnapshot(id);
    
    if (!deleted) {
      const response: ApiResponse<null> = {
        success: false,
        error: 'Snapshot not found',
      };
      return res.status(404).json(response);
    }
    
    const response: ApiResponse<{ success: boolean }> = {
      success: true,
      data: { success: true },
    };
    res.json(response);
  } catch (error) {
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to delete snapshot',
    };
    res.status(500).json(response);
  }
});

export default router;
