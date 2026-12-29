import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, RotateCcw, X } from 'lucide-react';
import { CanvasNode, FigmaDocument } from '../types/figma';
import { detectRtl, fillToCss, getChildrenSorted, hexToRgba, polygonPointsString, starPointsString, vectorPointsToPath } from '../utils/geometry';

interface PrototypePlayerProps {
  doc: FigmaDocument;
  pageId: string;
  initialFrameId?: string;
  onClose: () => void;
}

export const PrototypePlayer: React.FC<PrototypePlayerProps> = ({
  doc,
  pageId,
  initialFrameId,
  onClose,
}) => {
  const frames = Object.values(doc.nodes)
    .filter((n) => n.pageId === pageId && n.parentId === null && ['frame', 'component', 'instance'].includes(n.type))
    .sort((a, b) => a.order - b.order);

  const startId =
    initialFrameId ||
    frames.find((f) => f.isFlowStart)?.id ||
    frames[0]?.id ||
    '';

  const [history, setHistory] = useState<string[]>([startId]);
  const [transition, setTransition] = useState<string>('instant');
  const [flashHotspots, setFlashHotspots] = useState(false);

  const currentId = history[history.length - 1];
  const currentFrame = doc.nodes[currentId];
  const currentIdx = frames.findIndex((f) => f.id === currentId);

  const navigate = (destId: string, trans = 'dissolve') => {
    if (!doc.nodes[destId]) return;
    setTransition(trans);
    setHistory((prev) => [...prev, destId]);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'r' || e.key === 'R') setHistory([startId]);
      if (e.key === 'ArrowRight' && currentIdx < frames.length - 1) {
        navigate(frames[currentIdx + 1].id, 'slide-left');
      }
      if (e.key === 'ArrowLeft' && currentIdx > 0) {
        navigate(frames[currentIdx - 1].id, 'slide-right');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [currentIdx, frames, startId, onClose]);

  const handleNodeInteract = (e: React.MouseEvent, node: CanvasNode) => {
    const clickInt = node.interactions?.find((i) => i.trigger === 'on-click');
    if (!clickInt) return;
    e.stopPropagation();
    if (clickInt.action === 'navigate' && clickInt.destinationId) {
      navigate(clickInt.destinationId, clickInt.transition);
    } else if (clickInt.action === 'back' && history.length > 1) {
      setHistory((prev) => prev.slice(0, -1));
    } else if (clickInt.action === 'open-url' && clickInt.url) {
      try {
        const u = new URL(clickInt.url);
        if (u.protocol === 'https:' || u.protocol === 'http:') {
          const a = document.createElement('a');
          a.href = u.href;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.click();
        }
      } catch {
        // invalid url
      }
    }
  };

  const renderProtoNode = (node: CanvasNode, isRoot = false): React.ReactNode => {
    if (!node.visible) return null;
    const isFrame = ['frame', 'component', 'instance', 'section'].includes(node.type);
    const primaryFill = node.fills.find((f) => f.visible);
    const primaryStroke = node.strokes.find((s) => s.visible);
    const hasClick = !!node.interactions?.some((i) => i.trigger === 'on-click');
    const children = isFrame || node.type === 'group' ? getChildrenSorted(node.id, pageId, doc.nodes) : [];
    const bgLayers = node.fills
      .filter((f) => f.visible && f.type !== 'image')
      .reverse()
      .map((f) => (f.type === 'solid' ? `linear-gradient(${hexToRgba(f.color, f.opacity)}, ${hexToRgba(f.color, f.opacity)})` : fillToCss(f)));

    const style: React.CSSProperties = {
      position: isRoot ? 'relative' : 'absolute',
      left: isRoot ? 0 : node.x,
      top: isRoot ? 0 : node.y,
      width: node.width,
      height: node.height,
      opacity: node.opacity,
      transform: node.rotation ? `rotate(${node.rotation}deg)` : undefined,
      borderRadius: node.type === 'ellipse' ? '9999px' : node.cornerRadius || undefined,
      background: isFrame || node.type === 'rect' ? bgLayers.join(', ') || undefined : undefined,
      boxShadow: primaryStroke && primaryStroke.align === 'inside' ? `inset 0 0 0 ${primaryStroke.weight}px ${hexToRgba(primaryStroke.color, primaryStroke.opacity)}` : undefined,
      overflow: isFrame && node.clipContent ? 'hidden' : 'visible',
      cursor: hasClick ? 'pointer' : 'default',
      outline: flashHotspots && hasClick ? '2px solid #0d99ff' : undefined,
    };

    const textStr = node.text || '';
    const isRtl = node.textDirection === 'rtl' || (node.textDirection !== 'ltr' && detectRtl(textStr));

    return (
      <div key={node.id} style={style} onClick={(e) => handleNodeInteract(e, node)}>
        {node.type === 'text' && (
          <div
            dir={isRtl ? 'rtl' : 'ltr'}
            className="h-full w-full whitespace-pre-wrap"
            style={{
              fontFamily: `"${node.fontFamily || 'DM Sans'}", "Vazirmatn", sans-serif`,
              fontSize: node.fontSize || 16,
              fontWeight: node.fontWeight || 400,
              lineHeight: node.lineHeight || 1.35,
              letterSpacing: node.letterSpacing ? `${node.letterSpacing}px` : undefined,
              textAlign: node.textAlign || (isRtl ? 'right' : 'left'),
              color: primaryFill ? hexToRgba(primaryFill.color, primaryFill.opacity) : '#fff',
            }}
          >
            {textStr}
          </div>
        )}
        {node.type === 'ellipse' && (
          <svg width={node.width} height={node.height} className="block">
            <ellipse cx={node.width / 2} cy={node.height / 2} rx={node.width / 2} ry={node.height / 2} fill={primaryFill ? hexToRgba(primaryFill.color, primaryFill.opacity) : 'none'} />
          </svg>
        )}
        {node.type === 'polygon' && (
          <svg width={node.width} height={node.height} className="block">
            <polygon points={polygonPointsString(node.width, node.height, node.sides || 3)} fill={primaryFill ? hexToRgba(primaryFill.color, primaryFill.opacity) : 'none'} />
          </svg>
        )}
        {node.type === 'star' && (
          <svg width={node.width} height={node.height} className="block">
            <polygon points={starPointsString(node.width, node.height, node.sides || 5, node.innerRadius || 0.45)} fill={primaryFill ? hexToRgba(primaryFill.color, primaryFill.opacity) : 'none'} />
          </svg>
        )}
        {node.type === 'vector' && (
          <svg width={node.width} height={node.height} className="block">
            <path d={vectorPointsToPath(node.vectorPoints || [], node.closedPath)} fill={node.closedPath && primaryFill ? hexToRgba(primaryFill.color, primaryFill.opacity) : 'none'} stroke={primaryStroke ? hexToRgba(primaryStroke.color, primaryStroke.opacity) : '#fff'} strokeWidth={primaryStroke?.weight || 2} />
          </svg>
        )}
        {children.map((c) => renderProtoNode(c, false))}
      </div>
    );
  };

  if (!currentFrame) {
    return (
      <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-[#0d0d0d] text-white">
        <p className="text-sm text-white/70">No frames on this page to present.</p>
        <button onClick={onClose} className="mt-4 rounded-md bg-white/10 px-4 py-1.5 text-xs hover:bg-white/20">
          Close
        </button>
      </div>
    );
  }

  const maxW = typeof window !== 'undefined' ? window.innerWidth - 96 : 1200;
  const maxH = typeof window !== 'undefined' ? window.innerHeight - 130 : 720;
  const scale = Math.min(1, maxW / Math.max(1, currentFrame.width), maxH / Math.max(1, currentFrame.height));

  return (
    <div
      className="fixed inset-0 z-[200] flex flex-col bg-[#0e0e0e] text-white"
      onClick={() => {
        setFlashHotspots(true);
        setTimeout(() => setFlashHotspots(false), 650);
      }}
    >
      {/* Top chrome */}
      <div
        className="flex h-12 items-center justify-between border-b border-white/10 px-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 text-[12px]">
          <span className="font-semibold">{doc.name}</span>
          <span className="text-white/40">·</span>
          <span className="text-white/70">{currentFrame.name}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            title="Restart (R)"
            onClick={() => setHistory([startId])}
            className="flex h-8 items-center gap-1 rounded-md px-2.5 text-[11px] text-white/80 hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restart
          </button>
          <button
            title="Exit (Esc)"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md text-white/80 hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Stage */}
      <div className="flex flex-1 items-center justify-center overflow-hidden p-6">
        <div
          key={`${currentId}-${history.length}`}
          style={{
            transform: `scale(${scale})`,
            transformOrigin: 'center center',
            transition: transition === 'instant' ? 'none' : 'opacity 250ms ease, transform 250ms ease',
          }}
        >
          {renderProtoNode(currentFrame, true)}
        </div>
      </div>

      {/* Bottom frame nav */}
      <div
        className="flex h-11 items-center justify-center gap-4 border-t border-white/10 text-[12px] text-white/70"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          disabled={currentIdx <= 0}
          onClick={() => currentIdx > 0 && navigate(frames[currentIdx - 1].id, 'slide-right')}
          className="rounded p-1 hover:bg-white/10 disabled:opacity-30"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <span className="tabular-nums">
          {currentIdx + 1} / {frames.length}
        </span>
        <button
          disabled={currentIdx >= frames.length - 1}
          onClick={() => currentIdx < frames.length - 1 && navigate(frames[currentIdx + 1].id, 'slide-left')}
          className="rounded p-1 hover:bg-white/10 disabled:opacity-30"
        >
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
