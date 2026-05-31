import React, { useState, useEffect } from 'react';
import { Waves, Info, Box, Square } from 'lucide-react';
import AcousticCanvas from '../components/AcousticCanvas';
import ControlPanel from '../components/ControlPanel';
import DataCharts from '../components/DataCharts';
import SnapshotPanel from '../components/SnapshotPanel';
import { ThreeDView } from '../components/three/ThreeDView';

const Home: React.FC = () => {
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 500 });
  const [showInfo, setShowInfo] = useState(false);
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');

  useEffect(() => {
    const updateSize = () => {
      const container = document.getElementById('canvas-container');
      if (container) {
        const rect = container.getBoundingClientRect();
        setCanvasSize({
          width: Math.max(600, rect.width - 32),
          height: Math.max(400, Math.min(600, window.innerHeight * 0.5)),
        });
      }
    };

    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white">
      <header className="border-b border-cyan-900/50 bg-slate-900/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-cyan-500/30">
              <Waves className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 to-blue-400" 
                  style={{ fontFamily: "'Orbitron', sans-serif" }}>
                水声传播模拟器
              </h1>
              <p className="text-xs text-slate-500">Underwater Acoustic Propagation Simulator</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={() => setShowInfo(!showInfo)}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 transition-colors text-slate-400 hover:text-cyan-400"
              title="关于"
            >
              <Info className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {showInfo && (
        <div className="bg-cyan-900/20 border-b border-cyan-900/50 p-4">
          <div className="container mx-auto text-sm text-slate-300">
            <p className="mb-2">
              <strong className="text-cyan-400">功能说明：</strong>本模拟器基于射线理论和简正波模型，
              模拟声波在海洋环境中的传播规律。
            </p>
            <p>
              调节左侧参数并点击"开始计算"，即可观察声线路径、传播损失和汇聚区分布。
              计算结果可保存为快照以便后续对比分析。
            </p>
          </div>
        </div>
      )}

      <main className="container mx-auto px-4 py-6">
        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-12 lg:col-span-3 space-y-4">
            <div className="h-[calc(100vh-200px)] min-h-[500px]">
              <ControlPanel />
            </div>
          </div>

          <div className="col-span-12 lg:col-span-6 space-y-4">
            <div className="flex gap-2 mb-2">
              <button
                onClick={() => setViewMode('2d')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                  viewMode === '2d'
                    ? 'bg-cyan-600 text-white'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                }`}
              >
                <Square className="w-4 h-4" />
                二维视图
              </button>
              <button
                onClick={() => setViewMode('3d')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                  viewMode === '3d'
                    ? 'bg-cyan-600 text-white'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                }`}
              >
                <Box className="w-4 h-4" />
                三维视图
              </button>
            </div>

            <div id="canvas-container" className="bg-slate-900/50 rounded-lg border border-cyan-900/50 p-4">
              <div className="flex justify-center">
                {viewMode === '2d' ? (
                  <AcousticCanvas width={canvasSize.width} height={canvasSize.height} />
                ) : (
                  <ThreeDView />
                )}
              </div>
            </div>
            
            {viewMode === '2d' && (
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-900/50 rounded-lg border border-cyan-900/50 p-4">
                  <h3 className="text-sm font-medium text-slate-400 mb-3">计算方法</h3>
                  <div className="space-y-2 text-xs text-slate-500">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-cyan-500" />
                      <span>射线理论 (Ray Theory)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-blue-500" />
                      <span>简正波模型 (Normal Mode)</span>
                    </div>
                  </div>
                </div>
                <div className="bg-slate-900/50 rounded-lg border border-cyan-900/50 p-4">
                  <h3 className="text-sm font-medium text-slate-400 mb-3">图例说明</h3>
                  <div className="space-y-2 text-xs text-slate-500">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-1 rounded bg-gradient-to-r from-cyan-500 to-blue-500" />
                      <span>声线路径</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-2 rounded bg-green-500/50" />
                      <span>汇聚区</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="col-span-12 lg:col-span-3 space-y-4">
            <div className="h-[400px] min-h-[350px]">
              <DataCharts />
            </div>
            <div className="h-[calc(100vh-650px)] min-h-[250px]">
              <SnapshotPanel />
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-800 mt-8 py-4 text-center text-xs text-slate-600">
        <p>水声传播声纳信号模拟器 © 2024 | 基于海洋声学理论</p>
      </footer>
    </div>
  );
};

export default Home;