import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import JSZip from 'jszip';
import { soundEngine } from '../../utils/audio';
import { useFirebase } from '../../firebase/FirebaseContext';
import {
  Github,
  GitBranch,
  GitFork,
  Star,
  Eye,
  EyeOff,
  Search,
  RefreshCw,
  Plus,
  Trash2,
  Save,
  Play,
  RotateCcw,
  ExternalLink,
  Code2,
  FileCode,
  FileText,
  FileJson,
  File as FileIcon,
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  Layers,
  Monitor,
  Tablet,
  Smartphone,
  Globe,
  Lock,
  Unlock,
  Check,
  AlertCircle,
  X,
  Download,
  Terminal,
  Sparkles,
  Info,
  Maximize2,
  Copy,
  Split,
  Laptop,
  Shield,
  BookOpen,
  Wand2,
  FileSignature,
  CheckCheck,
  GitCommit,
} from 'lucide-react';

export interface BranchItem {
  name: string;
  commitSha: string;
  isProtected?: boolean;
  isDefault?: boolean;
}

export interface ReadmeGeneratorOptions {
  tone: 'showcase' | 'technical' | 'manual';
  includeBadges: boolean;
  includeControls: boolean;
  includeFileTree: boolean;
  includePagesDeploy: boolean;
}

export interface GithubUser {
  login: string;
  name: string;
  avatar_url: string;
  bio: string;
  public_repos: number;
  total_private_repos?: number;
  html_url: string;
}

export interface GithubRepo {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  html_url: string;
  description: string | null;
  default_branch: string;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  updated_at: string;
  has_pages?: boolean;
}

export interface RepoFileNode {
  path: string;
  name: string;
  type: 'file' | 'dir';
  sha?: string;
  size?: number;
  content?: string;
  children?: RepoFileNode[];
}

export interface ConsoleLogItem {
  id: string;
  type: 'log' | 'warn' | 'error' | 'info';
  message: string;
  timestamp: string;
}

// Sample Repositories for Demo & Testing without a Token
const DEMO_REPOSITORIES: GithubRepo[] = [
  {
    id: 101,
    name: 'cyber-runner-game',
    full_name: 'octocat/cyber-runner-game',
    private: false,
    html_url: 'https://github.com/octocat/cyber-runner-game',
    description: 'Neon retro cyberpunk endless runner built with HTML5 Canvas, sound synthesis, and particle physics.',
    default_branch: 'main',
    language: 'JavaScript',
    stargazers_count: 342,
    forks_count: 58,
    updated_at: '2026-03-09T18:00:00Z',
    has_pages: true,
  },
  {
    id: 102,
    name: 'gemini-docs-viewer',
    full_name: 'octocat/gemini-docs-viewer',
    private: false,
    html_url: 'https://github.com/octocat/gemini-docs-viewer',
    description: 'Clean responsive documentation layout with markdown rendering, interactive code tabs, and search.',
    default_branch: 'main',
    language: 'HTML',
    stargazers_count: 189,
    forks_count: 24,
    updated_at: '2026-03-08T14:30:00Z',
    has_pages: true,
  },
  {
    id: 103,
    name: 'retro-synth-canvas',
    full_name: 'octocat/retro-synth-canvas',
    private: true,
    html_url: 'https://github.com/octocat/retro-synth-canvas',
    description: 'Web Audio API oscillator rack with live oscilloscope audio waveform canvas visualizer.',
    default_branch: 'main',
    language: 'JavaScript',
    stargazers_count: 94,
    forks_count: 12,
    updated_at: '2026-03-07T11:20:00Z',
    has_pages: false,
  },
];

const DEMO_FILES: Record<string, Record<string, string>> = {
  'cyber-runner-game': {
    'index.html': `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Cyber Runner // Neon Protocol</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div class="hud">
    <div class="hud-left">
      <div class="logo">⚡ CYBER RUNNER</div>
      <div class="stat">SCORE: <span id="scoreVal">0</span></div>
    </div>
    <div class="hud-right">
      <div class="stat">SHIELD: <span id="shieldVal">100%</span></div>
      <div class="sub">Controls: [Space] Jump • [Shift] Nitro</div>
    </div>
  </div>

  <canvas id="gameCanvas" width="800" height="480"></canvas>

  <div class="footer-bar">
    <button id="btnRestart">Restart Run</button>
    <button id="btnBoost">Nitro Boost</button>
  </div>

  <script src="app.js"></script>
</body>
</html>`,
    'style.css': `* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  background: radial-gradient(circle at 50% 20%, #1e1b4b 0%, #030712 100%);
  color: #38bdf8;
  font-family: 'Courier New', monospace;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 16px;
  overflow: hidden;
}
.hud {
  width: 100%;
  max-width: 800px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  padding: 10px 16px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(56, 189, 248, 0.3);
  border-radius: 12px;
  box-shadow: 0 0 15px rgba(56, 189, 248, 0.2);
}
.logo { font-size: 16px; font-weight: bold; color: #38bdf8; text-shadow: 0 0 8px #38bdf8; }
.stat { font-size: 14px; font-weight: bold; color: #f43f5e; margin-top: 2px; }
.sub { font-size: 11px; color: #94a3b8; }
canvas {
  background: #050814;
  border: 2px solid #0284c7;
  border-radius: 12px;
  box-shadow: 0 0 30px rgba(2, 132, 199, 0.35);
  max-width: 100%;
  height: auto;
}
.footer-bar {
  margin-top: 14px;
  display: flex;
  gap: 12px;
}
button {
  background: linear-gradient(135deg, #0284c7, #0369a1);
  color: white;
  border: 1px solid #38bdf8;
  padding: 8px 18px;
  font-size: 12px;
  font-weight: bold;
  font-family: inherit;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
  box-shadow: 0 4px 10px rgba(2, 132, 199, 0.3);
}
button:hover {
  background: linear-gradient(135deg, #38bdf8, #0284c7);
  transform: translateY(-1px);
}`,
    'app.js': `// Cyber Runner Engine
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('scoreVal');
const shieldEl = document.getElementById('shieldVal');
const restartBtn = document.getElementById('btnRestart');
const boostBtn = document.getElementById('btnBoost');

console.log('[Cyber Runner] Initializing game loop and canvas context...');

let state = {
  player: { x: 80, y: 360, vy: 0, isJumping: false, radius: 18, color: '#38bdf8' },
  gravity: 1200,
  floorY: 400,
  speed: 320,
  score: 0,
  shield: 100,
  obstacles: [],
  particles: [],
  gridOffset: 0,
  isGameOver: false,
};

function resetGame() {
  state.player.y = 360;
  state.player.vy = 0;
  state.player.isJumping = false;
  state.speed = 320;
  state.score = 0;
  state.shield = 100;
  state.obstacles = [];
  state.particles = [];
  state.isGameOver = false;
  console.log('[Cyber Runner] Run reset to initial state.');
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp') {
    if (!state.player.isJumping && !state.isGameOver) {
      state.player.vy = -540;
      state.player.isJumping = true;
      spawnSparks(state.player.x, state.player.y + 15, 6, '#38bdf8');
    } else if (state.isGameOver) {
      resetGame();
    }
  }
  if (e.code === 'ShiftLeft' || e.code === 'KeyB') {
    triggerNitro();
  }
});

function triggerNitro() {
  if (state.shield > 10 && !state.isGameOver) {
    state.speed = 520;
    state.shield = Math.max(0, state.shield - 15);
    spawnSparks(state.player.x, state.player.y, 16, '#f43f5e');
    console.log('[Cyber Runner] NITRO ACTIVATED! Speed surged to 520 px/s');
    setTimeout(() => { state.speed = 320; }, 1200);
  }
}

restartBtn.addEventListener('click', resetGame);
boostBtn.addEventListener('click', triggerNitro);

function spawnSparks(x, y, count, color) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 160,
      vy: (Math.random() - 0.5) * 160,
      life: 0.4,
      color: color || '#38bdf8'
    });
  }
}

let lastTime = performance.now();
function gameLoop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  update(dt);
  render();

  requestAnimationFrame(gameLoop);
}

function update(dt) {
  if (state.isGameOver) return;

  state.score += Math.floor(state.speed * dt * 0.1);
  scoreEl.textContent = state.score;
  shieldEl.textContent = state.shield + '%';

  // Player physics
  const p = state.player;
  p.vy += state.gravity * dt;
  p.y += p.vy * dt;

  if (p.y >= state.floorY - p.radius) {
    p.y = state.floorY - p.radius;
    p.vy = 0;
    p.isJumping = false;
  }

  // Grid animation
  state.gridOffset = (state.gridOffset + state.speed * dt) % 40;

  // Obstacle spawn
  if (Math.random() < 0.02 && state.obstacles.length < 4) {
    const lastObs = state.obstacles[state.obstacles.length - 1];
    if (!lastObs || lastObs.x < 650) {
      state.obstacles.push({
        x: 820,
        y: state.floorY - 32,
        width: 24,
        height: 32,
        color: '#f43f5e'
      });
    }
  }

  // Obstacles update
  for (let i = state.obstacles.length - 1; i >= 0; i--) {
    const obs = state.obstacles[i];
    obs.x -= state.speed * dt;

    // Collision check
    const dx = Math.abs(p.x - (obs.x + obs.width / 2));
    const dy = Math.abs(p.y - (obs.y + obs.height / 2));
    if (dx < p.radius + obs.width / 2 && dy < p.radius + obs.height / 2) {
      state.shield -= 25;
      spawnSparks(p.x, p.y, 14, '#f43f5e');
      console.warn('[Collision] Hit cyber barrier! Shield:', state.shield);
      state.obstacles.splice(i, 1);
      if (state.shield <= 0) {
        state.isGameOver = true;
        console.error('[Game Over] Shield depleted. Final Score:', state.score);
      }
      continue;
    }

    if (obs.x < -40) {
      state.obstacles.splice(i, 1);
    }
  }

  // Particles
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Background grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
  ctx.lineWidth = 1;
  for (let x = -state.gridOffset; x < canvas.width; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }

  // Neon Floor
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(0, state.floorY);
  ctx.lineTo(canvas.width, state.floorY);
  ctx.stroke();

  // Draw Player
  const p = state.player;
  ctx.fillStyle = p.color;
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 15;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();

  // Draw Obstacles
  for (const obs of state.obstacles) {
    ctx.fillStyle = obs.color;
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 12;
    ctx.fillRect(obs.x, obs.y, obs.width, obs.height);
  }

  // Draw Particles
  for (const pt of state.particles) {
    ctx.fillStyle = pt.color;
    ctx.shadowBlur = 6;
    ctx.fillRect(pt.x, pt.y, 3, 3);
  }

  ctx.shadowBlur = 0;

  // Game over overlay
  if (state.isGameOver) {
    ctx.fillStyle = 'rgba(3, 7, 18, 0.85)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f43f5e';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CRITICAL SYSTEM FAILURE', canvas.width / 2, canvas.height / 2 - 20);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '14px monospace';
    ctx.fillText('Press [Space] or Click Restart to Reboot Run', canvas.width / 2, canvas.height / 2 + 25);
  }
}

requestAnimationFrame(gameLoop);`,
    'README.md': `# Cyber Runner // Neon Protocol
An endless arcade action runner deployed on GitHub Pages.

## Live Demo
Check the live GitHub Pages preview inside GitHub Butler IDE!

## Architecture
- Pure vanilla HTML5 Canvas + Web Audio API
- Procedural particle trail generation
- Zero external runtime dependencies
`,
  },
  'gemini-docs-viewer': {
    'index.html': `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Gemini Docs // Knowledge Engine</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div class="sidebar">
    <div class="brand">📘 Gemini Docs</div>
    <div class="search-box">
      <input type="text" id="searchInput" placeholder="Search docs..." />
    </div>
    <ul class="nav">
      <li class="active" data-doc="intro">Introduction</li>
      <li data-doc="quickstart">Quickstart API</li>
      <li data-doc="streaming">Streaming Responses</li>
      <li data-doc="tools">Function Tools</li>
    </ul>
  </div>
  <div class="content">
    <div class="header">
      <h1 id="docTitle">Introduction</h1>
      <span class="badge">v2.5 Stable</span>
    </div>
    <div class="body-text" id="docContent">
      <p>Welcome to the Gemini API docs. Build fast, multimodal agentic workflows across text, code, audio, and visual reasoning.</p>
      <pre><code>import { GoogleGenAI } from '@google/genai';
const ai = new GoogleGenAI();
const response = await ai.models.generateContent({
  model: 'gemini-2.5-flash',
  contents: 'Hello, Butler!'
});</code></pre>
    </div>
  </div>
  <script src="app.js"></script>
</body>
</html>`,
    'style.css': `* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  display: flex;
  height: 100vh;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: #0f172a;
  color: #f1f5f9;
}
.sidebar {
  width: 240px;
  background: #090d16;
  border-right: 1px solid #1e293b;
  padding: 20px 16px;
  display: flex;
  flex-direction: column;
}
.brand { font-size: 16px; font-weight: 700; color: #38bdf8; margin-bottom: 16px; }
.search-box input {
  width: 100%;
  padding: 8px 12px;
  background: #1e293b;
  border: 1px solid #334155;
  border-radius: 8px;
  color: white;
  font-size: 12px;
  outline: none;
  margin-bottom: 16px;
}
.nav { list-style: none; display: flex; flex-direction: column; gap: 4px; }
.nav li {
  padding: 8px 12px;
  border-radius: 6px;
  font-size: 13px;
  color: #94a3b8;
  cursor: pointer;
  transition: all 0.2s;
}
.nav li:hover { background: #1e293b; color: white; }
.nav li.active { background: #0284c7; color: white; font-weight: 600; }
.content { flex: 1; padding: 36px 48px; overflow-y: auto; }
.header { display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #1e293b; padding-bottom: 16px; margin-bottom: 24px; }
.badge { background: #0369a1; color: #e0f2fe; padding: 4px 10px; border-radius: 12px; font-size: 11px; font-weight: 600; }
pre { background: #020617; border: 1px solid #1e293b; padding: 16px; border-radius: 8px; overflow-x: auto; font-size: 13px; color: #38bdf8; margin-top: 16px; }`,
    'app.js': `console.log('[Gemini Docs] Ready. Listening for navigation events.');
const navItems = document.querySelectorAll('.nav li');
const titleEl = document.getElementById('docTitle');
const contentEl = document.getElementById('docContent');

const docs = {
  intro: {
    title: 'Introduction',
    text: '<p>Welcome to the Gemini API docs. Build fast, multimodal agentic workflows across text, code, audio, and visual reasoning.</p><pre><code>import { GoogleGenAI } from "@google/genai";\\nconst ai = new GoogleGenAI();</code></pre>'
  },
  quickstart: {
    title: 'Quickstart API',
    text: '<p>Initialize client and query flash models in under 50 milliseconds.</p><pre><code>const response = await ai.models.generateContent({\\n  model: "gemini-2.5-flash",\\n  contents: "Explain quantum computing in one sentence"\\n});</code></pre>'
  },
  streaming: {
    title: 'Streaming Responses',
    text: '<p>Stream tokens asynchronously as they are generated by the model.</p><pre><code>const stream = await ai.models.generateContentStream({...});\\nfor await (const chunk of stream) console.log(chunk.text);</code></pre>'
  },
  tools: {
    title: 'Function Tools & Grounding',
    text: '<p>Connect models to real databases, Google Search, and REST APIs.</p><pre><code>const response = await ai.models.generateContent({\\n  tools: [{ googleSearch: {} }]\\n});</code></pre>'
  }
};

navItems.forEach(item => {
  item.addEventListener('click', () => {
    navItems.forEach(i => i.classList.remove('active'));
    item.classList.add('active');
    const key = item.dataset.doc;
    if (docs[key]) {
      titleEl.textContent = docs[key].title;
      contentEl.innerHTML = docs[key].text;
      console.log('[Docs Nav] Switched topic to:', docs[key].title);
    }
  });
});`,
  },
  'retro-synth-canvas': {
    'index.html': `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Retro Synth Audio Lab</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div class="deck">
    <div class="header">🎹 RETRO-SYNTH 808</div>
    <canvas id="oscCanvas" width="600" height="200"></canvas>
    <div class="controls">
      <button id="btnNoteC">C4 (261Hz)</button>
      <button id="btnNoteE">E4 (329Hz)</button>
      <button id="btnNoteG">G4 (392Hz)</button>
      <button id="btnNoteB">B4 (493Hz)</button>
      <button id="btnWave" class="alt">Wave: Sine</button>
    </div>
  </div>
  <script src="app.js"></script>
</body>
</html>`,
    'style.css': `body {
  margin: 0; background: #030712; color: #a855f7; font-family: monospace;
  display: flex; align-items: center; justify-content: center; min-height: 100vh;
}
.deck {
  background: #0f172a; border: 2px solid #a855f7; border-radius: 16px;
  padding: 24px; box-shadow: 0 0 25px rgba(168, 85, 247, 0.3); text-align: center;
}
.header { font-size: 20px; font-weight: bold; margin-bottom: 16px; text-shadow: 0 0 10px #c084fc; }
canvas { background: #000; border: 1px solid #6b21a8; border-radius: 8px; margin-bottom: 16px; }
.controls { display: flex; gap: 8px; justify-content: center; }
button {
  background: #7e22ce; color: white; border: none; padding: 10px 16px; border-radius: 8px;
  cursor: pointer; font-family: inherit; font-weight: bold;
}
button:hover { background: #9333ea; }
button.alt { background: #0284c7; }`,
    'app.js': `const canvas = document.getElementById('oscCanvas');
const ctx = canvas.getContext('2d');
console.log('[Retro Synth] AudioContext initialized.');

const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;
let currentWave = 'sine';

function playTone(freq) {
  if (!audioCtx) audioCtx = new AudioCtx();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = currentWave;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.6);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.6);
  console.log('[Synth Tone] Frequency:', freq, 'Hz | Wave:', currentWave);
}

document.getElementById('btnNoteC').onclick = () => playTone(261.63);
document.getElementById('btnNoteE').onclick = () => playTone(329.63);
document.getElementById('btnNoteG').onclick = () => playTone(392.00);
document.getElementById('btnNoteB').onclick = () => playTone(493.88);

const waves = ['sine', 'square', 'sawtooth', 'triangle'];
let waveIdx = 0;
document.getElementById('btnWave').onclick = (e) => {
  waveIdx = (waveIdx + 1) % waves.length;
  currentWave = waves[waveIdx];
  e.target.textContent = 'Wave: ' + currentWave.toUpperCase();
};

let phase = 0;
function drawWave() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x < canvas.width; x++) {
    const y = 100 + Math.sin(x * 0.05 + phase) * 45;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  phase += 0.08;
  requestAnimationFrame(drawWave);
}
drawWave();`,
  },
};

