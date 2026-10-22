import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  Layers,
  Wand2,
  FileArchive,
  UploadCloud,
  Download,
  Pin,
  PinOff,
  Code2,
  Volume2,
  VolumeX,
  Plus,
  Trash2,
  Check,
  ChevronRight,
  Shield,
  Zap,
  Gamepad2,
  Flame,
  ArrowLeft,
  Search,
  X,
  ExternalLink,
  Tag,
  Clock,
  Award,
  AlertTriangle,
  RefreshCw,
  Wifi,
  CheckCircle2,
  Network,
  GitBranch,
  Share2,
  Box,
  Cpu,
  FileCode,
  Columns2,
} from 'lucide-react';
import {
  MiniAppDefinition,
  getInstalledMiniApps,
  saveMiniApp,
  deleteMiniApp,
  togglePinDesktop,
  getActiveMiniAppId,
  setActiveMiniAppId,
  applyMiniAppUpgrade,
  exportMiniAppToZip,
  resetMiniAppToDefault,
  restoreAllDefaults,
  cacheMiniAppOffline,
  isMiniAppCachedOffline,
  cacheAllMiniAppsOffline,
  rollbackMiniAppVersion,
  VersionSnapshot,
} from '../../utils/miniAppStore';
import { unpackGameZip, adaptCodeToPlaygroundEngine } from './arcade/zipUtils';
import { DEFAULT_SPRITES, INITIAL_TILEMAP } from './arcade/defaults';
import { soundEngine } from '../../utils/audio';

interface MiniAppsAppProps {
  onShowToast?: (title: string, msg: string, type?: 'info' | 'success' | 'warn') => void;
  onOpenStudio?: (gameCode: string, gameTitle: string) => void;
  initialAppId?: string;
}

