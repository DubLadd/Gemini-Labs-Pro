import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, LayoutGroup } from 'motion/react';
import { AppConfig, AppId } from '../types/os';
import { MiniAppDefinition } from '../utils/miniAppStore';
import { soundEngine } from '../utils/audio';
import {
  GitPullRequest,
  Users,
  Sparkles,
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
  Shield,
  Github,
  Volume2,
  Network,
  Bot,
  HelpCircle,
} from 'lucide-react';

const ICON_ORDER_STORAGE_KEY = 'labs_desktop_icon_order_v1';

interface DesktopItem {
  key: string;
  kind: 'app' | 'mini';
  id: string;
  title: string;
  shortTitle: string;
  icon: string;
  color: string;
  version?: string;
}

interface DesktopIconGridProps {
  apps: AppConfig[];
  pinnedMiniApps: MiniAppDefinition[];
  onLaunchApp: (appId: AppId) => void;
  onLaunchMiniApp: (miniAppId: string) => void;
}

export const getDesktopIconSvg = (iconName: string) => {
  const props = { className: 'w-6 h-6 text-white drop-shadow' };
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
    case 'Shield':
      return <Shield {...props} />;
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

export const DesktopIconGrid: React.FC<DesktopIconGridProps> = ({
  apps,
  pinnedMiniApps,
  onLaunchApp,
  onLaunchMiniApp,
}) => {
  const allItems = useMemo<DesktopItem[]>(() => {
    const appItems: DesktopItem[] = apps.map((app) => ({
      key: `app:${app.id}`,
      kind: 'app',
      id: app.id,
      title: `Open ${app.title}`,
      shortTitle: app.shortTitle,
      icon: app.icon,
      color: app.color,
    }));

    const miniItems: DesktopItem[] = pinnedMiniApps.map((mini) => ({
      key: `mini:${mini.id}`,
      kind: 'mini',
      id: mini.id,
      title: `Launch Mini App: ${mini.title} (v${mini.version})`,
      shortTitle: mini.shortTitle || mini.title,
      icon: 'Gamepad2',
      color: mini.color,
      version: mini.version,
    }));

    return [...appItems, ...miniItems];
  }, [apps, pinnedMiniApps]);

  const [iconOrder, setIconOrder] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(ICON_ORDER_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return allItems.map((i) => i.key);
  });

  // Keep iconOrder synchronized whenever apps or pinned mini-apps change
  useEffect(() => {
    setIconOrder((prev) => {
      const validKeys = new Set(allItems.map((i) => i.key));
      const preserved = prev.filter((k) => validKeys.has(k));
      const existing = new Set(preserved);
      const added = allItems.map((i) => i.key).filter((k) => !existing.has(k));
      const next = [...preserved, ...added];
      try {
        localStorage.setItem(ICON_ORDER_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, [allItems]);

  const orderedItems = useMemo(() => {
    const itemMap = new Map(allItems.map((item) => [item.key, item]));
    return iconOrder
      .map((k) => itemMap.get(k))
      .filter((item): item is DesktopItem => Boolean(item));
  }, [allItems, iconOrder]);

  // Drag-and-drop state with spring physics
  const tileRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const didDragRef = useRef<boolean>(false);
  const lastSwapTargetRef = useRef<string | null>(null);
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [justDroppedKey, setJustDroppedKey] = useState<string | null>(null);
  const [dragOriginRect, setDragOriginRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [dragDelta, setDragDelta] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>, key: string) => {
    if (e.button !== 0) return;
    const el = tileRefs.current[key];
    if (!el) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const rect = el.getBoundingClientRect();
    let isDragging = false;
    didDragRef.current = false;
    lastSwapTargetRef.current = null;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;

      if (!isDragging && Math.hypot(dx, dy) > 7) {
        isDragging = true;
        didDragRef.current = true;
        setDraggingKey(key);
        setDragOriginRect({
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
        });
      }

      if (!isDragging) return;

      setDragDelta({ x: dx, y: dy });

      // Hit-test pointer position against other icon tiles for smooth grid rearrangement
      const px = moveEvent.clientX;
      const py = moveEvent.clientY;
      let hoveredKey: string | null = null;

      for (const [candidateKey, candidateEl] of Object.entries(tileRefs.current)) {
        if (!candidateEl || candidateKey === key) continue;
        const r = candidateEl.getBoundingClientRect();
        if (px >= r.left && px <= r.right && py >= r.top && py <= r.bottom) {
          hoveredKey = candidateKey;
          break;
        }
      }

      if (hoveredKey && hoveredKey !== lastSwapTargetRef.current) {
        lastSwapTargetRef.current = hoveredKey;
        soundEngine.playSfx('click');
        setIconOrder((prev) => {
          const fromIdx = prev.indexOf(key);
          const toIdx = prev.indexOf(hoveredKey!);
          if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return prev;
          const next = [...prev];
          const [moved] = next.splice(fromIdx, 1);
          next.splice(toIdx, 0, moved);
          try {
            localStorage.setItem(ICON_ORDER_STORAGE_KEY, JSON.stringify(next));
          } catch {}
          return next;
        });
      } else if (!hoveredKey) {
        lastSwapTargetRef.current = null;
      }
    };

    const handlePointerUp = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);

      if (isDragging) {
        setDraggingKey(null);
        setDragOriginRect(null);
        setDragDelta({ x: 0, y: 0 });
        setJustDroppedKey(key);
        setTimeout(() => setJustDroppedKey((cur) => (cur === key ? null : cur)), 380);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
  };

  const draggingItem = draggingKey ? orderedItems.find((i) => i.key === draggingKey) : null;

  return (
    <>
      <LayoutGroup id="desktop-icons-grid">
        <div className="grid grid-flow-col grid-rows-6 gap-2 w-max h-full content-start select-none">
          {orderedItems.map((item) => {
            const isBeingDragged = draggingKey === item.key;
            const isJustDropped = justDroppedKey === item.key;

            return (
              <motion.div
                key={item.key}
                ref={(el) => {
                  tileRefs.current[item.key] = el;
                }}
                layout
                initial={false}
                animate={
                  isBeingDragged
                    ? { scale: 0.92, opacity: 0.28 }
                    : isJustDropped
                    ? { scale: [1.14, 1], opacity: 1 }
                    : { scale: 1, opacity: 1 }
                }
                whileHover={isBeingDragged ? undefined : { scale: 1.07, y: -3 }}
                whileTap={isBeingDragged ? undefined : { scale: 0.94 }}
                transition={{
                  layout: { type: 'spring', stiffness: 460, damping: 28, mass: 0.75 },
                  scale: { type: 'spring', stiffness: 520, damping: 24 },
                  y: { type: 'spring', stiffness: 500, damping: 25 },
                }}
                onPointerDown={(e) => handlePointerDown(e, item.key)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (didDragRef.current) {
                    didDragRef.current = false;
                    return;
                  }
                  if (item.kind === 'app') {
                    onLaunchApp(item.id as AppId);
                  } else {
                    onLaunchMiniApp(item.id);
                  }
                }}
                title={item.title}
                className={`w-24 h-24 flex flex-col items-center justify-center rounded-2xl text-slate-100 cursor-pointer p-2 group text-center relative transition-colors ${
                  isBeingDragged
                    ? 'border border-dashed border-cyan-400/60 bg-cyan-500/10'
                    : 'hover:bg-white/10 active:bg-white/20'
                }`}
              >
                <div
                  className={`w-12 h-12 rounded-2xl bg-gradient-to-tr ${item.color} p-2.5 flex items-center justify-center shadow-lg mb-1.5 relative ${
                    item.kind === 'mini' ? 'border border-white/20' : ''
                  }`}
                >
                  {getDesktopIconSvg(item.icon)}
                  {item.kind === 'mini' && (
                    <span className="absolute -top-1 -right-1 px-1 py-0.2 text-[8px] font-bold bg-amber-400 text-slate-950 rounded-full shadow">
                      MINI
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-medium leading-tight line-clamp-2 px-1 text-slate-200 group-hover:text-white drop-shadow">
                  {item.shortTitle}
                </span>
              </motion.div>
            );
          })}
        </div>
      </LayoutGroup>

      {/* Floating Spring-Scaled Drag Overlay */}
      {draggingItem && dragOriginRect && (
        <motion.div
          initial={{ scale: 1, rotate: 0 }}
          animate={{ scale: 1.12, rotate: -2 }}
          transition={{ type: 'spring', stiffness: 550, damping: 26 }}
          style={{
            position: 'fixed',
            left: dragOriginRect.left + dragDelta.x,
            top: dragOriginRect.top + dragDelta.y,
            width: dragOriginRect.width,
            height: dragOriginRect.height,
            zIndex: 999,
            pointerEvents: 'none',
          }}
          className="flex flex-col items-center justify-center rounded-2xl bg-slate-900/75 backdrop-blur-md border border-cyan-400/50 shadow-2xl shadow-cyan-500/25 p-2 text-center"
        >
          <div
            className={`w-12 h-12 rounded-2xl bg-gradient-to-tr ${draggingItem.color} p-2.5 flex items-center justify-center shadow-xl mb-1.5 relative`}
          >
            {getDesktopIconSvg(draggingItem.icon)}
            {draggingItem.kind === 'mini' && (
              <span className="absolute -top-1 -right-1 px-1 py-0.2 text-[8px] font-bold bg-amber-400 text-slate-950 rounded-full shadow">
                MINI
              </span>
            )}
          </div>
          <span className="text-[11px] font-semibold leading-tight line-clamp-2 px-1 text-white drop-shadow">
            {draggingItem.shortTitle}
          </span>
        </motion.div>
      )}
    </>
  );
};
