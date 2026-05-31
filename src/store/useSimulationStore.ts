import { create } from 'zustand';
import type { OceanParams, AcousticResult, Snapshot } from '../../shared/types';
import { DEFAULT_OCEAN_PARAMS, SIMULATION_CONFIG } from '../../shared/defaults';
import { calculateAcoustics } from '../../shared/acoustics';

interface SimulationState {
  params: OceanParams;
  result: AcousticResult | null;
  isCalculating: boolean;
  snapshots: Snapshot[];
  animationTime: number;
  isAnimating: boolean;
  selectedSnapshotId: number | null;
  
  setParams: (params: Partial<OceanParams>) => void;
  calculate: () => Promise<void>;
  calculateLocal: () => void;
  saveSnapshot: (name: string) => Promise<void>;
  loadSnapshot: (snapshot: Snapshot) => void;
  deleteSnapshot: (id: number) => Promise<void>;
  fetchSnapshots: () => Promise<void>;
  setAnimationTime: (time: number) => void;
  setIsAnimating: (animating: boolean) => void;
  resetParams: () => void;
}

export const useSimulationStore = create<SimulationState>((set, get) => ({
  params: { ...DEFAULT_OCEAN_PARAMS },
  result: null,
  isCalculating: false,
  snapshots: [],
  animationTime: 0,
  isAnimating: true,
  selectedSnapshotId: null,

  setParams: (newParams) => {
    set((state) => ({
      params: { ...state.params, ...newParams },
    }));
  },

  calculate: async () => {
    const { params } = get();
    set({ isCalculating: true });
    
    try {
      const response = await fetch('/api/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      
      const data = await response.json();
      if (data.success && data.data) {
        set({ result: data.data, animationTime: 0 });
      }
    } catch (error) {
      console.error('Calculation failed:', error);
      get().calculateLocal();
    } finally {
      set({ isCalculating: false });
    }
  },

  calculateLocal: () => {
    const { params } = get();
    set({ isCalculating: true });
    
    try {
      const result = calculateAcoustics(params);
      set({ result, animationTime: 0 });
    } catch (error) {
      console.error('Local calculation failed:', error);
    } finally {
      set({ isCalculating: false });
    }
  },

  saveSnapshot: async (name: string) => {
    const { params, result } = get();
    if (!result) return;
    
    try {
      const snapshot: Omit<Snapshot, 'id'> = {
        name,
        createdAt: new Date().toISOString(),
        params,
        transmissionLoss: result.transmissionLoss,
        arrivalTimes: result.arrivalTimes,
        convergenceZones: result.convergenceZones,
        shadowZones: result.shadowZones,
        rayPaths: result.rayPaths,
        quantitativeData: result.quantitativeData,
      };
      
      const response = await fetch('/api/snapshots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(snapshot),
      });
      
      const data = await response.json();
      if (data.success) {
        await get().fetchSnapshots();
      }
    } catch (error) {
      console.error('Save snapshot failed:', error);
    }
  },

  loadSnapshot: (snapshot: Snapshot) => {
    set({
      params: snapshot.params,
      result: {
        params: snapshot.params,
        transmissionLoss: snapshot.transmissionLoss,
        arrivalTimes: snapshot.arrivalTimes,
        convergenceZones: snapshot.convergenceZones,
        shadowZones: snapshot.shadowZones || [],
        rayPaths: snapshot.rayPaths,
        maxDistance: SIMULATION_CONFIG.maxDistance,
        maxDepth: SIMULATION_CONFIG.maxDepth,
        quantitativeData: snapshot.quantitativeData || {
          tlAtSourceDepth: [],
          tlAtSelectedDepths: [],
          maxTL: 0,
          minTL: 0,
          avgTL: 0,
          shadowZoneBoundaries: [],
        },
      },
      selectedSnapshotId: snapshot.id ?? null,
      animationTime: 0,
    });
  },

  deleteSnapshot: async (id: number) => {
    try {
      const response = await fetch(`/api/snapshots/${id}`, {
        method: 'DELETE',
      });
      
      const data = await response.json();
      if (data.success) {
        await get().fetchSnapshots();
        if (get().selectedSnapshotId === id) {
          set({ selectedSnapshotId: null });
        }
      }
    } catch (error) {
      console.error('Delete snapshot failed:', error);
    }
  },

  fetchSnapshots: async () => {
    try {
      const response = await fetch('/api/snapshots');
      const data = await response.json();
      if (data.success && data.data) {
        set({ snapshots: data.data });
      }
    } catch (error) {
      console.error('Fetch snapshots failed:', error);
    }
  },

  setAnimationTime: (time: number) => {
    set({ animationTime: time });
  },

  setIsAnimating: (animating: boolean) => {
    set({ isAnimating: animating });
  },

  resetParams: () => {
    set({ params: { ...DEFAULT_OCEAN_PARAMS } });
  },
}));
