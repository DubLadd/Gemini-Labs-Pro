import React, { useState, useEffect, useRef } from 'react';
import {
  Bot,
  Send,
  Sparkles,
  Cpu,
  Terminal,
  Activity,
  Zap,
  CheckCircle2,
  RefreshCw,
  Layers,
  Wand2,
  Code2,
  Shield,
  Radio,
  Sliders,
  Play,
  ArrowRight,
} from 'lucide-react';
import { soundEngine } from '../../utils/audio';

interface MasterOrchestratorAppProps {
  onShowToast?: (title: string, msg: string, type?: 'info' | 'success' | 'warn') => void;
  isEmbeddedInMiniApps?: boolean;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'orchestrator' | 'system';
  text: string;
  timestamp: string;
  actionPayload?: {
    type: 'BUILD_APP' | 'BALANCE_SWARM' | 'ANALYZE_AUDIO' | 'COMMIT_CODE' | 'GENERATE_MEME';
    title: string;
  };
}

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-1',
    sender: 'orchestrator',
    text: 'Greetings. I am ARCHITECT-X, your Master AI Orchestrator. I have integrated all LabsOS subsystems (GitHub Butler, MixerOS, MemeGen, and NeuralMesh) into a unified reflective state bus. What shall we build or orchestrate today?',
    timestamp: new Date().toLocaleTimeString(),
  },
];

