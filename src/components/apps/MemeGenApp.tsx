import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Download,
  Copy,
  RefreshCw,
  Image as ImageIcon,
  Type,
  Smile,
  Flame,
  Volume2,
  Share2,
  Check,
  Trash2,
  Plus,
  Sliders,
  Palette,
  Terminal,
  Layers,
} from 'lucide-react';
import { soundEngine } from '../../utils/audio';

interface MemeGenAppProps {
  onShowToast?: (title: string, msg: string, type?: 'info' | 'success' | 'warn') => void;
  isEmbeddedInMiniApps?: boolean;
}

interface MemeTemplate {
  id: string;
  name: string;
  category: 'Developer' | 'Office' | 'General' | 'Random';
  url: string;
  defaultTop: string;
  defaultBottom: string;
}

const TEMPLATES: MemeTemplate[] = [
  {
    id: 'drake',
    name: 'Drake Hotline Bling',
    category: 'Developer',
    url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=800&auto=format&fit=crop',
    defaultTop: 'Writing clean TypeScript interfaces',
    defaultBottom: 'Using `any` for everything because it compiles',
  },
  {
    id: 'distracted',
    name: 'Distracted Boyfriend',
    category: 'Office',
    url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?q=80&w=800&auto=format&fit=crop',
    defaultTop: 'My current project architecture',
    defaultBottom: 'Rewriting everything in a new framework',
  },
  {
    id: 'brain',
    name: 'Expanding Brain',
    category: 'Developer',
    url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?q=80&w=800&auto=format&fit=crop',
    defaultTop: 'Writing tests',
    defaultBottom: 'Testing in production on Friday night',
  },
  {
    id: 'doge',
    name: 'Cyberpunk Doge',
    category: 'Random',
    url: 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?q=80&w=800&auto=format&fit=crop',
    defaultTop: 'Much AI',
    defaultBottom: 'Very Neural OS',
  },
  {
    id: 'office-meeting',
    name: 'Boardroom Meeting',
    category: 'Office',
    url: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?q=80&w=800&auto=format&fit=crop',
    defaultTop: 'How do we double user retention?',
    defaultBottom: 'Add AI to the logo',
  },
  {
    id: 'coffee-code',
    name: 'Coffee & Bugs',
    category: 'Developer',
    url: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?q=80&w=800&auto=format&fit=crop',
    defaultTop: 'Coffee intake: 100%',
    defaultBottom: 'Bugs remaining: 99',
  },
  {
    id: 'matrix-cat',
    name: 'Matrix Hacker',
    category: 'General',
    url: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?q=80&w=800&auto=format&fit=crop',
    defaultTop: 'I am in the mainframe',
    defaultBottom: 'Forgot password again',
  },
];

interface Sticker {
  id: string;
  emoji: string;
  x: number;
  y: number;
}

const AI_JOKES = [
  { top: 'When the code works on the first try', bottom: 'And you have no idea why' },
  { top: 'Senior dev reviewing PR', bottom: 'LGTM (Looks Good To Me, didn’t read)' },
  { top: 'Writing documentation', bottom: 'Nobody will ever read this' },
  { top: 'Pushing to main on Friday at 5 PM', bottom: 'What could possibly go wrong?' },
];

