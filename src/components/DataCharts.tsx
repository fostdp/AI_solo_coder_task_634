import React, { useMemo, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { useSimulationStore } from '../store/useSimulationStore';
import { BarChart3, LineChart, Clock, Radio } from 'lucide-react';

const DataCharts: React.FC = () => {
  const { result, params } = useSimulationStore();
  const [activeChart, setActiveChart] = useState<'tl' | 'time' | 'profile'>('tl');

  const tlChartOption = useMemo(() => {
    if (!result?.transmissionLoss) {
      return {
        title: { text: '传播损失曲线', textStyle: { color: '#94a3b8', fontSize: 14 } },
        backgroundColor: 'transparent',
        xAxis: { type: 'category', data: [] },
        yAxis: { type: 'value' },
        series: [],
      };
    }

    const tlData = result.transmissionLoss;
    const depthIndex = Math.floor((params.sourceDepth / result.maxDepth) * tlData.length);
    const tlAtSourceDepth = tlData[Math.min(depthIndex, tlData.length - 1)];
    
    const distances = tlAtSourceDepth.map((_, i) => 
      ((i / (tlAtSourceDepth.length - 1)) * result.maxDistance / 1000).toFixed(1)
    );

    return {
      backgroundColor: 'transparent',
      title: {
        text: `传播损失 (深度 ${params.sourceDepth}m)`,
        textStyle: { color: '#94a3b8', fontSize: 14, fontWeight: 'normal' },
        left: 'center',
      },
      grid: { left: '15%', right: '10%', top: '18%', bottom: '15%' },
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(15, 23, 42, 0.9)',
        borderColor: '#0ea5e9',
        textStyle: { color: '#e2e8f0' },
        formatter: (params: any) => {
          return `距离: ${params[0].axisValue} km<br/>传播损失: ${params[0].value.toFixed(1)} dB`;
        },
      },
      xAxis: {
        type: 'category',
        data: distances,
        name: '距离 (km)',
        nameTextStyle: { color: '#64748b' },
        axisLine: { lineStyle: { color: '#334155' } },
        axisLabel: { color: '#94a3b8', fontSize: 10 },
      },
      yAxis: {
        type: 'value',
        name: '传播损失 (dB)',
        nameTextStyle: { color: '#64748b' },
        axisLine: { lineStyle: { color: '#334155' } },
        axisLabel: { color: '#94a3b8', fontSize: 10 },
        splitLine: { lineStyle: { color: '#1e293b' } },
      },
      series: [{
        type: 'line',
        data: tlAtSourceDepth,
        smooth: true,
        symbol: 'none',
        lineStyle: {
          width: 2,
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 1, y2: 0,
            colorStops: [
              { offset: 0, color: '#06b6d4' },
              { offset: 1, color: '#3b82f6' },
            ],
          },
        },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(6, 182, 212, 0.3)' },
              { offset: 1, color: 'rgba(6, 182, 212, 0)' },
            ],
          },
        },
      }],
    };
  }, [result, params.sourceDepth]);

  const timeChartOption = useMemo(() => {
    if (!result?.arrivalTimes || result.arrivalTimes.length === 0) {
      return {
        title: { text: '到达时延分布', textStyle: { color: '#94a3b8', fontSize: 14 } },
        backgroundColor: 'transparent',
        xAxis: { type: 'category', data: [] },
        yAxis: { type: 'value' },
        series: [],
      };
    }

    const times = result.arrivalTimes;
    const binCount = 30;
    const minTime = Math.min(...times);
    const maxTime = Math.max(...times);
    const binWidth = (maxTime - minTime) / binCount;
    
    const bins: number[] = new Array(binCount).fill(0);
    times.forEach(t => {
      const binIndex = Math.min(Math.floor((t - minTime) / binWidth), binCount - 1);
      bins[binIndex]++;
    });

    const binLabels = bins.map((_, i) => 
      (minTime + (i + 0.5) * binWidth).toFixed(2)
    );

    return {
      backgroundColor: 'transparent',
      title: {
        text: '声线到达时延分布',
        textStyle: { color: '#94a3b8', fontSize: 14, fontWeight: 'normal' },
        left: 'center',
      },
      grid: { left: '15%', right: '10%', top: '18%', bottom: '15%' },
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(15, 23, 42, 0.9)',
        borderColor: '#10b981',
        textStyle: { color: '#e2e8f0' },
        formatter: (params: any) => {
          return `时延: ${params[0].axisValue} s<br/>声线数量: ${params[0].value}`;
        },
      },
      xAxis: {
        type: 'category',
        data: binLabels,
        name: '到达时间 (s)',
        nameTextStyle: { color: '#64748b' },
        axisLine: { lineStyle: { color: '#334155' } },
        axisLabel: { color: '#94a3b8', fontSize: 10, interval: 4 },
      },
      yAxis: {
        type: 'value',
        name: '声线数量',
        nameTextStyle: { color: '#64748b' },
        axisLine: { lineStyle: { color: '#334155' } },
        axisLabel: { color: '#94a3b8', fontSize: 10 },
        splitLine: { lineStyle: { color: '#1e293b' } },
      },
      series: [{
        type: 'bar',
        data: bins,
        itemStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: '#10b981' },
              { offset: 1, color: '#059669' },
            ],
          },
          borderRadius: [3, 3, 0, 0],
        },
      }],
    };
  }, [result]);

  const profileChartOption = useMemo(() => {
    const profile = params.soundSpeedProfile;
    
    return {
      backgroundColor: 'transparent',
      title: {
        text: '声速剖面',
        textStyle: { color: '#94a3b8', fontSize: 14, fontWeight: 'normal' },
        left: 'center',
      },
      grid: { left: '15%', right: '10%', top: '18%', bottom: '15%' },
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(15, 23, 42, 0.9)',
        borderColor: '#f59e0b',
        textStyle: { color: '#e2e8f0' },
        formatter: (params: any) => {
          return `深度: ${params[0].axisValue} m<br/>声速: ${params[0].value} m/s`;
        },
      },
      xAxis: {
        type: 'value',
        name: '声速 (m/s)',
        nameTextStyle: { color: '#64748b' },
        axisLine: { lineStyle: { color: '#334155' } },
        axisLabel: { color: '#94a3b8', fontSize: 10 },
        splitLine: { lineStyle: { color: '#1e293b' } },
        min: 1450,
        max: 1580,
      },
      yAxis: {
        type: 'category',
        data: profile.map(p => p.depth),
        name: '深度 (m)',
        nameTextStyle: { color: '#64748b' },
        axisLine: { lineStyle: { color: '#334155' } },
        axisLabel: { color: '#94a3b8', fontSize: 10 },
        inverse: true,
      },
      series: [{
        type: 'line',
        data: profile.map(p => p.speed),
        smooth: true,
        symbol: 'circle',
        symbolSize: 8,
        lineStyle: {
          width: 2,
          color: '#f59e0b',
        },
        itemStyle: {
          color: '#f59e0b',
          borderColor: '#78350f',
          borderWidth: 2,
        },
      }],
    };
  }, [params.soundSpeedProfile]);

  if (!result) {
    return (
      <div className="bg-slate-900/90 backdrop-blur-sm rounded-lg border border-cyan-900/50 p-4 h-full flex items-center justify-center">
        <div className="text-center text-slate-500">
          <Radio className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p className="text-sm">请先点击"开始计算"生成声场数据</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-900/90 backdrop-blur-sm rounded-lg border border-cyan-900/50 p-4 h-full flex flex-col">
      <div className="flex items-center gap-2 mb-4">
        <BarChart3 className="w-5 h-5 text-cyan-400" />
        <h2 className="text-lg font-bold text-cyan-300" style={{ fontFamily: "'Orbitron', sans-serif" }}>
          数据可视化
        </h2>
      </div>

      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setActiveChart('tl')}
          className={`flex-1 py-1.5 px-2 rounded text-xs font-medium transition-all ${
            activeChart === 'tl'
              ? 'bg-cyan-600 text-white'
              : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
          }`}
        >
          <LineChart className="w-3 h-3 inline mr-1" />
          传播损失
        </button>
        <button
          onClick={() => setActiveChart('time')}
          className={`flex-1 py-1.5 px-2 rounded text-xs font-medium transition-all ${
            activeChart === 'time'
              ? 'bg-green-600 text-white'
              : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
          }`}
        >
          <Clock className="w-3 h-3 inline mr-1" />
          时延分布
        </button>
        <button
          onClick={() => setActiveChart('profile')}
          className={`flex-1 py-1.5 px-2 rounded text-xs font-medium transition-all ${
            activeChart === 'profile'
              ? 'bg-amber-600 text-white'
              : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
          }`}
        >
          <Radio className="w-3 h-3 inline mr-1" />
          声速剖面
        </button>
      </div>

      <div className="flex-1 min-h-0">
        {activeChart === 'tl' && (
          <ReactECharts option={tlChartOption} style={{ height: '100%', minHeight: '200px' }} />
        )}
        {activeChart === 'time' && (
          <ReactECharts option={timeChartOption} style={{ height: '100%', minHeight: '200px' }} />
        )}
        {activeChart === 'profile' && (
          <ReactECharts option={profileChartOption} style={{ height: '100%', minHeight: '200px' }} />
        )}
      </div>

      <div className="mt-4 pt-4 border-t border-slate-700 grid grid-cols-2 gap-3">
        <div className="bg-slate-800/50 rounded p-2">
          <div className="text-xs text-slate-500 mb-1">声线数量</div>
          <div className="text-lg font-mono text-cyan-400">{result.rayPaths.length}</div>
        </div>
        <div className="bg-slate-800/50 rounded p-2">
          <div className="text-xs text-slate-500 mb-1">汇聚区数量</div>
          <div className="text-lg font-mono text-green-400">{result.convergenceZones.length}</div>
        </div>
        <div className="bg-slate-800/50 rounded p-2">
          <div className="text-xs text-slate-500 mb-1">声影区数量</div>
          <div className="text-lg font-mono text-red-400">{result.shadowZones?.length || 0}</div>
        </div>
        <div className="bg-slate-800/50 rounded p-2">
          <div className="text-xs text-slate-500 mb-1">平均传播损失</div>
          <div className="text-sm font-mono text-amber-400">{result.quantitativeData?.avgTL?.toFixed(1) || 0} dB</div>
        </div>
        <div className="bg-slate-800/50 rounded p-2">
          <div className="text-xs text-slate-500 mb-1">最大距离</div>
          <div className="text-sm font-mono text-blue-400">{(result.maxDistance / 1000).toFixed(1)} km</div>
        </div>
        <div className="bg-slate-800/50 rounded p-2">
          <div className="text-xs text-slate-500 mb-1">最大深度</div>
          <div className="text-sm font-mono text-blue-400">{(result.maxDepth / 1000).toFixed(1)} km</div>
        </div>
        {result.quantitativeData && (
          <>
            <div className="bg-slate-800/50 rounded p-2">
              <div className="text-xs text-slate-500 mb-1">最小TL</div>
              <div className="text-sm font-mono text-green-400">{result.quantitativeData.minTL.toFixed(1)} dB</div>
            </div>
            <div className="bg-slate-800/50 rounded p-2">
              <div className="text-xs text-slate-500 mb-1">最大TL</div>
              <div className="text-sm font-mono text-red-400">{result.quantitativeData.maxTL.toFixed(1)} dB</div>
            </div>
          </>
        )}
      </div>
      
      {result.shadowZones && result.shadowZones.length > 0 && (
        <div className="mt-3 pt-3 border-t border-slate-700">
          <div className="text-xs text-slate-500 mb-2">声影区详情</div>
          <div className="space-y-1 max-h-20 overflow-y-auto">
            {result.shadowZones.map((zone, index) => (
              <div key={index} className="text-xs bg-red-900/20 rounded px-2 py-1 flex justify-between">
                <span className="text-red-400">
                  影区{index + 1}: {(zone.startDistance / 1000).toFixed(1)}-{(zone.endDistance / 1000).toFixed(1)}km
                </span>
                <span className="text-slate-500">
                  {zone.reason === 'refraction' ? '折射' : zone.reason === 'bottom_shadow' ? '海底' : '焦散'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default DataCharts;
