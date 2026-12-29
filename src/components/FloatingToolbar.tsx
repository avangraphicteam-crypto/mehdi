import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Image as ImageIcon, Star, Triangle, Hand } from 'lucide-react';
import { ToolType } from '../types/figma';
import {
  FigArrowIcon,
  FigBracesIcon,
  FigCommentIcon,
  FigConnectorIcon,
  FigDesignModeIcon,
  FigDevModeIcon,
  FigDrawModeIcon,
  FigEllipseIcon,
  FigFrameIcon,
  FigLineIcon,
  FigMotionModeIcon,
  FigMoveIcon,
  FigPencilIcon,
  FigPenIcon,
  FigPluginsIcon,
  FigRectIcon,
  FigScaleIcon,
  FigSectionIcon,
  FigTextIcon,
} from './FigmaIcons';

interface FloatingToolbarProps {
  activeTool: ToolType;
  devMode: boolean;
  hasUnreadComments?: boolean;
  onSelectTool: (tool: ToolType) => void;
  onToggleDevMode: (mode: 'draw' | 'design' | 'motion' | 'dev') => void;
  onTriggerImageUpload: () => void;
  onOpenPlugins: () => void;
  onOpenCommandPalette: () => void;
  onOpenShortcuts: () => void;
}

type GroupKey = 'move' | 'frame' | 'shape' | 'draw' | 'actions' | null;

