import React, { useState } from 'react';
import { AppId, WindowState } from '../types/os';
import { APPS } from '../data/apps';
import { soundEngine } from '../utils/audio';
import {
  Sparkles,
  Search,
  GitPullRequest,
  Users,
  BookOpen,
  Disc,
  PenTool,
  Terminal,
  Settings,
  FolderKanban,
  Atom,
  Zap,
  Gamepad2,
  Layers,
  Github,
  Bot,
  Network,
  Cpu,
  Volume2,
  HelpCircle,
} from 'lucide-react';

interface DockProps {
  activeWindows: WindowState[];
  activeWindowId: AppId | null;
  startMenuOpen: boolean;
  onToggleStartMenu: () => void;
  onLaunchOrFocusApp: (appId: AppId) => void;
  onOpenSearch: () => void;
}

export const Dock: React.FC<DockProps> = ({
  activeWindows,
  activeWindowId,
  startMenuOpen,
  onToggleStartMenu,
  onLaunchOrFocusApp,
  onOpenSearch,
}) => {
  const [hoveredTooltip, setHoveredTooltip] = useState<string | null>(null);

  const getIcon = (iconName: string) => {
    const props = { className: 'w-4 h-4 text-white' };
    switch (iconName) {
      case 'GitPullRequest':
        return <GitPullRequest {...props} />;
      case 'Users':
        return <Users {...props} />;
      case 'Sparkles':
        return <Sparkles {...props} />;
      case 'BookOpen':
        return <BookOpen {...props} />;
      case 'Disc':
        return <Disc {...props} />;
      case 'PenTool':
        return <PenTool {...props} />;
      case 'Terminal':
        return <Terminal {...props} />;
      case 'Settings':
        return <Settings {...props} />;
      case 'FolderKanban':
        return <FolderKanban {...props} />;
      case 'Atom':
        return <Atom {...props} />;
      case 'Zap':
        return <Zap {...props} />;
      case 'Gamepad2':
        return <Gamepad2 {...props} />;
      case 'Layers':
        return <Layers {...props} />;
      case 'Github':
        return <Github {...props} />;
      case 'Volume2':
        return <Volume2 {...props} />;
      case 'Network':
        return <Network {...props} />;
      case 'Bot':
        return <Bot {...props} />;
      default:
        return <HelpCircle {...props} />;
    }
  };

  return (
    <div className="flex items-center space-x-2 absolute left-1/2 -translate-x-1/2 bg-slate-900/60 backdrop-blur-xl border border-white/10 px-3 py-1.5 rounded-2xl shadow-2xl dock-container">
      {/* Start Button */}
      <div className="relative">
        <button
          onClick={() => {
            soundEngine.playSfx('click');
            onToggleStartMenu();
          }}
          onMouseEnter={() => setHoveredTooltip('Start Menu')}
          onMouseLeave={() => setHoveredTooltip(null)}
          className={`p-2 rounded-xl transition-all flex items-center justify-center group relative ${
            startMenuOpen ? 'bg-white/20 shadow-inner' : 'hover:bg-white/15 active:scale-95'
          }`}
        >
          <div className="w-5 h-5 grid grid-cols-2 gap-0.5 group-hover:scale-105 transition-transform">
            <div className="bg-cyan-400 rounded-sm"></div>
            <div className="bg-blue-500 rounded-sm"></div>
            <div className="bg-indigo-400 rounded-sm"></div>
            <div className="bg-emerald-400 rounded-sm"></div>
          </div>
        </button>
        {hoveredTooltip === 'Start Menu' && (
          <div className="absolute -top-10 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-lg bg-slate-900/95 border border-white/15 text-[11px] font-medium text-white shadow-xl whitespace-nowrap z-50 pointer-events-none animate-in fade-in zoom-in-95 duration-150">
            Start Menu
          </div>
        )}
      </div>

      <div className="w-px h-6 bg-white/10 mx-0.5" />

      {/* Master AI Orchestrator Button (Distinct Primary AI Icon at the start of the dock) */}
      <div className="relative">
        <button
          onClick={() => {
            soundEngine.playSfx('open');
            onLaunchOrFocusApp('orchestrator');
          }}
          onMouseEnter={() => setHoveredTooltip('ARCHITECT-X // Master AI Orchestrator')}
          onMouseLeave={() => setHoveredTooltip(null)}
          className={`relative p-2 rounded-xl bg-gradient-to-r from-violet-600/40 via-fuchsia-600/40 to-cyan-500/40 hover:from-violet-600/60 hover:to-cyan-500/60 border border-fuchsia-400/50 shadow-lg hover:shadow-cyan-500/30 hover:scale-110 active:scale-95 transition-all flex items-center justify-center group ${
            activeWindowId === 'orchestrator' ? 'ring-2 ring-cyan-400 bg-white/25' : ''
          }`}
        >
          <div className="w-5 h-5 rounded-lg bg-gradient-to-tr from-violet-500 via-fuchsia-500 to-cyan-400 p-0.5 flex items-center justify-center shadow-md animate-pulse">
            <Cpu className="w-3.5 h-3.5 text-white stroke-[2.5]" />
          </div>
          <span className="absolute -top-1 -right-1 flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-500"></span>
          </span>
        </button>
        {hoveredTooltip === 'ARCHITECT-X // Master AI Orchestrator' && (
          <div className="absolute -top-10 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-lg bg-slate-900/95 border border-cyan-400/40 text-[11px] font-bold text-cyan-300 shadow-xl shadow-cyan-500/20 whitespace-nowrap z-50 pointer-events-none animate-in fade-in zoom-in-95 duration-150">
            ARCHITECT-X // Master AI Orchestrator
          </div>
        )}
      </div>

      {/* Taskbar Search Pill */}
      <div className="relative">
        <button
          onClick={onOpenSearch}
          onMouseEnter={() => setHoveredTooltip('Search experiments (Ctrl+K)')}
          onMouseLeave={() => setHoveredTooltip(null)}
          className="flex items-center space-x-2 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 text-xs text-slate-300 hover:text-white transition-all shadow-sm"
        >
          <Search className="w-3.5 h-3.5 text-cyan-400" />
          <span className="hidden md:inline font-medium">Search experiments...</span>
        </button>
        {hoveredTooltip === 'Search experiments (Ctrl+K)' && (
          <div className="absolute -top-10 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-lg bg-slate-900/95 border border-white/15 text-[11px] font-medium text-white shadow-xl whitespace-nowrap z-50 pointer-events-none animate-in fade-in zoom-in-95 duration-150">
            Search experiments (Ctrl+K)
          </div>
        )}
      </div>

      <div className="w-px h-6 bg-white/10 mx-0.5" />

      {/* Running Apps Dock */}
      <div className="flex items-center space-x-1.5">
        {activeWindows.map((win) => {
          const app = APPS[win.id];
          if (!app) return null;
          const isCurrentActive = activeWindowId === win.id && !win.isMinimized;

          return (
            <div key={win.id} className="relative">
              <button
                onClick={() => onLaunchOrFocusApp(win.id)}
                onMouseEnter={() => setHoveredTooltip(app.title)}
                onMouseLeave={() => setHoveredTooltip(null)}
                className={`relative p-2 rounded-xl transition-all flex items-center justify-center group ${
                  isCurrentActive ? 'bg-white/25 shadow-md scale-105' : 'hover:bg-white/15 active:scale-95'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-md bg-gradient-to-tr ${app.color} flex items-center justify-center shadow`}
                >
                  {getIcon(app.icon)}
                </div>

                {/* Active pip indicator */}
                <div
                  className={`absolute -bottom-0.5 left-1/2 -translate-x-1/2 rounded-full transition-all ${
                    isCurrentActive
                      ? 'w-4 h-1 bg-cyan-400 shadow-glow'
                      : win.isMinimized
                      ? 'w-1.5 h-1 bg-slate-500'
                      : 'w-2.5 h-1 bg-slate-300'
                  }`}
                />
              </button>
              {hoveredTooltip === app.title && (
                <div className="absolute -top-10 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-lg bg-slate-900/95 border border-white/15 text-[11px] font-medium text-white shadow-xl whitespace-nowrap z-50 pointer-events-none animate-in fade-in zoom-in-95 duration-150">
                  {app.title}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