export const MiniAppsApp: React.FC<MiniAppsAppProps> = ({
  onShowToast,
  onOpenStudio,
  initialAppId,
}) => {
  const [apps, setApps] = useState<MiniAppDefinition[]>(getInstalledMiniApps());
  const [selectedAppId, setSelectedAppId] = useState<string>(initialAppId || getActiveMiniAppId());
  const [viewMode, setViewMode] = useState<'player' | 'hub'>('player');

  // Dual App Mode & Asset Inspector States
  const [isDualMode, setIsDualMode] = useState<boolean>(false);
  const [selectedAppId2, setSelectedAppId2] = useState<string>(apps[1]?.id || apps[0]?.id);
  const [showAssetInspector, setShowAssetInspector] = useState<boolean>(false);

  // Search & Filter in Hub (added 'history' tab)
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'pinned' | 'spck' | 'upgraded' | 'history'>('all');

  // Player & Engine States
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [fps, setFps] = useState<number>(60);
  const [currentScore, setCurrentScore] = useState<number>(0);
  const [lives, setLives] = useState<number>(3);

  // Upgrade Panel State
  const [showUpgradeDrawer, setShowUpgradeDrawer] = useState<boolean>(false);
  const [customUpgradePrompt, setCustomUpgradePrompt] = useState<string>('');
  const [isUpgrading, setIsUpgrading] = useState<boolean>(false);
  const [upgradeChangelogOpen, setUpgradeChangelogOpen] = useState<boolean>(false);

  // Upload ZIP modal inside MiniApps
  const [isUploadingZip, setIsUploadingZip] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Canvas and loop refs for App 1
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const engineRef = useRef<any>(null);

  // Canvas and loop refs for App 2 (Dual Mode)
  const canvasRef2 = useRef<HTMLCanvasElement>(null);
  const animationFrameRef2 = useRef<number | null>(null);
  const lastTimeRef2 = useRef<number>(0);
  const engineRef2 = useRef<any>(null);

  const keysRef = useRef<Record<string, boolean>>({});
  const padRef = useRef({
    left: false,
    right: false,
    up: false,
    down: false,
    a: false,
    b: false,
    fire: false,
    jump: false,
  });

  const [scriptError, setScriptError] = useState<string | null>(null);
  const [scriptError2, setScriptError2] = useState<string | null>(null);
  const [offlineCount, setOfflineCount] = useState<number>(0);
  const [isCachingOffline, setIsCachingOffline] = useState<boolean>(false);

  const currentApp = apps.find((a) => a.id === selectedAppId) || apps[0];
  const currentApp2 = apps.find((a) => a.id === selectedAppId2) || apps[1] || apps[0];

  // Refresh apps list when store updates
  useEffect(() => {
    const handleStoreUpdate = () => {
      const updated = getInstalledMiniApps();
      setApps(updated);
    };
    window.addEventListener('labs_miniapps_updated', handleStoreUpdate);
    return () => window.removeEventListener('labs_miniapps_updated', handleStoreUpdate);
  }, []);

  // Update padRef when keys change
  const updateKeyAndPad = useCallback((code: string, isDown: boolean) => {
    keysRef.current[code] = isDown;
    if (code === 'ArrowLeft' || code === 'KeyA') padRef.current.left = isDown;
    if (code === 'ArrowRight' || code === 'KeyD') padRef.current.right = isDown;
    if (code === 'ArrowUp' || code === 'KeyW') {
      padRef.current.up = isDown;
      padRef.current.jump = isDown;
    }
    if (code === 'ArrowDown' || code === 'KeyS') padRef.current.down = isDown;
    if (code === 'Space' || code === 'KeyJ') {
      padRef.current.a = isDown;
      padRef.current.fire = isDown;
    }
    if (code === 'ShiftLeft' || code === 'KeyK' || code === 'KeyB') padRef.current.b = isDown;
  }, []);

  // Web Audio Synth for retro sound FX
  const playSfx = useCallback((type: string) => {
    if (isMuted) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'laser') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.exponentialRampToValueAtTime(120, now + 0.12);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.12);
      } else if (type === 'explosion') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(30, now + 0.28);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.28);
      } else if (type === 'hit') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(60, now + 0.15);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.15);
      } else if (type === 'shield' || type === 'success') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.16);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.16);
      }
    } catch {
      // Audio autoplay policy
    }
  }, [isMuted]);

  // Particle emission helper
  const spawnParticles = useCallback((engRef: React.MutableRefObject<any>, x: number, y: number, count: number, color: string) => {
    if (!engRef.current) return;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 50 + Math.random() * 200;
      engRef.current.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.35 + Math.random() * 0.45,
        maxLife: 0.8,
        color,
        size: 1.5 + Math.random() * 2.5,
      });
    }
  }, []);

  // Compile user game code cleanly with error isolation
  const compileCode = (rawCode: string) => {
    if (!rawCode || typeof rawCode !== 'string' || !rawCode.trim()) {
      return { init: undefined, update: undefined, render: undefined, error: 'No code provided' };
    }
    let cleanCode = rawCode.trim();
    if (cleanCode.startsWith('```')) {
      cleanCode = cleanCode.replace(/^```(?:javascript|js|ts)?\n?/i, '').replace(/\n?```$/i, '').trim();
    }
    if (cleanCode.includes('<script')) {
      const scriptMatch = cleanCode.match(/<script(?:\s+[^>]*)?>([\s\S]*?)<\/script>/i);
      if (scriptMatch && scriptMatch[1].trim()) {
        cleanCode = scriptMatch[1].trim();
      }
    }
    try {
      const factory = new Function(`
        ${cleanCode}
        return {
          init: typeof init === 'function' ? init : undefined,
          update: typeof update === 'function' ? update : undefined,
          render: typeof render === 'function' ? render : undefined,
        };
      `);
      const result = factory();
      return { init: result.init, update: result.update, render: result.render, error: null };
    } catch (err: any) {
      return { init: undefined, update: undefined, render: undefined, error: err?.message || 'Syntax error' };
    }
  };

  const compiledGame = useMemo(() => compileCode(currentApp?.code), [currentApp?.code]);
  const compiledGame2 = useMemo(() => compileCode(currentApp2?.code), [currentApp2?.code]);

  // Initialize engine instance 1
  const initEngine = useCallback(() => {
    if (!currentApp) return;
    if (compiledGame.error) {
      setScriptError(compiledGame.error);
    } else {
      setScriptError(null);
    }

    const engineInstance: any = {
      width: 700,
      height: 525,
      keys: keysRef.current,
      pad: padRef.current,
      score: 0,
      lives: 3,
      level: 1,
      gameOver: false,
      victory: false,
      paused: false,
      shake: 0,
      particles: [] as any[],
      params: { playerSpeed: 1.2, difficulty: 1.0, lives: 3, fireRate: 1.0 },
      addScore: (pts: number) => {
        engineInstance.score += pts;
        setCurrentScore(engineInstance.score);
      },
      loseLife: () => {
        engineInstance.lives = Math.max(0, engineInstance.lives - 1);
        setLives(engineInstance.lives);
        if (engineInstance.lives <= 0) {
          engineInstance.gameOver = true;
          playSfx('explosion');
        } else {
          playSfx('hit');
        }
      },
      playSound: (type: string) => playSfx(type),
      playCustomSfx: (type: string) => playSfx(type),
      spawnParticles: (x: number, y: number, count: number, color: string) => spawnParticles(engineRef, x, y, count, color),
      spawnSparks: (x: number, y: number, count: number, color: string) => spawnParticles(engineRef, x, y, count, color),
      triggerShake: (amt: number) => {
        engineInstance.shake = Math.min(25, (engineInstance.shake || 0) + (amt || 4));
      },
      sprites: DEFAULT_SPRITES,
      tilemap: INITIAL_TILEMAP,
      drawSprite: (name: string, x: number, y: number, opts: any = {}) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const spr = DEFAULT_SPRITES.find((s) => s.id === name || s.name === name);
        if (spr && spr.frames && spr.frames[0]) {
          const frame = spr.frames[0];
          const size = opts.size || 2;
          ctx.save();
          ctx.translate(x, y);
          if (opts.facing < 0) ctx.scale(-1, 1);
          for (let r = 0; r < spr.height; r++) {
            for (let c = 0; c < spr.width; c++) {
              const col = frame[r]?.[c];
              if (col) {
                ctx.fillStyle = col;
                ctx.fillRect(-(spr.width * size) / 2 + c * size, -(spr.height * size) / 2 + r * size, size, size);
              }
            }
          }
          ctx.restore();
        }
      },
      drawTilemap: () => {
        const canvas = canvasRef.current;
        if (!canvas || !INITIAL_TILEMAP) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const ts = INITIAL_TILEMAP.tileSize || 25;
        for (let r = 0; r < INITIAL_TILEMAP.rows; r++) {
          for (let c = 0; c < INITIAL_TILEMAP.cols; c++) {
            if (INITIAL_TILEMAP.grid[r]?.[c] === 1) {
              ctx.fillStyle = '#1e293b';
              ctx.fillRect(c * ts, r * ts, ts, ts);
            }
          }
        }
      },
      checkTileCollision: (x: number, y: number, w: number, h: number, solidIds: number[] = [1, 5]) => {
        if (!INITIAL_TILEMAP) return false;
        const ts = INITIAL_TILEMAP.tileSize || 25;
        const leftCol = Math.floor((x - w / 2) / ts);
        const rightCol = Math.floor((x + w / 2) / ts);
        const topRow = Math.floor((y - h / 2) / ts);
        const bottomRow = Math.floor((y + h / 2) / ts);
        for (let r = topRow; r <= bottomRow; r++) {
          for (let c = leftCol; c <= rightCol; c++) {
            if (r < 0 || r >= INITIAL_TILEMAP.rows || c < 0 || c >= INITIAL_TILEMAP.cols) return true;
            if (solidIds.includes(INITIAL_TILEMAP.grid[r]?.[c])) return true;
          }
        }
        return false;
      },
      time: 0,
    };

    engineRef.current = engineInstance;
    setCurrentScore(0);
    setLives(3);

    if (compiledGame.init) {
      try {
        compiledGame.init(engineInstance);
      } catch (err: any) {
        setScriptError(err?.message || 'Error during init()');
      }
    }
  }, [currentApp, compiledGame, playSfx, spawnParticles]);

  // Initialize engine instance 2 (Dual Mode)
  const initEngine2 = useCallback(() => {
    if (!currentApp2) return;
    if (compiledGame2.error) {
      setScriptError2(compiledGame2.error);
    } else {
      setScriptError2(null);
    }

    const engineInstance2: any = {
      width: 700,
      height: 525,
      keys: keysRef.current,
      pad: padRef.current,
      score: 0,
      lives: 3,
      level: 1,
      gameOver: false,
      victory: false,
      paused: false,
      shake: 0,
      particles: [] as any[],
      params: { playerSpeed: 1.2, difficulty: 1.0, lives: 3, fireRate: 1.0 },
      addScore: (pts: number) => { engineInstance2.score += pts; },
      loseLife: () => {
        engineInstance2.lives = Math.max(0, engineInstance2.lives - 1);
        if (engineInstance2.lives <= 0) engineInstance2.gameOver = true;
      },
      playSound: (type: string) => playSfx(type),
      playCustomSfx: (type: string) => playSfx(type),
      spawnParticles: (x: number, y: number, count: number, color: string) => spawnParticles(engineRef2, x, y, count, color),
      spawnSparks: (x: number, y: number, count: number, color: string) => spawnParticles(engineRef2, x, y, count, color),
      triggerShake: (amt: number) => { engineInstance2.shake = Math.min(25, (engineInstance2.shake || 0) + (amt || 4)); },
      sprites: DEFAULT_SPRITES,
      tilemap: INITIAL_TILEMAP,
      time: 0,
    };

    engineRef2.current = engineInstance2;

    if (compiledGame2.init) {
      try {
        compiledGame2.init(engineInstance2);
      } catch (err: any) {
        setScriptError2(err?.message || 'Error during init()');
      }
    }
  }, [currentApp2, compiledGame2, playSfx, spawnParticles]);

  const handleRestart = () => {
    soundEngine.playSfx('click');
    initEngine();
    if (isDualMode) initEngine2();
  };

  // Keyboard Event Listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      updateKeyAndPad(e.code, true);

      if (e.code === 'KeyP') {
        setIsPlaying((prev) => !prev);
      } else if (e.code === 'KeyR') {
        handleRestart();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      updateKeyAndPad(e.code, false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [updateKeyAndPad, isDualMode]);

  // Game Loop App 1
  useEffect(() => {
    if (viewMode !== 'player') return;
    initEngine();

    let frameCount = 0;
    let fpsTimer = performance.now();

    const loop = (timestamp: number) => {
      const dt = Math.min(0.08, (timestamp - (lastTimeRef.current || timestamp)) / 1000);
      lastTimeRef.current = timestamp;

      frameCount++;
      if (timestamp - fpsTimer >= 500) {
        setFps(Math.round((frameCount * 1000) / (timestamp - fpsTimer)));
        frameCount = 0;
        fpsTimer = timestamp;
      }

      const canvas = canvasRef.current;
      const engine = engineRef.current;

      if (canvas && engine) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          if (engine.shake > 0) {
            const sx = (Math.random() - 0.5) * engine.shake;
            const sy = (Math.random() - 0.5) * engine.shake;
            ctx.translate(sx, sy);
            engine.shake *= 0.9;
            if (engine.shake < 0.5) engine.shake = 0;
          }

          if (isPlaying && !engine.gameOver) {
            engine.time += dt;
            if (compiledGame.update) {
              try {
                compiledGame.update(engine, dt);
              } catch (err: any) {
                // Ignore frame update exception
              }
            }

            for (let i = engine.particles.length - 1; i >= 0; i--) {
              const p = engine.particles[i];
              p.x += p.vx * dt;
              p.y += p.vy * dt;
              p.life -= dt;
              if (p.life <= 0) engine.particles.splice(i, 1);
            }
          }

          if (compiledGame.render) {
            try {
              compiledGame.render(engine, ctx);
            } catch (err: any) {
              ctx.fillStyle = '#0f172a';
              ctx.fillRect(0, 0, 700, 525);
            }
          }

          for (const p of engine.particles) {
            ctx.save();
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          if (engine.gameOver) {
            ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
            ctx.fillRect(0, 0, 700, 525);
            ctx.font = 'bold 32px monospace';
            ctx.fillStyle = '#ef4444';
            ctx.textAlign = 'center';
            ctx.fillText('MISSION FAILED', 350, 240);
            ctx.font = '14px monospace';
            ctx.fillStyle = '#94a3b8';
            ctx.fillText('Press [R] to Restart Floor', 350, 280);
          }

          ctx.restore();
        }
      }

      animationFrameRef.current = requestAnimationFrame(loop);
    };

    animationFrameRef.current = requestAnimationFrame(loop);

    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [currentApp, compiledGame, isPlaying, viewMode, initEngine]);

  // Game Loop App 2 (Dual Mode)
  useEffect(() => {
    if (viewMode !== 'player' || !isDualMode) return;
    initEngine2();

    const loop2 = (timestamp: number) => {
      const dt = Math.min(0.08, (timestamp - (lastTimeRef2.current || timestamp)) / 1000);
      lastTimeRef2.current = timestamp;

      const canvas2 = canvasRef2.current;
      const engine2 = engineRef2.current;

      if (canvas2 && engine2) {
        const ctx2 = canvas2.getContext('2d');
        if (ctx2) {
          ctx2.save();
          if (isPlaying && !engine2.gameOver) {
            engine2.time += dt;
            if (compiledGame2.update) {
              try {
                compiledGame2.update(engine2, dt);
              } catch {}
            }
            for (let i = engine2.particles.length - 1; i >= 0; i--) {
              const p = engine2.particles[i];
              p.x += p.vx * dt;
              p.y += p.vy * dt;
              p.life -= dt;
              if (p.life <= 0) engine2.particles.splice(i, 1);
            }
          }

          if (compiledGame2.render) {
            try {
              compiledGame2.render(engine2, ctx2);
            } catch {
              ctx2.fillStyle = '#0f172a';
              ctx2.fillRect(0, 0, 700, 525);
            }
          }

          for (const p of engine2.particles) {
            ctx2.save();
            ctx2.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx2.fillStyle = p.color;
            ctx2.beginPath();
            ctx2.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx2.fill();
            ctx2.restore();
          }

          ctx2.restore();
        }
      }

      animationFrameRef2.current = requestAnimationFrame(loop2);
    };

    animationFrameRef2.current = requestAnimationFrame(loop2);

    return () => {
      if (animationFrameRef2.current) cancelAnimationFrame(animationFrameRef2.current);
    };
  }, [currentApp2, compiledGame2, isPlaying, viewMode, isDualMode, initEngine2]);

  // Apply Upgrade Handler
  const handleApplyUpgrade = (presetName: string, customText?: string) => {
    setIsUpgrading(true);
    soundEngine.playSfx('open');

    setTimeout(() => {
      try {
        const upgraded = applyMiniAppUpgrade(currentApp.id, presetName, customText);
        setApps(getInstalledMiniApps());
        soundEngine.playSfx('success');
        if (onShowToast) {
          onShowToast(
            'Mini App Upgraded!',
            `Upgraded ${upgraded.title} to v${upgraded.version} with "${presetName}".`,
            'success'
          );
        }
        setShowUpgradeDrawer(false);
        setCustomUpgradePrompt('');
      } catch (err: any) {
        if (onShowToast) onShowToast('Upgrade Failed', err.message, 'warn');
      } finally {
        setIsUpgrading(false);
      }
    }, 450);
  };

  // ZIP Unpack & Install as Mini App
  const handleUnpackAndInstall = async (file: File) => {
    setIsUploadingZip(true);
    soundEngine.playSfx('click');
    try {
      if (file.name.toLowerCase().endsWith('.zip')) {
        const res = await unpackGameZip(file);
        const code = adaptCodeToPlaygroundEngine(res.detectedMainCode, res.suggestedTitle);
        const newMiniApp: MiniAppDefinition = {
          id: `spck-${Date.now().toString(36)}`,
          title: res.suggestedTitle,
          shortTitle: res.suggestedTitle.slice(0, 16),
          version: '1.0.0',
          genre: 'SPCK Port',
          icon: 'Gamepad2',
          color: 'from-cyan-500 via-indigo-600 to-purple-600',
          description: `Imported from ${file.name} (${res.fileList.length} files extracted). Ready for upgrades!`,
          code,
          upgradesApplied: ['Extracted from ZIP Package', 'Node.js/Web Canvas Port'],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          isPinnedToDesktop: true,
          tags: ['SPCK Port', 'ZIP', 'Imported'],
          author: 'Unpacked Package',
        };
        saveMiniApp(newMiniApp);
        setSelectedAppId(newMiniApp.id);
        setActiveMiniAppId(newMiniApp.id);
        setViewMode('player');
        soundEngine.playSfx('success');
        if (onShowToast) {
          onShowToast('Mini App Installed!', `Installed "${newMiniApp.title}" from ${file.name}.`, 'success');
        }
      }
    } catch {
      if (onShowToast) onShowToast('Install Error', 'Failed to unpack game file', 'warn');
    } finally {
      setIsUploadingZip(false);
    }
  };

  // Filtered Apps in Hub
  const filteredApps = apps.filter((a) => {
    const matchesSearch =
      a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;
    if (activeFilter === 'pinned') return a.isPinnedToDesktop;
    if (activeFilter === 'spck') return a.genre === 'SPCK Port' || a.tags.includes('SPCK Port');
    if (activeFilter === 'upgraded') return a.upgradesApplied.length > 2;
    return true;
  });

  return (
    <div className="flex flex-col w-full h-full bg-slate-950 text-slate-100 select-none overflow-hidden font-sans">
      {/* Top Header Bar */}
      <header className="h-12 bg-slate-900/90 border-b border-white/10 px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-amber-400 via-orange-500 to-rose-600 flex items-center justify-center shadow-lg shadow-orange-500/20">
            <Layers className="w-4 h-4 text-white" />
          </div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-white tracking-wide">Mini Apps</h2>
            <span className="text-[10px] font-mono text-amber-400/90 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
              {apps.length} INSTALLED
            </span>
          </div>
        </div>

        {/* View Mode Switcher */}
        <div className="flex items-center gap-1.5 bg-slate-800/80 p-1 rounded-lg border border-white/10">
          <button
            onClick={() => {
              soundEngine.playSfx('click');
              setViewMode('player');
            }}
            className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all ${
              viewMode === 'player'
                ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Play className="w-3 h-3 fill-current" />
            Play Mini App
          </button>
          <button
            onClick={() => {
              soundEngine.playSfx('click');
              setViewMode('hub');
            }}
            className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all ${
              viewMode === 'hub'
                ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-3 h-3" />
            Mini Apps Hub
          </button>
        </div>

        {/* Quick Hub Upload / Actions */}
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".zip,.js,.html,.ts"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleUnpackAndInstall(file);
              e.target.value = '';
            }}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-white/10 text-xs font-medium flex items-center gap-1.5 transition-colors"
            title="Import Game ZIP package"
          >
            <UploadCloud className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Install ZIP</span>
          </button>
        </div>
      </header>

      {/* Main Workspace Body */}
      {viewMode === 'player' ? (
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
          {/* Main Canvas Player Area */}
          <div className="flex-1 flex flex-col items-center justify-between p-3 sm:p-4 bg-slate-950 overflow-y-auto">
            {/* Top Game Action Bar */}
            <div className="w-full max-w-[1000px] bg-slate-900/90 border border-white/10 rounded-xl px-3 py-2 flex items-center justify-between gap-2 shadow-lg mb-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  onClick={() => setViewMode('hub')}
                  className="p-1 rounded-lg bg-slate-800 text-slate-400 hover:text-white transition-colors"
                  title="Back to Mini Apps Hub"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white truncate">{currentApp.title}</span>
                    <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/10 px-1.5 py-0.2 rounded border border-cyan-500/30">
                      v{currentApp.version}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-slate-400">
                    <span>{currentApp.genre}</span>
                    <span>•</span>
                    <button
                      onClick={() => setUpgradeChangelogOpen(true)}
                      className="text-amber-400 hover:underline flex items-center gap-0.5"
                    >
                      <Sparkles className="w-2.5 h-2.5" />
                      {currentApp.upgradesApplied.length} upgrades applied
                    </button>
                  </div>
                </div>
              </div>

              {/* Status and Actions */}
              <div className="flex items-center gap-1.5 shrink-0">
                {/* Dual Mode Toggle */}
                <button
                  onClick={() => {
                    setIsDualMode((prev) => !prev);
                    soundEngine.playSfx('click');
                    if (onShowToast) {
                      onShowToast('Dual App Mode', !isDualMode ? 'Enabled simultaneous dual-app execution.' : 'Disabled dual mode.');
                    }
                  }}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                    isDualMode
                      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50'
                      : 'bg-slate-800 text-slate-400 hover:text-white border-white/10'
                  }`}
                  title="Run two Mini Apps simultaneously side-by-side"
                >
                  <Columns2 className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="hidden sm:inline">Dual Mode</span>
                </button>

                {/* Asset Inspector Toggle */}
                <button
                  onClick={() => {
                    setShowAssetInspector(true);
                    soundEngine.playSfx('open');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-white/10 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  title="Inspect game asset dependency graph (Code, Sprites, Audio, Tilemaps)"
                >
                  <Network className="w-3.5 h-3.5 text-purple-400" />
                  <span className="hidden sm:inline">Asset Inspector</span>
                </button>

                {/* AI Upgrade Button */}
                <button
                  onClick={() => setShowUpgradeDrawer(true)}
                  className="px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 via-rose-500 to-pink-500 hover:from-amber-600 hover:to-pink-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-rose-500/20 transition-transform active:scale-95"
                  title="Upgrade this Mini App with AI"
                >
                  <Wand2 className="w-3.5 h-3.5 text-yellow-200" />
                  <span>Upgrade</span>
                </button>

                {/* Export ZIP */}
                <button
                  onClick={() => {
                    soundEngine.playSfx('click');
                    exportMiniAppToZip(currentApp);
                    if (onShowToast) onShowToast('Exported ZIP', `Downloaded ${currentApp.title} bundle.`, 'success');
                  }}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
                  title="Export Mini App as ZIP Archive"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>

                {/* Sound Mute */}
                <button
                  onClick={() => setIsMuted((prev) => !prev)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
                  title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
                >
                  {isMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
                </button>
              </div>
            </div>

            {/* Canvas Container (Single or Dual Split View) */}
            <div className={`w-full flex-1 flex items-center justify-center gap-4 ${isDualMode ? 'flex-col lg:flex-row' : ''}`}>
              {/* Canvas 1 */}
              <div className="relative flex flex-col items-center">
                <div className="absolute top-2 left-3 z-10 bg-slate-900/80 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/10 text-[11px] font-mono text-cyan-300 flex items-center gap-2">
                  <span>{currentApp.title}</span>
                  <span className="text-pink-400">SCORE: {currentScore}</span>
                </div>
                {scriptError ? (
                  <div className="w-[700px] h-[525px] max-w-full bg-slate-900 border border-rose-500/40 rounded-2xl p-6 flex flex-col items-center justify-center text-center">
                    <AlertTriangle className="w-10 h-10 text-rose-500 mb-3" />
                    <h4 className="text-sm font-bold text-white mb-1">Mini App Initialization Error</h4>
                    <pre className="text-xs font-mono bg-black/60 p-3 rounded-xl text-rose-300 max-w-md overflow-x-auto text-left mb-4">
                      {scriptError}
                    </pre>
                    <button
                      onClick={initEngine}
                      className="px-4 py-2 rounded-xl bg-amber-500 text-white font-bold text-xs"
                    >
                      Retry Initialization
                    </button>
                  </div>
                ) : (
                  <canvas
                    ref={canvasRef}
                    width={700}
                    height={525}
                    className="w-full max-w-[700px] aspect-[4/3] bg-black rounded-2xl border-2 border-white/20 shadow-2xl object-contain"
                  />
                )}
              </div>

              {/* Canvas 2 (Dual Mode) */}
              {isDualMode && (
                <div className="relative flex flex-col items-center">
                  <div className="absolute top-2 left-3 z-10 bg-slate-900/80 backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/10 text-[11px] font-mono text-amber-300 flex items-center gap-2">
                    <select
                      value={selectedAppId2}
                      onChange={(e) => setSelectedAppId2(e.target.value)}
                      className="bg-transparent text-white focus:outline-none cursor-pointer"
                    >
                      {apps.map((a) => (
                        <option key={a.id} value={a.id} className="bg-slate-900 text-white">
                          {a.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  {scriptError2 ? (
                    <div className="w-[700px] h-[525px] max-w-full bg-slate-900 border border-rose-500/40 rounded-2xl p-6 flex flex-col items-center justify-center text-center">
                      <AlertTriangle className="w-10 h-10 text-rose-500 mb-3" />
                      <h4 className="text-sm font-bold text-white mb-1">App 2 Error</h4>
                      <pre className="text-xs font-mono bg-black/60 p-3 rounded-xl text-rose-300 max-w-md overflow-x-auto text-left mb-4">
                        {scriptError2}
                      </pre>
                    </div>
                  ) : (
                    <canvas
                      ref={canvasRef2}
                      width={700}
                      height={525}
                      className="w-full max-w-[700px] aspect-[4/3] bg-black rounded-2xl border-2 border-amber-500/30 shadow-2xl object-contain"
                    />
                  )}
                </div>
              )}
            </div>

            {/* Bottom Controls Legend */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-400 bg-slate-900/60 px-4 py-2 rounded-xl border border-white/5">
              <span><kbd className="font-mono bg-slate-800 px-1.5 py-0.5 rounded text-slate-200">Arrows / WASD</kbd> Move</span>
              <span><kbd className="font-mono bg-slate-800 px-1.5 py-0.5 rounded text-slate-200">Space / J</kbd> Action</span>
              <span><kbd className="font-mono bg-slate-800 px-1.5 py-0.5 rounded text-slate-200">Shift / K</kbd> Secondary / Nitro</span>
              <span><kbd className="font-mono bg-slate-800 px-1.5 py-0.5 rounded text-slate-200">P</kbd> Pause</span>
              <span><kbd className="font-mono bg-slate-800 px-1.5 py-0.5 rounded text-slate-200">R</kbd> Restart</span>
            </div>
          </div>

          {/* Right Upgrade Drawer */}
          {showUpgradeDrawer && (
            <div className="w-full md:w-80 bg-slate-900 border-l border-white/10 p-4 flex flex-col justify-between shrink-0 shadow-2xl animate-in slide-in-from-right duration-200">
              <div>
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Wand2 className="w-4 h-4 text-amber-400" />
                    AI Upgrades & Synthesizer
                  </h4>
                  <button
                    onClick={() => setShowUpgradeDrawer(false)}
                    className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                  Select an AI upgrade preset or write a custom prompt to synthesize new code enhancements and features into <strong className="text-white">{currentApp.title}</strong>.
                </p>

                <div className="space-y-2 mb-4">
                  {[
                    { name: 'Overdrive Energy Shield & Auto-Regen', desc: 'Adds active shield bar and gradual health regen.' },
                    { name: 'Elite Boss Encounter Mechanics', desc: 'Spawns a dreadnought boss when score exceeds 2000.' },
                    { name: 'Cyberpunk Particle Bloom & Shaders', desc: 'Renders neon spark trails and dynamic shaders.' },
                    { name: 'Reactive Multi-Harmonic Synth Tones', desc: 'Enhances audio synthesis feedback.' },
                  ].map((preset) => (
                    <button
                      key={preset.name}
                      disabled={isUpgrading}
                      onClick={() => handleApplyUpgrade(preset.name)}
                      className="w-full text-left p-3 rounded-xl bg-slate-950/80 hover:bg-slate-950 border border-white/10 hover:border-amber-500/50 transition-all group"
                    >
                      <div className="text-xs font-bold text-white group-hover:text-amber-300 flex items-center justify-between">
                        <span>{preset.name}</span>
                        <Sparkles className="w-3 h-3 text-amber-400" />
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">{preset.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom AI Upgrade Prompt */}
              <div className="mt-auto pt-3 border-t border-white/10">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                  Custom AI Upgrade Prompt
                </label>
                <textarea
                  value={customUpgradePrompt}
                  onChange={(e) => setCustomUpgradePrompt(e.target.value)}
                  placeholder="e.g. Add combo streak multiplier, cyber drones, and screen shake..."
                  rows={3}
                  className="w-full bg-slate-950 border border-white/10 rounded-xl p-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500 resize-none mb-2"
                />
                <button
                  disabled={isUpgrading || !customUpgradePrompt.trim()}
                  onClick={() => handleApplyUpgrade('Custom AI Upgrade', customUpgradePrompt)}
                  className="w-full py-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-600 hover:to-rose-600 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-rose-500/20"
                >
                  <Wand2 className="w-3.5 h-3.5 text-yellow-200" />
                  {isUpgrading ? 'Synthesizing...' : 'Apply Custom Upgrade'}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Mini Apps Hub & Version History View */
        <div className="flex-1 p-5 overflow-y-auto bg-slate-950 flex flex-col items-center">
          <div className="w-full max-w-5xl">
            {/* Hub Banner & Search */}
            <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-slate-950 border border-white/10 rounded-2xl p-6 mb-6 shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-80 h-40 bg-gradient-to-bl from-amber-500/10 via-rose-500/10 to-transparent pointer-events-none" />
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative z-10">
                <div>
                  <h3 className="text-xl font-bold text-white flex items-center gap-2">
                    <Layers className="w-6 h-6 text-amber-400" />
                    Mini Apps Engine & Game Launcher
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 max-w-xl">
                    Run, upgrade, and manage standalone lightweight game mini apps. View version history logs, rollback snapshots, pin them to your desktop, or apply real-time AI upgrades.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    disabled={isCachingOffline}
                    onClick={async () => {
                      setIsCachingOffline(true);
                      soundEngine.playSfx('click');
                      const count = await cacheAllMiniAppsOffline();
                      setOfflineCount(count);
                      setIsCachingOffline(false);
                      if (onShowToast) onShowToast('Offline Ready', `Cached ${count} Mini Apps for offline browser play.`, 'success');
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/10 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{isCachingOffline ? 'Caching...' : 'Cache Offline'}</span>
                  </button>

                  <button
                    onClick={() => {
                      restoreAllDefaults();
                      if (onShowToast) onShowToast('Defaults Restored', 'Reset all Mini Apps to original factory versions.', 'info');
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-white/10 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                    <span>Reset Defaults</span>
                  </button>
                </div>
              </div>

              {/* Search & Filter Tabs (Including 'history') */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mt-5 pt-4 border-t border-white/10">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search installed mini apps..."
                    className="w-full bg-slate-950/80 border border-white/10 rounded-xl pl-8 pr-9 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2 top-2 p-0.5 rounded-full hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1 bg-slate-950/70 p-1 rounded-xl border border-white/10 overflow-x-auto">
                  {(['all', 'pinned', 'spck', 'upgraded', 'history'] as const).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveFilter(tab)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all ${
                        activeFilter === tab
                          ? 'bg-amber-500 text-white shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {tab === 'history' ? 'Version History' : tab === 'spck' ? 'SPCK Ports' : tab}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Version History Tab View */}
            {activeFilter === 'history' ? (
              <div className="space-y-6">
                <div className="bg-slate-900 border border-white/10 rounded-2xl p-5 shadow-lg">
                  <h4 className="text-sm font-bold text-white flex items-center gap-2 mb-2">
                    <GitBranch className="w-4 h-4 text-cyan-400" />
                    Version History & Snapshot Rollback
                  </h4>
                  <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                    Review specific changes made during AI upgrades and rollback instantly to any previous version snapshot of the game code.
                  </p>

                  <div className="space-y-6">
                    {apps.map((app) => {
                      const history = app.versionHistory || [
                        {
                          version: app.version,
                          code: app.code,
                          changelog: 'Initial version snapshot baseline',
                          timestamp: app.createdAt || new Date().toISOString(),
                          upgradesApplied: [...app.upgradesApplied],
                        },
                      ];

                      return (
                        <div key={app.id} className="bg-slate-950 border border-white/10 rounded-xl p-4">
                          <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
                            <div className="flex items-center gap-2.5">
                              <div className={`w-8 h-8 rounded-lg bg-gradient-to-tr ${app.color} p-1.5 flex items-center justify-center text-white`}>
                                <Gamepad2 className="w-4 h-4" />
                              </div>
                              <div>
                                <h5 className="text-xs font-bold text-white">{app.title}</h5>
                                <span className="text-[10px] font-mono text-cyan-400">Current: v{app.version}</span>
                              </div>
                            </div>
                            <span className="text-[11px] text-slate-400">{history.length} snapshots recorded</span>
                          </div>

                          <div className="space-y-2.5">
                            {history.map((snap, sIdx) => (
                              <div
                                key={`${app.id}-snap-${snap.version}-${sIdx}`}
                                className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3 rounded-xl bg-slate-900 border border-white/5"
                              >
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-mono font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                                      v{snap.version}
                                    </span>
                                    <span className="text-xs text-white font-medium">{snap.changelog}</span>
                                  </div>
                                  <div className="text-[10px] text-slate-400 flex items-center gap-3">
                                    <span>{new Date(snap.timestamp).toLocaleString()}</span>
                                    <span>•</span>
                                    <span>{snap.upgradesApplied.length} upgrades active</span>
                                  </div>
                                </div>

                                <button
                                  disabled={app.version === snap.version}
                                  onClick={() => {
                                    try {
                                      rollbackMiniAppVersion(app.id, snap.version);
                                      setApps(getInstalledMiniApps());
                                      soundEngine.playSfx('success');
                                      if (onShowToast) {
                                        onShowToast('Rolled Back Successfully', `Reverted "${app.title}" to version v${snap.version}.`, 'success');
                                      }
                                    } catch (err: any) {
                                      if (onShowToast) onShowToast('Rollback Failed', err.message, 'warn');
                                    }
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 disabled:opacity-40 disabled:pointer-events-none text-xs font-semibold flex items-center gap-1.5 transition-colors"
                                >
                                  <RefreshCw className="w-3 h-3" />
                                  <span>{app.version === snap.version ? 'Current Version' : `Rollback to v${snap.version}`}</span>
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : filteredApps.length > 0 ? (
              /* Installed Apps Grid */
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredApps.map((app) => (
                  <div
                    key={app.id}
                    className="bg-slate-900/90 hover:bg-slate-900 border border-white/10 hover:border-amber-500/40 rounded-2xl p-4 flex flex-col justify-between transition-all group shadow-lg"
                  >
                    <div>
                      {/* Top Row: Icon + Version + Pin */}
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div className={`w-12 h-12 rounded-2xl bg-gradient-to-tr ${app.color} p-2.5 flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform shrink-0`}>
                          <Gamepad2 className="w-6 h-6 text-white" />
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/30">
                            v{app.version}
                          </span>
                          <button
                            onClick={() => {
                              const pinned = togglePinDesktop(app.id);
                              soundEngine.playSfx('click');
                              if (onShowToast) {
                                onShowToast(
                                  pinned ? 'Pinned to Desktop' : 'Unpinned',
                                  `"${app.title}" is ${pinned ? 'now' : 'no longer'} on your desktop.`
                                );
                              }
                            }}
                            className={`p-1.5 rounded-lg transition-colors ${
                              app.isPinnedToDesktop
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'text-slate-500 hover:text-white'
                            }`}
                            title={app.isPinnedToDesktop ? 'Pinned to Desktop' : 'Pin to Desktop'}
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* App Title & Description */}
                      <h4 className="text-sm font-bold text-white mb-1 group-hover:text-amber-300 transition-colors">
                        {app.title}
                      </h4>
                      <p className="text-xs text-slate-400 line-clamp-2 mb-3 leading-relaxed">
                        {app.description}
                      </p>

                      {/* Tags & Upgrade Badge */}
                      <div className="flex flex-wrap items-center gap-1.5 mb-4">
                        <span className="text-[10px] font-mono text-purple-300 bg-purple-500/15 px-2 py-0.5 rounded border border-purple-500/20">
                          {app.genre}
                        </span>
                        <span className="text-[10px] font-mono text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded border border-amber-500/20 flex items-center gap-1">
                          <Sparkles className="w-2.5 h-2.5" />
                          {app.upgradesApplied.length} upgrades
                        </span>
                        {isMiniAppCachedOffline(app.id) && (
                          <span className="text-[10px] font-mono text-emerald-300 bg-emerald-500/15 px-1.5 py-0.5 rounded border border-emerald-500/20 flex items-center gap-1">
                            <Wifi className="w-2.5 h-2.5" />
                            Offline
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions Footer */}
                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/10">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            soundEngine.playSfx('click');
                            exportMiniAppToZip(app);
                            if (onShowToast) onShowToast('Exported ZIP', `Downloaded ${app.title}.`, 'success');
                          }}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
                          title="Export as ZIP"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        {apps.length > 1 && (
                          <button
                            onClick={() => {
                              soundEngine.playSfx('click');
                              deleteMiniApp(app.id);
                              if (onShowToast) onShowToast('Mini App Removed', `Deleted ${app.title}.`);
                            }}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950 text-slate-400 hover:text-rose-400 transition-colors"
                            title="Delete Mini App"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <button
                        onClick={() => {
                          soundEngine.playSfx('open');
                          setSelectedAppId(app.id);
                          setActiveMiniAppId(app.id);
                          setViewMode('player');
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-600 hover:to-rose-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-rose-500/20 transition-all"
                      >
                        <Play className="w-3 h-3 fill-white" />
                        Launch Mini App
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 bg-slate-900/50 border border-white/5 rounded-3xl">
                <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center mb-4">
                  <Search className="w-8 h-8 text-slate-600" />
                </div>
                <h4 className="text-lg font-bold text-white mb-2">No Mini Apps Found</h4>
                <p className="text-xs text-slate-400 max-w-xs text-center">
                  We couldn't find any mini apps matching "{searchQuery}" with the current filter.
                </p>
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setActiveFilter('all');
                  }}
                  className="mt-6 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-colors"
                >
                  Clear all filters
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Asset Inspector Modal (Dependency Graph Visualizer) */}
      {showAssetInspector && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-3xl bg-slate-900 border border-white/20 rounded-2xl p-6 shadow-2xl flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-purple-600/30 text-purple-300 flex items-center justify-center border border-purple-500/30">
                  <Network className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white">Asset Inspector & Dependency Graph</h4>
                  <span className="text-[11px] text-slate-400">Visualizing resource links for {currentApp.title} (v{currentApp.version})</span>
                </div>
              </div>
              <button
                onClick={() => setShowAssetInspector(false)}
                className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {/* Dependency Graph Nodes Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {/* Node 1: Code Engine */}
                <div className="bg-slate-950 border border-cyan-500/30 rounded-xl p-3.5 relative overflow-hidden group hover:border-cyan-400">
                  <div className="absolute top-0 right-0 w-20 h-20 bg-cyan-500/10 rounded-full blur-xl pointer-events-none" />
                  <div className="flex items-center gap-2 mb-2">
                    <FileCode className="w-4 h-4 text-cyan-400" />
                    <span className="text-xs font-bold text-white">game.js (Script Engine)</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mb-2">
                    Contains init(), update(engine, dt), and render(engine, ctx).
                  </p>
                  <div className="text-[10px] font-mono text-cyan-300 bg-cyan-500/10 px-2 py-0.5 rounded inline-block">
                    Size: {Math.round(currentApp.code.length / 102.4) / 10} KB
                  </div>
                </div>

                {/* Node 2: Sprites Data */}
                <div className="bg-slate-950 border border-amber-500/30 rounded-xl p-3.5 relative overflow-hidden group hover:border-amber-400">
                  <div className="absolute top-0 right-0 w-20 h-20 bg-amber-500/10 rounded-full blur-xl pointer-events-none" />
                  <div className="flex items-center gap-2 mb-2">
                    <Box className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-bold text-white">Sprites (DEFAULT_SPRITES)</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mb-2">
                    {DEFAULT_SPRITES.length} pixel art sprites bound for drawSprite().
                  </p>
                  <div className="text-[10px] font-mono text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded inline-block">
                    {DEFAULT_SPRITES.map((s) => s.name).join(', ')}
                  </div>
                </div>

                {/* Node 3: Audio Buffers */}
                <div className="bg-slate-950 border border-emerald-500/30 rounded-xl p-3.5 relative overflow-hidden group hover:border-emerald-400">
                  <div className="absolute top-0 right-0 w-20 h-20 bg-emerald-500/10 rounded-full blur-xl pointer-events-none" />
                  <div className="flex items-center gap-2 mb-2">
                    <Volume2 className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-bold text-white">Web Audio SFX Synthesizer</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mb-2">
                    Real-time procedural audio triggers for gameplay feedback.
                  </p>
                  <div className="text-[10px] font-mono text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded inline-block">
                    laser, explosion, hit, success
                  </div>
                </div>

                {/* Node 4: Tilemap Grid */}
                <div className="bg-slate-950 border border-purple-500/30 rounded-xl p-3.5 relative overflow-hidden group hover:border-purple-400">
                  <div className="absolute top-0 right-0 w-20 h-20 bg-purple-500/10 rounded-full blur-xl pointer-events-none" />
                  <div className="flex items-center gap-2 mb-2">
                    <Cpu className="w-4 h-4 text-purple-400" />
                    <span className="text-xs font-bold text-white">INITIAL_TILEMAP</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mb-2">
                    {INITIAL_TILEMAP.cols}x{INITIAL_TILEMAP.rows} grid matrix with collision buffers.
                  </p>
                  <div className="text-[10px] font-mono text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded inline-block">
                    TileSize: {INITIAL_TILEMAP.tileSize}px
                  </div>
                </div>

                {/* Node 5: Metadata & Upgrades */}
                <div className="bg-slate-950 border border-rose-500/30 rounded-xl p-3.5 relative overflow-hidden group hover:border-rose-400">
                  <div className="absolute top-0 right-0 w-20 h-20 bg-rose-500/10 rounded-full blur-xl pointer-events-none" />
                  <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="w-4 h-4 text-rose-400" />
                    <span className="text-xs font-bold text-white">Upgrades & Metadata</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mb-2">
                    {currentApp.upgradesApplied.length} AI upgrades applied in v{currentApp.version}.
                  </p>
                  <div className="text-[10px] font-mono text-rose-300 bg-rose-500/10 px-2 py-0.5 rounded inline-block">
                    Genre: {currentApp.genre}
                  </div>
                </div>
              </div>

              {/* Dependency Links Summary */}
              <div className="bg-slate-950 border border-white/10 rounded-xl p-4">
                <h5 className="text-xs font-bold text-white mb-2 flex items-center gap-1.5">
                  <Share2 className="w-3.5 h-3.5 text-cyan-400" />
                  Active Execution Graph Links
                </h5>
                <ul className="text-xs text-slate-400 space-y-1.5 font-mono">
                  <li className="flex items-center gap-2">
                    <span className="text-cyan-400">game.js</span> → <span className="text-white">init(engine)</span> → Binds keys, pad, and player physics.
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-cyan-400">game.js</span> → <span className="text-white">update(engine, dt)</span> → Evaluates movement, collisions, and score.
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-cyan-400">game.js</span> → <span className="text-white">render(engine, ctx)</span> → Draws graphics, sprites, and HUD overlay.
                  </li>
                </ul>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-white/10 flex justify-end">
              <button
                onClick={() => setShowAssetInspector(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upgrade Changelog Modal */}
      {upgradeChangelogOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-white/20 rounded-2xl p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                {currentApp.title} — Changelog
              </h4>
              <button
                onClick={() => setUpgradeChangelogOpen(false)}
                className="text-slate-400 hover:text-white text-xs px-2 py-1 rounded bg-slate-800"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-300 mb-3">
              This mini app has received the following upgrades and enhancements over time:
            </p>
            <div className="flex flex-col gap-2 max-h-60 overflow-y-auto pr-1">
              {currentApp.upgradesApplied.map((upg, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 p-2 rounded-xl bg-slate-950 border border-white/5 text-xs text-slate-200"
                >
                  <span className="w-5 h-5 rounded-md bg-amber-500/20 text-amber-300 font-mono text-[10px] flex items-center justify-center shrink-0">
                    #{currentApp.upgradesApplied.length - idx}
                  </span>
                  <span>{upg}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-3 border-t border-white/10 flex justify-end">
              <button
                onClick={() => setUpgradeChangelogOpen(false)}
                className="px-4 py-1.5 rounded-xl bg-slate-800 text-slate-200 text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