export const MemeGenApp: React.FC<MemeGenAppProps> = ({
  onShowToast,
  isEmbeddedInMiniApps = false,
}) => {
  const [selectedTemplate, setSelectedTemplate] = useState<MemeTemplate>(TEMPLATES[0]);
  const [activeCategory, setActiveCategory] = useState<'All' | 'Developer' | 'Office' | 'General' | 'Random'>('All');
  const [customImageUrl, setCustomImageUrl] = useState<string>('');
  const [topText, setTopText] = useState<string>(TEMPLATES[0].defaultTop);
  const [bottomText, setBottomText] = useState<string>(TEMPLATES[0].defaultBottom);
  const [fontSize, setFontSize] = useState<number>(36);
  const [textColor, setTextColor] = useState<string>('#FFFFFF');
  const [textOutline, setTextOutline] = useState<string>('#000000');
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [isGeneratingAi, setIsGeneratingAi] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Redraw canvas whenever state changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = customImageUrl || selectedTemplate.url;

    img.onload = () => {
      canvas.width = 600;
      canvas.height = 600;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      // Text styling
      ctx.fillStyle = textColor;
      ctx.strokeStyle = textOutline;
      ctx.lineWidth = fontSize * 0.15;
      ctx.font = `900 ${fontSize}px Impact, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      // Draw Top Text
      if (topText) {
        const x = canvas.width / 2;
        const y = 20;
        ctx.strokeText(topText.toUpperCase(), x, y, canvas.width - 40);
        ctx.fillText(topText.toUpperCase(), x, y, canvas.width - 40);
      }

      // Draw Bottom Text
      if (bottomText) {
        const x = canvas.width / 2;
        const y = canvas.height - 25;
        ctx.textBaseline = 'bottom';
        ctx.strokeText(bottomText.toUpperCase(), x, y, canvas.width - 40);
        ctx.fillText(bottomText.toUpperCase(), x, y, canvas.width - 40);
      }

      // Draw stickers at their normalized/canvas coordinates
      stickers.forEach((s) => {
        ctx.font = '48px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(s.emoji, s.x, s.y);
      });
    };

    img.onerror = () => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('Failed to load image URL', canvas.width / 2, canvas.height / 2);
    };
  }, [selectedTemplate, customImageUrl, topText, bottomText, fontSize, textColor, textOutline, stickers]);

  const handleAiCaption = () => {
    soundEngine.playSfx('click');
    setIsGeneratingAi(true);
    setTimeout(() => {
      setIsGeneratingAi(false);
      const joke = AI_JOKES[Math.floor(Math.random() * AI_JOKES.length)];
      setTopText(joke.top);
      setBottomText(joke.bottom);
      soundEngine.playSfx('success');
      onShowToast?.('AI Caption', 'Generated hilarious AI caption successfully!', 'success');
    }, 600);
  };

  const handleAddSticker = (emoji: string) => {
    soundEngine.playSfx('click');
    setStickers((prev) => [
      ...prev,
      {
        id: Math.random().toString(),
        emoji,
        x: 300 + (Math.random() * 100 - 50),
        y: 300 + (Math.random() * 100 - 50),
      },
    ]);
  };

  // Drag and Drop sticker interaction on canvas
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mouseX = (e.clientX - rect.left) * scaleX;
    const mouseY = (e.clientY - rect.top) * scaleY;

    // Check if clicked near any sticker (within 40px radius)
    const clickedSticker = stickers.slice().reverse().find((s) => Math.hypot(s.x - mouseX, s.y - mouseY) < 45);
    if (clickedSticker) {
      setDraggingId(clickedSticker.id);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!draggingId) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mouseX = (e.clientX - rect.left) * scaleX;
    const mouseY = (e.clientY - rect.top) * scaleY;

    setStickers((prev) =>
      prev.map((s) => (s.id === draggingId ? { ...s, x: Math.max(30, Math.min(canvas.width - 30, mouseX)), y: Math.max(30, Math.min(canvas.height - 30, mouseY)) } : s))
    );
  };

  const handleMouseUp = () => {
    setDraggingId(null);
  };

  const handleDownload = () => {
    soundEngine.playSfx('success');
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `meme-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    onShowToast?.('Meme Downloaded', 'Saved high-res meme PNG to your device.', 'success');
  };

  const handleCopyClipboard = async () => {
    soundEngine.playSfx('success');
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      canvas.toBlob(async (blob) => {
        if (!blob) return;
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
        onShowToast?.('Copied', 'Meme copied to clipboard!', 'success');
      });
    } catch {
      onShowToast?.('Copy Failed', 'Clipboard image copy not supported in browser.', 'warn');
    }
  };

  const filteredTemplates = activeCategory === 'All' ? TEMPLATES : TEMPLATES.filter((t) => t.category === activeCategory);

  return (
    <div className="w-full h-full flex flex-col bg-slate-950 text-slate-100 font-sans select-none overflow-hidden">
      {/* Top Header */}
      <header className="h-14 bg-slate-900/90 border-b border-amber-500/20 px-4 flex items-center justify-between shrink-0 backdrop-blur-xl">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-xl bg-gradient-to-tr from-amber-500 via-orange-500 to-pink-600 text-white shadow-lg shadow-amber-500/30 border border-amber-400/30">
            <Sparkles className="w-5 h-5 animate-spin" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-sm font-black tracking-wider text-white">MemeGen OS</h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                v2.5 STUDIO
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-mono">AI Meme & Shitpost Generator</p>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center space-x-2">
          <button
            onClick={handleAiCaption}
            disabled={isGeneratingAi}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-xs font-bold text-white shadow-md shadow-purple-600/30 flex items-center space-x-1.5 transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isGeneratingAi ? 'animate-spin' : ''}`} />
            <span>AI Caption</span>
          </button>
          <button
            onClick={handleCopyClipboard}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-slate-200 flex items-center space-x-1.5 transition-colors cursor-pointer"
          >
            {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{isCopied ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            onClick={handleDownload}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-xs font-bold text-white shadow-md shadow-amber-500/30 flex items-center space-x-1.5 transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download PNG</span>
          </button>
        </div>
      </header>

      {/* Main Workspace Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar: Templates & Controls */}
        <aside className="w-80 bg-slate-900/70 border-r border-white/10 flex flex-col shrink-0 overflow-y-auto p-4 space-y-5">
          {/* Templates Section with Categories */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-amber-400" />
                <span>Templates</span>
              </label>
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap gap-1">
              {(['All', 'Developer', 'Office', 'General', 'Random'] as const).map((cat) => (
                <button
                  key={cat}
                  onClick={() => {
                    soundEngine.playSfx('click');
                    setActiveCategory(cat);
                  }}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                    activeCategory === cat
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
              {filteredTemplates.map((t) => {
                const isSelected = selectedTemplate.id === t.id && !customImageUrl;
                return (
                  <div
                    key={t.id}
                    onClick={() => {
                      soundEngine.playSfx('click');
                      setSelectedTemplate(t);
                      setCustomImageUrl('');
                      setTopText(t.defaultTop);
                      setBottomText(t.defaultBottom);
                    }}
                    className={`p-2 rounded-xl border transition-all cursor-pointer flex flex-col items-center space-y-1.5 ${
                      isSelected
                        ? 'bg-amber-500/20 border-amber-500/50 shadow-md shadow-amber-500/20'
                        : 'bg-black/30 hover:bg-white/5 border-white/10'
                    }`}
                  >
                    <img src={t.url} alt={t.name} className="w-full h-14 rounded-lg object-cover" />
                    <span className="text-[10px] font-medium text-slate-200 text-center truncate w-full">{t.name}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Custom Image URL */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">Custom Image URL</label>
            <input
              type="text"
              value={customImageUrl}
              onChange={(e) => setCustomImageUrl(e.target.value)}
              placeholder="https://... (image url)"
              className="w-full bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 font-mono"
            />
          </div>

          {/* Text Captions */}
          <div className="space-y-3">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Type className="w-4 h-4 text-orange-400" />
              <span>Meme Text Captions</span>
            </label>
            <div className="space-y-2">
              <input
                type="text"
                value={topText}
                onChange={(e) => setTopText(e.target.value)}
                placeholder="Top text..."
                className="w-full bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
              />
              <input
                type="text"
                value={bottomText}
                onChange={(e) => setBottomText(e.target.value)}
                placeholder="Bottom text..."
                className="w-full bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {/* Typography Sliders */}
          <div className="space-y-3">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-pink-400" />
              <span>Font Size ({fontSize}px)</span>
            </label>
            <input
              type="range"
              min={20}
              max={64}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          {/* Stickers */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Smile className="w-4 h-4 text-emerald-400" />
              <span>Sticker Overlays (Drag to Position)</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {['🔥', '💀', '🤡', '🚀', '💎', '💯', '🧠', '✨', '☕', '🕶️'].map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => handleAddSticker(emoji)}
                  className="p-2 rounded-lg bg-white/5 hover:bg-white/15 text-lg transition-all cursor-pointer"
                  title="Click to add sticker to center of canvas"
                >
                  {emoji}
                </button>
              ))}
              {stickers.length > 0 && (
                <button
                  onClick={() => setStickers([])}
                  className="px-2 py-1 rounded-lg bg-rose-500/20 text-rose-300 text-[11px] font-medium hover:bg-rose-500/30 transition-colors cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* Center Canvas Preview Area */}
        <main className="flex-1 flex items-center justify-center p-6 bg-slate-950 overflow-auto" ref={containerRef}>
          <div className="relative p-4 rounded-2xl bg-slate-900/80 border border-amber-500/30 shadow-2xl flex flex-col items-center">
            <canvas
              ref={canvasRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              className="rounded-xl shadow-xl max-w-full max-h-[65vh] object-contain cursor-grab active:cursor-grabbing"
            />
            <p className="text-[11px] text-slate-500 font-mono mt-3">
              💡 Tip: Click any sticker emoji in the sidebar to add it, then **drag & drop** it anywhere on the canvas!
            </p>
          </div>
        </main>
      </div>
    </div>
  );
};
