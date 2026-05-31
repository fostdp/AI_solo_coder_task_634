import { useEffect, useRef } from 'react';
import type { RayPath, ConvergenceZone, ShadowZone } from '../../../shared/types';
import { RayVisualizer3D } from './RayVisualizer3D';

interface ThreeDRaysProps {
  rays: RayPath[];
  sourceDepth: number;
  convergenceZones?: ConvergenceZone[];
  shadowZones?: ShadowZone[];
  width?: number;
  height?: number;
  maxRays?: number;
}

export function ThreeDRays({
  rays,
  sourceDepth,
  convergenceZones = [],
  shadowZones = [],
  width = 800,
  height = 600,
  maxRays = 50,
}: ThreeDRaysProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const visualizerRef = useRef<RayVisualizer3D | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    containerRef.current.innerHTML = '';
    const visualizer = new RayVisualizer3D(containerRef.current, {
      colorIntensity: true,
      tubeGeometry: false,
    });

    visualizer.addSource(sourceDepth);
    visualizer.addRays(rays, maxRays);
    visualizer.addConvergenceZones(convergenceZones);
    visualizer.addShadowZones(shadowZones);

    visualizerRef.current = visualizer;

    return () => {
      visualizer.destroy();
    };
  }, [rays, sourceDepth, convergenceZones, shadowZones, maxRays]);

  useEffect(() => {
    if (!visualizerRef.current) return;
    visualizerRef.current.resize(width, height);
  }, [width, height]);

  return (
    <div
      ref={containerRef}
      className="relative rounded-lg overflow-hidden"
      style={{ width, height }}
    />
  );
}
