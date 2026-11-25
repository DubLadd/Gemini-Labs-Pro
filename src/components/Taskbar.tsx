import React from 'react';
import { AppId, WindowState } from '../types/os';
import { soundEngine } from '../utils/audio';
import { Dock } from './Dock';
import {
  Sparkles,
  Wifi,
  Volume2,
  Battery,
  Maximize2,
  Minimize2,
} from 'lucide-react';

interface TaskbarProps {
  activeWindows: WindowState[];
  activeWindowId: AppId | null;
  startMenuOpen: boolean;
  onToggleStartMenu: () => void;
  quickSettingsOpen: boolean;
  onToggleQuickSettings: () => void;
  onLaunchOrFocusApp: (appId: AppId) => void;
  currentTime: string;
  currentDate: string;
  onShowDesktop: () => void;
  onToggleWidget: () => void;
  onOpenSearch: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export const Taskbar: React.FC<TaskbarProps> = ({
  activeWindows,
  activeWindowId,
  startMenuOpen,
  onToggleStartMenu,
  quickSettingsOpen,
  onToggleQuickSettings,
  onLaunchOrFocusApp,
  currentTime,
  currentDate,
  onShowDesktop,
  onToggleWidget,
  onOpenSearch,
  isFullscreen,
  onToggleFullscreen,
}) => {
  return (
    <footer className="relative z-50 h-12 w-full mica-acrylic bg-slate-900/80 border-t border-slate-700/50 flex items-center justify-between px-3 taskbar-glow select-none">
      {/* Left Labs Widget Button */}
      <div className="flex items-center space-x-2">
        <button
          onClick={onToggleWidget}
          className="flex items-center space-x-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 active:bg-white/15 transition-all text-xs text-slate-300 group"
          title="Google Labs Network Status"
        >
          <Sparkles className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
          <span className="hidden sm:inline font-medium">Google Labs</span>
        </button>
      </div>

      {/* Centered Taskbar Dock Component */}
      <Dock
        activeWindows={activeWindows}
        activeWindowId={activeWindowId}
        startMenuOpen={startMenuOpen}
        onToggleStartMenu={onToggleStartMenu}
        onLaunchOrFocusApp={onLaunchOrFocusApp}
        onOpenSearch={onOpenSearch}
      />

      {/* Right System Tray */}
      <div className="flex items-center space-x-1 text-slate-300">
        {/* Fullscreen Toggle Button */}
        <button
          onClick={() => {
            soundEngine.playSfx('click');
            onToggleFullscreen();
          }}
          className="p-1.5 rounded-lg hover:bg-white/10 active:bg-white/15 text-slate-300 hover:text-cyan-400 transition-colors"
          title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>

        {/* Quick Settings Indicator Pill */}
        <button
          onClick={() => {
            soundEngine.playSfx('click');
            onToggleQuickSettings();
          }}
          className={`flex items-center space-x-2 px-2 py-1 rounded-lg transition-all text-xs group ${
            quickSettingsOpen ? 'bg-white/15' : 'hover:bg-white/10'
          }`}
          title="Quick Settings (Volume, Wi-Fi, Theme)"
        >
          <Wifi className="w-3.5 h-3.5 text-slate-300 group-hover:text-cyan-400 transition-colors" />
          <Volume2 className="w-3.5 h-3.5 text-slate-300 group-hover:text-cyan-400 transition-colors" />
          <Battery className="w-3.5 h-3.5 text-emerald-400" />
        </button>

        {/* Live Clock & Date */}
        <div className="flex flex-col items-end px-2 py-0.5 rounded-lg text-right leading-tight select-none">
          <span className="text-xs font-semibold tracking-wide text-slate-100">{currentTime}</span>
          <span className="text-[10px] text-slate-400">{currentDate}</span>
        </div>

        {/* Show Desktop Peek Edge */}
        <div
          onClick={onShowDesktop}
          className="w-1.5 h-7 border-l border-white/20 hover:bg-white/20 cursor-pointer ml-1 transition-colors"
          title="Show Desktop"
        />
      </div>
    </footer>
  );
};
