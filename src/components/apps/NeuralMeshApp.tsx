import React, { useState, useEffect } from 'react';
import {
  Network,
  Cpu,
  Activity,
  Zap,
  RefreshCw,
  Share2,
  Sliders,
  CheckCircle2,
  Shield,
  Layers,
  Terminal,
  Sparkles,
  ArrowRight,
  Radio,
  Boxes,
  Lock,
  Unlock,
} from 'lucide-react';
import { soundEngine } from '../../utils/audio';

interface NeuralMeshAppProps {
  onShowToast?: (title: string, msg: string, type?: 'info' | 'success' | 'warn') => void;
  isEmbeddedInMiniApps?: boolean;
}

interface SubsystemNode {
  id: string;
  name: string;
  category: 'Core' | 'Audio' | 'Code' | 'Media' | 'Storage';
  status: 'OPTIMAL' | 'BALANCED' | 'THROTTLED';
  cpuLoad: number;
  memoryUsage: number;
  reflectionSync: boolean;
  activePipes: string[];
}

export const NeuralMeshApp: React.FC<NeuralMeshAppProps> = ({
  onShowToast,
  isEmbeddedInMiniApps = false,
}) => {
  const [nodes, setNodes] = useState<SubsystemNode[]>([
    {
      id: 'orchestrator',
      name: 'ARCHITECT-X // Master AI [HIGH PRIORITY]',
      category: 'Core',
      status: 'OPTIMAL',
      cpuLoad: 16,
      memoryUsage: 62,
      reflectionSync: true,
      activePipes: ['Global Metabolic Bus', 'Subsystem Telemetry'],
    },
    {
      id: 'mixeros',
      name: 'MixerOS Audio Intelligence [HIGH PRIORITY]',
      category: 'Audio',
      status: 'OPTIMAL',
      cpuLoad: 38,
      memoryUsage: 74,
      reflectionSync: true,
      activePipes: ['GitHub Butler (Stems)', 'Neural Audio Engine'],
    },
    {
      id: 'github_butler',
      name: 'GitHub Butler IDE',
      category: 'Code',
      status: 'OPTIMAL',
      cpuLoad: 14,
      memoryUsage: 52,
      reflectionSync: true,
      activePipes: ['MixerOS (Audio Sync)', 'MemeGen (Meme PRs)'],
    },
    {
      id: 'meme_gen',
      name: 'MemeGen OS Studio',
      category: 'Media',
      status: 'BALANCED',
      cpuLoad: 8,
      memoryUsage: 35,
      reflectionSync: true,
      activePipes: ['FilesApp (Gallery Export)'],
    },
    {
      id: 'files',
      name: 'Labs File Explorer',
      category: 'Storage',
      status: 'OPTIMAL',
      cpuLoad: 4,
      memoryUsage: 22,
      reflectionSync: true,
      activePipes: ['All Subsystems (Virtual FS)'],
    },
    {
      id: 'terminal',
      name: 'Labs Shell Terminal',
      category: 'Core',
      status: 'OPTIMAL',
      cpuLoad: 6,
      memoryUsage: 28,
      reflectionSync: true,
      activePipes: ['NeuralMesh Bus'],
    },
  ]);

  const [globalEquilibrium, setGlobalEquilibrium] = useState<number>(98.6);
  const [isAutoBalancing, setIsAutoBalancing] = useState<boolean>(true);
  const [meshLogs, setMeshLogs] = useState<string[]>([
    '[00:00:01] LabsNeuralMesh bus initialized across 5 active subsystems.',
    '[00:00:05] Reflective awareness handshakes established. Metabolic state synchronized.',
    '[00:00:12] Cross-app collaboration pipes active: Audio telemetry feeding visualizers.',
  ]);

  // Periodic equilibrium fluctuation simulation
  useEffect(() => {
    let interval: any;
    if (isAutoBalancing) {
      interval = setInterval(() => {
        setNodes((prev) =>
          prev.map((n) => {
            const cpuDelta = (Math.random() - 0.5) * 4;
            const newCpu = Math.max(2, Math.min(60, Math.round(n.cpuLoad + cpuDelta)));
            return {
              ...n,
              cpuLoad: newCpu,
              status: newCpu > 40 ? 'THROTTLED' : newCpu > 20 ? 'BALANCED' : 'OPTIMAL',
            };
          })
        );
        setGlobalEquilibrium((prev) => Number((98 + (Math.random() - 0.5) * 1.5).toFixed(2)));
      }, 3000);
    }
    return () => clearInterval(interval);
  }, [isAutoBalancing]);

  const handleToggleSync = (id: string) => {
    soundEngine.playSfx('click');
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id === id) {
          const nextState = !n.reflectionSync;
          setMeshLogs((logs) => [
            `[${new Date().toLocaleTimeString()}] Subsystem "${n.name}" reflection sync ${nextState ? 'ENABLED' : 'DISABLED'}.`,
            ...logs,
          ]);
          onShowToast?.('Reflective State', `${n.name} sync status: ${nextState ? 'Active' : 'Isolated'}`, 'info');
          return { ...n, reflectionSync: nextState };
        }
        return n;
      })
    );
  };

  const handleForceEquilibrium = () => {
    soundEngine.playSfx('success');
    setNodes((prev) =>
      prev.map((n) => ({
        ...n,
        cpuLoad: Math.round(5 + Math.random() * 12),
        status: 'OPTIMAL',
        reflectionSync: true,
      }))
    );
    setGlobalEquilibrium(99.9);
    setMeshLogs((prev) => [
      `[${new Date().toLocaleTimeString()}] ⚡ Forced metabolic equilibrium across all swarm nodes. Variance stabilized.`,
      ...prev,
    ]);
    onShowToast?.('NeuralMesh', 'Forced system equilibrium and balanced all metabolic loads.', 'success');
  };

  return (
    <div className="w-full h-full flex flex-col bg-slate-950 text-slate-100 font-sans select-none overflow-hidden">
      {/* Top Header */}
      <header className="h-14 bg-slate-900/90 border-b border-cyan-500/20 px-4 flex items-center justify-between shrink-0 backdrop-blur-xl">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-xl bg-gradient-to-tr from-cyan-500 via-teal-500 to-indigo-600 text-slate-950 font-black shadow-lg shadow-cyan-500/30 border border-cyan-400/35">
            <Network className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-sm font-black tracking-wider text-white">NeuralMesh OS</h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                Equilibrium Hub v3.0
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-mono">Reflective State Bus & Cross-App Collaboration</p>
          </div>
        </div>

        {/* Global Controls */}
        <div className="flex items-center space-x-3">
          <div className="hidden sm:flex items-center space-x-2 px-3 py-1 rounded-lg bg-black/50 border border-white/10 text-xs font-mono">
            <span className="text-slate-400">Equilibrium Index:</span>
            <span className="text-cyan-400 font-bold">{globalEquilibrium}%</span>
          </div>
          <button
            onClick={handleForceEquilibrium}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-600 hover:from-cyan-400 hover:to-teal-500 text-xs font-bold text-slate-950 shadow-md shadow-cyan-500/30 flex items-center space-x-1.5 transition-all cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Balance Swarm</span>
          </button>
        </div>
      </header>

      {/* Main Workspace Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar: Subsystem Nodes */}
        <aside className="w-80 bg-slate-900/70 border-r border-white/10 flex flex-col shrink-0 overflow-y-auto p-4 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <span className="text-xs font-bold text-slate-300 flex items-center gap-2">
              <Boxes className="w-4 h-4 text-cyan-400" />
              <span>Reflective Subsystems ({nodes.length})</span>
            </span>
            <span className="text-[10px] text-emerald-400 font-mono">Live Mesh</span>
          </div>

          <div className="space-y-2.5">
            {nodes.map((node) => (
              <div
                key={node.id}
                className="p-3.5 rounded-xl bg-black/40 border border-white/10 flex flex-col space-y-2.5 hover:border-cyan-500/40 transition-all"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">{node.name}</span>
                  <button
                    onClick={() => handleToggleSync(node.id)}
                    className={`p-1 rounded-lg transition-colors cursor-pointer ${
                      node.reflectionSync ? 'bg-cyan-500/20 text-cyan-300' : 'bg-rose-500/20 text-rose-300'
                    }`}
                    title={node.reflectionSync ? 'Reflective Sync Active' : 'Isolated'}
                  >
                    {node.reflectionSync ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                  <div className="p-2 rounded bg-white/5 flex flex-col">
                    <span className="text-slate-400 text-[10px]">CPU Load</span>
                    <span className="text-cyan-400 font-bold">{node.cpuLoad}%</span>
                  </div>
                  <div className="p-2 rounded bg-white/5 flex flex-col">
                    <span className="text-slate-400 text-[10px]">Memory</span>
                    <span className="text-teal-400 font-bold">{node.memoryUsage}%</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 text-[10px] text-slate-400 font-mono">
                  <span>Status:</span>
                  <span
                    className={`font-bold px-1.5 py-0.5 rounded ${
                      node.status === 'OPTIMAL'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : node.status === 'BALANCED'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {node.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Center Canvas / Collaboration Topology & Telemetry Logs */}
        <main className="flex-1 flex flex-col p-6 overflow-y-auto space-y-6 bg-slate-950">
          {/* Header Description */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Activity className="w-5 h-5 text-cyan-400" />
                <span>Cross-App Collaboration & Metabolic Equilibrium</span>
              </h2>
              <p className="text-xs text-slate-400">
                Every app in LabsOS broadcasts its metabolic load and state into the unified neural bus, enabling self-balancing and collaborative workflows.
              </p>
            </div>
            <div className="flex items-center space-x-2">
              <span className="px-3 py-1 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-mono">
                Autonomic Swarm: Active
              </span>
            </div>
          </div>

          {/* Collaboration Pipes Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 rounded-2xl bg-slate-900/70 border border-cyan-500/30 space-y-3 shadow-xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-cyan-300 flex items-center gap-2">
                  <Share2 className="w-4 h-4 text-cyan-400" />
                  <span>Audio → Code & Media Pipe</span>
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] bg-cyan-500/20 text-cyan-300 font-mono">Active</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                MixerOS audio telemetry and neural BPM/Key mappings stream directly into GitHub Butler and MemeGen OS to synchronize visualizer assets and commit metadata.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900/70 border border-teal-500/30 space-y-3 shadow-xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-teal-300 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-teal-400" />
                  <span>Metabolic Load Balancing</span>
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] bg-teal-500/20 text-teal-300 font-mono">Autonomic</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                When memory or CPU threshold exceeds 70%, background Tesseract OCR and canvas frame rates throttle automatically to preserve battery and UI responsiveness.
              </p>
            </div>
          </div>

          {/* Neural Mesh Event Log */}
          <div className="flex-1 bg-black/60 border border-white/10 rounded-2xl p-4 font-mono text-xs flex flex-col min-h-[220px]">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10 text-slate-400">
              <span className="flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-cyan-400" />
                <span>Reflective State Bus Telemetry Log</span>
              </span>
              <span className="text-cyan-400">99.9% Reliable</span>
            </div>
            <div className="flex-1 overflow-y-auto space-y-1.5 text-slate-300">
              {meshLogs.map((log, i) => (
                <div key={i} className="flex items-start space-x-2">
                  <span className="text-cyan-500">◆</span>
                  <span className="leading-relaxed">{log}</span>
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};
