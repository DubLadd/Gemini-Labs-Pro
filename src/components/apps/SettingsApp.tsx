import React, { useState } from 'react';
import { soundEngine } from '../../utils/audio';
import { WALLPAPERS } from '../../data/apps';
import { WallpaperPreset } from '../../types/os';
import { Palette, Volume2, ShieldCheck, Info, Cloud, Database, LogIn, LogOut, Image, Upload, Bot, Sparkles, Key } from 'lucide-react';
import { useFirebase } from '../../firebase/FirebaseContext';
import { getAISettings, saveAISettings, callBase44Agent } from '../../utils/aiConfig';

interface SettingsAppProps {
  currentWallpaper: WallpaperPreset;
  onSelectWallpaper: (wp: WallpaperPreset) => void;
  soundEnabled: boolean;
  onToggleSound: (enabled: boolean) => void;
  volume: number;
  onVolumeChange: (vol: number) => void;
  wallpaperOpacity: number;
  onOpacityChange: (op: number) => void;
  onCustomBackgroundChange: (style: string, name: string) => void;
}

export const SettingsApp: React.FC<SettingsAppProps> = ({
  currentWallpaper,
  onSelectWallpaper,
  soundEnabled,
  onToggleSound,
  volume,
  onVolumeChange,
  wallpaperOpacity,
  onOpacityChange,
  onCustomBackgroundChange,
}) => {
  const { user, signInWithGoogle, logout, updateUserPreferences } = useFirebase();
  const [customImageUrl, setCustomImageUrl] = useState<string>('');
  const [customColor, setCustomColor] = useState<string>('#090d16');
  const [aiSettings, setAiSettings] = useState(() => getAISettings());
  const [testAgentOutput, setTestAgentOutput] = useState<string>('');
  const [isTestingAgent, setIsTestingAgent] = useState<boolean>(false);

  const handleUpdateAISettings = (newSettings: typeof aiSettings) => {
    setAiSettings(newSettings);
    saveAISettings(newSettings);
  };

  const handleTestBase44 = async () => {
    setIsTestingAgent(true);
    setTestAgentOutput('Sending "Hello, agent!" to Base44 agent...');
    try {
      const response = await callBase44Agent('Hello, agent!');
      setTestAgentOutput(`Agent Response: ${response}`);
      soundEngine.playSfx('success');
    } catch (err: any) {
      setTestAgentOutput(`Error: ${err.message || 'Failed to reach agent'}`);
      soundEngine.playSfx('click');
    } finally {
      setIsTestingAgent(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const res = event.target?.result as string;
      if (res) {
        onCustomBackgroundChange(`url(${res})`, file.name);
        soundEngine.playSfx('success');
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex-1 flex flex-col h-full p-5 overflow-y-auto space-y-5 bg-slate-950/70 select-none">
      {/* Wallpapers & Theme Manager Section */}
      <div>
        <h3 className="text-sm font-semibold text-white mb-1 flex items-center gap-2">
          <Palette className="w-4 h-4 text-cyan-400" />
          <span>Theme Manager & Desktop Backgrounds</span>
        </h3>
        <p className="text-xs text-slate-400 mb-3">
          Choose from curated aesthetic wallpapers, set custom solid colors, or upload local background images.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
          {WALLPAPERS.map((wp) => {
            const isSelected = wp.id === currentWallpaper.id;
            return (
              <div
                key={wp.id}
                onClick={() => {
                  soundEngine.playSfx('click');
                  onSelectWallpaper(wp);
                }}
                className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center space-x-3 bg-white/5 ${
                  isSelected
                    ? 'border-cyan-400 ring-1 ring-cyan-400/50 bg-cyan-950/20'
                    : 'border-white/10 hover:border-white/30'
                }`}
              >
                <div className="w-9 h-9 rounded-lg shadow shrink-0" style={{ background: wp.style }} />
                <span className="text-xs font-medium text-slate-200 line-clamp-1">{wp.name}</span>
              </div>
            );
          })}
        </div>

        {/* Custom Theme Controls */}
        <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
          <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
            <Image className="w-4 h-4 text-cyan-400" />
            <span>Custom Background Manager</span>
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Custom Solid Color */}
            <div className="flex items-center space-x-3 p-2.5 rounded-lg bg-black/40 border border-white/10">
              <input
                type="color"
                value={customColor}
                onChange={(e) => setCustomColor(e.target.value)}
                className="w-8 h-8 rounded border-0 cursor-pointer bg-transparent"
              />
              <div className="flex-1">
                <span className="text-xs font-medium text-slate-200 block">Solid Color</span>
                <span className="text-[10px] text-slate-400 font-mono">{customColor}</span>
              </div>
              <button
                onClick={() => {
                  soundEngine.playSfx('click');
                  onCustomBackgroundChange(customColor, `Solid ${customColor}`);
                }}
                className="px-2.5 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-medium transition-colors cursor-pointer"
              >
                Apply
              </button>
            </div>

            {/* Local File Upload */}
            <div className="flex items-center space-x-3 p-2.5 rounded-lg bg-black/40 border border-white/10">
              <label className="flex-1 flex items-center space-x-2 cursor-pointer">
                <Upload className="w-4 h-4 text-emerald-400" />
                <span className="text-xs text-slate-200 truncate font-medium">Upload Image from Disk</span>
                <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>
          </div>

          {/* Custom Image URL */}
          <div className="flex items-center space-x-2 pt-1">
            <input
              type="text"
              placeholder="Or paste image URL (https://...)"
              value={customImageUrl}
              onChange={(e) => setCustomImageUrl(e.target.value)}
              className="flex-1 bg-black/50 border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <button
              onClick={() => {
                if (customImageUrl.trim()) {
                  soundEngine.playSfx('success');
                  onCustomBackgroundChange(`url(${customImageUrl})`, 'Custom Image URL');
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium transition-colors cursor-pointer"
            >
              Set Image
            </button>
          </div>
        </div>

        {/* Wallpaper Opacity */}
        <div className="mt-4 p-3 bg-white/5 rounded-xl border border-white/10 flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-200 font-medium block">Wallpaper Saturation / Opacity</span>
            <span className="text-[11px] text-slate-400">Controls contrast against desktop icons</span>
          </div>
          <div className="flex items-center space-x-3">
            <input
              type="range"
              min="0.3"
              max="1"
              step="0.05"
              value={wallpaperOpacity}
              onChange={(e) => onOpacityChange(parseFloat(e.target.value))}
              className="w-28 accent-cyan-400 h-1.5 bg-slate-700 rounded-lg cursor-pointer"
            />
            <span className="text-xs font-mono text-cyan-400 w-10 text-right">
              {Math.round(wallpaperOpacity * 100)}%
            </span>
          </div>
        </div>
      </div>

      {/* Audio Section */}
      <div className="pt-4 border-t border-white/10">
        <h3 className="text-sm font-semibold text-white mb-2 flex items-center gap-2">
          <Volume2 className="w-4 h-4 text-purple-400" />
          <span>Audio Effects & Synthesizer Feedback</span>
        </h3>

        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10">
            <div>
              <span className="text-xs font-medium text-slate-200 block">Synthesizer UI Sound Effects</span>
              <span className="text-[11px] text-slate-400">
                Audible Web Audio API tones on clicks, window launch, and tasks
              </span>
            </div>
            <input
              type="checkbox"
              checked={soundEnabled}
              onChange={(e) => onToggleSound(e.target.checked)}
              className="accent-cyan-400 w-4 h-4 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10">
            <div>
              <span className="text-xs font-medium text-slate-200 block">Master Shell Volume</span>
              <span className="text-[11px] text-slate-400">Audio gain scaling for synthesizers and SFX</span>
            </div>
            <div className="flex items-center space-x-3">
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={volume}
                onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                className="w-28 accent-purple-400 h-1.5 bg-slate-700 rounded-lg cursor-pointer"
              />
              <span className="text-xs font-mono text-purple-300 w-10 text-right">
                {Math.round(volume * 100)}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* AI & Multi-Account API Configuration */}
      <div className="pt-4 border-t border-white/10 text-xs">
        <h3 className="text-sm font-semibold text-white mb-2 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-fuchsia-400" />
            <span>AI Models & Base44 Agent Integration</span>
          </span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-fuchsia-500/10 text-fuchsia-300 border border-fuchsia-500/20">
            Multi-Account Enabled
          </span>
        </h3>

        <div className="p-4 bg-white/5 rounded-xl border border-white/10 space-y-4">
          {/* Custom Gemini API Key */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-200 flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5 text-cyan-400" />
              <span>Custom Gemini API Key (Multi-Account / Other Google Accounts)</span>
            </label>
            <div className="flex space-x-2">
              <input
                type="password"
                placeholder="AIzaSy..."
                value={aiSettings.geminiApiKey}
                onChange={(e) => handleUpdateAISettings({ ...aiSettings, geminiApiKey: e.target.value })}
                className="flex-1 bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
              />
              <button
                onClick={() => soundEngine.playSfx('success')}
                className="px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-medium transition-colors cursor-pointer text-xs"
              >
                Save Key
              </button>
            </div>
            <p className="text-[10px] text-slate-400">
              Input an API key from another Google Cloud project / account to power Gemini inferences across LabsOS.
            </p>
          </div>

          {/* Feature Switches */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
            <div className="flex items-center justify-between p-3 rounded-xl bg-black/40 border border-white/10">
              <div>
                <span className="text-xs font-medium text-white block">Base44 Agent Integration</span>
                <span className="text-[10px] text-slate-400">Enable remote Base44 agent endpoint</span>
              </div>
              <input
                type="checkbox"
                checked={aiSettings.base44Enabled}
                onChange={(e) => handleUpdateAISettings({ ...aiSettings, base44Enabled: e.target.checked })}
                className="accent-fuchsia-400 w-4 h-4 cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-black/40 border border-white/10">
              <div>
                <span className="text-xs font-medium text-white block">Gemini AI Engine</span>
                <span className="text-[10px] text-slate-400">Enable multimodal Gemini inference</span>
              </div>
              <input
                type="checkbox"
                checked={aiSettings.geminiEnabled}
                onChange={(e) => handleUpdateAISettings({ ...aiSettings, geminiEnabled: e.target.checked })}
                className="accent-cyan-400 w-4 h-4 cursor-pointer"
              />
            </div>
          </div>

          {/* Base44 Test Console */}
          <div className="pt-2 border-t border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5 text-fuchsia-400" />
                <span>Base44 Agent Test Console ("Hello, agent!")</span>
              </span>
              <button
                onClick={handleTestBase44}
                disabled={isTestingAgent || !aiSettings.base44Enabled}
                className="px-3 py-1.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 disabled:opacity-50 text-white text-xs font-bold transition-all cursor-pointer shadow"
              >
                {isTestingAgent ? 'Connecting...' : 'Test Agent'}
              </button>
            </div>
            {testAgentOutput && (
              <div className="p-3 bg-black/60 border border-white/10 rounded-xl font-mono text-[11px] text-fuchsia-300 whitespace-pre-wrap leading-relaxed">
                {testAgentOutput}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Firebase Cloud Services */}
      <div className="pt-4 border-t border-white/10 text-xs">
        <h3 className="text-sm font-semibold text-white mb-2 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Database className="w-4 h-4 text-cyan-400" />
            <span>Firebase Cloud Services</span>
          </span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
            Connected
          </span>
        </h3>

        <div className="p-3 bg-white/5 rounded-xl border border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-200">Google Cloud Project</p>
              <p className="text-[10px] text-slate-400 font-mono">gen-lang-client-0414271931 (europe-west2)</p>
            </div>
            <span className="text-[10px] text-slate-400 font-mono">Firestore Enterprise</span>
          </div>

          <div className="pt-2 border-t border-white/10 flex items-center justify-between">
            {user ? (
              <div className="flex items-center space-x-2.5">
                {user.photoURL ? (
                  <img src={user.photoURL} alt="User" className="w-7 h-7 rounded-full border border-cyan-400/40" />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-cyan-600 flex items-center justify-center font-bold text-xs text-white">
                    {user.displayName?.[0] || 'U'}
                  </div>
                )}
                <div>
                  <p className="text-xs font-medium text-white">{user.displayName || 'Authenticated User'}</p>
                  <p className="text-[10px] text-slate-400">{user.email}</p>
                </div>
              </div>
            ) : (
              <div>
                <p className="text-xs font-medium text-slate-200">Account Authentication</p>
                <p className="text-[10px] text-slate-400">Sign in to sync files and settings across devices</p>
              </div>
            )}

            {user ? (
              <button
                onClick={() => logout()}
                className="px-3 py-1 rounded-lg bg-white/10 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            ) : (
              <button
                onClick={() => signInWithGoogle()}
                className="px-3 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium transition-colors flex items-center gap-1.5 shadow cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign in with Google</span>
              </button>
            )}
          </div>

          {user && (
            <div className="pt-2 border-t border-white/10 flex items-center justify-between">
              <span className="text-[11px] text-slate-400">Sync current wallpaper & sound settings to cloud</span>
              <button
                onClick={async () => {
                  soundEngine.playSfx('click');
                  await updateUserPreferences({
                    wallpaperId: currentWallpaper.id,
                    volume,
                    soundEnabled,
                  });
                }}
                className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-400/30 text-[11px] transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Cloud className="w-3 h-3 text-cyan-400" />
                <span>Save to Cloud</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* System Info */}
      <div className="pt-4 border-t border-white/10 text-xs text-slate-400">
        <h3 className="text-sm font-semibold text-white mb-2 flex items-center gap-2">
          <Info className="w-4 h-4 text-emerald-400" />
          <span>About Google Labs Shell</span>
        </h3>
        <div className="p-3 bg-white/5 rounded-xl border border-white/10 space-y-1.5 font-mono text-[11px]">
          <div className="flex items-center justify-between">
            <span>Shell Version</span>
            <span className="text-slate-200">2026.10-labs</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Runtime Environment</span>
            <span className="text-slate-200">Web Component Sandbox (React 19)</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Database Status</span>
            <span className="text-cyan-400 flex items-center gap-1">
              <Cloud className="w-3.5 h-3.5 text-cyan-400" />
              Firestore Provisioned
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Security Isolation</span>
            <span className="text-emerald-400 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              Verified Hermetic
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
