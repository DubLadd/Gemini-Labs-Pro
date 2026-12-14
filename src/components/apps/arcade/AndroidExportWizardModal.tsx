import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Smartphone,
  Package,
  FolderTree,
  FileCode2,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Download,
  RefreshCw,
  Sparkles,
  ShieldCheck,
  Terminal,
  Copy,
  Check,
  Image as ImageIcon,
} from 'lucide-react';
import { GameTemplate } from '../ArcadeApp';
import { SpriteData, TilemapData, SfxPreset, ParticleEmitterConfig } from './types';
import {
  AndroidExportConfig,
  ScaffoldFile,
  createDefaultAndroidConfig,
  generateAndroidProjectScaffold,
  packageAndroidScaffoldToZip,
} from './androidScaffold';
import { soundEngine } from '../../../utils/audio';

interface AndroidExportWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  game: GameTemplate;
  activeCode: string;
  sprites: SpriteData[];
  tilemap: TilemapData;
  sfxList: SfxPreset[];
  emitters: ParticleEmitterConfig[];
  onShowToast?: (title: string, msg: string, type?: 'info' | 'success' | 'warn') => void;
}

export const AndroidExportWizardModal: React.FC<AndroidExportWizardModalProps> = ({
  isOpen,
  onClose,
  game,
  activeCode,
  sprites,
  tilemap,
  sfxList,
  emitters,
  onShowToast,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [config, setConfig] = useState<AndroidExportConfig>(() => createDefaultAndroidConfig(game));
  const [scaffoldFiles, setScaffoldFiles] = useState<ScaffoldFile[]>([]);
  const [selectedFilePath, setSelectedFilePath] = useState<string>('app/build.gradle.kts');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [exportedOnce, setExportedOnce] = useState<boolean>(false);
  const [copiedCmd, setCopiedCmd] = useState<boolean>(false);

  // Reset defaults when game changes or modal opens
  useEffect(() => {
    if (isOpen) {
      setConfig(createDefaultAndroidConfig(game));
      setStep(1);
      setScaffoldFiles([]);
      setExportedOnce(false);
    }
  }, [isOpen, game.id]);

  // Create object URL for binary PNG previews when selected
  const selectedFile = useMemo(
    () => scaffoldFiles.find((f) => f.path === selectedFilePath) || scaffoldFiles[0] || null,
    [scaffoldFiles, selectedFilePath]
  );

  const binaryPreviewUrl = useMemo(() => {
    if (!selectedFile || !(selectedFile.content instanceof Uint8Array)) return null;
    const blob = new Blob([new Uint8Array(selectedFile.content)], { type: 'image/png' });
    return URL.createObjectURL(blob);
  }, [selectedFile]);

  useEffect(() => {
    return () => {
      if (binaryPreviewUrl) URL.revokeObjectURL(binaryPreviewUrl);
    };
  }, [binaryPreviewUrl]);

  if (!isOpen) return null;

  const handleGenerateScaffold = async () => {
    soundEngine.playSfx('click');
    setIsGenerating(true);
    try {
      const files = await generateAndroidProjectScaffold(
        game,
        activeCode,
        config,
        sprites,
        tilemap,
        sfxList,
        emitters
      );
      setScaffoldFiles(files);
      const gradleFile = files.find((f) => f.path === 'app/build.gradle.kts');
      setSelectedFilePath(gradleFile ? gradleFile.path : files[0]?.path || '');
      setStep(2);
      soundEngine.playSfx('success');
    } catch (err) {
      console.error('Failed to generate Android scaffold:', err);
      onShowToast?.('Scaffold Error', 'Could not assemble Android Gradle scaffold.', 'warn');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadArchive = async () => {
    if (scaffoldFiles.length === 0) return;
    soundEngine.playSfx('click');
    setIsDownloading(true);
    try {
      const blob = await packageAndroidScaffoldToZip(scaffoldFiles);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${game.id}-android-apk-scaffold.zip`;
      a.click();
      URL.revokeObjectURL(url);
      setExportedOnce(true);
      setStep(3);
      soundEngine.playSfx('success');
      onShowToast?.(
        'Android APK Scaffold Exported',
        `Saved ${game.id}-android-apk-scaffold.zip to Downloads.`,
        'success'
      );
    } catch (err) {
      console.error('Failed to package Android ZIP:', err);
      onShowToast?.('Export Error', 'Failed to archive Android Gradle project.', 'warn');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleCopyCommand = () => {
    navigator.clipboard.writeText('gradle assembleDebug');
    setCopiedCmd(true);
    soundEngine.playSfx('click');
    setTimeout(() => setCopiedCmd(false), 1800);
  };

  const spritePngCount = scaffoldFiles.filter((f) => f.language === 'binary').length;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 select-none">
      <div className="w-full max-w-4xl bg-slate-900 border border-emerald-500/30 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <header className="px-5 py-3.5 bg-slate-950/90 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 via-teal-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <Smartphone className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <span>Android APK & Gradle Export Wizard</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  AGP 8.7 • Kotlin 2.0
                </span>
              </h2>
              <p className="text-[11px] text-slate-400">
                Packages "{game.title}", {sprites.length} sprites, and Gradle build files into an Android Studio APK project
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
            title="Close Wizard"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Stepper Bar */}
        <div className="px-5 py-2.5 bg-slate-900/80 border-b border-white/10 flex items-center gap-4 text-xs shrink-0">
          {[
            { num: 1, label: '1. Configure Package & Assets' },
            { num: 2, label: '2. Inspect Gradle Scaffold' },
            { num: 3, label: '3. Export & Build APK' },
          ].map((s, idx) => (
            <React.Fragment key={s.num}>
              <button
                onClick={() => {
                  if (s.num === 1 || (s.num === 2 && scaffoldFiles.length > 0) || (s.num === 3 && exportedOnce)) {
                    setStep(s.num as 1 | 2 | 3);
                  }
                }}
                className={`flex items-center gap-2 px-2.5 py-1 rounded-lg font-medium transition-all ${
                  step === s.num
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : step > s.num
                    ? 'text-emerald-400'
                    : 'text-slate-500'
                }`}
              >
                {step > s.num ? <CheckCircle2 className="w-3.5 h-3.5" /> : <span className="font-mono">{s.num}.</span>}
                <span>{s.label.replace(/^\d+\.\s*/, '')}</span>
              </button>
              {idx < 2 && <ChevronRight className="w-3.5 h-3.5 text-slate-600" />}
            </React.Fragment>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {step === 1 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Left Column: Package Metadata */}
              <div className="space-y-3.5 p-4 rounded-xl bg-slate-950/60 border border-white/10">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5" />
                  Application Identity
                </h3>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Android App Name</label>
                  <input
                    type="text"
                    value={config.appName}
                    onChange={(e) => setConfig({ ...config, appName: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs text-white focus:border-emerald-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Package ID (applicationId)</label>
                  <input
                    type="text"
                    value={config.packageName}
                    onChange={(e) => setConfig({ ...config, packageName: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs font-mono text-cyan-300 focus:border-emerald-400 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Version Name</label>
                    <input
                      type="text"
                      value={config.versionName}
                      onChange={(e) => setConfig({ ...config, versionName: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs font-mono text-white focus:border-emerald-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Version Code</label>
                    <input
                      type="number"
                      min={1}
                      value={config.versionCode}
                      onChange={(e) => setConfig({ ...config, versionCode: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                      className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs font-mono text-white focus:border-emerald-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Min SDK</label>
                    <select
                      value={config.minSdk}
                      onChange={(e) => setConfig({ ...config, minSdk: parseInt(e.target.value, 10) })}
                      className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs text-white focus:border-emerald-400 focus:outline-none"
                    >
                      <option value={24}>API 24 (7.0)</option>
                      <option value={26}>API 26 (8.0)</option>
                      <option value={29}>API 29 (10)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Target SDK</label>
                    <select
                      value={config.targetSdk}
                      onChange={(e) => setConfig({ ...config, targetSdk: parseInt(e.target.value, 10) })}
                      className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs text-white focus:border-emerald-400 focus:outline-none"
                    >
                      <option value={34}>API 34 (14)</option>
                      <option value={35}>API 35 (15)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Orientation</label>
                    <select
                      value={config.orientation}
                      onChange={(e) => setConfig({ ...config, orientation: e.target.value as AndroidExportConfig['orientation'] })}
                      className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs text-white focus:border-emerald-400 focus:outline-none"
                    >
                      <option value="landscape">Landscape</option>
                      <option value="portrait">Portrait</option>
                      <option value="sensor">Auto Sensor</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Right Column: Asset & Feature Packaging */}
              <div className="space-y-3 p-4 rounded-xl bg-slate-950/60 border border-white/10">
                <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Engine & Asset Packaging
                </h3>

                {[
                  {
                    key: 'includeSprites',
                    title: `Convert & Bundle Sprites (${sprites.length} assets)`,
                    desc: 'Generates PNG sprite sheets & sprites.json in app/src/main/assets/sprites/',
                  },
                  {
                    key: 'includeTilemapAndFx',
                    title: 'Bundle Tilemap, SFX & Particle JSONs',
                    desc: 'Includes level grid, Web Audio synth presets, and particle emitter configs',
                  },
                  {
                    key: 'enableTouchControls',
                    title: 'Inject Virtual Mobile Touch Gamepad',
                    desc: 'Adds responsive D-Pad and Action/Fire buttons for Android touchscreens',
                  },
                  {
                    key: 'enableLocalDownloadsBridge',
                    title: 'Kotlin MediaStore Downloads Bridge',
                    desc: 'Exposes window.LabsAndroid.saveToDownloads() for native Downloads/ exports',
                  },
                  {
                    key: 'includeGithubActionsCi',
                    title: 'Include GitHub Actions APK Workflow',
                    desc: 'Adds .github/workflows/android-apk.yml for zero-setup cloud APK builds',
                  },
                ].map((opt) => {
                  const checked = Boolean(config[opt.key as keyof AndroidExportConfig]);
                  return (
                    <label
                      key={opt.key}
                      className="flex items-start gap-3 p-2.5 rounded-lg bg-slate-900/70 border border-white/5 hover:border-white/15 cursor-pointer transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => setConfig({ ...config, [opt.key]: e.target.checked })}
                        className="mt-0.5 accent-emerald-400 w-4 h-4 cursor-pointer"
                      />
                      <div className="flex-1">
                        <div className="text-xs font-semibold text-slate-200">{opt.title}</div>
                        <div className="text-[10px] text-slate-400">{opt.desc}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 h-[430px]">
              {/* File Tree */}
              <div className="md:col-span-5 bg-slate-950/80 border border-white/10 rounded-xl flex flex-col overflow-hidden">
                <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between text-xs font-semibold text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <FolderTree className="w-3.5 h-3.5 text-emerald-400" />
                    Scaffold Files ({scaffoldFiles.length})
                  </span>
                  <span className="text-[10px] font-mono text-cyan-400">{spritePngCount} PNGs</span>
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-1">
                  {scaffoldFiles.map((file) => {
                    const active = selectedFile?.path === file.path;
                    return (
                      <button
                        key={file.path}
                        onClick={() => setSelectedFilePath(file.path)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-mono flex items-center justify-between transition-colors ${
                          active
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'text-slate-300 hover:bg-white/5'
                        }`}
                      >
                        <span className="truncate flex items-center gap-1.5">
                          {file.language === 'binary' ? (
                            <ImageIcon className="w-3 h-3 text-pink-400 shrink-0" />
                          ) : (
                            <FileCode2 className="w-3 h-3 text-cyan-400 shrink-0" />
                          )}
                          <span className="truncate">{file.path}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Code / Asset Preview */}
              <div className="md:col-span-7 bg-slate-950/90 border border-white/10 rounded-xl flex flex-col overflow-hidden">
                {selectedFile ? (
                  <>
                    <div className="px-3.5 py-2 border-b border-white/10 bg-slate-900/60">
                      <div className="text-xs font-mono font-bold text-white truncate">{selectedFile.path}</div>
                      <div className="text-[10px] text-slate-400">{selectedFile.description}</div>
                    </div>
                    <div className="flex-1 overflow-auto p-3.5">
                      {selectedFile.language === 'binary' && binaryPreviewUrl ? (
                        <div className="h-full flex flex-col items-center justify-center gap-3">
                          <div className="p-4 rounded-xl bg-slate-900 border border-white/10">
                            <img
                              src={binaryPreviewUrl}
                              alt={selectedFile.path}
                              className="max-h-48 object-contain"
                              style={{ imageRendering: 'pixelated' }}
                            />
                          </div>
                          <span className="text-[11px] font-mono text-slate-400">
                            Converted PNG Sprite Sheet ({(selectedFile.content as Uint8Array).byteLength} bytes)
                          </span>
                        </div>
                      ) : (
                        <pre className="text-[11px] font-mono text-slate-200 whitespace-pre-wrap leading-relaxed">
                          {typeof selectedFile.content === 'string' ? selectedFile.content : ''}
                        </pre>
                      )}
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="p-6 rounded-2xl bg-slate-950/70 border border-emerald-500/30 space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6 text-emerald-400" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Android Gradle Project Ready!</h3>
                  <p className="text-xs text-slate-400">
                    Downloaded <span className="font-mono text-emerald-300">{game.id}-android-apk-scaffold.zip</span> ({scaffoldFiles.length} files, {spritePngCount} PNG sprite sheets).
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-slate-900/80 border border-white/10 space-y-2">
                  <div className="font-bold text-cyan-300 flex items-center gap-1.5">
                    <Terminal className="w-4 h-4" />
                    Option A: Compile APK Locally
                  </div>
                  <ol className="list-decimal list-inside space-y-1 text-slate-300 text-[11px]">
                    <li>Unzip the downloaded archive.</li>
                    <li>Open the folder in Android Studio or run Gradle CLI:</li>
                  </ol>
                  <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-black/60 border border-white/10 font-mono text-[11px] text-emerald-300">
                    <span>gradle assembleDebug</span>
                    <button
                      onClick={handleCopyCommand}
                      className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                      title="Copy command"
                    >
                      {copiedCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Output APK: <span className="font-mono">app/build/outputs/apk/debug/app-debug.apk</span>
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-900/80 border border-white/10 space-y-2">
                  <div className="font-bold text-pink-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    Option B: Cloud APK via GitHub Actions
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    If enabled, <span className="font-mono text-slate-200">.github/workflows/android-apk.yml</span> is bundled in the ZIP. Push to GitHub and trigger the workflow to download your signed debug <span className="font-mono">.apk</span> artifact automatically.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <footer className="px-5 py-3.5 bg-slate-950/90 border-t border-white/10 flex items-center justify-between shrink-0">
          <div className="text-[11px] text-slate-400 font-mono">
            Target: {config.packageName} • v{config.versionName} ({config.versionCode})
          </div>

          <div className="flex items-center gap-2.5">
            {step > 1 && (
              <button
                onClick={() => setStep((step - 1) as 1 | 2)}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}

            {step === 1 && (
              <button
                onClick={handleGenerateScaffold}
                disabled={isGenerating || !config.appName.trim() || !config.packageName.trim()}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-600 hover:opacity-90 disabled:opacity-50 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 transition-all"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Generating Gradle Files...
                  </>
                ) : (
                  <>
                    Build Android Scaffold
                    <ChevronRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            )}

            {step === 2 && (
              <button
                onClick={handleDownloadArchive}
                disabled={isDownloading}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:opacity-90 disabled:opacity-50 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-emerald-500/25 transition-all"
              >
                {isDownloading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Packaging Archive...
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    Download APK Scaffold (.zip)
                  </>
                )}
              </button>
            )}

            {step === 3 && (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleDownloadArchive}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/30 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Again
                </button>
                <button
                  onClick={onClose}
                  className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors"
                >
                  Done
                </button>
              </div>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
};