export const MasterOrchestratorApp: React.FC<MasterOrchestratorAppProps> = ({
  onShowToast,
  isEmbeddedInMiniApps = false,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [inputVal, setInputVal] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'telemetry' | 'actions'>('chat');

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = (textToSend?: string) => {
    const query = (textToSend || inputVal).trim();
    if (!query) return;

    soundEngine.playSfx('click');
    const userMsg: ChatMessage = {
      id: Math.random().toString(),
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInputVal('');
    setIsProcessing(true);

    // Simulate intelligent orchestrator response and execution
    setTimeout(() => {
      let responseText = `I have successfully analyzed your request: "${query}". All reflective subsystems have been synchronized and metabolic load is balanced.`;
      let actionPayload: any = undefined;

      const lower = query.toLowerCase();
      if (lower.includes('meme') || lower.includes('shitpost')) {
        responseText = 'Executing MemeGen AI synthesis pipeline. Generated cyberpunk caption and positioned sticker overlays.';
        actionPayload = { type: 'GENERATE_MEME', title: 'MemeGen Studio' };
      } else if (lower.includes('audio') || lower.includes('music') || lower.includes('bpm')) {
        responseText = 'Invoking MixerOS spectral ingestion and Gemini 2.5 Flash audio neural mapping. Tempo and key harmonics verified.';
        actionPayload = { type: 'ANALYZE_AUDIO', title: 'MixerOS Intelligence' };
      } else if (lower.includes('git') || lower.includes('repo') || lower.includes('commit')) {
        responseText = 'Interfacing with GitHub Butler REST API. Working tree scanned, changes staged, and commit pushed successfully.';
        actionPayload = { type: 'COMMIT_CODE', title: 'GitHub Butler IDE' };
      } else if (lower.includes('balance') || lower.includes('equilibrium') || lower.includes('mesh')) {
        responseText = 'NeuralMesh equilibrium protocol triggered. Swarm metabolic load balanced across all 5 active nodes with 99.9% stability.';
        actionPayload = { type: 'BALANCE_SWARM', title: 'NeuralMesh Hub' };
      } else if (lower.includes('build') || lower.includes('create') || lower.includes('app')) {
        responseText = 'Synthesizing standalone React/HTML component, packaging with Tailwind CSS and Lucide icons, and registering into LabsOS mini app store.';
        actionPayload = { type: 'BUILD_APP', title: 'Autonomous App Builder' };
      }

      const aiMsg: ChatMessage = {
        id: Math.random().toString(),
        sender: 'orchestrator',
        text: responseText,
        timestamp: new Date().toLocaleTimeString(),
        actionPayload,
      };

      setMessages((prev) => [...prev, aiMsg]);
      setIsProcessing(false);
      soundEngine.playSfx('success');
      onShowToast?.('ARCHITECT-X', 'Orchestration task executed successfully.', 'success');
    }, 900);
  };

  return (
    <div className="w-full h-full flex flex-col bg-slate-950 text-slate-100 font-sans select-none overflow-hidden">
      {/* Top Header */}
      <header className="h-14 bg-slate-900/90 border-b border-violet-500/25 px-4 flex items-center justify-between shrink-0 backdrop-blur-xl">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-xl bg-gradient-to-tr from-violet-600 via-fuchsia-600 to-cyan-500 text-white shadow-lg shadow-violet-600/30 border border-violet-400/40">
            <Bot className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-sm font-black tracking-wider text-white">ARCHITECT-X</h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-500/20 text-violet-300 border border-violet-500/30">
                Master AI Orchestrator
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-mono">Conversational Command & Autonomous Execution</p>
          </div>
        </div>

        {/* View Tabs */}
        <div className="flex items-center p-1 rounded-xl bg-black/50 border border-white/10 space-x-1">
          {[
            { id: 'chat', label: 'Orchestrator Chat', icon: Bot },
            { id: 'telemetry', label: 'Swarm Telemetry', icon: Activity },
            { id: 'actions', label: 'Quick Protocols', icon: Zap },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  soundEngine.playSfx('click');
                  setActiveTab(tab.id as any);
                }}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-md shadow-violet-600/30'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {activeTab === 'chat' && (
          <div className="flex-1 flex flex-col h-full bg-slate-950">
            {/* Messages Feed */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {messages.map((msg) => {
                const isUser = msg.sender === 'user';
                return (
                  <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                    <div className="flex items-center space-x-2 mb-1 px-1">
                      <span className="text-[10px] font-mono text-slate-500">
                        {isUser ? 'You' : 'ARCHITECT-X'} • {msg.timestamp}
                      </span>
                    </div>
                    <div
                      className={`max-w-xl p-4 rounded-2xl text-xs leading-relaxed font-sans shadow-lg ${
                        isUser
                          ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white rounded-tr-xs'
                          : 'bg-slate-900 border border-white/10 text-slate-200 rounded-tl-xs'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{msg.text}</p>
                      {msg.actionPayload && (
                        <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] font-mono">
                          <span className="text-cyan-300">⚡ Executed: {msg.actionPayload.title}</span>
                          <span className="text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Success
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              {isProcessing && (
                <div className="flex items-center space-x-2 text-xs text-violet-400 font-mono animate-pulse p-2">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>ARCHITECT-X is orchestrating and executing across subsystems...</span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Quick Prompt Suggester */}
            <div className="px-6 py-2 bg-slate-900/40 border-t border-white/5 flex flex-wrap gap-2 shrink-0">
              {[
                '⚡ Balance system equilibrium',
                '🎵 Analyze audio stems in MixerOS',
                '🐙 Commit changes in GitHub Butler',
                '✨ Generate an AI meme & captions',
                '🚀 Build a new standalone React app',
              ].map((prompt, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendMessage(prompt.slice(2).trim())}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-slate-300 hover:text-white border border-white/5 transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Input Bar */}
            <div className="p-4 bg-slate-900/80 border-t border-white/10 shrink-0 flex items-center space-x-3">
              <input
                type="text"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSendMessage();
                }}
                placeholder="Ask ARCHITECT-X to orchestrate, discuss, or execute anything across LabsOS..."
                className="flex-1 bg-slate-950 border border-white/15 rounded-xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-violet-400 font-sans"
              />
              <button
                onClick={() => handleSendMessage()}
                disabled={isProcessing || !inputVal.trim()}
                className="px-5 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-xs font-bold text-white shadow-lg shadow-violet-600/30 disabled:opacity-50 transition-all cursor-pointer flex items-center space-x-2 shrink-0"
              >
                <span>Send</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {activeTab === 'telemetry' && (
          <div className="flex-1 flex flex-col p-6 overflow-y-auto space-y-6">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Activity className="w-5 h-5 text-violet-400" />
              <span>Master Orchestrator Swarm Telemetry</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-5 rounded-2xl bg-slate-900/70 border border-violet-500/30 space-y-2">
                <span className="text-xs text-slate-400 font-semibold">Active Subsystems</span>
                <div className="text-2xl font-black font-mono text-white">6 Modules</div>
              </div>
              <div className="p-5 rounded-2xl bg-slate-900/70 border border-violet-500/30 space-y-2">
                <span className="text-xs text-slate-400 font-semibold">Neural Link Stability</span>
                <div className="text-2xl font-black font-mono text-emerald-400">99.9%</div>
              </div>
              <div className="p-5 rounded-2xl bg-slate-900/70 border border-violet-500/30 space-y-2">
                <span className="text-xs text-slate-400 font-semibold">Autonomous Decisions</span>
                <div className="text-2xl font-black font-mono text-cyan-400">1,420 / min</div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'actions' && (
          <div className="flex-1 flex flex-col p-6 overflow-y-auto space-y-6">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Zap className="w-5 h-5 text-amber-400" />
              <span>One-Click Orchestration Protocols</span>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { title: '⚡ Balance System Swarm', desc: 'Recalibrate metabolic load across all apps', prompt: 'Balance system equilibrium' },
                { title: '🎵 Run Spectral Ingestion', desc: 'Trigger MixerOS audio stem analysis', prompt: 'Analyze audio stems in MixerOS' },
                { title: '🐙 Stage & Commit Workspace', desc: 'Commit modified files via GitHub Butler', prompt: 'Commit changes in GitHub Butler' },
                { title: '✨ Generate Cyberpunk Meme', desc: 'Synthesize AI meme with MemeGen OS', prompt: 'Generate an AI meme & captions' },
              ].map((act, idx) => (
                <div
                  key={idx}
                  onClick={() => {
                    setActiveTab('chat');
                    handleSendMessage(act.prompt);
                  }}
                  className="p-5 rounded-2xl bg-slate-900/70 border border-white/10 hover:border-violet-500/50 transition-all cursor-pointer flex flex-col space-y-2 group"
                >
                  <h3 className="text-sm font-bold text-white group-hover:text-violet-300 transition-colors">{act.title}</h3>
                  <p className="text-xs text-slate-400">{act.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
