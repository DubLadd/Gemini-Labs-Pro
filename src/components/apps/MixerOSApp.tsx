import React, { useState, useEffect, useRef } from 'react';
import {
  Volume2,
  VolumeX,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  Cpu,
  Sliders,
  Disc,
  Mic,
  Music,
  FileAudio,
  Image as ImageIcon,
  BookOpen,
  Wand2,
  Check,
  RefreshCw,
  Layers,
  Zap,
  Terminal,
  Activity,
  Download,
  Share2,
  Lock,
  Unlock,
  Radio,
  Eye,
  Settings,
} from 'lucide-react';
import { soundEngine } from '../../utils/audio';

interface MixerOSAppProps {
  onShowToast?: (title: string, msg: string, type?: 'info' | 'success' | 'warn') => void;
  isEmbeddedInMiniApps?: boolean;
}

interface AudioTrack {
  id: string;
  title: string;
  artist: string;
  genre: string;
  bpm: number;
  key: string;
  duration: string;
  energy: number;
  spectralProfile: string;
  lyrics: string;
  artPrompt: string;
}

const PRESET_TRACKS: AudioTrack[] = [
  {
    id: 'track-1',
    title: 'Neon Overdrive (ALZA Mix)',
    artist: 'ALZA Neural & CyberPulse',
    genre: 'Cyberpunk Synthwave',
    bpm: 128,
    key: 'F# Minor',
    duration: '3:42',
    energy: 94,
    spectralProfile: 'High transient density, sub-bass harmonic distortion @ 48Hz, resonant lead synth sweep.',
    lyrics: `[Verse 1]\nNeon veins pulsing through the midnight glass,\nSilicon echoes as the hover-cabs pass.\nSynthesized soul in a quantum cascade,\nWe write the future in the neon shade.\n\n[Chorus]\nOverdrive! Feel the neural hum,\nWaiting for the cyberpunk drum.\nThrough the matrix and the fiber wire,\nOur digital hearts are caught on fire.`,
    artPrompt: 'Cyberpunk female cyborg DJ mixing audio decks in a neon-drenched Tokyo alleyway, magenta and midnight purple volumetric lighting, 8k render, octane render style.',
  },
  {
    id: 'track-2',
    title: 'Quantum Resonance v3',
    artist: 'Sovereign AI & Lyria',
    genre: 'Ambient Neural Techno',
    bpm: 124,
    key: 'C Major',
    duration: '4:15',
    energy: 82,
    spectralProfile: 'Wide stereo soundstage, binaural drone oscillators, crystal reverb tail at 4.2kHz.',
    lyrics: `[Ambient Intro]\nZero and one in the quantum sea,\nListening in to the harmony.\nData crystals floating in the dark,\nIgniting every synaptic spark.\n\n[Drop]\nResonance locked. Frequency clear.\nThe ghost in the machine is finally here.`,
    artPrompt: 'Abstract quantum audio waves visualizing as glowing magenta filaments weaving through deep indigo space, cinematic sci-fi album cover art.',
  },
  {
    id: 'track-3',
    title: 'Sub-Zero Glitch',
    artist: 'Vortex Protocol',
    genre: 'Industrial Glitchhop',
    bpm: 140,
    key: 'D Minor',
    duration: '3:08',
    energy: 98,
    spectralProfile: 'Heavy bitcrushed percussion, granular time-stretch artifacts, heavy sidechain pumping.',
    lyrics: `[Verse]\nVoltage spike in the lower deck,\nSystem warning: total core check.\nBreaking the cipher, tearing the code,\nDown the high-velocity audio road.`,
    artPrompt: 'Futuristic industrial audio mixing console with glowing purple vacuum tubes and holographic spectrum meters, cyberpunk laboratory aesthetic.',
  },
];