export const FloatingToolbar: React.FC<FloatingToolbarProps> = ({
  activeTool,
  devMode,
  hasUnreadComments = true,
  onSelectTool,
  onToggleDevMode,
  onTriggerImageUpload,
  onOpenPlugins,
  onOpenCommandPalette,
  onOpenShortcuts,
}) => {
  const [openMenu, setOpenMenu] = useState<GroupKey>(null);
  const [studioMode, setStudioMode] = useState<'draw' | 'design' | 'motion' | 'dev'>(devMode ? 'dev' : 'design');
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setStudioMode((m) => (devMode ? 'dev' : m === 'dev' ? 'design' : m));
  }, [devMode]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, []);

  const isMoveGroup = activeTool === 'move' || activeTool === 'scale' || activeTool === 'hand';
  const isFrameGroup = activeTool === 'frame' || activeTool === 'section';
  const isShapeGroup = ['rect', 'line', 'arrow', 'ellipse', 'polygon', 'star'].includes(activeTool);
  const isDrawGroup = activeTool === 'pen' || activeTool === 'pencil';

  const shapeIcon = () => {
    switch (activeTool) {
      case 'ellipse': return <FigEllipseIcon size={17} />;
      case 'line': return <FigLineIcon size={17} />;
      case 'arrow': return <FigArrowIcon size={17} />;
      case 'polygon': return <Triangle className="h-4 w-4 stroke-[1.3]" />;
      case 'star': return <Star className="h-4 w-4 stroke-[1.3]" />;
      default: return <FigRectIcon size={17} />;
    }
  };

  const btnCls = (active: boolean) =>
    `flex h-[32px] w-[32px] items-center justify-center rounded-[7px] transition-colors ${
      active
        ? 'bg-[#0d99ff] text-white'
        : 'text-[#e5e5e5] hover:bg-white/[0.08]'
    }`;

  const menuItemCls = (active: boolean) =>
    `flex w-full items-center justify-between gap-4 rounded-[5px] px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
      active ? 'bg-[#0d99ff] text-white' : 'text-[#e5e5e5] hover:bg-white/[0.08]'
    }`;

  const chev = (group: GroupKey) => (
    <button
      onClick={() => setOpenMenu(openMenu === group ? null : group)}
      className="flex h-[32px] w-[14px] items-center justify-center rounded-[4px] text-[#a3a3a3] hover:bg-white/[0.06] hover:text-white"
    >
      <ChevronDown className="h-2.5 w-2.5" />
    </button>
  );

  return (
    <div
      ref={barRef}
      className="fig-popover fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-0.5 rounded-[13px] border border-white/[0.09] bg-[#2c2c2c] px-1.5 py-1.5"
    >
      {/* Move / Scale / Hand */}
      <div className="relative flex items-center">
        <button
          title="Move (V)"
          onClick={() => onSelectTool(activeTool === 'scale' ? 'scale' : activeTool === 'hand' ? 'hand' : 'move')}
          className={btnCls(isMoveGroup)}
        >
          {activeTool === 'scale' ? (
            <FigScaleIcon size={17} />
          ) : activeTool === 'hand' ? (
            <Hand className="h-4 w-4 stroke-[1.3]" />
          ) : (
            <FigMoveIcon size={17} />
          )}
        </button>
        {chev('move')}
        {openMenu === 'move' && (
          <div className="fig-popover absolute bottom-12 left-0 w-40 rounded-[9px] border border-white/10 bg-[#2c2c2c] p-1">
            <button onClick={() => { onSelectTool('move'); setOpenMenu(null); }} className={menuItemCls(activeTool === 'move')}>
              <span className="flex items-center gap-2"><FigMoveIcon size={14} /> Move</span>
              <span className="font-mono text-[10px] opacity-60">V</span>
            </button>
            <button onClick={() => { onSelectTool('hand'); setOpenMenu(null); }} className={menuItemCls(activeTool === 'hand')}>
              <span className="flex items-center gap-2"><Hand className="h-3.5 w-3.5" /> Hand tool</span>
              <span className="font-mono text-[10px] opacity-60">H</span>
            </button>
            <button onClick={() => { onSelectTool('scale'); setOpenMenu(null); }} className={menuItemCls(activeTool === 'scale')}>
              <span className="flex items-center gap-2"><FigScaleIcon size={14} /> Scale</span>
              <span className="font-mono text-[10px] opacity-60">K</span>
            </button>
          </div>
        )}
      </div>

      {/* Frame / Section */}
      <div className="relative flex items-center">
        <button title="Frame (F)" onClick={() => onSelectTool(activeTool === 'section' ? 'section' : 'frame')} className={btnCls(isFrameGroup)}>
          {activeTool === 'section' ? <FigSectionIcon size={17} /> : <FigFrameIcon size={17} />}
        </button>
        {chev('frame')}
        {openMenu === 'frame' && (
          <div className="fig-popover absolute bottom-12 left-0 w-40 rounded-[9px] border border-white/10 bg-[#2c2c2c] p-1">
            <button onClick={() => { onSelectTool('frame'); setOpenMenu(null); }} className={menuItemCls(activeTool === 'frame')}>
              <span className="flex items-center gap-2"><FigFrameIcon size={14} /> Frame</span>
              <span className="font-mono text-[10px] opacity-60">F</span>
            </button>
            <button onClick={() => { onSelectTool('section'); setOpenMenu(null); }} className={menuItemCls(activeTool === 'section')}>
              <span className="flex items-center gap-2"><FigSectionIcon size={14} /> Section</span>
              <span className="font-mono text-[10px] opacity-60">⇧S</span>
            </button>
          </div>
        )}
      </div>

      {/* Shapes */}
      <div className="relative flex items-center">
        <button title="Rectangle (R)" onClick={() => onSelectTool(isShapeGroup ? activeTool : 'rect')} className={btnCls(isShapeGroup)}>
          {shapeIcon()}
        </button>
        {chev('shape')}
        {openMenu === 'shape' && (
          <div className="fig-popover absolute bottom-12 left-0 w-44 rounded-[9px] border border-white/10 bg-[#2c2c2c] p-1">
            <button onClick={() => { onSelectTool('rect'); setOpenMenu(null); }} className={menuItemCls(activeTool === 'rect')}>
              <span className="flex items-center gap-2"><FigRectIcon size={14} /> Rectangle</span>
              <span className="font-mono text-[10px] opacity-60">R</span>
            </button>
            <button onClick={() => { onSelectTool('line'); setOpenMenu(null); }} className={menuItemCls(activeTool === 'line')}>
              <span className="flex items-center gap-2"><FigLineIcon size={14} /> Line</span>
              <span className="font-mono text-[10px] opacity-60">L</span>
            </button>
            <button onClick={() => { onSelectTool('arrow'); setOpenMenu(null); }} className={menuItemCls(activeTool === 'arrow')}>
              <span className="flex items-center gap-2"><FigArrowIcon size={14} /> Arrow</span>
              <span className="font-mono text-[10px] opacity-60">⇧L</span>
            </button>
            <button onClick={() => { onSelectTool('ellipse'); setOpenMenu(null); }} className={menuItemCls(activeTool === 'ellipse')}>
              <span className="flex items-center gap-2"><FigEllipseIcon size={14} /> Ellipse</span>
              <span className="font-mono text-[10px] opacity-60">O</span>
            </button>
            <button onClick={() => { onSelectTool('polygon'); setOpenMenu(null); }} className={menuItemCls(activeTool === 'polygon')}>
              <span className="flex items-center gap-2"><Triangle className="h-3.5 w-3.5" /> Polygon</span>
            </button>
            <button onClick={() => { onSelectTool('star'); setOpenMenu(null); }} className={menuItemCls(activeTool === 'star')}>
              <span className="flex items-center gap-2"><Star className="h-3.5 w-3.5" /> Star</span>
            </button>
            <div className="my-1 border-t border-white/[0.08]" />
            <button onClick={() => { onTriggerImageUpload(); setOpenMenu(null); }} className={menuItemCls(false)}>
              <span className="flex items-center gap-2"><ImageIcon className="h-3.5 w-3.5" /> Place image…</span>
            </button>
          </div>
        )}
      </div>

      {/* Pen / Pencil */}
      <div className="relative flex items-center">
        <button title="Pen (P)" onClick={() => onSelectTool(activeTool === 'pencil' ? 'pencil' : 'pen')} className={btnCls(isDrawGroup)}>
          {activeTool === 'pencil' ? <FigPencilIcon size={17} /> : <FigPenIcon size={17} />}
        </button>
        {chev('draw')}
        {openMenu === 'draw' && (
          <div className="fig-popover absolute bottom-12 left-0 w-40 rounded-[9px] border border-white/10 bg-[#2c2c2c] p-1">
            <button onClick={() => { onSelectTool('pen'); setOpenMenu(null); }} className={menuItemCls(activeTool === 'pen')}>
              <span className="flex items-center gap-2"><FigPenIcon size={14} /> Pen</span>
              <span className="font-mono text-[10px] opacity-60">P</span>
            </button>
            <button onClick={() => { onSelectTool('pencil'); setOpenMenu(null); }} className={menuItemCls(activeTool === 'pencil')}>
              <span className="flex items-center gap-2"><FigPencilIcon size={14} /> Pencil</span>
              <span className="font-mono text-[10px] opacity-60">⇧P</span>
            </button>
          </div>
        )}
      </div>

      {/* Connector (workflow / flowchart arrow) */}
      <button title="Connector (X)" onClick={() => onSelectTool('connector')} className={btnCls(activeTool === 'connector')}>
        <FigConnectorIcon size={17} />
      </button>

      {/* Text */}
      <button title="Text (T)" onClick={() => onSelectTool('text')} className={btnCls(activeTool === 'text')}>
        <FigTextIcon size={17} />
      </button>

      {/* Actions / {} Dev Quick Actions */}
      <div className="relative flex items-center">
        <button title="Quick actions (⌘K)" onClick={onOpenCommandPalette} className={btnCls(false)}>
          <FigBracesIcon size={17} />
        </button>
        {chev('actions')}
        {openMenu === 'actions' && (
          <div className="fig-popover absolute bottom-12 left-0 w-44 rounded-[9px] border border-white/10 bg-[#2c2c2c] p-1">
            <button onClick={() => { onOpenCommandPalette(); setOpenMenu(null); }} className={menuItemCls(false)}>
              <span>Quick actions…</span>
              <span className="font-mono text-[10px] opacity-60">⌘K</span>
            </button>
            <button onClick={() => { onOpenShortcuts(); setOpenMenu(null); }} className={menuItemCls(false)}>
              <span>Keyboard shortcuts</span>
              <span className="font-mono text-[10px] opacity-60">?</span>
            </button>
            <button onClick={() => { onOpenPlugins(); setOpenMenu(null); }} className={menuItemCls(false)}>
              <span>Plugins & widgets…</span>
            </button>
          </div>
        )}
      </div>

      {/* Comment */}
      <button title="Comment (C)" onClick={() => onSelectTool('comment')} className={btnCls(activeTool === 'comment')}>
        <FigCommentIcon size={17} hasDot={hasUnreadComments && activeTool !== 'comment'} />
      </button>

      {/* Resources / Plugins */}
      <button title="Plugins & Resources" onClick={onOpenPlugins} className={btnCls(false)}>
        <FigPluginsIcon size={17} />
      </button>

      <div className="mx-1.5 h-6 w-px bg-white/[0.1]" />

      {/* Right segmented 4-mode switch matching Screenshot 4 */}
      <div className="flex items-center rounded-[8px] bg-[#383838] p-0.5">
        {([
          ['draw', 'Draw', FigDrawModeIcon],
          ['design', 'Design', FigDesignModeIcon],
          ['motion', 'Motion', FigMotionModeIcon],
          ['dev', 'Dev Mode', FigDevModeIcon],
        ] as const).map(([key, title, Icon]) => {
          const active = studioMode === key;
          return (
            <button
              key={key}
              title={title}
              onClick={() => {
                setStudioMode(key);
                onToggleDevMode(key);
              }}
              className={`flex h-[28px] w-[30px] items-center justify-center rounded-[6px] transition-colors ${
                active
                  ? key === 'dev'
                    ? 'bg-[#2c2c2c] text-[#0acf83] shadow-sm'
                    : 'bg-[#2c2c2c] text-[#0d99ff] shadow-sm'
                  : 'text-[#a3a3a3] hover:text-white'
              }`}
            >
              <Icon size={15} />
            </button>
          );
        })}
      </div>
    </div>
  );
};