const decodeBase64Utf8 = (base64: string): string => {
  try {
    const clean = base64.replace(/\s/g, '');
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch (err) {
    console.error('Base64 decode failed:', err);
    return atob(base64.replace(/\s/g, ''));
  }
};

const encodeBase64Utf8 = (str: string): string => {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
};

export function generateProfessionalReadme(
  repo: GithubRepo,
  fileMap: Record<string, { content: string }>,
  currentBranch: string,
  options: ReadmeGeneratorOptions
): string {
  const owner = repo.full_name ? repo.full_name.split('/')[0] : 'user';
  const repoName = repo.name || 'web-app';
  const livePagesUrl = `https://${owner}.github.io/${repoName}/`;

  // Find index file (index.html, or first .html, or main.js, or package.json)
  const indexHtmlFile =
    Object.keys(fileMap).find((f) => f.toLowerCase() === 'index.html') ||
    Object.keys(fileMap).find((f) => f.endsWith('.html'));
  const htmlContent = indexHtmlFile && fileMap[indexHtmlFile] ? fileMap[indexHtmlFile].content : '';

  const mainJsFile = Object.keys(fileMap).find(
    (f) =>
      f === 'app.js' ||
      f === 'main.js' ||
      f === 'game.js' ||
      f.endsWith('.js') ||
      f.endsWith('.ts')
  );
  const jsContent = mainJsFile && fileMap[mainJsFile] ? fileMap[mainJsFile].content : '';

  const cssFile = Object.keys(fileMap).find((f) => f.endsWith('.css'));
  const cssContent = cssFile && fileMap[cssFile] ? fileMap[cssFile].content : '';

  // Extract title
  let detectedTitle = '';
  const titleMatch = htmlContent.match(/<title[^>]*>(.*?)<\/title>/i);
  if (titleMatch && titleMatch[1]) {
    detectedTitle = titleMatch[1].trim();
  } else {
    const h1Match = htmlContent.match(/<h1[^>]*>(.*?)<\/h1>/i);
    if (h1Match && h1Match[1]) {
      detectedTitle = h1Match[1].replace(/<[^>]*>/g, '').trim();
    } else {
      detectedTitle = repoName.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    }
  }

  // Extract description
  let detectedDesc = '';
  const descMatch = htmlContent.match(/<meta[^>]+name=["']description["'][^>]+content=["'](.*?)["']/i);
  if (descMatch && descMatch[1]) {
    detectedDesc = descMatch[1].trim();
  } else if (repo.description) {
    detectedDesc = repo.description;
  } else {
    detectedDesc = `A modern, responsive web application engineered for high-performance interactive experiences.`;
  }

  // Code Feature Detection
  const hasCanvas = /<canvas/i.test(htmlContent) || /getContext\(['"]2d['"]\)/i.test(jsContent);
  const hasAudio = /AudioContext|webkitAudioContext|OscillatorNode/i.test(jsContent);
  const hasGameLoop = /requestAnimationFrame|gameLoop|update\s*\(|render\s*\(/i.test(jsContent);
  const hasKeyboard = /addEventListener\(['"]keydown['"]/i.test(jsContent) || /e\.code|e\.key/i.test(jsContent);
  const hasNitroOrSpeed = /nitro|speed|score|particles/i.test(jsContent);
  const hasResponsive = /@media|max-width|viewport/i.test(cssContent) || /viewport/i.test(htmlContent);

  // Keyboard controls extraction
  const controls: Array<{ key: string; action: string; note: string }> = [];
  if (/Space/i.test(jsContent)) {
    controls.push({ key: '`[Space]`', action: hasCanvas ? 'Jump / Primary Trigger' : 'Select / Activate', note: 'Primary interaction' });
  }
  if (/ArrowUp|KeyW/i.test(jsContent)) {
    controls.push({ key: '`[↑]` / `[W]`', action: 'Move Up / Jump', note: 'Vertical movement' });
  }
  if (/ArrowDown|KeyS/i.test(jsContent)) {
    controls.push({ key: '`[↓]` / `[S]`', action: 'Move Down / Duck', note: 'Vertical control' });
  }
  if (/ArrowLeft|KeyA/i.test(jsContent)) {
    controls.push({ key: '`[←]` / `[A]`', action: 'Steer Left / Back', note: 'Horizontal navigation' });
  }
  if (/ArrowRight|KeyD/i.test(jsContent)) {
    controls.push({ key: '`[→]` / `[D]`', action: 'Steer Right / Forward', note: 'Horizontal navigation' });
  }
  if (/ShiftLeft|KeyB/i.test(jsContent)) {
    controls.push({ key: '`[Shift]` / `[B]`', action: 'Nitro Boost / Secondary Action', note: 'Velocity overdrive' });
  }
  if (/KeyP/i.test(jsContent)) {
    controls.push({ key: '`[P]`', action: 'Pause / Resume Run', note: 'Execution toggle' });
  }
  if (/KeyR/i.test(jsContent)) {
    controls.push({ key: '`[R]`', action: 'Restart Game / Reload State', note: 'Loop reset' });
  }

  // Format File Tree
  const filePaths = Object.keys(fileMap).sort();
  const fileTreeLines = filePaths.map((p, idx) => {
    const isLast = idx === filePaths.length - 1;
    const prefix = isLast ? '└── ' : '├── ';
    let annotation = '';
    if (p.endsWith('index.html')) annotation = '# Main entrypoint & DOM scaffolding';
    else if (p.endsWith('.css')) annotation = '# Responsive stylesheet, themes & neon visual shaders';
    else if (p.endsWith('.js') || p.endsWith('.ts'))
      annotation = hasCanvas
        ? '# Core canvas engine, game loop & collision logic'
        : '# Application state, event listeners & runtime handlers';
    else if (p.endsWith('.json')) annotation = '# Configuration & bundle manifest';
    else if (p.endsWith('README.md')) annotation = '# Project documentation & deployment manual';
    else annotation = '# Project asset / module';
    return `${prefix}${p.padEnd(20, ' ')} ${annotation}`;
  });

  // Construct Markdown
  let md = '';

  // Header & Title
  md += `# 🚀 ${detectedTitle}\n\n`;
  md += `> **${detectedDesc}**\n\n`;

  // Badges
  if (options.includeBadges) {
    const langBadge = repo.language ? encodeURIComponent(repo.language) : 'Web';
    md += `[![Live GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Live%20Demo-10b981?style=for-the-badge&logo=github&logoColor=white)](${livePagesUrl})\n`;
    md += `[![Language](https://img.shields.io/badge/Language-${langBadge}-0284c7?style=for-the-badge&logo=javascript&logoColor=white)](https://github.com/${repo.full_name})\n`;
    md += `[![Stars](https://img.shields.io/badge/Stars-${repo.stargazers_count}-f59e0b?style=for-the-badge&logo=github)](https://github.com/${repo.full_name}/stargazers)\n`;
    md += `[![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](LICENSE)\n`;
    md += `[![Engine](https://img.shields.io/badge/Engine-GitHub%20Butler%20IDE-6366f1?style=for-the-badge&logo=visualstudiocode)](https://github.com)\n\n`;
    md += `---\n\n`;
  }

  // Section 1: Executive Overview
  md += `## 🌟 Executive Project Overview\n\n`;
  if (options.tone === 'technical') {
    md += `\`${repoName}\` is a client-side web application built with modern standards for real-time interactivity. It leverages a clean separation between DOM markup (\`index.html\`), scoped modular styling (\`style.css\`), and event-driven runtime logic (\`${mainJsFile || 'app.js'}\`).\n\n`;
    md += `- **Target Branch**: \`${currentBranch}\`\n`;
    md += `- **Runtime Footprint**: Zero external runtime dependencies; lightweight, vanilla browser execution.\n`;
    md += `- **Rendering Engine**: ${hasCanvas ? 'Hardware-accelerated HTML5 Canvas 2D rendering pipeline.' : 'Semantic responsive DOM with high-performance CSS transitions.'}\n`;
    if (hasAudio) md += `- **Audio Engine**: Web Audio API oscillator synthesis with real-time dynamic gain envelopes.\n`;
  } else if (options.tone === 'manual') {
    md += `Welcome to **${detectedTitle}**! This project is crafted to provide an immediate, thrilling interactive experience right inside your browser without requiring installation or build steps.\n\n`;
    md += `Jump into the live demo or run locally to test your skills, achieve high scores, and customize the experience.\n`;
  } else {
    md += `**${detectedTitle}** brings together fast-paced graphics, smooth tactile controls, and sleek visual styling into a cohesive browser experience. Designed to deploy seamlessly to GitHub Pages, it runs on desktop, tablet, and mobile browsers with zero setup.\n\n`;
    md += `Explore the live site: [**Launch Live Demo on GitHub Pages →**](${livePagesUrl})\n`;
  }
  md += `\n`;

  // Section 2: Key Features
  md += `## ✨ Key Architectural Highlights\n\n`;
  if (hasCanvas) {
    md += `- **🎨 60 FPS HTML5 Canvas Engine**: Optimized requestAnimationFrame loop with sub-pixel interpolation and smooth physics updates.\n`;
  }
  if (hasNitroOrSpeed) {
    md += `- **⚡ Particle Emission & Speed Dynamics**: Real-time sparks, explosion debris, and particle dissipation algorithms with velocity decay.\n`;
  }
  if (hasAudio) {
    md += `- **🎵 Procedural Web Audio API Synthesis**: Generates dynamic lasers, explosions, and tone sequences directly from synthetic oscillators without heavy audio files.\n`;
  }
  if (hasKeyboard) {
    md += `- **🎮 Low-Latency Keyboard & Touch Handlers**: Native event dispatching supporting multi-key chords and continuous motion input.\n`;
  }
  if (hasResponsive) {
    md += `- **📱 Responsive Multi-Viewport Scaffolding**: Built to scale automatically across desktop monitors, tablets, and mobile smartphones.\n`;
  }
  md += `- **🌐 Instant GitHub Pages Compatibility**: Ready for static publishing with automatic asset pathing.\n`;
  md += `- **🛠️ Live Editing in GitHub Butler**: Modify files, test live in sandbox mode, and commit directly via GitHub REST API.\n\n`;

  // Section 3: Controls Table
  if (options.includeControls && controls.length > 0) {
    md += `## 🎮 Interactive Controls & Interface Guide\n\n`;
    md += `| Input Key / Trigger | Action | Behavior Description |\n`;
    md += `| :--- | :--- | :--- |\n`;
    controls.forEach((c) => {
      md += `| ${c.key} | **${c.action}** | ${c.note} |\n`;
    });
    md += `\n> *Tip: On mobile devices, touch the on-screen buttons to trigger jump and nitro actions.*\n\n`;
  }

  // Section 4: File Structure Tree
  if (options.includeFileTree) {
    md += `## 📁 Project Architecture & File Directory\n\n`;
    md += `\`\`\`plaintext\n`;
    md += `.\n`;
    fileTreeLines.forEach((line) => {
      md += `${line}\n`;
    });
    md += `\`\`\`\n\n`;
  }

  // Section 5: GitHub Pages & Live Demo
  if (options.includePagesDeploy) {
    md += `## 🚀 Live Demo & GitHub Pages Deployment\n\n`;
    md += `This repository is configured for automated hosting on GitHub Pages:\n\n`;
    md += `🔗 **Live Production URL**: [${livePagesUrl}](${livePagesUrl})\n\n`;
    md += `### How to Enable or Re-deploy GitHub Pages:\n`;
    md += `1. Navigate to your repository on GitHub: \`https://github.com/${repo.full_name}\`\n`;
    md += `2. Click on **Settings** (top tab) > **Pages** (left navigation bar).\n`;
    md += `3. Under **Build and deployment > Source**, select **Deploy from a branch**.\n`;
    md += `4. Select branch **\`${currentBranch}\`** and folder **\`/ (root)\`**.\n`;
    md += `5. Click **Save**. Your site will build and go live in ~30 seconds.\n\n`;
  }

  // Section 6: Local Quickstart
  md += `## 🛠️ Local Development & Quickstart\n\n`;
  md += `You can test and run this project locally without any complex toolchains:\n\n`;
  md += `\`\`\`bash\n`;
  md += `# 1. Clone this repository\n`;
  md += `git clone https://github.com/${repo.full_name}.git\n\n`;
  md += `# 2. Navigate to the project directory\n`;
  md += `cd ${repoName}\n\n`;
  md += `# 3. Launch with any local server (e.g. Python, Node, or VS Code Live Server)\n`;
  md += `python3 -m http.server 8000\n`;
  md += `# or: npx serve .\n`;
  md += `\`\`\`\n\n`;
  md += `Then open \`http://localhost:8000\` in your browser.\n\n`;

  // Section 7: License
  md += `## 📜 License\n\n`;
  md += `Distributed under the **MIT License**. See \`LICENSE\` for more information.\n\n`;
  md += `---\n\n`;
  md += `*Engineered with 🐙 [GitHub Butler IDE](https://github.com) on Google Labs OS.*`;

  return md;
}

// Helper for inline markdown: bold, inline code, links
function renderInlineMarkdown(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  let remaining = text;
  let keyIdx = 0;

  while (remaining.length > 0) {
    const codeMatch = remaining.match(/^`([^`]+)`/);
    if (codeMatch) {
      parts.push(
        <code key={keyIdx++} className="px-1.5 py-0.5 rounded bg-black/60 border border-white/10 text-cyan-300 font-mono text-[11px]">
          {codeMatch[1]}
        </code>
      );
      remaining = remaining.slice(codeMatch[0].length);
      continue;
    }

    const boldMatch = remaining.match(/^\*\*([^*]+)\*\*/);
    if (boldMatch) {
      parts.push(
        <strong key={keyIdx++} className="font-semibold text-white">
          {boldMatch[1]}
        </strong>
      );
      remaining = remaining.slice(boldMatch[0].length);
      continue;
    }

    const linkMatch = remaining.match(/^\[([^\]]+)\]\(([^)]+)\)/);
    if (linkMatch) {
      parts.push(
        <a
          key={keyIdx++}
          href={linkMatch[2]}
          target="_blank"
          rel="noreferrer"
          className="text-cyan-400 hover:text-cyan-300 underline font-medium"
        >
          {linkMatch[1]}
        </a>
      );
      remaining = remaining.slice(linkMatch[0].length);
      continue;
    }

    const nextSpecial = remaining.search(/[`*\[]/);
    if (nextSpecial === -1) {
      parts.push(remaining);
      break;
    } else if (nextSpecial === 0) {
      parts.push(remaining[0]);
      remaining = remaining.slice(1);
    } else {
      parts.push(remaining.slice(0, nextSpecial));
      remaining = remaining.slice(nextSpecial);
    }
  }

  return parts;
}

const ReadmeMarkdownRenderer: React.FC<{ markdown: string }> = ({ markdown }) => {
  const lines = markdown.split('\n');
  const elements: React.ReactNode[] = [];

  let inCode = false;
  let codeLines: string[] = [];
  let codeLang = '';
  let inTable = false;
  let tableLines: string[] = [];

  const flushCode = (key: string) => {
    if (codeLines.length > 0) {
      elements.push(
        <div key={key} className="my-3 rounded-xl overflow-hidden border border-white/10 bg-slate-950 font-mono text-xs shadow-md">
          {codeLang && (
            <div className="bg-slate-900/90 px-3.5 py-1 text-[10px] text-slate-400 font-semibold border-b border-white/5 uppercase tracking-wider flex items-center justify-between">
              <span>{codeLang}</span>
              <span className="text-[9px] text-slate-500 lowercase">snippet</span>
            </div>
          )}
          <pre className="p-3.5 text-cyan-200/95 overflow-x-auto leading-relaxed">
            <code>{codeLines.join('\n')}</code>
          </pre>
        </div>
      );
      codeLines = [];
      codeLang = '';
    }
    inCode = false;
  };

  const flushTable = (key: string) => {
    if (tableLines.length >= 2) {
      const headerRow = tableLines[0].split('|').map((s) => s.trim()).filter(Boolean);
      const dataRows = tableLines.slice(2).map((r) => r.split('|').map((s) => s.trim()).filter(Boolean));

      elements.push(
        <div key={key} className="my-3.5 overflow-x-auto rounded-xl border border-white/10 shadow-md">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-800/90 text-cyan-300 font-mono text-[11px] uppercase tracking-wider border-b border-white/10">
              <tr>
                {headerRow.map((th, i) => (
                  <th key={i} className="px-3.5 py-2 font-semibold">
                    {th}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 bg-slate-900/60 text-slate-200">
              {dataRows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-white/[0.03]">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3.5 py-2 font-mono text-[11px]">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      tableLines = [];
    }
    inTable = false;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.trim().startsWith('```')) {
      if (inCode) {
        flushCode(`code-${i}`);
      } else {
        if (inTable) flushTable(`table-${i}`);
        inCode = true;
        codeLang = line.trim().slice(3).trim();
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }

    if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
      inTable = true;
      tableLines.push(line.trim());
      continue;
    } else if (inTable) {
      flushTable(`table-${i}`);
    }

    if (!line.trim()) {
      elements.push(<div key={`sp-${i}`} className="h-1.5" />);
      continue;
    }

    if (line.startsWith('# ')) {
      elements.push(
        <h1 key={i} className="text-xl sm:text-2xl font-black text-white mt-4 mb-2 pb-2 border-b border-white/15 tracking-tight">
          {line.slice(2)}
        </h1>
      );
      continue;
    }
    if (line.startsWith('## ')) {
      elements.push(
        <h2 key={i} className="text-base sm:text-lg font-bold text-cyan-300 mt-5 mb-2 pb-1.5 border-b border-white/10 flex items-center gap-2">
          {line.slice(3)}
        </h2>
      );
      continue;
    }
    if (line.startsWith('### ')) {
      elements.push(
        <h3 key={i} className="text-sm font-semibold text-white/90 mt-3 mb-1">
          {line.slice(4)}
        </h3>
      );
      continue;
    }

    if (line.startsWith('> ')) {
      elements.push(
        <blockquote key={i} className="my-2.5 pl-3.5 py-2 border-l-3 border-cyan-400 bg-cyan-950/30 rounded-r-xl text-slate-300 text-xs italic">
          {line.slice(2)}
        </blockquote>
      );
      continue;
    }

    if (line.includes('img.shields.io') || line.includes('![') || line.includes('[![')) {
      const badgeRegex = /\[!\[(.*?)\]\((.*?)\)\]\((.*?)\)|!\[(.*?)\]\((.*?)\)/g;
      const badges: { alt: string; img: string; link?: string }[] = [];
      let m;
      while ((m = badgeRegex.exec(line)) !== null) {
        if (m[2] && m[3]) {
          badges.push({ alt: m[1], img: m[2], link: m[3] });
        } else if (m[4] && m[5]) {
          badges.push({ alt: m[4], img: m[5] });
        }
      }

      if (badges.length > 0) {
        elements.push(
          <div key={i} className="my-2.5 flex flex-wrap gap-1.5 items-center">
            {badges.map((b, bIdx) =>
              b.link ? (
                <a key={bIdx} href={b.link} target="_blank" rel="noreferrer" className="inline-block hover:opacity-85 transition-opacity">
                  <img src={b.img} alt={b.alt} className="h-5 rounded-xs" />
                </a>
              ) : (
                <img key={bIdx} src={b.img} alt={b.alt} className="h-5 rounded-xs inline-block" />
              )
            )}
          </div>
        );
        continue;
      }
    }

    if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
      const text = line.trim().slice(2);
      elements.push(
        <div key={i} className="flex items-start space-x-2 text-xs text-slate-300 py-0.5">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 mt-1.5 shrink-0" />
          <span className="leading-relaxed">{renderInlineMarkdown(text)}</span>
        </div>
      );
      continue;
    }

    elements.push(
      <p key={i} className="text-xs text-slate-300 leading-relaxed my-1">
        {renderInlineMarkdown(line)}
      </p>
    );
  }

  if (inCode) flushCode('code-end');
  if (inTable) flushTable('table-end');

  return <div className="space-y-0.5 select-text font-sans">{elements}</div>;
};

interface GithubButlerAppProps {
  onShowToast?: (title: string, msg: string, type?: 'info' | 'success' | 'warn') => void;
  isEmbeddedInMiniApps?: boolean;
}

export const GithubButlerApp: React.FC<GithubButlerAppProps> = ({
  onShowToast,
  isEmbeddedInMiniApps = false,
}) => {
  const { user: firebaseUser } = useFirebase();

  // Authentication & Token State
  const [tokenInput, setTokenInput] = useState<string>(() => {
    return localStorage.getItem('labs_github_token') || '';
  });
  const [showTokenMask, setShowTokenMask] = useState<boolean>(true);
  const [isTestingToken, setIsTestingToken] = useState<boolean>(false);
  const [tokenStatus, setTokenStatus] = useState<{
    tested: boolean;
    valid: boolean;
    message: string;
    scopes?: string[];
    rateLimit?: { remaining: number; limit: number };
  }>({ tested: false, valid: false, message: '' });

  const [authenticatedUser, setAuthenticatedUser] = useState<GithubUser | null>(null);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    return !localStorage.getItem('labs_github_token');
  });

  // Repositories State
  const [repositories, setRepositories] = useState<GithubRepo[]>(DEMO_REPOSITORIES);
  const [selectedRepo, setSelectedRepo] = useState<GithubRepo>(DEMO_REPOSITORIES[0]);
  const [repoSearchQuery, setRepoSearchQuery] = useState<string>('');
  const [isLoadingRepos, setIsLoadingRepos] = useState<boolean>(false);
  const [currentBranch, setCurrentBranch] = useState<string>('main');

  // Remote Branches State
  const [branches, setBranches] = useState<BranchItem[]>([
    { name: 'main', commitSha: '7e8f1a2', isProtected: true, isDefault: true },
    { name: 'gh-pages', commitSha: '3c4b9d0', isProtected: false },
    { name: 'develop', commitSha: '1a2b3c4', isProtected: false },
    { name: 'feature/nitro-surge', commitSha: '9f8e7d6', isProtected: false },
  ]);
  const [isLoadingBranches, setIsLoadingBranches] = useState<boolean>(false);
  const [isBranchDropdownOpen, setIsBranchDropdownOpen] = useState<boolean>(false);
  const [branchSearchQuery, setBranchSearchQuery] = useState<string>('');
  const [showNewBranchForm, setShowNewBranchForm] = useState<boolean>(false);
  const [newBranchInput, setNewBranchInput] = useState<string>('');
  const [isCreatingBranch, setIsCreatingBranch] = useState<boolean>(false);
  const [isDeletingBranch, setIsDeletingBranch] = useState<string | null>(null);
  const [branchToDeleteConfirm, setBranchToDeleteConfirm] = useState<string | null>(null);

  // Demo branches store per repo
  const [demoBranchesMap, setDemoBranchesMap] = useState<Record<string, BranchItem[]>>({
    'cyber-runner-game': [
      { name: 'main', commitSha: '7e8f1a2', isProtected: true, isDefault: true },
      { name: 'gh-pages', commitSha: '3c4b9d0', isProtected: false },
      { name: 'develop', commitSha: '1a2b3c4', isProtected: false },
      { name: 'feature/nitro-surge', commitSha: '9f8e7d6', isProtected: false },
    ],
    'gemini-docs-viewer': [
      { name: 'main', commitSha: '5d6e7f8', isProtected: true, isDefault: true },
      { name: 'gh-pages', commitSha: '8a9b0c1', isProtected: false },
      { name: 'v2-preview', commitSha: '2b3c4d5', isProtected: false },
    ],
    'retro-synth-canvas': [
      { name: 'main', commitSha: '4e5f6a7', isProtected: true, isDefault: true },
      { name: 'experiment/reverb-node', commitSha: '0a1b2c3', isProtected: false },
    ],
  });

  // Automated README.md Generator State
  const [isReadmeModalOpen, setIsReadmeModalOpen] = useState<boolean>(false);
  const [readmePreviewTab, setReadmePreviewTab] = useState<'preview' | 'code'>('preview');
  const [generatedReadmeMarkdown, setGeneratedReadmeMarkdown] = useState<string>('');
  const [readmeOptions, setReadmeOptions] = useState<ReadmeGeneratorOptions>({
    tone: 'showcase',
    includeBadges: true,
    includeControls: true,
    includeFileTree: true,
    includePagesDeploy: true,
  });
  const [isCopiedReadme, setIsCopiedReadme] = useState<boolean>(false);

  // Files & Editor Workspace State
  const [fileMap, setFileMap] = useState<Record<string, { content: string; sha?: string }>>({});
  const [fileTree, setFileTree] = useState<RepoFileNode[]>([]);
  const [openFilePaths, setOpenFilePaths] = useState<string[]>(['index.html']);
  const [activeFilePath, setActiveFilePath] = useState<string>('index.html');
  const [editorContent, setEditorContent] = useState<string>('');
  const [dirtyFiles, setDirtyFiles] = useState<Set<string>>(new Set());
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set(['root']));
  const [isLoadingTree, setIsLoadingTree] = useState<boolean>(false);

  // Editor View Controls
  const [viewMode, setViewMode] = useState<'split' | 'editor' | 'preview'>('split');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [showFileTree, setShowFileTree] = useState<boolean>(true);
  const [fontSize, setFontSize] = useState<number>(13);
  const [wordWrap, setWordWrap] = useState<boolean>(true);
  const [showConsole, setShowConsole] = useState<boolean>(true);
  const [consoleLogs, setConsoleLogs] = useState<ConsoleLogItem[]>([]);
  const [previewMode, setPreviewMode] = useState<'local' | 'pages'>('local');
  const [previewIframeKey, setPreviewIframeKey] = useState<number>(Date.now());

  // Modals State
  const [isCommitModalOpen, setIsCommitModalOpen] = useState<boolean>(false);
  const [commitMessage, setCommitMessage] = useState<string>('Update code from GitHub Butler IDE');
  const [isCommitting, setIsCommitting] = useState<boolean>(false);
  const [isNewFileModalOpen, setIsNewFileModalOpen] = useState<boolean>(false);
  const [newFilePath, setNewFilePath] = useState<string>('');
  const [newFileType, setNewFileType] = useState<'html' | 'css' | 'js' | 'json' | 'md'>('html');
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);

  const editorTextareaRef = useRef<HTMLTextAreaElement>(null);
  const previewIframeRef = useRef<HTMLIFrameElement>(null);
  const branchDropdownRef = useRef<HTMLDivElement>(null);

  // Dismiss branch dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (branchDropdownRef.current && !branchDropdownRef.current.contains(e.target as Node)) {
        setIsBranchDropdownOpen(false);
      }
    };
    if (isBranchDropdownOpen) {
      window.addEventListener('mousedown', handleOutsideClick);
    }
    return () => window.removeEventListener('mousedown', handleOutsideClick);
  }, [isBranchDropdownOpen]);

  // Auto-test saved token on mount if present
  useEffect(() => {
    const saved = localStorage.getItem('labs_github_token');
    if (saved && saved.trim()) {
      testToken(saved.trim());
    } else {
      loadDemoWorkspace(DEMO_REPOSITORIES[0].name);
    }
  }, []);

  // Sync editorContent with active file
  useEffect(() => {
    if (activeFilePath && fileMap[activeFilePath]) {
      setEditorContent(fileMap[activeFilePath].content);
    }
  }, [activeFilePath]);

  // Listen for console logs emitted from the preview iframe
  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (e.data && e.data.type === 'BUTLER_CONSOLE_LOG') {
        const item: ConsoleLogItem = {
          id: Math.random().toString(36).substring(2, 9),
          type: e.data.level || 'log',
          message: e.data.payload,
          timestamp: new Date().toLocaleTimeString(),
        };
        setConsoleLogs((prev) => [item, ...prev].slice(0, 80));
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // 1. TOKEN TESTING & VALIDATION
  const testToken = async (tokenToTest?: string) => {
    const pat = (tokenToTest !== undefined ? tokenToTest : tokenInput).trim();
    if (!pat) {
      setTokenStatus({
        tested: true,
        valid: false,
        message: 'Please provide a valid GitHub Personal Access Token (PAT).',
      });
      return;
    }

    setIsTestingToken(true);
    soundEngine.playSfx('click');

    try {
      const res = await fetch('https://api.github.com/user', {
        headers: {
          Authorization: `Bearer ${pat}`,
          Accept: 'application/vnd.github.v3+json',
        },
      });

      const scopesHeader = res.headers.get('x-oauth-scopes');
      const scopes = scopesHeader ? scopesHeader.split(',').map((s) => s.trim()) : [];
      const rateLimitRemaining = res.headers.get('x-ratelimit-remaining');
      const rateLimitTotal = res.headers.get('x-ratelimit-limit');

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        const errMsg = errorData.message || `HTTP ${res.status}: Bad credentials or token expired`;
        setTokenStatus({
          tested: true,
          valid: false,
          message: errMsg,
        });
        soundEngine.playSfx('open');
        onShowToast?.('GitHub Token Test Failed', errMsg, 'warn');
        return;
      }

      const userData: GithubUser = await res.json();
      setAuthenticatedUser(userData);
      setIsDemoMode(false);
      localStorage.setItem('labs_github_token', pat);

      setTokenStatus({
        tested: true,
        valid: true,
        message: `Authenticated as @${userData.login}`,
        scopes,
        rateLimit: {
          remaining: rateLimitRemaining ? parseInt(rateLimitRemaining) : 5000,
          limit: rateLimitTotal ? parseInt(rateLimitTotal) : 5000,
        },
      });

      soundEngine.playSfx('success');
      onShowToast?.(
        'GitHub Authenticated',
        `Connected as @${userData.login} (${userData.public_repos} public repos)`,
        'success'
      );

      // Fetch real user repos
      fetchUserRepos(pat);
    } catch (err: any) {
      console.error(err);
      setTokenStatus({
        tested: true,
        valid: false,
        message: err.message || 'Network error connecting to GitHub REST API.',
      });
      onShowToast?.('Connection Error', 'Could not reach api.github.com', 'warn');
    } finally {
      setIsTestingToken(false);
    }
  };

  const handleDisconnectToken = () => {
    soundEngine.playSfx('click');
    localStorage.removeItem('labs_github_token');
    setTokenInput('');
    setAuthenticatedUser(null);
    setTokenStatus({ tested: false, valid: false, message: '' });
    setIsDemoMode(true);
    setRepositories(DEMO_REPOSITORIES);
    setSelectedRepo(DEMO_REPOSITORIES[0]);
    loadDemoWorkspace(DEMO_REPOSITORIES[0].name);
    onShowToast?.('GitHub Disconnected', 'Switched to Demo & Playground mode.', 'info');
  };

  // 2. REPOSITORY FETCHING
  const fetchUserRepos = async (token: string) => {
    setIsLoadingRepos(true);
    try {
      const res = await fetch(
        'https://api.github.com/user/repos?sort=updated&per_page=100&affiliation=owner,collaborator',
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.github.v3+json',
          },
        }
      );

      if (!res.ok) throw new Error('Failed to fetch user repositories');
      const repos: GithubRepo[] = await res.json();
      setRepositories(repos);

      if (repos.length > 0) {
        setSelectedRepo(repos[0]);
        setCurrentBranch(repos[0].default_branch || 'main');
        fetchRepoTree(repos[0], token, repos[0].default_branch || 'main');
      }
    } catch (err: any) {
      console.error(err);
      onShowToast?.('Repos Fetch Failed', err.message, 'warn');
      // Fallback to demo repositories
      setRepositories(DEMO_REPOSITORIES);
      setSelectedRepo(DEMO_REPOSITORIES[0]);
      loadDemoWorkspace(DEMO_REPOSITORIES[0].name);
    } finally {
      setIsLoadingRepos(false);
    }
  };

  // 3. FILE TREE & CONTENT FETCHING
  const fetchRepoTree = async (repo: GithubRepo, token: string, branch: string) => {
    setIsLoadingTree(true);
    try {
      const treeRes = await fetch(
        `https://api.github.com/repos/${repo.full_name}/git/trees/${branch}?recursive=1`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.github.v3+json',
          },
        }
      );

      if (!treeRes.ok) throw new Error('Could not fetch recursive git tree');
      const treeData = await treeRes.json();

      const newMap: Record<string, { content: string; sha?: string }> = {};
      const fileNodes: RepoFileNode[] = [];

      // Sort tree by path
      const items: Array<{ path: string; type: string; sha: string; size?: number }> = treeData.tree || [];

      // Filter to files and build initial map
      items.forEach((item) => {
        if (item.type === 'blob') {
          newMap[item.path] = { content: '', sha: item.sha };
          fileNodes.push({
            path: item.path,
            name: item.path.split('/').pop() || item.path,
            type: 'file',
            sha: item.sha,
            size: item.size,
          });
        }
      });

      setFileMap(newMap);
      setFileTree(buildNestedTree(fileNodes));

      // Find an entry file (index.html, README.md, or first file)
      const primaryFile =
        Object.keys(newMap).find((p) => p.toLowerCase() === 'index.html') ||
        Object.keys(newMap).find((p) => p.toLowerCase().endsWith('.html')) ||
        Object.keys(newMap).find((p) => p.toLowerCase().startsWith('readme')) ||
        Object.keys(newMap)[0];

      if (primaryFile) {
        setOpenFilePaths([primaryFile]);
        setActiveFilePath(primaryFile);
        await fetchFileContent(repo, primaryFile, token, branch);
      }
    } catch (err: any) {
      console.error(err);
      onShowToast?.('Tree Error', 'Failed to retrieve repository tree.', 'warn');
    } finally {
      setIsLoadingTree(false);
    }
  };

  const fetchFileContent = async (
    repo: GithubRepo,
    path: string,
    token: string,
    branch: string
  ): Promise<string> => {
    try {
      const res = await fetch(
        `https://api.github.com/repos/${repo.full_name}/contents/${path}?ref=${branch}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.github.v3+json',
          },
        }
      );

      if (!res.ok) throw new Error(`Could not fetch file content: ${path}`);
      const data = await res.json();
      const decoded = decodeBase64Utf8(data.content || '');

      setFileMap((prev) => ({
        ...prev,
        [path]: { content: decoded, sha: data.sha },
      }));

      if (path === activeFilePath) {
        setEditorContent(decoded);
      }

      return decoded;
    } catch (err: any) {
      console.error(err);
      return '';
    }
  };

  const buildNestedTree = (flatList: RepoFileNode[]): RepoFileNode[] => {
    const root: RepoFileNode[] = [];
    const dirMap: Record<string, RepoFileNode> = {};

    flatList.forEach((item) => {
      const parts = item.path.split('/');
      let currentLevel = root;
      let curPath = '';

      parts.forEach((part, idx) => {
        curPath = curPath ? `${curPath}/${part}` : part;
        const isFile = idx === parts.length - 1;

        if (isFile) {
          currentLevel.push(item);
        } else {
          if (!dirMap[curPath]) {
            const dirNode: RepoFileNode = {
              path: curPath,
              name: part,
              type: 'dir',
              children: [],
            };
            dirMap[curPath] = dirNode;
            currentLevel.push(dirNode);
          }
          currentLevel = dirMap[curPath].children!;
        }
      });
    });

    return root;
  };

  // Demo Workspace loader
  const loadDemoWorkspace = (repoKey: string) => {
    const demoFiles = DEMO_FILES[repoKey] || DEMO_FILES['cyber-runner-game'];
    const newMap: Record<string, { content: string; sha?: string }> = {};
    const flatNodes: RepoFileNode[] = [];

    Object.entries(demoFiles).forEach(([name, content]) => {
      newMap[name] = { content, sha: 'demo-sha-' + Math.random().toString(36).substr(2, 6) };
      flatNodes.push({
        path: name,
        name,
        type: 'file',
        size: content.length,
      });
    });

    setFileMap(newMap);
    setFileTree(flatNodes);
    setOpenFilePaths(['index.html', 'style.css', 'app.js'].filter((f) => newMap[f]));
    setActiveFilePath('index.html');
    setEditorContent(newMap['index.html']?.content || '');
    setDirtyFiles(new Set());
    setConsoleLogs([
      {
        id: 'init-1',
        type: 'info',
        message: `GitHub Butler Workspace initialized for "${repoKey}" (Demo Mode).`,
        timestamp: new Date().toLocaleTimeString(),
      },
    ]);
  };

  // 3.5. REMOTE BRANCHES MANAGEMENT
  const fetchBranches = useCallback(
    async (repo: GithubRepo, token?: string) => {
      setIsLoadingBranches(true);
      try {
        if (isDemoMode || !token) {
          const repoKey = repo.name;
          const list = demoBranchesMap[repoKey] || [
            { name: repo.default_branch || 'main', commitSha: '7e8f1a2', isProtected: true, isDefault: true },
            { name: 'gh-pages', commitSha: '3c4b9d0', isProtected: false },
            { name: 'develop', commitSha: '1a2b3c4', isProtected: false },
          ];
          setBranches(list);
          return;
        }

        const res = await fetch(`https://api.github.com/repos/${repo.full_name}/branches?per_page=100`, {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.github.v3+json',
          },
        });

        if (!res.ok) throw new Error('Could not fetch branches');
        const data: any[] = await res.json();
        const mapped: BranchItem[] = data.map((b) => ({
          name: b.name,
          commitSha: b.commit?.sha ? b.commit.sha.substring(0, 7) : '',
          isProtected: b.protected,
          isDefault: b.name === (repo.default_branch || 'main'),
        }));
        setBranches(mapped);
      } catch (err: any) {
        console.warn('Branch fetch failed, falling back:', err);
        setBranches([
          { name: repo.default_branch || 'main', commitSha: 'head', isProtected: true, isDefault: true },
        ]);
      } finally {
        setIsLoadingBranches(false);
      }
    },
    [isDemoMode, demoBranchesMap]
  );

  // One-click branch switcher
  const handleSwitchBranch = async (branchName: string) => {
    if (branchName === currentBranch) {
      setIsBranchDropdownOpen(false);
      return;
    }
    soundEngine.playSfx('open');
    setCurrentBranch(branchName);
    setIsBranchDropdownOpen(false);
    setDirtyFiles(new Set());

    if (isDemoMode) {
      loadDemoWorkspace(selectedRepo.name);
      onShowToast?.('Branch Switched', `Now on virtual branch "${branchName}"`, 'info');
    } else {
      const token = tokenInput.trim();
      if (token) {
        await fetchRepoTree(selectedRepo, token, branchName);
        onShowToast?.('Branch Switched', `Checked out remote branch "${branchName}"`, 'success');
      }
    }
  };

  // Create remote branch directly from current branch
  const handleCreateBranch = async () => {
    const clean = newBranchInput.trim().replace(/\s+/g, '-');
    if (!clean) return;

    if (branches.some((b) => b.name === clean)) {
      onShowToast?.('Branch Exists', `Branch "${clean}" already exists.`, 'warn');
      return;
    }

    setIsCreatingBranch(true);
    soundEngine.playSfx('click');

    try {
      if (isDemoMode) {
        const newBranch: BranchItem = {
          name: clean,
          commitSha: Math.random().toString(36).substring(2, 9),
          isProtected: false,
        };
        setDemoBranchesMap((prev) => ({
          ...prev,
          [selectedRepo.name]: [...(prev[selectedRepo.name] || branches), newBranch],
        }));
        setBranches((prev) => [...prev, newBranch]);
        setCurrentBranch(clean);
        setShowNewBranchForm(false);
        setNewBranchInput('');
        setIsBranchDropdownOpen(false);
        soundEngine.playSfx('success');
        onShowToast?.('Branch Created', `Created and switched to branch "${clean}" (Demo)`, 'success');
        return;
      }

      const token = tokenInput.trim();
      // 1. Get base branch commit SHA
      const refRes = await fetch(
        `https://api.github.com/repos/${selectedRepo.full_name}/git/ref/heads/${currentBranch}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.github.v3+json',
          },
        }
      );
      if (!refRes.ok) throw new Error(`Could not locate base branch "${currentBranch}"`);
      const refData = await refRes.json();
      const baseSha = refData.object?.sha;

      // 2. Create the branch ref
      const createRes = await fetch(
        `https://api.github.com/repos/${selectedRepo.full_name}/git/refs`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.github.v3+json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            ref: `refs/heads/${clean}`,
            sha: baseSha,
          }),
        }
      );

      if (!createRes.ok) {
        const errJson = await createRes.json().catch(() => ({}));
        throw new Error(errJson.message || `Failed to create branch: HTTP ${createRes.status}`);
      }

      soundEngine.playSfx('success');
      onShowToast?.(
        'Branch Created',
        `Successfully created remote branch "${clean}" from "${currentBranch}"`,
        'success'
      );
      setShowNewBranchForm(false);
      setNewBranchInput('');
      setIsBranchDropdownOpen(false);

      await fetchBranches(selectedRepo, token);
      handleSwitchBranch(clean);
    } catch (err: any) {
      console.error(err);
      soundEngine.playSfx('open');
      onShowToast?.('Branch Creation Failed', err.message, 'warn');
    } finally {
      setIsCreatingBranch(false);
    }
  };

  // Delete remote branch
  const handleDeleteBranch = async (branchName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (branchName === currentBranch) {
      onShowToast?.(
        'Cannot Delete Active Branch',
        `Switch to another branch before deleting "${branchName}".`,
        'warn'
      );
      return;
    }
    const target = branches.find((b) => b.name === branchName);
    if (target?.isDefault) {
      onShowToast?.('Protected Branch', `Cannot delete default branch "${branchName}".`, 'warn');
      return;
    }

    setIsDeletingBranch(branchName);
    soundEngine.playSfx('click');

    try {
      if (isDemoMode) {
        setDemoBranchesMap((prev) => ({
          ...prev,
          [selectedRepo.name]: (prev[selectedRepo.name] || branches).filter((b) => b.name !== branchName),
        }));
        setBranches((prev) => prev.filter((b) => b.name !== branchName));
        soundEngine.playSfx('success');
        onShowToast?.('Branch Deleted', `Deleted virtual branch "${branchName}"`, 'info');
        return;
      }

      const token = tokenInput.trim();
      const delRes = await fetch(
        `https://api.github.com/repos/${selectedRepo.full_name}/git/refs/heads/${branchName}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.github.v3+json',
          },
        }
      );

      if (!delRes.ok) {
        const errJson = await delRes.json().catch(() => ({}));
        throw new Error(errJson.message || `Failed to delete branch: HTTP ${delRes.status}`);
      }

      soundEngine.playSfx('success');
      onShowToast?.('Branch Deleted', `Deleted remote branch "${branchName}" from ${selectedRepo.name}`, 'info');
      setBranches((prev) => prev.filter((b) => b.name !== branchName));
    } catch (err: any) {
      console.error(err);
      soundEngine.playSfx('open');
      onShowToast?.('Deletion Error', err.message, 'warn');
    } finally {
      setIsDeletingBranch(null);
    }
  };

  // Select another repository
  const handleSelectRepo = (repo: GithubRepo) => {
    soundEngine.playSfx('click');
    setSelectedRepo(repo);
    setCurrentBranch(repo.default_branch || 'main');
    setDirtyFiles(new Set());

    if (isDemoMode) {
      loadDemoWorkspace(repo.name);
      fetchBranches(repo);
    } else {
      const token = tokenInput.trim();
      if (token) {
        fetchRepoTree(repo, token, repo.default_branch || 'main');
        fetchBranches(repo, token);
      }
    }
  };

  // 3.6. PROFESSIONAL README.MD GENERATOR HANDLERS
  const openReadmeGenerator = () => {
    soundEngine.playSfx('click');
    const md = generateProfessionalReadme(selectedRepo, fileMap, currentBranch, readmeOptions);
    setGeneratedReadmeMarkdown(md);
    setIsReadmeModalOpen(true);
    setIsCopiedReadme(false);
    setReadmePreviewTab('preview');
  };

  const handleRegenerateReadme = (newOptions?: Partial<ReadmeGeneratorOptions>) => {
    soundEngine.playSfx('click');
    const opts = { ...readmeOptions, ...(newOptions || {}) };
    setReadmeOptions(opts);
    const md = generateProfessionalReadme(selectedRepo, fileMap, currentBranch, opts);
    setGeneratedReadmeMarkdown(md);
    setIsCopiedReadme(false);
  };

  const handleApplyReadmeToWorkspace = () => {
    soundEngine.playSfx('success');
    const content = generatedReadmeMarkdown;

    setFileMap((prev) => ({
      ...prev,
      ['README.md']: { content, sha: prev['README.md']?.sha },
    }));

    setFileTree((prev) => {
      if (prev.some((f) => f.path === 'README.md')) return prev;
      return [
        ...prev,
        {
          path: 'README.md',
          name: 'README.md',
          type: 'file',
          size: content.length,
        },
      ];
    });

    if (!openFilePaths.includes('README.md')) {
      setOpenFilePaths((prev) => [...prev, 'README.md']);
    }
    setActiveFilePath('README.md');
    setEditorContent(content);
    setDirtyFiles((prev) => new Set(prev).add('README.md'));

    setIsReadmeModalOpen(false);
    onShowToast?.(
      'README.md Applied',
      'Professional README generated and staged in workspace (ready to commit).',
      'success'
    );
  };

  const handleCopyReadme = async () => {
    soundEngine.playSfx('click');
    try {
      await navigator.clipboard.writeText(generatedReadmeMarkdown);
      setIsCopiedReadme(true);
      setTimeout(() => setIsCopiedReadme(false), 2000);
      onShowToast?.('Copied', 'README.md markdown copied to clipboard.', 'info');
    } catch {
      onShowToast?.('Copy Error', 'Please select and copy manually.', 'warn');
    }
  };

  const handleDownloadReadme = () => {
    soundEngine.playSfx('click');
    const blob = new Blob([generatedReadmeMarkdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedRepo.name}-README.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // 4. EDITOR INTERACTIONS
  const handleOpenFile = async (path: string) => {
    soundEngine.playSfx('click');
    if (!openFilePaths.includes(path)) {
      setOpenFilePaths((prev) => [...prev, path]);
    }
    setActiveFilePath(path);

    // If content not yet loaded in real github mode, fetch it
    if (!isDemoMode && (!fileMap[path] || !fileMap[path].content)) {
      const token = tokenInput.trim();
      if (token && selectedRepo) {
        await fetchFileContent(selectedRepo, path, token, currentBranch);
      }
    } else if (fileMap[path]) {
      setEditorContent(fileMap[path].content);
    }
  };

  const handleCloseFileTab = (path: string, e: React.MouseEvent) => {
    e.stopPropagation();
    soundEngine.playSfx('click');
    const filtered = openFilePaths.filter((p) => p !== path);
    setOpenFilePaths(filtered);

    if (activeFilePath === path && filtered.length > 0) {
      setActiveFilePath(filtered[filtered.length - 1]);
    }
  };

  const handleCodeChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setEditorContent(val);
    setFileMap((prev) => ({
      ...prev,
      [activeFilePath]: { ...prev[activeFilePath], content: val },
    }));

    setDirtyFiles((prev) => {
      const next = new Set(prev);
      next.add(activeFilePath);
      return next;
    });
  };

  // Support Tab key indentation in textarea
  const handleKeyDownInEditor = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;

      const updated = editorContent.substring(0, start) + '  ' + editorContent.substring(end);
      setEditorContent(updated);
      setFileMap((prev) => ({
        ...prev,
        [activeFilePath]: { ...prev[activeFilePath], content: updated },
      }));
      setDirtyFiles((prev) => new Set(prev).add(activeFilePath));

      setTimeout(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      }, 0);
    }
  };

  // 5. COMMIT & PUSH TO GITHUB
  const handleCommitSubmit = async () => {
    if (!commitMessage.trim()) return;
    setIsCommitting(true);
    soundEngine.playSfx('click');

    try {
      if (isDemoMode) {
        // Virtual simulation in demo mode
        await new Promise((r) => setTimeout(r, 600));
        setDirtyFiles((prev) => {
          const next = new Set(prev);
          next.delete(activeFilePath);
          return next;
        });
        soundEngine.playSfx('success');
        onShowToast?.(
          'Committed (Simulated)',
          `Changes to ${activeFilePath} committed to demo branch "${currentBranch}".`,
          'success'
        );
        setIsCommitModalOpen(false);
        return;
      }

      const pat = tokenInput.trim();
      const currentFile = fileMap[activeFilePath];
      const encoded = encodeBase64Utf8(editorContent);

      const payload: Record<string, any> = {
        message: commitMessage,
        content: encoded,
        branch: currentBranch,
      };
      if (currentFile?.sha) {
        payload.sha = currentFile.sha;
      }

      const res = await fetch(
        `https://api.github.com/repos/${selectedRepo.full_name}/contents/${activeFilePath}`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${pat}`,
            Accept: 'application/vnd.github.v3+json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        }
      );

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || `Commit failed with HTTP ${res.status}`);
      }

      const commitRes = await res.json();
      setFileMap((prev) => ({
        ...prev,
        [activeFilePath]: { content: editorContent, sha: commitRes.content?.sha },
      }));

      setDirtyFiles((prev) => {
        const next = new Set(prev);
        next.delete(activeFilePath);
        return next;
      });

      soundEngine.playSfx('success');
      onShowToast?.(
        'Pushed to GitHub',
        `Successfully committed and pushed ${activeFilePath} to ${selectedRepo.name} (${currentBranch})`,
        'success'
      );
      setIsCommitModalOpen(false);
    } catch (err: any) {
      console.error(err);
      soundEngine.playSfx('open');
      onShowToast?.('Commit Failed', err.message, 'warn');
    } finally {
      setIsCommitting(false);
    }
  };

  // 6. CREATE NEW FILE
  const handleCreateNewFile = () => {
    let clean = newFilePath.trim().replace(/^\/+/, '');
    if (!clean) return;

    if (!clean.includes('.')) {
      clean = `${clean}.${newFileType}`;
    }

    let starter = '';
    if (clean.endsWith('.html')) {
      starter = `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <title>New Page</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1>Hello from ${clean}!</h1>\n  <script src="app.js"></script>\n</body>\n</html>`;
    } else if (clean.endsWith('.css')) {
      starter = `/* Stylesheet: ${clean} */\nbody {\n  margin: 0;\n  padding: 24px;\n  font-family: system-ui, sans-serif;\n  background: #0f172a;\n  color: #f8fafc;\n}`;
    } else if (clean.endsWith('.js') || clean.endsWith('.ts')) {
      starter = `// Logic for ${clean}\nconsole.log('[${clean}] Module loaded successfully.');\n`;
    } else if (clean.endsWith('.json')) {
      starter = `{\n  "name": "${selectedRepo.name}",\n  "version": "1.0.0"\n}`;
    } else {
      starter = `# ${clean}\n`;
    }

    setFileMap((prev) => ({
      ...prev,
      [clean]: { content: starter },
    }));

    setFileTree((prev) => {
      const newNode: RepoFileNode = {
        path: clean,
        name: clean.split('/').pop() || clean,
        type: 'file',
        size: starter.length,
      };
      return [...prev, newNode];
    });

    setOpenFilePaths((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setActiveFilePath(clean);
    setEditorContent(starter);
    setDirtyFiles((prev) => new Set(prev).add(clean));

    soundEngine.playSfx('open');
    onShowToast?.('File Created', `Added ${clean} to workspace.`, 'success');
    setIsNewFileModalOpen(false);
    setNewFilePath('');
  };

  // 7. EXPORT TO ZIP
  const handleExportZip = async () => {
    soundEngine.playSfx('click');
    const zip = new JSZip();

    Object.entries(fileMap).forEach(([path, fileData]) => {
      if (fileData.content) {
        zip.file(path, fileData.content);
      }
    });

    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `github-butler-${selectedRepo.name}-${currentBranch}.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    onShowToast?.('Exported ZIP', `Downloaded all ${Object.keys(fileMap).length} files as an archive.`, 'success');
  };

  // 8. LIVE IDE PREVIEW BUNDLER
  const previewSourceHtml = useMemo(() => {
    // Locate the active or primary HTML file
    let htmlFile = activeFilePath.endsWith('.html') ? activeFilePath : null;
    if (!htmlFile) {
      htmlFile = Object.keys(fileMap).find((p) => p.toLowerCase() === 'index.html') || null;
    }
    if (!htmlFile) {
      htmlFile = Object.keys(fileMap).find((p) => p.endsWith('.html')) || null;
    }

    let rawHtml = htmlFile && fileMap[htmlFile] ? fileMap[htmlFile].content : '';

    if (!rawHtml.trim()) {
      return `<!DOCTYPE html>
<html>
<head><style>body { font-family: monospace; background: #030712; color: #94a3b8; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }</style></head>
<body><div style="text-align: center;"><h3>No HTML File Selected</h3><p>Create or select an <code>index.html</code> file to preview.</p></div></body>
</html>`;
    }

    // Console Logger Injection
    const consoleLoggerScript = `
<script>
  (function() {
    function emitLog(level, args) {
      try {
        var str = Array.prototype.slice.call(args).map(function(item) {
          if (typeof item === 'object') {
            try { return JSON.stringify(item); } catch(e) { return String(item); }
          }
          return String(item);
        }).join(' ');
        window.parent.postMessage({ type: 'BUTLER_CONSOLE_LOG', level: level, payload: str }, '*');
      } catch(e) {}
    }
    var oldLog = console.log;
    var oldWarn = console.warn;
    var oldError = console.error;
    var oldInfo = console.info;
    console.log = function() { emitLog('log', arguments); oldLog.apply(console, arguments); };
    console.warn = function() { emitLog('warn', arguments); oldWarn.apply(console, arguments); };
    console.error = function() { emitLog('error', arguments); oldError.apply(console, arguments); };
    console.info = function() { emitLog('info', arguments); oldInfo.apply(console, arguments); };
    window.onerror = function(msg, url, line) {
      emitLog('error', [msg + ' (' + url + ':' + line + ')']);
    };
  })();
</script>
`;

    // Substitute linked stylesheets from workspace in-memory files
    let processed = rawHtml.replace(/<link[^>]+rel=["']stylesheet["'][^>]+href=["']([^"']+)["'][^>]*>/gi, (match, href) => {
      const cleanHref = href.replace(/^\.\//, '');
      const matchFile = Object.keys(fileMap).find((k) => k === cleanHref || k.endsWith('/' + cleanHref));
      if (matchFile && fileMap[matchFile]) {
        return `<style>/* Injected from ${cleanHref} */\n${fileMap[matchFile].content}</style>`;
      }
      return match;
    });

    // Substitute linked scripts from workspace in-memory files
    processed = processed.replace(/<script[^>]+src=["']([^"']+)["'][^>]*>\s*<\/script>/gi, (match, src) => {
      const cleanSrc = src.replace(/^\.\//, '');
      const matchFile = Object.keys(fileMap).find((k) => k === cleanSrc || k.endsWith('/' + cleanSrc));
      if (matchFile && fileMap[matchFile]) {
        return `<script>/* Injected from ${cleanSrc} */\n${fileMap[matchFile].content}\n</script>`;
      }
      return match;
    });

    // Inject console logger into <head> or at start
    if (processed.includes('<head>')) {
      processed = processed.replace('<head>', '<head>' + consoleLoggerScript);
    } else {
      processed = consoleLoggerScript + processed;
    }

    return processed;
  }, [fileMap, activeFilePath]);

  const livePagesUrl = useMemo(() => {
    const owner = selectedRepo.full_name ? selectedRepo.full_name.split('/')[0] : 'user';
    return `https://${owner}.github.io/${selectedRepo.name}/`;
  }, [selectedRepo]);

  const getFileBadge = (filename: string) => {
    const ext = filename.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'html':
      case 'htm':
        return <FileCode className="w-3.5 h-3.5 text-orange-400" />;
      case 'css':
        return <FileCode className="w-3.5 h-3.5 text-cyan-400" />;
      case 'js':
      case 'ts':
        return <FileCode className="w-3.5 h-3.5 text-amber-300" />;
      case 'json':
        return <FileJson className="w-3.5 h-3.5 text-emerald-400" />;
      case 'md':
        return <FileText className="w-3.5 h-3.5 text-purple-400" />;
      default:
        return <FileIcon className="w-3.5 h-3.5 text-slate-400" />;
    }
  };

  const filteredRepos = useMemo(() => {
    if (!repoSearchQuery.trim()) return repositories;
    const q = repoSearchQuery.toLowerCase();
    return repositories.filter(
      (r) => r.name.toLowerCase().includes(q) || (r.description && r.description.toLowerCase().includes(q))
    );
  }, [repositories, repoSearchQuery]);

  return (
    <div className="w-full h-full flex flex-col bg-slate-950 text-slate-200 overflow-hidden font-sans select-none">
      {/* Top Header / Butler Bar */}
      <header className="h-12 bg-slate-900/90 border-b border-white/10 px-3.5 flex items-center justify-between shrink-0 select-none backdrop-blur-md">
        <div className="flex items-center space-x-2.5">
          <div className="p-1.5 rounded-xl bg-gradient-to-tr from-slate-800 via-gray-900 to-emerald-700 text-white shadow-md border border-white/10">
            <Github className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center space-x-1.5">
              <span className="text-xs font-bold text-white tracking-wide">GitHub Butler</span>
              <span className="px-1.5 py-0.2 rounded-full text-[9px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Live IDE & Pages
              </span>
              {isDemoMode && (
                <span className="px-1.5 py-0.2 rounded-full text-[9px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  Demo Mode
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Center: Repository Selector & Branch */}
        <div className="flex items-center space-x-2">
          <div className="relative flex items-center">
            <select
              value={selectedRepo.id}
              onChange={(e) => {
                const target = repositories.find((r) => r.id === parseInt(e.target.value));
                if (target) handleSelectRepo(target);
              }}
              className="bg-slate-950 border border-white/15 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono cursor-pointer"
            >
              {repositories.map((repo) => (
                <option key={repo.id} value={repo.id}>
                  {repo.private ? '🔒' : '🌐'} {repo.name} ({repo.language || 'Web'})
                </option>
              ))}
            </select>
          </div>

          {/* Interactive Remote Branch Switcher Popover */}
          <div className="relative" ref={branchDropdownRef}>
            <button
              onClick={() => {
                soundEngine.playSfx('click');
                setIsBranchDropdownOpen((prev) => !prev);
              }}
              className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-lg border text-xs font-mono transition-all cursor-pointer ${
                isBranchDropdownOpen
                  ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200 shadow-sm shadow-cyan-500/20'
                  : 'bg-black/40 hover:bg-black/60 border-white/10 text-slate-300 hover:text-white'
              }`}
              title="Switch remote branch, create new branch, or delete branch"
            >
              <GitBranch className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="max-w-[110px] sm:max-w-[150px] truncate font-medium">{currentBranch}</span>
              {branches.length > 0 && (
                <span className="hidden sm:inline px-1 py-0.2 rounded text-[10px] bg-white/10 text-slate-400">
                  {branches.length}
                </span>
              )}
              <ChevronDown
                className={`w-3 h-3 text-slate-400 transition-transform duration-150 ${
                  isBranchDropdownOpen ? 'rotate-180 text-cyan-300' : ''
                }`}
              />
            </button>

            {/* Branch Dropdown Popover */}
            {isBranchDropdownOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-80 bg-slate-900/95 border border-white/15 rounded-xl shadow-2xl backdrop-blur-xl z-50 p-2.5 space-y-2.5 animate-in fade-in zoom-in-95 duration-100">
                {/* Popover Header */}
                <div className="flex items-center justify-between pb-2 border-b border-white/10">
                  <div className="flex items-center space-x-1.5">
                    <GitBranch className="w-3.5 h-3.5 text-cyan-400" />
                    <span className="text-xs font-semibold text-white">Remote Branches</span>
                    <span className="text-[10px] text-slate-400 font-mono">({branches.length})</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => fetchBranches(selectedRepo, !isDemoMode ? tokenInput.trim() : undefined)}
                      disabled={isLoadingBranches}
                      className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
                      title="Refresh remote branches"
                    >
                      <RefreshCw className={`w-3 h-3 ${isLoadingBranches ? 'animate-spin text-cyan-400' : ''}`} />
                    </button>
                    <button
                      onClick={() => {
                        soundEngine.playSfx('click');
                        setShowNewBranchForm((prev) => !prev);
                      }}
                      className="px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 text-[11px] font-medium flex items-center space-x-1 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>New</span>
                    </button>
                  </div>
                </div>

                {/* Inline New Branch Form */}
                {showNewBranchForm && (
                  <div className="p-2.5 bg-black/40 border border-cyan-500/30 rounded-lg space-y-2">
                    <div className="text-[11px] text-slate-300 font-medium flex items-center justify-between">
                      <span>Create branch from:</span>
                      <span className="text-cyan-400 font-mono text-[10px]">{currentBranch}</span>
                    </div>
                    <div className="flex items-center space-x-1.5">
                      <input
                        type="text"
                        value={newBranchInput}
                        onChange={(e) => setNewBranchInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && newBranchInput.trim()) {
                            handleCreateBranch();
                          } else if (e.key === 'Escape') {
                            setShowNewBranchForm(false);
                          }
                        }}
                        placeholder="e.g. feature/new-ui"
                        className="flex-1 bg-slate-950 border border-white/20 rounded-md px-2 py-1 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 font-mono"
                        autoFocus
                      />
                      <button
                        onClick={handleCreateBranch}
                        disabled={isCreatingBranch || !newBranchInput.trim()}
                        className="px-2.5 py-1 rounded-md bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold disabled:opacity-50 transition-colors cursor-pointer shrink-0"
                      >
                        {isCreatingBranch ? <RefreshCw className="w-3 h-3 animate-spin" /> : 'Create'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Search Branches Input */}
                <div className="relative">
                  <Search className="w-3 h-3 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={branchSearchQuery}
                    onChange={(e) => setBranchSearchQuery(e.target.value)}
                    placeholder="Filter branches..."
                    className="w-full bg-slate-950/80 border border-white/10 rounded-lg pl-7 pr-2 py-1 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-400 font-mono"
                  />
                  {branchSearchQuery && (
                    <button
                      onClick={() => setBranchSearchQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Branches List */}
                <div className="max-h-52 overflow-y-auto space-y-1 pr-0.5 custom-scrollbar">
                  {branches.filter((b) => b.name.toLowerCase().includes(branchSearchQuery.toLowerCase())).length === 0 ? (
                    <div className="py-4 text-center text-xs text-slate-500 font-mono">
                      No branches found
                    </div>
                  ) : (
                    branches
                      .filter((b) => b.name.toLowerCase().includes(branchSearchQuery.toLowerCase()))
                      .map((branch) => {
                        const isCurrent = branch.name === currentBranch;
                        const isDefault = branch.isDefault || branch.name === selectedRepo.default_branch;
                        const isDeletingThis = isDeletingBranch === branch.name;
                        const isConfirmingDelete = branchToDeleteConfirm === branch.name;

                        return (
                          <div
                            key={branch.name}
                            className={`group flex items-center justify-between px-2 py-1.5 rounded-lg text-xs font-mono transition-colors ${
                              isCurrent
                                ? 'bg-cyan-500/20 text-cyan-300 font-semibold border border-cyan-500/30'
                                : 'hover:bg-white/10 text-slate-300'
                            }`}
                          >
                            {/* Branch Switch Row */}
                            <button
                              onClick={() => {
                                if (!isCurrent) handleSwitchBranch(branch.name);
                              }}
                              disabled={isCurrent}
                              className="flex items-center space-x-2 flex-1 min-w-0 text-left cursor-pointer"
                              title={isCurrent ? 'Current active branch' : `Switch to ${branch.name}`}
                            >
                              <GitBranch
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  isCurrent ? 'text-cyan-400' : 'text-slate-500 group-hover:text-slate-300'
                                }`}
                              />
                              <span className="truncate flex-1">{branch.name}</span>

                              {isDefault && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] bg-slate-800 text-slate-400 border border-white/5 shrink-0">
                                  default
                                </span>
                              )}
                              {branch.isProtected && (
                                <span title="Protected branch">
                                  <Shield className="w-3 h-3 text-amber-400 shrink-0" />
                                </span>
                              )}
                              {isCurrent && <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" />}
                            </button>

                            {/* Branch Delete Button (allowed if not default and not current) */}
                            {!isDefault && !isCurrent && (
                              <div className="shrink-0 ml-1.5">
                                {isConfirmingDelete ? (
                                  <div className="flex items-center space-x-1">
                                    <button
                                      onClick={(e) => {
                                        setBranchToDeleteConfirm(null);
                                        handleDeleteBranch(branch.name, e);
                                      }}
                                      className="px-1.5 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-semibold transition-colors cursor-pointer"
                                      title="Confirm delete branch"
                                    >
                                      Del
                                    </button>
                                    <button
                                      onClick={() => setBranchToDeleteConfirm(null)}
                                      className="px-1 py-0.5 rounded bg-white/10 hover:bg-white/20 text-slate-400 text-[10px] cursor-pointer"
                                      title="Cancel"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      soundEngine.playSfx('click');
                                      setBranchToDeleteConfirm(branch.name);
                                    }}
                                    disabled={isDeletingThis}
                                    className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 opacity-60 group-hover:opacity-100 transition-all cursor-pointer"
                                    title={`Delete branch "${branch.name}"`}
                                  >
                                    {isDeletingThis ? (
                                      <RefreshCw className="w-3 h-3 animate-spin text-rose-400" />
                                    ) : (
                                      <Trash2 className="w-3 h-3" />
                                    )}
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                  )}
                </div>

                {/* Footer status */}
                <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[10px] text-slate-500">
                  <span>{isDemoMode ? 'Virtual branches' : 'GitHub REST API'}</span>
                  <span className="font-mono text-cyan-400">{currentBranch}</span>
                </div>
              </div>
            )}
          </div>

          {/* GitHub Pages Status indicator */}
          <a
            href={livePagesUrl}
            target="_blank"
            rel="noreferrer"
            className="hidden md:flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-medium transition-colors"
            title={`Open GitHub Pages URL: ${livePagesUrl}`}
          >
            <Globe className="w-3 h-3 text-emerald-400" />
            <span>Pages</span>
            <ExternalLink className="w-2.5 h-2.5 opacity-60" />
          </a>
        </div>

        {/* Right: Actions & Token Settings */}
        <div className="flex items-center space-x-1.5">
          {/* Professional README Generator Button */}
          <button
            onClick={openReadmeGenerator}
            className="px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-purple-500/20 to-indigo-500/20 hover:from-purple-500/30 hover:to-indigo-500/30 border border-purple-500/40 text-purple-200 hover:text-white text-xs font-semibold flex items-center space-x-1.5 transition-all shadow-sm cursor-pointer"
            title="Generate professional, publication-ready README.md"
          >
            <BookOpen className="w-3.5 h-3.5 text-purple-400" />
            <span className="hidden sm:inline">README Generator</span>
            <span className="sm:hidden">README</span>
          </button>

          {/* Commit & Push Button */}
          <button
            onClick={() => {
              soundEngine.playSfx('click');
              setIsCommitModalOpen(true);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition-all shadow-md cursor-pointer ${
              dirtyFiles.size > 0
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-600/30 ring-1 ring-emerald-400/40 animate-pulse'
                : 'bg-white/10 hover:bg-white/15 text-slate-200'
            }`}
            title="Commit changes and push directly to GitHub"
          >
            <Save className="w-3.5 h-3.5 text-white" />
            <span>Commit {dirtyFiles.size > 0 ? `(${dirtyFiles.size})` : ''}</span>
          </button>

          {/* Export Bundle ZIP */}
          <button
            onClick={handleExportZip}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
            title="Export full workspace repository as ZIP archive"
          >
            <Download className="w-4 h-4" />
          </button>

          {/* Token / GitHub Auth Settings Button */}
          <button
            onClick={() => {
              soundEngine.playSfx('click');
              setIsSettingsOpen(true);
            }}
            className={`p-1.5 rounded-lg border transition-all cursor-pointer flex items-center space-x-1.5 ${
              authenticatedUser
                ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/25'
                : 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10'
            }`}
            title={authenticatedUser ? `Connected as @${authenticatedUser.login}` : 'Connect GitHub Token'}
          >
            {authenticatedUser?.avatar_url ? (
              <img
                src={authenticatedUser.avatar_url}
                alt={authenticatedUser.login}
                className="w-4 h-4 rounded-full ring-1 ring-cyan-400"
              />
            ) : (
              <Github className="w-4 h-4" />
            )}
            <span className="hidden lg:inline text-xs font-medium">
              {authenticatedUser ? `@${authenticatedUser.login}` : 'Token'}
            </span>
          </button>
        </div>
      </header>

      {/* Main Multi-Pane IDE Workspace */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar: Repositories & File Tree */}
        {showFileTree && (
          <aside className="w-64 sm:w-72 bg-slate-900/70 border-r border-white/10 flex flex-col shrink-0 overflow-hidden">
            {/* Repo Header & New File Action */}
            <div className="p-2.5 border-b border-white/10 flex items-center justify-between text-xs font-semibold text-slate-300">
              <span className="flex items-center gap-1.5">
                <Folder className="w-3.5 h-3.5 text-amber-400" />
                <span>Files</span>
                <span className="text-[10px] text-slate-500">({Object.keys(fileMap).length})</span>
              </span>
              <button
                onClick={() => {
                  soundEngine.playSfx('click');
                  setIsNewFileModalOpen(true);
                }}
                className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[11px] text-cyan-300 flex items-center gap-1 transition-colors cursor-pointer"
                title="Create a new file in workspace"
              >
                <Plus className="w-3 h-3" />
                <span>New</span>
              </button>
            </div>

            {/* File List */}
            <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
              {isLoadingTree ? (
                <div className="p-4 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                  <span>Loading repository tree...</span>
                </div>
              ) : Object.keys(fileMap).length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500">No files in current branch.</div>
              ) : (
                Object.keys(fileMap).map((filePath) => {
                  const isActive = activeFilePath === filePath;
                  const isDirty = dirtyFiles.has(filePath);
                  return (
                    <button
                      key={filePath}
                      onClick={() => handleOpenFile(filePath)}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-all cursor-pointer group text-left ${
                        isActive
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-medium'
                          : 'hover:bg-white/5 text-slate-300 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center space-x-2 min-w-0 pr-1">
                        {getFileBadge(filePath)}
                        <span className="truncate">{filePath}</span>
                      </div>
                      {isDirty && (
                        <span
                          className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 shadow-sm shadow-emerald-400"
                          title="Unsaved changes"
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {/* Quick Repo Switcher Card */}
            <div className="p-2 border-t border-white/10 bg-black/40 text-[11px] text-slate-400">
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-slate-300 truncate">{selectedRepo.name}</span>
                <span className="text-[10px] text-amber-400 flex items-center gap-0.5">
                  <Star className="w-2.5 h-2.5 fill-amber-400" />
                  {selectedRepo.stargazers_count}
                </span>
              </div>
              <p className="line-clamp-1 text-[10px] text-slate-500 mb-1.5">
                {selectedRepo.description || 'No description provided.'}
              </p>
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-cyan-400">{selectedRepo.language || 'Web'}</span>
                <button
                  onClick={() => setIsSettingsOpen(true)}
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  Manage Repos →
                </button>
              </div>
            </div>
          </aside>
        )}

        {/* Center: Editor & Live Preview Panel */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-950">
          {/* Editor Tabs & View Mode Bar */}
          <div className="h-9 bg-slate-900 border-b border-white/10 px-2 flex items-center justify-between text-xs shrink-0 select-none">
            {/* Open Tabs */}
            <div className="flex items-center space-x-1 overflow-x-auto no-scrollbar flex-1 mr-2">
              <button
                onClick={() => setShowFileTree((prev) => !prev)}
                className={`p-1 rounded hover:bg-white/10 transition-colors mr-1 ${
                  showFileTree ? 'text-cyan-400' : 'text-slate-500'
                }`}
                title="Toggle file tree sidebar"
              >
                <Folder className="w-3.5 h-3.5" />
              </button>

              {openFilePaths.map((tabPath) => {
                const isActive = activeFilePath === tabPath;
                const isDirty = dirtyFiles.has(tabPath);
                return (
                  <div
                    key={tabPath}
                    onClick={() => handleOpenFile(tabPath)}
                    className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-t-lg text-xs cursor-pointer border-t border-l border-r transition-all group shrink-0 ${
                      isActive
                        ? 'bg-slate-950 border-white/15 text-white font-medium shadow-sm'
                        : 'bg-white/5 border-transparent text-slate-400 hover:bg-white/10 hover:text-slate-200'
                    }`}
                  >
                    {getFileBadge(tabPath)}
                    <span className="truncate max-w-[120px]">{tabPath}</span>
                    {isDirty && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" title="Unsaved changes" />
                    )}
                    <button
                      onClick={(e) => handleCloseFileTab(tabPath, e)}
                      className="p-0.5 rounded hover:bg-white/20 text-slate-500 hover:text-white transition-colors opacity-0 group-hover:opacity-100"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* View Mode Controls: Split / Editor Only / Preview Only */}
            <div className="flex items-center space-x-1 bg-black/40 p-0.5 rounded-lg border border-white/10">
              <button
                onClick={() => {
                  soundEngine.playSfx('click');
                  setViewMode('split');
                }}
                className={`px-2 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 transition-colors ${
                  viewMode === 'split' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-white'
                }`}
                title="Split Editor & Preview"
              >
                <Split className="w-3 h-3" />
                <span className="hidden md:inline">Split</span>
              </button>
              <button
                onClick={() => {
                  soundEngine.playSfx('click');
                  setViewMode('editor');
                }}
                className={`px-2 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 transition-colors ${
                  viewMode === 'editor' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-white'
                }`}
                title="Editor Only"
              >
                <Code2 className="w-3 h-3" />
                <span className="hidden md:inline">Code</span>
              </button>
              <button
                onClick={() => {
                  soundEngine.playSfx('click');
                  setViewMode('preview');
                }}
                className={`px-2 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 transition-colors ${
                  viewMode === 'preview' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-white'
                }`}
                title="Live Preview Only"
              >
                <Play className="w-3 h-3 text-emerald-400" />
                <span className="hidden md:inline">Live</span>
              </button>
            </div>
          </div>

          {/* Split / Main Content Area */}
          <div className="flex-1 flex overflow-hidden">
            {/* Editor Pane */}
            {(viewMode === 'split' || viewMode === 'editor') && (
              <div
                className={`flex flex-col bg-slate-950 overflow-hidden ${
                  viewMode === 'split' ? 'w-1/2 border-r border-white/10' : 'w-full'
                }`}
              >
                {/* Editor Header Bar */}
                <div className="h-7 bg-white/[0.02] border-b border-white/10 px-3 flex items-center justify-between text-[11px] text-slate-400 shrink-0 font-mono">
                  <span>{activeFilePath}</span>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => setWordWrap((p) => !p)}
                      className={`hover:text-white transition-colors cursor-pointer ${
                        wordWrap ? 'text-cyan-400 font-bold' : ''
                      }`}
                      title="Toggle Word Wrap"
                    >
                      Wrap
                    </button>
                    <span>•</span>
                    <button
                      onClick={() => setFontSize((s) => (s >= 16 ? 12 : s + 1))}
                      className="hover:text-white transition-colors cursor-pointer"
                      title="Cycle Font Size"
                    >
                      {fontSize}px
                    </button>
                  </div>
                </div>

                {/* Editor Surface */}
                <div className="flex-1 relative flex overflow-hidden">
                  {/* Line Numbers Gutter */}
                  <div className="w-12 bg-slate-950/80 border-r border-white/5 text-slate-600 font-mono text-xs py-3 px-1 text-right select-none overflow-hidden shrink-0">
                    {editorContent
                      .split('\n')
                      .slice(0, 300)
                      .map((_, i) => (
                        <div key={i} className="leading-5 h-5 text-[11px]">
                          {i + 1}
                        </div>
                      ))}
                  </div>

                  {/* Textarea Code Surface */}
                  <textarea
                    ref={editorTextareaRef}
                    value={editorContent}
                    onChange={handleCodeChange}
                    onKeyDown={handleKeyDownInEditor}
                    spellCheck={false}
                    wrap={wordWrap ? 'on' : 'off'}
                    style={{ fontSize: `${fontSize}px` }}
                    className="flex-1 bg-transparent text-slate-100 font-mono p-3 leading-5 outline-none resize-none overflow-auto border-none focus:ring-0 selection:bg-cyan-500/30"
                    placeholder="Enter HTML, CSS, or JS code here..."
                  />
                </div>
              </div>
            )}

            {/* Live IDE Preview Pane */}
            {(viewMode === 'split' || viewMode === 'preview') && (
              <div
                className={`flex flex-col bg-slate-900/60 overflow-hidden ${
                  viewMode === 'split' ? 'w-1/2' : 'w-full'
                }`}
              >
                {/* Preview Toolbar */}
                <div className="h-8 bg-slate-900 border-b border-white/10 px-3 flex items-center justify-between text-xs shrink-0 select-none">
                  {/* Mode Selector: Local Bundle vs GitHub Pages */}
                  <div className="flex items-center space-x-1.5">
                    <button
                      onClick={() => {
                        soundEngine.playSfx('click');
                        setPreviewMode('local');
                      }}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                        previewMode === 'local'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'text-slate-400 hover:text-white'
                      }`}
                      title="Run current workspace code in sandbox"
                    >
                      Local IDE
                    </button>
                    <button
                      onClick={() => {
                        soundEngine.playSfx('click');
                        setPreviewMode('pages');
                      }}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                        previewMode === 'pages'
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                          : 'text-slate-400 hover:text-white'
                      }`}
                      title={`Preview live GitHub Pages site: ${livePagesUrl}`}
                    >
                      GitHub Pages
                    </button>

                    <button
                      onClick={() => setPreviewIframeKey(Date.now())}
                      className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                      title="Reload sandbox preview"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Device Viewport Selector */}
                  <div className="flex items-center space-x-1 bg-black/40 p-0.5 rounded-lg border border-white/10">
                    <button
                      onClick={() => setPreviewDevice('desktop')}
                      className={`p-1 rounded transition-colors ${
                        previewDevice === 'desktop' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-white'
                      }`}
                      title="Desktop 100% View"
                    >
                      <Monitor className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setPreviewDevice('tablet')}
                      className={`p-1 rounded transition-colors ${
                        previewDevice === 'tablet' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-white'
                      }`}
                      title="Tablet 768px View"
                    >
                      <Tablet className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setPreviewDevice('mobile')}
                      className={`p-1 rounded transition-colors ${
                        previewDevice === 'mobile' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-white'
                      }`}
                      title="Mobile 375px View"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Pop-out preview */}
                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => {
                        const blob = new Blob([previewSourceHtml], { type: 'text/html' });
                        const url = URL.createObjectURL(blob);
                        window.open(url, '_blank');
                      }}
                      className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                      title="Open Live Preview in new standalone tab"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => setShowConsole((p) => !p)}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors flex items-center gap-1 ${
                        showConsole ? 'bg-purple-500/20 text-purple-300' : 'text-slate-400 hover:text-white'
                      }`}
                      title="Toggle Developer Console Drawer"
                    >
                      <Terminal className="w-3 h-3" />
                      <span>Logs ({consoleLogs.length})</span>
                    </button>
                  </div>
                </div>

                {/* Preview Frame Container with Device Emulation */}
                <div className="flex-1 bg-slate-950 flex items-center justify-center p-2 overflow-auto">
                  <div
                    className={`h-full transition-all duration-300 shadow-2xl rounded-xl overflow-hidden border border-white/10 bg-black flex flex-col ${
                      previewDevice === 'desktop'
                        ? 'w-full'
                        : previewDevice === 'tablet'
                        ? 'w-[768px] max-w-full ring-4 ring-slate-800'
                        : 'w-[375px] max-w-full ring-8 ring-slate-800 rounded-3xl'
                    }`}
                  >
                    {previewMode === 'local' ? (
                      <iframe
                        key={previewIframeKey}
                        ref={previewIframeRef}
                        srcDoc={previewSourceHtml}
                        title="GitHub Butler Live Preview"
                        sandbox="allow-scripts allow-modals allow-same-origin"
                        className="w-full h-full bg-black border-none"
                      />
                    ) : (
                      <iframe
                        key={`pages-${selectedRepo.id}`}
                        src={livePagesUrl}
                        title="GitHub Pages Live View"
                        className="w-full h-full bg-white border-none"
                      />
                    )}
                  </div>
                </div>

                {/* Developer Console Drawer */}
                {showConsole && (
                  <div className="h-36 bg-slate-950 border-t border-white/10 flex flex-col shrink-0 select-text font-mono text-[11px]">
                    <div className="h-6 bg-slate-900 px-3 flex items-center justify-between text-slate-400 text-[10px] shrink-0 border-b border-white/5">
                      <div className="flex items-center space-x-2">
                        <Terminal className="w-3 h-3 text-cyan-400" />
                        <span className="font-semibold text-slate-300">Sandbox Console Output</span>
                      </div>
                      <button
                        onClick={() => setConsoleLogs([])}
                        className="hover:text-white transition-colors"
                        title="Clear console logs"
                      >
                        Clear
                      </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-2 space-y-1">
                      {consoleLogs.length === 0 ? (
                        <div className="text-slate-600 text-[10px] italic">No console logs recorded yet.</div>
                      ) : (
                        consoleLogs.map((log) => (
                          <div
                            key={log.id}
                            className={`flex items-start space-x-2 px-1 py-0.5 rounded ${
                              log.type === 'error'
                                ? 'bg-red-500/10 text-red-300 border-l-2 border-red-500'
                                : log.type === 'warn'
                                ? 'bg-amber-500/10 text-amber-300 border-l-2 border-amber-500'
                                : log.type === 'info'
                                ? 'bg-cyan-500/10 text-cyan-300 border-l-2 border-cyan-500'
                                : 'text-slate-300'
                            }`}
                          >
                            <span className="text-[9px] text-slate-500 shrink-0">{log.timestamp}</span>
                            <span className="break-all">{log.message}</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MODAL 1: GITHUB TOKEN & SETTINGS */}
      {isSettingsOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-white/15 rounded-2xl p-5 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-xl bg-slate-800 text-white border border-white/10">
                  <Github className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">GitHub Integration & Token</h3>
                  <p className="text-[11px] text-slate-400">Personal Access Token (PAT) Authentication</p>
                </div>
              </div>
              <button
                onClick={() => setIsSettingsOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Authenticated User Status Card */}
            {authenticatedUser ? (
              <div className="p-3.5 rounded-xl bg-cyan-950/40 border border-cyan-500/30 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <img
                    src={authenticatedUser.avatar_url}
                    alt={authenticatedUser.login}
                    className="w-10 h-10 rounded-full border border-cyan-400"
                  />
                  <div>
                    <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <span>{authenticatedUser.name || authenticatedUser.login}</span>
                      <span className="text-cyan-400 font-normal">(@{authenticatedUser.login})</span>
                    </h4>
                    <p className="text-[11px] text-slate-300 line-clamp-1">{authenticatedUser.bio || 'GitHub User'}</p>
                    <div className="flex items-center space-x-2 text-[10px] text-slate-400 mt-1">
                      <span>{authenticatedUser.public_repos} Public Repos</span>
                      {tokenStatus.rateLimit && (
                        <span>• API Remaining: {tokenStatus.rateLimit.remaining}/{tokenStatus.rateLimit.limit}</span>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  onClick={handleDisconnectToken}
                  className="px-2.5 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">Connect Your GitHub Account</span>
                  <a
                    href="https://github.com/settings/tokens/new?scopes=repo,read:user,workflow"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 transition-colors"
                  >
                    <span>Create token on GitHub</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Provide a GitHub Personal Access Token (classic with <code className="text-cyan-300">repo</code> scope or fine-grained token with Repository Contents Read & Write access) to list your real repositories, commit code, and publish GitHub Pages.
                </p>
              </div>
            )}

            {/* Token Input Field & Test Action */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Personal Access Token (PAT)</label>
              <div className="relative flex items-center">
                <input
                  type={showTokenMask ? 'password' : 'text'}
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="ghp_xxxxxxxxxxxxxxxxxxxx or github_pat_xxxx"
                  className="w-full bg-slate-950 border border-white/15 rounded-xl pl-3 pr-10 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowTokenMask((prev) => !prev)}
                  className="absolute right-2.5 p-1 text-slate-400 hover:text-white transition-colors"
                  title={showTokenMask ? 'Show token' : 'Hide token'}
                >
                  {showTokenMask ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Token Test Result Banner */}
            {tokenStatus.tested && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-start space-x-2.5 ${
                  tokenStatus.valid
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-red-500/10 border-red-500/30 text-red-300'
                }`}
              >
                {tokenStatus.valid ? (
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-semibold">{tokenStatus.valid ? 'Token Valid & Connected' : 'Token Verification Failed'}</div>
                  <div className="text-[11px] opacity-90 mt-0.5">{tokenStatus.message}</div>
                  {tokenStatus.scopes && tokenStatus.scopes.length > 0 && (
                    <div className="text-[10px] text-slate-400 mt-1">
                      Granted Scopes: {tokenStatus.scopes.join(', ')}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSfx('click');
                  setIsDemoMode(true);
                  setRepositories(DEMO_REPOSITORIES);
                  setSelectedRepo(DEMO_REPOSITORIES[0]);
                  loadDemoWorkspace(DEMO_REPOSITORIES[0].name);
                  setIsSettingsOpen(false);
                  onShowToast?.('Demo Mode', 'Loaded offline demo repositories.', 'info');
                }}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-amber-300 border border-white/10 transition-colors cursor-pointer"
              >
                Try Demo Repos
              </button>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-slate-300 transition-colors cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => testToken()}
                  disabled={isTestingToken || !tokenInput.trim()}
                  className="px-4 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white transition-colors shadow-md shadow-cyan-600/20 disabled:opacity-50 cursor-pointer flex items-center space-x-1.5"
                >
                  {isTestingToken && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>Test Token</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: COMMIT & PUSH */}
      {isCommitModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-white/15 rounded-2xl p-5 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  <Save className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">Commit Changes</h3>
                  <p className="text-[11px] text-slate-400">Push to {selectedRepo.name} ({currentBranch})</p>
                </div>
              </div>
              <button
                onClick={() => setIsCommitModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-black/40 border border-white/10 text-xs space-y-1.5 font-mono">
              <div className="flex items-center justify-between text-slate-400">
                <span>Target File:</span>
                <span className="text-white font-bold">{activeFilePath}</span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>Branch:</span>
                <span className="text-cyan-400">{currentBranch}</span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>Unsaved Files:</span>
                <span className="text-amber-400">{dirtyFiles.size} modified</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">Commit Message</label>
              <textarea
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                placeholder="e.g. feat: update index.html layout and interactive game loop"
                className="w-full h-20 bg-slate-950 border border-white/15 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 resize-none font-sans"
              />
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setIsCommitModalOpen(false)}
                className="px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-slate-300 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCommitSubmit}
                disabled={isCommitting || !commitMessage.trim()}
                className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition-colors shadow-md shadow-emerald-600/20 disabled:opacity-50 cursor-pointer flex items-center space-x-1.5"
              >
                {isCommitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>Commit & Push</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: CREATE NEW FILE */}
      {isNewFileModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-white/15 rounded-2xl p-5 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                  <Plus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">Create New File</h3>
                  <p className="text-[11px] text-slate-400">Add to {selectedRepo.name}</p>
                </div>
              </div>
              <button
                onClick={() => setIsNewFileModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">File Name & Path</label>
              <input
                type="text"
                value={newFilePath}
                onChange={(e) => setNewFilePath(e.target.value)}
                placeholder="e.g. index.html or css/style.css"
                className="w-full bg-slate-950 border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">File Type Boilerplate</label>
              <div className="grid grid-cols-5 gap-1.5">
                {(['html', 'css', 'js', 'json', 'md'] as const).map((ext) => (
                  <button
                    key={ext}
                    type="button"
                    onClick={() => setNewFileType(ext)}
                    className={`py-1 text-center rounded-lg text-xs font-mono font-semibold transition-colors uppercase ${
                      newFileType === ext
                        ? 'bg-cyan-500/30 text-cyan-300 border border-cyan-500/50'
                        : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    .{ext}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setIsNewFileModalOpen(false)}
                className="px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-slate-300 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateNewFile}
                disabled={!newFilePath.trim()}
                className="px-4 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white transition-colors shadow-md shadow-cyan-600/20 disabled:opacity-50 cursor-pointer"
              >
                Create File
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: PROFESSIONAL README.MD GENERATOR */}
      {isReadmeModalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-5">
          <div className="w-full max-w-4xl max-h-[90vh] bg-slate-900 border border-white/15 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between bg-slate-950/60 shrink-0">
              <div className="flex items-center space-x-3">
                <div className="p-2 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-500 text-white shadow-md shadow-purple-600/30">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="text-sm font-bold text-white tracking-wide">
                      Professional README.md Generator
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                      Auto-Analyzed
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Automated project overview for <span className="text-cyan-300 font-mono font-medium">{selectedRepo.name}</span> based on structure & source code
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsReadmeModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Config & Customization Toolbar */}
            <div className="px-5 py-2.5 bg-slate-950/40 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
              {/* Tone selector */}
              <div className="flex items-center space-x-2">
                <span className="text-xs font-semibold text-slate-400">Style & Tone:</span>
                <div className="flex items-center p-0.5 rounded-lg bg-black/40 border border-white/10 text-xs">
                  {(
                    [
                      { id: 'showcase', label: '🚀 Showcase' },
                      { id: 'technical', label: '🛠️ Architecture' },
                      { id: 'manual', label: '✨ Clean' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      onClick={() => handleRegenerateReadme({ tone: t.id })}
                      className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer font-medium ${
                        readmeOptions.tone === t.id
                          ? 'bg-purple-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Toggles */}
              <div className="flex items-center space-x-3 text-xs text-slate-300">
                <label className="flex items-center space-x-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={readmeOptions.includeBadges}
                    onChange={(e) => handleRegenerateReadme({ includeBadges: e.target.checked })}
                    className="rounded border-white/20 bg-slate-800 text-purple-600 focus:ring-purple-500"
                  />
                  <span>Badges</span>
                </label>
                <label className="flex items-center space-x-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={readmeOptions.includeFileTree}
                    onChange={(e) => handleRegenerateReadme({ includeFileTree: e.target.checked })}
                    className="rounded border-white/20 bg-slate-800 text-purple-600 focus:ring-purple-500"
                  />
                  <span>Directory Tree</span>
                </label>
                <label className="flex items-center space-x-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={readmeOptions.includeControls}
                    onChange={(e) => handleRegenerateReadme({ includeControls: e.target.checked })}
                    className="rounded border-white/20 bg-slate-800 text-purple-600 focus:ring-purple-500"
                  />
                  <span>Controls</span>
                </label>
                <label className="flex items-center space-x-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={readmeOptions.includePagesDeploy}
                    onChange={(e) => handleRegenerateReadme({ includePagesDeploy: e.target.checked })}
                    className="rounded border-white/20 bg-slate-800 text-purple-600 focus:ring-purple-500"
                  />
                  <span>Live Pages</span>
                </label>
              </div>

              {/* View Switcher: Preview vs Code */}
              <div className="flex items-center p-0.5 rounded-lg bg-black/40 border border-white/10 text-xs">
                <button
                  onClick={() => setReadmePreviewTab('preview')}
                  className={`px-3 py-1 rounded-md transition-colors cursor-pointer font-medium flex items-center space-x-1.5 ${
                    readmePreviewTab === 'preview'
                      ? 'bg-white/15 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Rendered Preview</span>
                </button>
                <button
                  onClick={() => setReadmePreviewTab('code')}
                  className={`px-3 py-1 rounded-md transition-colors cursor-pointer font-medium flex items-center space-x-1.5 ${
                    readmePreviewTab === 'code'
                      ? 'bg-white/15 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5 text-purple-400" />
                  <span>Raw Markdown</span>
                </button>
              </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-y-auto p-5 bg-slate-950/70 select-text">
              {readmePreviewTab === 'preview' ? (
                <div className="max-w-3xl mx-auto p-6 bg-slate-900/60 border border-white/10 rounded-2xl shadow-xl">
                  <ReadmeMarkdownRenderer markdown={generatedReadmeMarkdown} />
                </div>
              ) : (
                <div className="h-full flex flex-col">
                  <textarea
                    value={generatedReadmeMarkdown}
                    onChange={(e) => setGeneratedReadmeMarkdown(e.target.value)}
                    className="w-full flex-1 min-h-[380px] bg-slate-950 border border-white/15 rounded-xl p-4 text-xs font-mono text-cyan-200 placeholder-slate-500 focus:outline-none focus:border-purple-400 resize-none leading-relaxed"
                    placeholder="Enter or edit markdown content..."
                  />
                  <p className="text-[11px] text-slate-500 mt-2 font-mono">
                    💡 You can edit markdown directly before saving to your workspace.
                  </p>
                </div>
              )}
            </div>

            {/* Modal Footer Actions */}
            <div className="px-5 py-3 border-t border-white/10 flex items-center justify-between bg-slate-950/70 shrink-0">
              <div className="flex items-center space-x-2">
                <button
                  onClick={handleCopyReadme}
                  className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-300 hover:text-white flex items-center space-x-1.5 transition-colors cursor-pointer"
                  title="Copy full README markdown to clipboard"
                >
                  {isCopiedReadme ? (
                    <>
                      <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-300">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                      <span>Copy Markdown</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleDownloadReadme}
                  className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-300 hover:text-white flex items-center space-x-1.5 transition-colors cursor-pointer"
                  title="Download README.md as markdown file"
                >
                  <Download className="w-3.5 h-3.5 text-slate-400" />
                  <span>Download .md</span>
                </button>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setIsReadmeModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-slate-300 transition-colors cursor-pointer"
                >
                  Close
                </button>
                <button
                  onClick={handleApplyReadmeToWorkspace}
                  className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-xs font-bold text-white flex items-center space-x-1.5 shadow-md shadow-purple-600/30 transition-all cursor-pointer"
                  title="Save generated README to repo workspace and open in code editor"
                >
                  <FileSignature className="w-3.5 h-3.5" />
                  <span>Apply to Workspace (README.md)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
