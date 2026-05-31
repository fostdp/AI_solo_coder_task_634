import { useEffect, useRef } from 'react';
import type { OceanParams, RayPath } from '../../../shared/types';
import { Bathymetry3D } from './Bathymetry3D';

interface ThreeDBathymetryProps {
  params: OceanParams & { rayPaths?: RayPath[] };
  width?: number;
  height?: number;
  showRays?: boolean;
}

export function ThreeDBathymetry({ params, width = 800, height = 600, showRays = true }: ThreeDBathymetryProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const bathymetry3DRef = useRef<Bathymetry3D | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    containerRef.current.innerHTML = '';
    const bathymetry3D = new Bathymetry3D(containerRef.current, {
      width,
      height,
      depthScale: 0.3,
      colorScheme: 'ocean',
    });

    bathymetry3D.createTerrain(params.bathymetry);
    bathymetry3D.createWaterSurface();
    bathymetry3D.createSource(params.sourceDepth);

    if (showRays && params.rayPaths) {
      bathymetry3D.addRays(params.rayPaths, 20);
    }

    bathymetry3DRef.current = bathymetry3D;

    return () => {
      bathymetry3D.destroy();
    };
  }, [params, width, height, showRays]);

  useEffect(() => {
    if (!bathymetry3DRef.current) return;

    bathymetry3DRef.current.resize(width, height);
  }, [width, height]);

  return (
    <div
      ref={containerRef}
      className="relative rounded-lg overflow-hidden"
      style={{ width, height }}
    />
  );
}
