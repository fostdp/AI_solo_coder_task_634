import React, { useRef, useEffect, useCallback } from 'react';
import { useSimulationStore } from '../store/useSimulationStore';
import type { BathymetryPoint, RayPath, ConvergenceZone, ShadowZone } from '../../shared/types';

interface AcousticCanvasProps {
  width: number;
  height: number;
}

const AcousticCanvas: React.FC<AcousticCanvasProps> = ({ width, height }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();
  const { params, result, animationTime, isAnimating, setAnimationTime } = useSimulationStore();

  const maxDistance = result?.maxDistance || 10000;
  const maxDepth = result?.maxDepth || 4000;

  const toCanvasX = useCallback((distance: number) => {
    return (distance / maxDistance) * width;
  }, [maxDistance, width]);

  const toCanvasY = useCallback((depth: number) => {
    return (depth / maxDepth) * height;
  }, [maxDepth, height]);

  const drawBathymetry = useCallback((ctx: CanvasRenderingContext2D, bathymetry: BathymetryPoint[]) => {
    ctx.beginPath();
    ctx.moveTo(0, height);
    
    for (let i = 0; i < bathymetry.length; i++) {
      const x = toCanvasX(bathymetry[i].distance);
      const y = toCanvasY(bathymetry[i].depth);
      
      if (i === 0) {
        ctx.lineTo(x, y);
      } else {
        const prevX = toCanvasX(bathymetry[i - 1].distance);
        const prevY = toCanvasY(bathymetry[i - 1].depth);
        const cpX = (prevX + x) / 2;
        ctx.quadraticCurveTo(prevX, prevY, cpX, (prevY + y) / 2);
      }
    }
    
    const lastPoint = bathymetry[bathymetry.length - 1];
    ctx.lineTo(toCanvasX(lastPoint.distance), toCanvasY(lastPoint.depth));
    ctx.lineTo(width, toCanvasY(lastPoint.depth));
    ctx.lineTo(width, height);
    ctx.closePath();
    
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, 'rgba(30, 60, 90, 0.3)');
    gradient.addColorStop(0.5, 'rgba(20, 40, 60, 0.6)');
    gradient.addColorStop(1, 'rgba(10, 20, 30, 0.9)');
    ctx.fillStyle = gradient;
    ctx.fill();
    
    ctx.beginPath();
    ctx.moveTo(0, toCanvasY(bathymetry[0].depth));
    for (let i = 1; i < bathymetry.length; i++) {
      const x = toCanvasX(bathymetry[i].distance);
      const y = toCanvasY(bathymetry[i].depth);
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#4a90a4';
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [width, height, toCanvasX, toCanvasY]);

  const drawSurface = useCallback((ctx: CanvasRenderingContext2D) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 30);
    gradient.addColorStop(0, 'rgba(100, 200, 255, 0.4)');
    gradient.addColorStop(1, 'rgba(50, 150, 200, 0.1)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, 30);
    
    ctx.beginPath();
    ctx.moveTo(0, 25);
    for (let x = 0; x <= width; x += 20) {
      const y = 25 + Math.sin(x * 0.05 + Date.now() * 0.001) * 3;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(100, 200, 255, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [width]);

  const drawSource = useCallback((ctx: CanvasRenderingContext2D, sourceDepth: number) => {
    const x = toCanvasX(0);
    const y = toCanvasY(sourceDepth);
    
    const time = Date.now() * 0.002;
    for (let i = 0; i < 3; i++) {
      const radius = 10 + i * 15 + (time % 30);
      const alpha = Math.max(0, 0.5 - (radius / 60) * 0.5);
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(0, 188, 212, ${alpha})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    const sourceGradient = ctx.createRadialGradient(x, y, 0, x, y, 8);
    sourceGradient.addColorStop(0, '#00bcd4');
    sourceGradient.addColorStop(1, '#006064');
    ctx.fillStyle = sourceGradient;
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    ctx.fillStyle = '#00bcd4';
    ctx.font = '12px monospace';
    ctx.fillText(`声源 ${sourceDepth}m`, x + 15, y + 4);
  }, [toCanvasX, toCanvasY]);

  const drawRays = useCallback((ctx: CanvasRenderingContext2D, rays: RayPath[], animTime: number) => {
    const maxTime = Math.max(...rays.map(r => r.travelTime), 1);
    const currentProgress = (animTime % maxTime) / maxTime;
    
    rays.forEach((ray, index) => {
      if (ray.points.length < 2) return;
      
      const totalSegments = ray.points.length - 1;
      const visibleSegments = Math.floor(totalSegments * currentProgress);
      
      if (visibleSegments < 1) return;
      
      const hue = (index / rays.length) * 60 + 180;
      const alpha = 0.3 + ray.intensity * 0.7;
      
      ctx.beginPath();
      ctx.moveTo(toCanvasX(ray.points[0].x), toCanvasY(ray.points[0].y));
      
      for (let i = 1; i <= visibleSegments && i < ray.points.length; i++) {
        ctx.lineTo(toCanvasX(ray.points[i].x), toCanvasY(ray.points[i].y));
      }
      
      if (visibleSegments < totalSegments) {
        const t = (totalSegments * currentProgress) % 1;
        const p1 = ray.points[visibleSegments];
        const p2 = ray.points[Math.min(visibleSegments + 1, ray.points.length - 1)];
        const x = p1.x + (p2.x - p1.x) * t;
        const y = p1.y + (p2.y - p1.y) * t;
        ctx.lineTo(toCanvasX(x), toCanvasY(y));
      }
      
      ctx.strokeStyle = `hsla(${hue}, 80%, 60%, ${alpha})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      
      if (visibleSegments > 0 && visibleSegments < ray.points.length) {
        const lastIdx = Math.min(visibleSegments, ray.points.length - 1);
        const headX = toCanvasX(ray.points[lastIdx].x);
        const headY = toCanvasY(ray.points[lastIdx].y);
        
        ctx.beginPath();
        ctx.arc(headX, headY, 3, 0, Math.PI * 2);
        ctx.fillStyle = `hsl(${hue}, 100%, 70%)`;
        ctx.fill();
      }
    });
  }, [toCanvasX, toCanvasY]);

  const drawConvergenceZones = useCallback((ctx: CanvasRenderingContext2D, zones: ConvergenceZone[]) => {
    const time = Date.now() * 0.001;
    
    zones.forEach((zone, index) => {
      const x1 = toCanvasX(zone.startDistance);
      const x2 = toCanvasX(zone.endDistance);
      const y = toCanvasY(zone.depth);
      
      const pulseAlpha = 0.2 + Math.sin(time * 2 + index) * 0.1;
      const gradient = ctx.createLinearGradient(x1, y - 50, x1, y + 50);
      gradient.addColorStop(0, `rgba(76, 175, 80, 0)`);
      gradient.addColorStop(0.5, `rgba(76, 175, 80, ${pulseAlpha})`);
      gradient.addColorStop(1, `rgba(76, 175, 80, 0)`);
      
      ctx.fillStyle = gradient;
      ctx.fillRect(x1, y - 100, x2 - x1, 200);
      
      ctx.strokeStyle = `rgba(76, 175, 80, 0.6)`;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      ctx.stroke();
      ctx.setLineDash([]);
      
      ctx.fillStyle = 'rgba(76, 175, 80, 0.8)';
      ctx.font = '11px monospace';
      ctx.fillText(`汇聚区 ${index + 1}`, x1 + 5, y - 10);
    });
  }, [toCanvasX, toCanvasY]);

  const drawShadowZones = useCallback((ctx: CanvasRenderingContext2D, zones: ShadowZone[]) => {
    zones.forEach((zone, index) => {
      const x1 = toCanvasX(zone.startDistance);
      const x2 = toCanvasX(zone.endDistance);
      const y1 = toCanvasY(zone.topDepth);
      const y2 = toCanvasY(zone.bottomDepth);

      const gradient = ctx.createLinearGradient(x1, y1, x2, y2);
      gradient.addColorStop(0, 'rgba(255, 100, 100, 0.15)');
      gradient.addColorStop(0.5, 'rgba(255, 50, 50, 0.25)');
      gradient.addColorStop(1, 'rgba(255, 100, 100, 0.15)');
      ctx.fillStyle = gradient;
      ctx.fillRect(x1, y1, x2 - x1, y2 - y1);

      ctx.strokeStyle = 'rgba(255, 100, 100, 0.5)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 4]);
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
      ctx.setLineDash([]);

      const reasonText = zone.reason === 'refraction' ? '折射影区' : 
                         zone.reason === 'bottom_shadow' ? '海底影区' : '焦散影区';
      ctx.fillStyle = 'rgba(255, 150, 150, 0.9)';
      ctx.font = '10px monospace';
      ctx.fillText(`影区${index + 1}:${reasonText}`, x1 + 5, y1 + 12);
    });
  }, [toCanvasX, toCanvasY]);

  const drawGrid = useCallback((ctx: CanvasRenderingContext2D) => {
    ctx.strokeStyle = 'rgba(100, 150, 200, 0.15)';
    ctx.lineWidth = 1;
    
    const numXGrids = 10;
    for (let i = 0; i <= numXGrids; i++) {
      const x = (i / numXGrids) * width;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
      
      const distance = (i / numXGrids) * maxDistance;
      ctx.fillStyle = 'rgba(150, 200, 255, 0.6)';
      ctx.font = '10px monospace';
      ctx.fillText(`${(distance / 1000).toFixed(1)}km`, x + 2, height - 5);
    }
    
    const numYGrids = 8;
    for (let i = 0; i <= numYGrids; i++) {
      const y = (i / numYGrids) * height;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
      
      const depth = (i / numYGrids) * maxDepth;
      ctx.fillStyle = 'rgba(150, 200, 255, 0.6)';
      ctx.font = '10px monospace';
      ctx.fillText(`${depth.toFixed(0)}m`, 5, y + 12);
    }
  }, [width, height, maxDistance, maxDepth]);

  const drawTransmissionLoss = useCallback((ctx: CanvasRenderingContext2D, tlData: number[][]) => {
    if (!tlData || tlData.length === 0) return;
    
    const depthSteps = tlData.length;
    const distSteps = tlData[0].length;
    
    const cellWidth = width / distSteps;
    const cellHeight = height / depthSteps;
    
    for (let d = 0; d < depthSteps; d++) {
      for (let r = 0; r < distSteps; r++) {
        const tl = tlData[d][r];
        const normalizedTl = Math.min(1, tl / 100);
        
        const hue = 240 - normalizedTl * 180;
        const saturation = 70;
        const lightness = 30 + (1 - normalizedTl) * 40;
        
        ctx.fillStyle = `hsla(${hue}, ${saturation}%, ${lightness}%, 0.4)`;
        ctx.fillRect(r * cellWidth, d * cellHeight, cellWidth + 1, cellHeight + 1);
      }
    }
  }, [width, height]);

  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    ctx.clearRect(0, 0, width, height);
    
    const bgGradient = ctx.createLinearGradient(0, 0, 0, height);
    bgGradient.addColorStop(0, '#0a1628');
    bgGradient.addColorStop(0.5, '#0d1f3c');
    bgGradient.addColorStop(1, '#050d18');
    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, width, height);
    
    drawGrid(ctx);
    
    if (result?.transmissionLoss) {
      drawTransmissionLoss(ctx, result.transmissionLoss);
    }
    
    drawSurface(ctx);
    drawBathymetry(ctx, params.bathymetry);
    
    if (result?.convergenceZones) {
      drawConvergenceZones(ctx, result.convergenceZones);
    }
    
    if (result?.shadowZones) {
      drawShadowZones(ctx, result.shadowZones);
    }
    
    if (result?.rayPaths) {
      drawRays(ctx, result.rayPaths, animationTime);
    }
    
    drawSource(ctx, params.sourceDepth);
    
  }, [width, height, params, result, animationTime, drawGrid, drawSurface, drawBathymetry, drawSource, drawRays, drawConvergenceZones, drawShadowZones, drawTransmissionLoss]);

  useEffect(() => {
    let lastTime = performance.now();
    
    const animate = (currentTime: number) => {
      const deltaTime = currentTime - lastTime;
      lastTime = currentTime;
      
      if (isAnimating) {
        setAnimationTime(animationTime + deltaTime * 0.001);
      }
      
      render();
      animationRef.current = requestAnimationFrame(animate);
    };
    
    animationRef.current = requestAnimationFrame(animate);
    
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isAnimating, animationTime, setAnimationTime, render]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="rounded-lg border border-cyan-900/50"
      style={{ background: '#0a1628' }}
    />
  );
};

export default AcousticCanvas;
