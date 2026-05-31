import { useState, useEffect } from 'react';
import { ThreeDBathymetry } from './ThreeDBathymetry';
import { ThreeDRays } from './ThreeDRays';
import type { OceanParams, RayPath } from '../../../shared/types';
import { useSimulationStore } from '../../store/useSimulationStore';
import { Download, Layers, Settings, RotateCcw } from 'lucide-react';

export function ThreeDView() {
  const { params, result: acousticResult } = useSimulationStore();
  const [viewMode, setViewMode] = useState<'terrain' | 'rays' | 'combined'>('terrain');
  const [containerSize, setContainerSize] = useState({ width: 800, height: 500 });

  useEffect(() => {
    const updateSize = () => {
      const container = document.getElementById('three-d-container');
      if (container) {
        const rect = container.getBoundingClientRect();
        setContainerSize({
          width: Math.max(600, rect.width - 32),
          height: Math.max(400, Math.min(600, rect.width * 0.6)),
        });
      }
    };

    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const exportAsJSON = () => {
    if (!acousticResult) return;

    const data = {
      params,
      acousticResult,
      timestamp: Date.now(),
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `acoustic-snapshot-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const fullParams: OceanParams & { rayPaths?: RayPath[] } = {
    ...params,
    rayPaths: acousticResult?.rayPaths || [],
  };

  return (
    <div className="bg-white rounded-xl shadow-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">三维声场可视化</h2>
          <p className="text-gray-500 mt-1">使用 Three.js 渲染的海底地形和声线传播</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={exportAsJSON}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            disabled={!acousticResult}
          >
            <Download className="w-4 h-4" />
            导出数据
          </button>
          <button
            onClick={() => window.location.reload()}
            className="flex items-center gap-2 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            重置视图
          </button>
        </div>
      </div>

      <div className="flex gap-4 mb-4">
        <button
          onClick={() => setViewMode('terrain')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
            viewMode === 'terrain'
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          <Layers className="w-4 h-4" />
          海底地形
        </button>
        <button
          onClick={() => setViewMode('rays')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
            viewMode === 'rays'
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          <Settings className="w-4 h-4" />
          声线传播
        </button>
        <button
          onClick={() => setViewMode('combined')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
            viewMode === 'combined'
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          <Layers className="w-4 h-4" />
          组合视图
        </button>
      </div>

      <div id="three-d-container" className="w-full">
        {viewMode === 'terrain' && (
          <div className="space-y-4">
            <ThreeDBathymetry
              params={fullParams}
              width={containerSize.width}
              height={containerSize.height}
              showRays={false}
            />
            <div className="text-sm text-gray-500 text-center">
              拖动旋转视图 | 滚轮缩放
            </div>
          </div>
        )}

        {viewMode === 'rays' && acousticResult && (
          <div className="space-y-4">
            <ThreeDRays
              rays={acousticResult.rayPaths || []}
              sourceDepth={params.sourceDepth}
              convergenceZones={acousticResult.convergenceZones}
              shadowZones={acousticResult.shadowZones}
              width={containerSize.width}
              height={containerSize.height}
              maxRays={30}
            />
            <div className="text-sm text-gray-500 text-center">
              拖动旋转视图 | 滚轮缩放 | 颜色表示声强（绿色强/红色弱）
            </div>
          </div>
        )}

        {viewMode === 'combined' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <h3 className="text-lg font-semibold text-gray-700 mb-2">海底地形</h3>
              <ThreeDBathymetry
                params={fullParams}
                width={containerSize.width / 2 - 16}
                height={containerSize.height}
                showRays={false}
              />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-700 mb-2">声线传播</h3>
              {acousticResult ? (
                <ThreeDRays
                  rays={acousticResult.rayPaths || []}
                  sourceDepth={params.sourceDepth}
                  convergenceZones={acousticResult.convergenceZones}
                  shadowZones={acousticResult.shadowZones}
                  width={containerSize.width / 2 - 16}
                  height={containerSize.height}
                  maxRays={20}
                />
              ) : (
                <div className="flex items-center justify-center bg-gray-100 rounded-lg h-[400px] text-gray-500">
                  请先运行模拟
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {acousticResult && (
        <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-blue-50 rounded-lg p-4">
            <div className="text-sm text-blue-600 font-medium">声线数量</div>
            <div className="text-2xl font-bold text-blue-800">
              {acousticResult.rayPaths?.length || 0}
            </div>
          </div>
          <div className="bg-green-50 rounded-lg p-4">
            <div className="text-sm text-green-600 font-medium">汇聚区数量</div>
            <div className="text-2xl font-bold text-green-800">
              {acousticResult.convergenceZones?.length || 0}
            </div>
          </div>
          <div className="bg-red-50 rounded-lg p-4">
            <div className="text-sm text-red-600 font-medium">声影区数量</div>
            <div className="text-2xl font-bold text-red-800">
              {acousticResult.shadowZones?.length || 0}
            </div>
          </div>
          <div className="bg-purple-50 rounded-lg p-4">
            <div className="text-sm text-purple-600 font-medium">平均传播损失</div>
            <div className="text-2xl font-bold text-purple-800">
              {acousticResult.quantitativeData?.avgTL?.toFixed(1) || 0} dB
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