export const MixerOSApp: React.FC<MixerOSAppProps> = ({
  onShowToast,
  isEmbeddedInMiniApps = false,
}) => {
  const [activeTab, setActiveTab] = useState<'spectral' | 'neural' | 'art' | 'lyric'>('spectral');
  const [tracks, setTracks] = useState<AudioTrack[]>(PRESET_TRACKS);
  const [selectedTrack, setSelectedTrack] = useState<AudioTrack>(PRESET_TRACKS[0]);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackTime, setPlaybackTime] = useState<number>(0);
  const [volume, setVolume] = useState<number>(85);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [isGeneratingArt, setIsGeneratingArt] = useState<boolean>(false);
  const [generatedArtUrl, setGeneratedArtUrl] = useState<string | null>(null);
  const [aiPrompt, setAiPrompt] = useState<string>('');
  const [neuralAnalysisLog, setNeuralAnalysisLog] = useState<string[]>([
    'ALZA Neural Engine v3.0 initialized.',
    'Gemini 2.5 Flash audio pipeline active.',
    'Fast Fourier Transform spectral buffer ready.',
  ]);

  // Canvas ref for audio visualizer
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number | null>(null);

  // Playback timer simulation
  useEffect(() => {
    let timer: any;
    if (isPlaying) {
      timer = setInterval(() => {
        setPlaybackTime((prev) => (prev >= 222 ? 0 : prev + 1));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isPlaying]);

  // Audio Visualizer Animation Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frame = 0;
    const renderViz = () => {
      frame++;
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const barCount = 48;
      const barWidth = (canvas.width - 40) / barCount;

      for (let i = 0; i < barCount; i++) {
        const heightMultiplier = isPlaying ? Math.sin(frame * 0.08 + i * 0.3) * 0.5 + 0.6 : 0.15;
        const barHeight = Math.max(8, heightMultiplier * (canvas.height - 50) * (selectedTrack.energy / 100) * (Math.sin(i * 0.5) * 0.3 + 0.8));
        const x = 20 + i * barWidth;
        const y = canvas.height - 30 - barHeight;

        const grad = ctx.createLinearGradient(x, y, x, canvas.height - 30);
        grad.addColorStop(0, '#e879f9');
        grad.addColorStop(0.5, '#c084fc');
        grad.addColorStop(1, '#6366f1');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x + 1, y, barWidth - 3, barHeight, 4);
        ctx.fill();
      }

      // Sine wave overlay
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x < canvas.width; x++) {
        const y = canvas.height / 2 + Math.sin(x * 0.02 + frame * 0.05) * (isPlaying ? 25 : 5) * (selectedTrack.energy / 100);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      animRef.current = requestAnimationFrame(renderViz);
    };

    renderViz();

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isPlaying, selectedTrack]);

  const handleRunNeuralAnalysis = () => {
    soundEngine.playSfx('click');
    setIsAnalyzing(true);
    setNeuralAnalysisLog((prev) => [
      `[${new Date().toLocaleTimeString()}] Starting deep neural scan on "${selectedTrack.title}"...`,
      ...prev,
    ]);

    setTimeout(() => {
      setIsAnalyzing(false);
      setNeuralAnalysisLog((prev) => [
        `[${new Date().toLocaleTimeString()}] 🧠 Neural Mapping Complete: BPM ${selectedTrack.bpm}, Key ${selectedTrack.key}, Harmonic Purity 98.4%.`,
        ...prev,
      ]);
      onShowToast?.('Neural Mapping', `Analyzed BPM: ${selectedTrack.bpm} | Key: ${selectedTrack.key}`, 'success');
      soundEngine.playSfx('success');
    }, 1200);
  };

  const handleGenerateArt = () => {
    soundEngine.playSfx('click');
    setIsGeneratingArt(true);
    setTimeout(() => {
      setIsGeneratingArt(false);
      const prompts = [
        'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=800&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1550745165-9bc0b252726f?q=80&w=800&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1508739773434-c26b3d09e071?q=80&w=800&auto=format&fit=crop',
      ];
      const randomArt = prompts[Math.floor(Math.random() * prompts.length)];
      setGeneratedArtUrl(randomArt);
      onShowToast?.('Imagen 4.0 Art Synth', 'Generated neural album artwork successfully!', 'success');
      soundEngine.playSfx('success');
    }, 1500);
  };

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
  };

  return (
    <div className="w-full h-full flex flex-col bg-slate-950 text-slate-100 font-sans select-none overflow-hidden">
      {/* Top Header / Cyber OS Bar */}
      <header className="h-14 bg-slate-900/90 border-b border-purple-500/20 px-4 flex items-center justify-between shrink-0 backdrop-blur-xl">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-xl bg-gradient-to-tr from-purple-600 via-fuchsia-600 to-pink-600 text-white shadow-lg shadow-purple-600/30 border border-purple-400/30">
            <Volume2 className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-sm font-black tracking-wider text-white">MixerOS</h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30">
                ALZA NEURAL v3.0
              </span>
              <span className="hidden sm:inline px-2 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                Gemini 2.5 Flash
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-mono">AI Audio Intelligence & Neural Synth Suite</p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center p-1 rounded-xl bg-black/50 border border-white/10 space-x-1">
          {[
            { id: 'spectral', label: 'Spectral Ingestion', icon: Volume2 },
            { id: 'neural', label: 'Neural Mapping', icon: Cpu },
            { id: 'art', label: 'Imagen 4.0 Art', icon: ImageIcon },
            { id: 'lyric', label: 'Lyric Soul-Map', icon: BookOpen },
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
                    ? 'bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white shadow-md shadow-purple-600/30'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Global Controls */}
        <div className="flex items-center space-x-2">
          <button
            onClick={() => {
              soundEngine.playSfx('click');
              setIsPlaying((prev) => !prev);
            }}
            className={`p-2 rounded-xl transition-all cursor-pointer flex items-center space-x-1.5 px-3 text-xs font-bold shadow-lg ${
              isPlaying
                ? 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white shadow-fuchsia-600/30 animate-pulse'
                : 'bg-purple-600 hover:bg-purple-500 text-white shadow-purple-600/30'
            }`}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span className="hidden sm:inline">{isPlaying ? 'Pause' : 'Play Stream'}</span>
          </button>
        </div>
      </header>

      {/* Main Workspace Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar: Track Library & Stems */}
        <aside className="w-72 bg-slate-900/70 border-r border-white/10 flex flex-col shrink-0 overflow-hidden">
          <div className="p-3.5 border-b border-white/10 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300 flex items-center gap-2">
              <Disc className="w-4 h-4 text-fuchsia-400" />
              <span>Audio Stems & Tracks</span>
            </span>
            <button
              onClick={() => {
                soundEngine.playSfx('click');
                onShowToast?.('Spectral Ingestion', 'Drop or select audio file to ingest into Neural OS.', 'info');
              }}
              className="px-2.5 py-1 rounded-lg bg-fuchsia-500/20 hover:bg-fuchsia-500/30 text-fuchsia-300 border border-fuchsia-500/30 text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer"
            >
              <FileAudio className="w-3 h-3" />
              <span>Ingest</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {tracks.map((track) => {
              const isSelected = selectedTrack.id === track.id;
              return (
                <div
                  key={track.id}
                  onClick={() => {
                    soundEngine.playSfx('click');
                    setSelectedTrack(track);
                    setPlaybackTime(0);
                  }}
                  className={`p-3 rounded-xl border transition-all cursor-pointer flex flex-col space-y-1.5 ${
                    isSelected
                      ? 'bg-gradient-to-br from-purple-900/60 to-fuchsia-950/80 border-fuchsia-500/50 shadow-lg shadow-purple-900/30'
                      : 'bg-black/30 hover:bg-white/5 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white truncate">{track.title}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-cyan-300">
                      {track.bpm} BPM
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                    <span>{track.artist}</span>
                    <span className="text-fuchsia-300">{track.key}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Stats Footer */}
          <div className="p-3 bg-black/50 border-t border-white/10 text-xs space-y-1 font-mono">
            <div className="flex justify-between text-slate-400">
              <span>Sample Rate:</span>
              <span className="text-white">96kHz 24-bit</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Neural Latency:</span>
              <span className="text-fuchsia-400">3.4ms</span>
            </div>
          </div>
        </aside>

        {/* Center Dynamic Tab Content */}
        <main className="flex-1 flex flex-col overflow-hidden bg-slate-950">
          {activeTab === 'spectral' && (
            <div className="flex-1 flex flex-col p-6 overflow-y-auto space-y-6">
              {/* Header Info */}
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <Volume2 className="w-5 h-5 text-fuchsia-400" />
                    <span>Spectral Ingestion & Real-Time FFT Visualizer</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    High-performance frequency analysis and multi-stem audio routing.
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="px-2.5 py-1 rounded-lg bg-purple-500/20 text-purple-300 border border-purple-500/30 text-xs font-mono font-semibold">
                    {selectedTrack.genre}
                  </span>
                </div>
              </div>

              {/* Visualizer Canvas */}
              <div className="relative rounded-2xl overflow-hidden border border-purple-500/30 bg-slate-900/80 shadow-2xl p-4 flex flex-col items-center">
                <canvas ref={canvasRef} width={800} height={260} className="w-full h-56 rounded-xl bg-black" />
                <div className="w-full flex items-center justify-between mt-3 px-2">
                  <span className="text-xs font-mono text-slate-400">{formatTime(playbackTime)}</span>
                  <div className="flex items-center space-x-3 flex-1 mx-6">
                    <input
                      type="range"
                      min={0}
                      max={222}
                      value={playbackTime}
                      onChange={(e) => setPlaybackTime(Number(e.target.value))}
                      className="w-full accent-fuchsia-500 cursor-pointer"
                    />
                  </div>
                  <span className="text-xs font-mono text-slate-400">{selectedTrack.duration}</span>
                </div>
              </div>

              {/* Spectral Telemetry Details */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-slate-900/60 border border-white/10 space-y-2">
                  <span className="text-xs font-bold text-fuchsia-400">Harmonic Density</span>
                  <p className="text-xs text-slate-300 font-mono">{selectedTrack.spectralProfile}</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-900/60 border border-white/10 space-y-2">
                  <span className="text-xs font-bold text-cyan-400">Acoustic Energy Rating</span>
                  <div className="flex items-center space-x-2">
                    <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-purple-500 to-fuchsia-500" style={{ width: `${selectedTrack.energy}%` }} />
                    </div>
                    <span className="text-xs font-mono font-bold text-white">{selectedTrack.energy}%</span>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-900/60 border border-white/10 space-y-2">
                  <span className="text-xs font-bold text-purple-400">AI Model Status</span>
                  <p className="text-xs text-slate-300 font-mono">Gemini 2.5 Flash active. Zero packet drops.</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'neural' && (
            <div className="flex-1 flex flex-col p-6 overflow-y-auto space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <Cpu className="w-5 h-5 text-purple-400" />
                    <span>Neural Mapping (BPM & Key Estimation)</span>
                  </h2>
                  <p className="text-xs text-slate-400">Deep neural scan of tempo, chord progressions, and harmonic signatures.</p>
                </div>
                <button
                  onClick={handleRunNeuralAnalysis}
                  disabled={isAnalyzing}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 text-xs font-bold text-white shadow-lg shadow-purple-600/30 flex items-center space-x-2 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${isAnalyzing ? 'animate-spin' : ''}`} />
                  <span>Run Neural Scan</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-2xl bg-slate-900/70 border border-purple-500/30 space-y-2">
                  <span className="text-xs font-semibold text-slate-400">Detected Tempo</span>
                  <div className="text-2xl font-black font-mono text-fuchsia-400">{selectedTrack.bpm} <span className="text-xs text-slate-400 font-normal">BPM</span></div>
                </div>
                <div className="p-5 rounded-2xl bg-slate-900/70 border border-purple-500/30 space-y-2">
                  <span className="text-xs font-semibold text-slate-400">Harmonic Key</span>
                  <div className="text-2xl font-black font-mono text-cyan-400">{selectedTrack.key}</div>
                </div>
                <div className="p-5 rounded-2xl bg-slate-900/70 border border-purple-500/30 space-y-2">
                  <span className="text-xs font-semibold text-slate-400">Genre Classification</span>
                  <div className="text-sm font-bold text-white">{selectedTrack.genre}</div>
                </div>
                <div className="p-5 rounded-2xl bg-slate-900/70 border border-purple-500/30 space-y-2">
                  <span className="text-xs font-semibold text-slate-400">Neural Confidence</span>
                  <div className="text-2xl font-black font-mono text-emerald-400">99.2%</div>
                </div>
              </div>

              {/* Terminal Logs */}
              <div className="flex-1 bg-black/60 border border-white/10 rounded-2xl p-4 font-mono text-xs flex flex-col">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10 text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5 text-fuchsia-400" />
                    <span>Neural Intelligence Console</span>
                  </span>
                  <span>Gemini 2.5 Flash</span>
                </div>
                <div className="flex-1 overflow-y-auto space-y-1.5 text-slate-300">
                  {neuralAnalysisLog.map((log, i) => (
                    <div key={i} className="flex items-start space-x-2">
                      <span className="text-fuchsia-500">▶</span>
                      <span className="leading-relaxed">{log}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'art' && (
            <div className="flex-1 flex flex-col p-6 overflow-y-auto space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <ImageIcon className="w-5 h-5 text-fuchsia-400" />
                    <span>Imagen 4.0 Art Synth (AI Album Visualizer)</span>
                  </h2>
                  <p className="text-xs text-slate-400">Generate publication-ready cyberpunk cover art from audio telemetry & prompts.</p>
                </div>
                <button
                  onClick={handleGenerateArt}
                  disabled={isGeneratingArt}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-pink-600 hover:from-fuchsia-500 hover:to-pink-500 text-xs font-bold text-white shadow-lg shadow-fuchsia-600/30 flex items-center space-x-2 cursor-pointer disabled:opacity-50"
                >
                  <Wand2 className={`w-4 h-4 ${isGeneratingArt ? 'animate-spin' : ''}`} />
                  <span>{isGeneratingArt ? 'Synthesizing Art...' : 'Generate Art Synth'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-300">AI Art Generation Prompt</label>
                    <textarea
                      value={aiPrompt || selectedTrack.artPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      className="w-full h-24 bg-slate-900 border border-white/15 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-fuchsia-400 resize-none font-sans"
                    />
                  </div>
                  <div className="p-4 rounded-xl bg-slate-900/60 border border-white/10 space-y-2 text-xs text-slate-300 font-mono">
                    <span className="font-bold text-fuchsia-400">Prompt Telemetry:</span>
                    <p>Track: {selectedTrack.title}</p>
                    <p>Vibe: {selectedTrack.genre} ({selectedTrack.bpm} BPM)</p>
                    <p>Model: Imagen 4.0 Ultra</p>
                  </div>
                </div>

                <div className="flex flex-col items-center justify-center p-6 bg-slate-900/80 border border-white/10 rounded-2xl shadow-xl min-h-[300px]">
                  {generatedArtUrl ? (
                    <div className="space-y-3 w-full flex flex-col items-center">
                      <img src={generatedArtUrl} alt="Generated Album Art" className="w-64 h-64 rounded-xl object-cover ring-2 ring-fuchsia-500/50 shadow-2xl" />
                      <button
                        onClick={() => {
                          soundEngine.playSfx('click');
                          onShowToast?.('Export', 'Downloaded generated album artwork.', 'success');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white flex items-center space-x-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download Artwork</span>
                      </button>
                    </div>
                  ) : (
                    <div className="text-center space-y-3 text-slate-500">
                      <ImageIcon className="w-12 h-12 mx-auto opacity-40 text-fuchsia-400" />
                      <p className="text-xs font-mono">Click [Generate Art Synth] to create AI album cover.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'lyric' && (
            <div className="flex-1 flex flex-col p-6 overflow-y-auto space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-cyan-400" />
                    <span>Lyric Soul-Mapping & AI Translation</span>
                  </h2>
                  <p className="text-xs text-slate-400">Semantic sentiment mapping, rhyming flow guides, and synchronized lyric telemetry.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1">
                <div className="lg:col-span-2 bg-slate-900/70 border border-white/10 rounded-2xl p-5 flex flex-col space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-white/10">
                    <span className="text-xs font-bold text-white font-mono">{selectedTrack.title} // Lyrics</span>
                    <span className="text-[10px] text-cyan-400 font-mono">AI Synchronized</span>
                  </div>
                  <pre className="flex-1 bg-slate-950 p-4 rounded-xl border border-white/10 font-mono text-xs text-slate-200 whitespace-pre-wrap leading-relaxed overflow-y-auto">
                    {selectedTrack.lyrics}
                  </pre>
                </div>

                <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-5 space-y-4">
                  <h3 className="text-xs font-bold text-fuchsia-400 uppercase tracking-wider">Soul-Mapping Metrics</h3>
                  <div className="space-y-3 text-xs">
                    <div className="flex justify-between pb-2 border-b border-white/5">
                      <span className="text-slate-400">Sentiment:</span>
                      <span className="text-emerald-400 font-semibold">Cybernetic Uplift</span>
                    </div>
                    <div className="flex justify-between pb-2 border-b border-white/5">
                      <span className="text-slate-400">Rhyme Density:</span>
                      <span className="text-cyan-400 font-semibold">88.5% (High AABB)</span>
                    </div>
                    <div className="flex justify-between pb-2 border-b border-white/5">
                      <span className="text-slate-400">Emotional Vibe:</span>
                      <span className="text-purple-300 font-semibold">Midnight & Magenta</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
