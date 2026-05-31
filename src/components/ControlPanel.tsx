import React, { useState } from 'react';
import { Play, Pause, RotateCcw, Settings, Waves, Gauge, Target, Layers } from 'lucide-react';
import { useSimulationStore } from '../store/useSimulationStore';
import type { SoundSpeedPoint, BottomType, BottomAcousticParams } from '../../shared/types';
import { BOTTOM_ACOUSTIC_PARAMS } from '../../shared/defaults';

const ControlPanel: React.FC = () => {
  const {
    params,
    setParams,
    calculate,
    calculateLocal,
    isCalculating,
    isAnimating,
    setIsAnimating,
    resetParams,
  } = useSimulationStore();

  const [activeTab, setActiveTab] = useState<'basic' | 'profile'>('basic');

  const handleFrequencyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setParams({ frequency: parseFloat(e.target.value) });
  };

  const handleSourceDepthChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setParams({ sourceDepth: parseFloat(e.target.value) });
  };

  const handleBottomTypeChange = (type: BottomType) => {
    const acousticParams = BOTTOM_ACOUSTIC_PARAMS[type];
    setParams({ 
      bottomType: type, 
      bottomAcousticParams: acousticParams,
      bottomLoss: Math.round(acousticParams.reflectivity * 10)
    });
  };

  const handleBottomLossChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setParams({ bottomLoss: parseFloat(e.target.value) });
  };

  const handleSurfaceLossChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setParams({ surfaceLoss: parseFloat(e.target.value) });
  };

  const handleProfilePointChange = (index: number, field: 'depth' | 'speed', value: number) => {
    const newProfile = [...params.soundSpeedProfile];
    newProfile[index] = { ...newProfile[index], [field]: value };
    newProfile.sort((a, b) => a.depth - b.depth);
    setParams({ soundSpeedProfile: newProfile });
  };

  const addProfilePoint = () => {
    const newProfile = [...params.soundSpeedProfile];
    const maxDepth = Math.max(...newProfile.map(p => p.depth));
    const avgSpeed = newProfile.reduce((sum, p) => sum + p.speed, 0) / newProfile.length;
    newProfile.push({ depth: maxDepth + 500, speed: avgSpeed });
    newProfile.sort((a, b) => a.depth - b.depth);
    setParams({ soundSpeedProfile: newProfile });
  };

  const removeProfilePoint = (index: number) => {
    if (params.soundSpeedProfile.length <= 3) return;
    const newProfile = params.soundSpeedProfile.filter((_, i) => i !== index);
    setParams({ soundSpeedProfile: newProfile });
  };

  return (
    <div className="bg-slate-900/90 backdrop-blur-sm rounded-lg border border-cyan-900/50 p-4 h-full overflow-y-auto">
      <div className="flex items-center gap-2 mb-4">
        <Settings className="w-5 h-5 text-cyan-400" />
        <h2 className="text-lg font-bold text-cyan-300" style={{ fontFamily: "'Orbitron', sans-serif" }}>
          参数控制
        </h2>
      </div>

      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setActiveTab('basic')}
          className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition-all ${
            activeTab === 'basic'
              ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-500/30'
              : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
          }`}
        >
          <Waves className="w-4 h-4 inline mr-1" />
          基础参数
        </button>
        <button
          onClick={() => setActiveTab('profile')}
          className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition-all ${
            activeTab === 'profile'
              ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-500/30'
              : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
          }`}
        >
          <Gauge className="w-4 h-4 inline mr-1" />
          声速剖面
        </button>
      </div>

      {activeTab === 'basic' && (
        <div className="space-y-5">
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-sm text-slate-300 flex items-center gap-1">
                <Target className="w-4 h-4 text-cyan-400" />
                信号频率
              </label>
              <span className="text-cyan-400 font-mono text-sm">{params.frequency} Hz</span>
            </div>
            <input
              type="range"
              min="100"
              max="10000"
              step="100"
              value={params.frequency}
              onChange={handleFrequencyChange}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
            />
            <div className="flex justify-between text-xs text-slate-500">
              <span>100Hz</span>
              <span>10kHz</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-sm text-slate-300">声源深度</label>
              <span className="text-cyan-400 font-mono text-sm">{params.sourceDepth} m</span>
            </div>
            <input
              type="range"
              min="10"
              max="3000"
              step="10"
              value={params.sourceDepth}
              onChange={handleSourceDepthChange}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
            />
            <div className="flex justify-between text-xs text-slate-500">
              <span>10m</span>
              <span>3000m</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-sm text-slate-300 flex items-center gap-1">
                <Layers className="w-4 h-4 text-amber-400" />
                底质类型
              </label>
              <span className="text-amber-400 font-mono text-sm capitalize">{params.bottomType}</span>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {(['mud', 'silt', 'sand', 'gravel', 'rock'] as BottomType[]).map((type) => (
                <button
                  key={type}
                  onClick={() => handleBottomTypeChange(type)}
                  className={`py-1.5 px-1 text-xs rounded transition-all ${
                    params.bottomType === type
                      ? 'bg-amber-600 text-white shadow-lg shadow-amber-500/30'
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                  }`}
                >
                  {type === 'mud' ? '泥' : type === 'silt' ? '粉砂' : type === 'sand' ? '砂' : type === 'gravel' ? '砾' : '岩'}
                </button>
              ))}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              声速: {params.bottomAcousticParams.soundSpeed}m/s | 密度: {params.bottomAcousticParams.density}kg/m³
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-sm text-slate-300">海底损失</label>
                <span className="text-cyan-400 font-mono text-sm">{params.bottomLoss} dB</span>
              </div>
              <input
                type="range"
                min="0"
                max="20"
                step="0.5"
                value={params.bottomLoss}
                onChange={handleBottomLossChange}
                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-orange-500"
              />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-sm text-slate-300">海面损失</label>
                <span className="text-cyan-400 font-mono text-sm">{params.surfaceLoss} dB</span>
              </div>
              <input
                type="range"
                min="0"
                max="10"
                step="0.5"
                value={params.surfaceLoss}
                onChange={handleSurfaceLossChange}
                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
            </div>
          </div>

          <div className="pt-2 space-y-3">
            <button
              onClick={calculate}
              disabled={isCalculating}
              className="w-full py-3 px-4 bg-gradient-to-r from-cyan-600 to-blue-600 text-white font-bold rounded-lg 
                       hover:from-cyan-500 hover:to-blue-500 transition-all shadow-lg shadow-cyan-500/30
                       disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isCalculating ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  计算中...
                </>
              ) : (
                <>
                  <Waves className="w-5 h-5" />
                  开始计算
                </>
              )}
            </button>

            <div className="flex gap-2">
              <button
                onClick={() => setIsAnimating(!isAnimating)}
                className={`flex-1 py-2 px-3 rounded-lg font-medium transition-all flex items-center justify-center gap-2 ${
                  isAnimating
                    ? 'bg-orange-600 text-white hover:bg-orange-500'
                    : 'bg-green-600 text-white hover:bg-green-500'
                }`}
              >
                {isAnimating ? (
                  <><Pause className="w-4 h-4" /> 暂停动画</>
                ) : (
                  <><Play className="w-4 h-4" /> 播放动画</>
                )}
              </button>
              <button
                onClick={resetParams}
                className="py-2 px-3 bg-slate-700 text-slate-300 rounded-lg hover:bg-slate-600 transition-all"
                title="重置参数"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            <button
              onClick={calculateLocal}
              disabled={isCalculating}
              className="w-full py-2 px-3 bg-slate-700 text-slate-300 rounded-lg hover:bg-slate-600 
                       transition-all text-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              本地快速计算
            </button>
          </div>
        </div>
      )}

      {activeTab === 'profile' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <span className="text-sm text-slate-300">声速剖面节点</span>
            <button
              onClick={addProfilePoint}
              className="text-xs bg-cyan-600 text-white px-2 py-1 rounded hover:bg-cyan-500 transition-colors"
            >
              + 添加节点
            </button>
          </div>

          <div className="space-y-2 max-h-80 overflow-y-auto">
            {params.soundSpeedProfile.map((point, index) => (
              <div key={index} className="bg-slate-800/50 rounded-lg p-3 border border-slate-700">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs text-slate-400">节点 {index + 1}</span>
                  {params.soundSpeedProfile.length > 3 && (
                    <button
                      onClick={() => removeProfilePoint(index)}
                      className="text-xs text-red-400 hover:text-red-300"
                    >
                      删除
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-slate-500">深度 (m)</label>
                    <input
                      type="number"
                      value={point.depth}
                      onChange={(e) => handleProfilePointChange(index, 'depth', parseFloat(e.target.value) || 0)}
                      className="w-full bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-cyan-300 font-mono
                               focus:outline-none focus:border-cyan-500"
                      min="0"
                      max="5000"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500">声速 (m/s)</label>
                    <input
                      type="number"
                      value={point.speed}
                      onChange={(e) => handleProfilePointChange(index, 'speed', parseFloat(e.target.value) || 1450)}
                      className="w-full bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-cyan-300 font-mono
                               focus:outline-none focus:border-cyan-500"
                      min="1400"
                      max="1600"
                      step="1"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-700">
            <p className="text-xs text-slate-500">
              提示: 声速剖面描述了海水中声速随深度的变化，是影响声线传播轨迹的关键因素。
              典型的深海声速剖面存在一个声速极小值层（SOFAR声道）。
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default ControlPanel;
