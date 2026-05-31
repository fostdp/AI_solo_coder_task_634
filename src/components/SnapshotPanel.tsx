import React, { useState, useEffect } from 'react';
import { Save, Trash2, Download, History, Calendar } from 'lucide-react';
import { useSimulationStore } from '../store/useSimulationStore';

const SnapshotPanel: React.FC = () => {
  const { result, snapshots, fetchSnapshots, saveSnapshot, loadSnapshot, deleteSnapshot, selectedSnapshotId } = useSimulationStore();
  const [snapshotName, setSnapshotName] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetchSnapshots();
  }, [fetchSnapshots]);

  const handleSave = async () => {
    if (!result || !snapshotName.trim()) return;
    setIsSaving(true);
    await saveSnapshot(snapshotName.trim());
    setSnapshotName('');
    setIsSaving(false);
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="bg-slate-900/90 backdrop-blur-sm rounded-lg border border-cyan-900/50 p-4 h-full flex flex-col">
      <div className="flex items-center gap-2 mb-4">
        <History className="w-5 h-5 text-cyan-400" />
        <h2 className="text-lg font-bold text-cyan-300" style={{ fontFamily: "'Orbitron', sans-serif" }}>
          声场快照
        </h2>
      </div>

      <div className="mb-4">
        <div className="flex gap-2 mb-2">
          <input
            type="text"
            placeholder="输入快照名称..."
            value={snapshotName}
            onChange={(e) => setSnapshotName(e.target.value)}
            className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 
                     placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            disabled={!result}
          />
          <button
            onClick={handleSave}
            disabled={!result || !snapshotName.trim() || isSaving}
            className="px-4 py-2 bg-cyan-600 text-white rounded-lg hover:bg-cyan-500 
                     transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            保存
          </button>
        </div>
        {!result && (
          <p className="text-xs text-slate-500">需要先计算声场数据才能保存快照</p>
        )}
      </div>

      <div className="flex-1 overflow-y-auto space-y-2">
        {snapshots.length === 0 ? (
          <div className="text-center py-8 text-slate-500">
            <Download className="w-10 h-10 mx-auto mb-2 opacity-50" />
            <p className="text-sm">暂无保存的快照</p>
          </div>
        ) : (
          snapshots.map((snapshot) => (
            <div
              key={snapshot.id}
              className={`p-3 rounded-lg border transition-all cursor-pointer ${
                selectedSnapshotId === snapshot.id
                  ? 'bg-cyan-900/30 border-cyan-500'
                  : 'bg-slate-800/50 border-slate-700 hover:border-slate-600'
              }`}
            >
              <div className="flex justify-between items-start mb-2">
                <div className="flex-1" onClick={() => loadSnapshot(snapshot)}>
                  <h3 className="text-sm font-medium text-slate-200 truncate">{snapshot.name}</h3>
                  <div className="flex items-center gap-1 text-xs text-slate-500 mt-1">
                    <Calendar className="w-3 h-3" />
                    {formatDate(snapshot.createdAt)}
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (snapshot.id) deleteSnapshot(snapshot.id);
                  }}
                  className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors"
                  title="删除快照"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs" onClick={() => loadSnapshot(snapshot)}>
                <div className="bg-slate-700/50 rounded px-2 py-1">
                  <span className="text-slate-500">频率:</span>
                  <span className="text-cyan-400 ml-1">{snapshot.params.frequency}Hz</span>
                </div>
                <div className="bg-slate-700/50 rounded px-2 py-1">
                  <span className="text-slate-500">深度:</span>
                  <span className="text-cyan-400 ml-1">{snapshot.params.sourceDepth}m</span>
                </div>
                <div className="bg-slate-700/50 rounded px-2 py-1">
                  <span className="text-slate-500">声线:</span>
                  <span className="text-green-400 ml-1">{snapshot.rayPaths.length}条</span>
                </div>
                <div className="bg-slate-700/50 rounded px-2 py-1">
                  <span className="text-slate-500">汇聚区:</span>
                  <span className="text-amber-400 ml-1">{snapshot.convergenceZones.length}个</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default SnapshotPanel;
