import React, { useEffect, useRef } from 'react';
import { CanvasNode, LineCapMarker } from '../types/figma';
import {
  buildCornerRadiusPath,
  detectRtl,
  fillToCss,
  getChildrenSorted,
  hexToRgba,
  polygonPointsString,
  starPointsString,
  strokeDashArray,
  vectorPointsToPath,
} from '../utils/geometry';
import { getLineCapInset, renderModernSvgMarker } from './LineCapPicker';
import { computeBooleanSvgPath } from '../utils/booleanVector';

interface CanvasNodeViewProps {
  node: CanvasNode;
  allNodes: Record<string, CanvasNode>;
  zoom: number;
  selectedIds: string[];
  outlineMode: boolean;
  editingTextId: string | null;
  onStartEditText: (id: string) => void;
  onCommitText: (id: string, text: string) => void;
  onNodePointerDown: (e: React.PointerEvent, node: CanvasNode) => void;
  onNodeDoubleClick?: (e: React.MouseEvent, node: CanvasNode) => void;
  onNodeHover?: (node: CanvasNode | null) => void;
  hitOnly?: boolean;
}

export const CanvasNodeView: React.FC<CanvasNodeViewProps> = ({
  node,
  allNodes,
  zoom,
  selectedIds,
  outlineMode,
  editingTextId,
  onStartEditText,
  onCommitText,
  onNodePointerDown,
  onNodeDoubleClick,
  onNodeHover,
  hitOnly = false,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isEditing = editingTextId === node.id;
  const isSelected = selectedIds.includes(node.id);
  const isRoot = node.parentId === null;

  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
    }
  }, [isEditing]);

  const children =
    node.type === 'frame' ||
    node.type === 'component' ||
    node.type === 'component-set' ||
    node.type === 'instance' ||
    node.type === 'section' ||
    node.type === 'group' ||
    node.type === 'boolean'
      ? getChildrenSorted(node.id, node.pageId, allNodes)
      : [];

  // Pure mathematical cubic Bezier path for boolean shapes (recomputed ONLY when children/op/radius change, NOT on zoom!)
  const boolVectorPath = React.useMemo(() => {
    if (node.type !== 'boolean' || hitOnly) return null;
    return computeBooleanSvgPath(children, node.booleanOp || 'union', Math.max(0, node.cornerRadius || 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    node.type,
    node.booleanOp,
    node.cornerRadius,
    hitOnly,
    children
      .map((c) => `${c.id}:${c.type}:${c.x}:${c.y}:${c.width}:${c.height}:${c.rotation}:${c.flipH}:${c.flipV}:${c.cornerRadius}:${c.visible}:${c.sides}:${c.innerRadius}`)
      .join('|'),
  ]);

  if (!node.visible) return null;

  const isFrameLike =
    node.type === 'frame' ||
    node.type === 'component' ||
    node.type === 'component-set' ||
    node.type === 'instance' ||
    node.type === 'section';
  const primaryFill = node.fills.find((f) => f.visible);
  const primaryStroke = node.strokes.find((s) => s.visible);

  const shadowParts: string[] = [];
  let filterBlur = '';
  let backdropBlur = '';
  if (!outlineMode) {
    for (const ef of node.effects) {
      if (!ef.visible) continue;
      if (ef.type === 'drop-shadow') {
        shadowParts.push(`${ef.x}px ${ef.y}px ${ef.blur}px ${ef.spread}px ${hexToRgba(ef.color, ef.opacity)}`);
      } else if (ef.type === 'inner-shadow') {
        shadowParts.push(`inset ${ef.x}px ${ef.y}px ${ef.blur}px ${ef.spread}px ${hexToRgba(ef.color, ef.opacity)}`);
      } else if (ef.type === 'layer-blur') {
        filterBlur = `blur(${ef.blur}px)`;
      } else if (ef.type === 'background-blur') {
        backdropBlur = `blur(${ef.blur}px)`;
      }
    }
  }

  const borderRadiusCss =
    node.type === 'ellipse'
      ? '9999px'
      : node.independentCorners && node.cornerRadii
        ? node.cornerRadii.map((r) => `${r}px`).join(' ')
        : node.cornerRadius > 0
          ? `${node.cornerRadius}px`
          : undefined;

  const transformParts: string[] = [];
  if (node.rotation) transformParts.push(`rotate(${node.rotation}deg)`);
  if (node.flipH) transformParts.push('scaleX(-1)');
  if (node.flipV) transformParts.push('scaleY(-1)');

  const style: React.CSSProperties = {
    position: 'absolute',
    left: node.x,
    top: node.y,
    width: node.width,
    height: node.height,
    opacity: outlineMode ? 1 : node.opacity,
    mixBlendMode: outlineMode ? 'normal' : node.blendMode,
    transform: transformParts.length ? transformParts.join(' ') : undefined,
    transformOrigin: 'center center',
    borderRadius: borderRadiusCss,
    boxShadow: shadowParts.length ? shadowParts.join(', ') : undefined,
    filter: filterBlur || undefined,
    backdropFilter: backdropBlur || undefined,
    overflow: 'visible',
    pointerEvents: node.locked || node.type === 'group' || node.type === 'boolean' || node.type === 'line' || node.type === 'arrow' ? 'none' : 'auto',
  };

  // Multi-fill CSS layering for box nodes (frame/rect/component/instance/section/image)
  const visibleFills = !outlineMode ? node.fills.filter((f) => f.visible) : [];
  if (
    node.type === 'frame' ||
    node.type === 'section' ||
    node.type === 'rect' ||
    node.type === 'image' ||
    node.type === 'component' ||
    node.type === 'instance'
  ) {
    const bgLayers = visibleFills
      .filter((f) => f.type !== 'image')
      .reverse()
      .map((f) => {
        if (f.type === 'solid') {
          const c = hexToRgba(f.color, f.opacity);
          return `linear-gradient(${c}, ${c})`;
        }
        return fillToCss(f);
      });
    if (bgLayers.length) style.background = bgLayers.join(', ');
    if (outlineMode) {
      style.border = '1px solid rgba(150, 150, 150, 0.75)';
      style.background = 'transparent';
    }
  }
  if (node.type === 'component-set') {
    style.border = '1.5px dashed #9747ff';
    style.borderRadius = borderRadiusCss || '8px';
    if (!outlineMode && node.fills.filter((f) => f.visible).length === 0) {
      style.background = 'rgba(151, 71, 255, 0.04)';
    }
  }

  // Dedicated stroke overlays for box nodes using exact concentric SVG arcs (uniform weight on rounded corners!)
  const visibleStrokes = !outlineMode ? node.strokes.filter((s) => s.visible && (s.weight > 0 || s.individualSides)) : [];
  const isBoxNode =
    node.type === 'frame' ||
    node.type === 'section' ||
    node.type === 'rect' ||
    node.type === 'image' ||
    node.type === 'component' ||
    node.type === 'instance';

  const getCornerRadiiTuple = (): [number, number, number, number] => {
    if (node.independentCorners && node.cornerRadii) {
      return [
        Math.max(0, node.cornerRadii[0] || 0),
        Math.max(0, node.cornerRadii[1] || 0),
        Math.max(0, node.cornerRadii[2] || 0),
        Math.max(0, node.cornerRadii[3] || 0),
      ];
    }
    const r = Math.max(0, node.cornerRadius || 0);
    return [r, r, r, r];
  };

  const renderBoxStrokes = () => {
    if (!isBoxNode || visibleStrokes.length === 0 || outlineMode) return null;
    const nw = Math.max(0, node.width);
    const nh = Math.max(0, node.height);
    if (nw <= 0 || nh <= 0) return null;
    const baseRadii = getCornerRadiiTuple();

    return visibleStrokes.map((st) => {
      const strokeColor = hexToRgba(st.color, st.opacity);
      const borderStyle = st.style === 'dashed' ? 'dashed' : st.style === 'dotted' ? 'dotted' : 'solid';
      const w = Math.max(0, st.weight);
      const sides = st.individualSides && st.sideWeights ? st.sideWeights : null;

      if (sides) {
        const maxW = Math.max(sides.top, sides.right, sides.bottom, sides.left);
        if (maxW <= 0) return null;
        const rDelta = st.align === 'outside' ? maxW : st.align === 'center' ? maxW / 2 : 0;
        const adjRadii = baseRadii.map((r) => (r > 0 ? r + rDelta : 0));
        const overlayRadius = adjRadii.some((r) => r > 0) ? adjRadii.map((r) => `${r}px`).join(' ') : undefined;

        const overlayStyle: React.CSSProperties = {
          position: 'absolute',
          top: st.align === 'outside' ? -sides.top : st.align === 'center' ? -sides.top / 2 : 0,
          right: st.align === 'outside' ? -sides.right : st.align === 'center' ? -sides.right / 2 : 0,
          bottom: st.align === 'outside' ? -sides.bottom : st.align === 'center' ? -sides.bottom / 2 : 0,
          left: st.align === 'outside' ? -sides.left : st.align === 'center' ? -sides.left / 2 : 0,
          borderRadius: overlayRadius,
          borderTop: sides.top > 0 ? `${sides.top}px ${borderStyle} ${strokeColor}` : 'none',
          borderRight: sides.right > 0 ? `${sides.right}px ${borderStyle} ${strokeColor}` : 'none',
          borderBottom: sides.bottom > 0 ? `${sides.bottom}px ${borderStyle} ${strokeColor}` : 'none',
          borderLeft: sides.left > 0 ? `${sides.left}px ${borderStyle} ${strokeColor}` : 'none',
          pointerEvents: 'none',
          boxSizing: 'border-box',
          zIndex: 4,
        };
        return <div key={st.id} style={overlayStyle} />;
      }

      if (w <= 0) return null;

      // Exact concentric geometry so stroke width around EVERY rounded corner equals straight-edge thickness!
      const alignOffset = st.align === 'inside' ? -w / 2 : st.align === 'outside' ? w / 2 : 0;
      const pathX = -alignOffset;
      const pathY = -alignOffset;
      const pathW = Math.max(0.5, nw + alignOffset * 2);
      const pathH = Math.max(0.5, nh + alignOffset * 2);
      const radiiAdjusted: [number, number, number, number] = [
        baseRadii[0] > 0 ? Math.max(0, baseRadii[0] + alignOffset) : 0,
        baseRadii[1] > 0 ? Math.max(0, baseRadii[1] + alignOffset) : 0,
        baseRadii[2] > 0 ? Math.max(0, baseRadii[2] + alignOffset) : 0,
        baseRadii[3] > 0 ? Math.max(0, baseRadii[3] + alignOffset) : 0,
      ];
      const pad = st.align === 'outside' ? w + 2 : st.align === 'center' ? w / 2 + 2 : 2;
      const dash = strokeDashArray(st);
      const d = buildCornerRadiusPath(pathW, pathH, radiiAdjusted, pathX, pathY);

      return (
        <svg
          key={st.id}
          width={nw + pad * 2}
          height={nh + pad * 2}
          viewBox={`${-pad} ${-pad} ${nw + pad * 2} ${nh + pad * 2}`}
          className="pointer-events-none block overflow-visible"
          shapeRendering="geometricPrecision"
          style={{
            position: 'absolute',
            left: -pad,
            top: -pad,
            zIndex: 4,
          }}
        >
          <path
            d={d}
            fill="none"
            stroke={strokeColor}
            strokeWidth={w}
            strokeDasharray={dash}
            strokeLinecap={st.cap || 'butt'}
            strokeLinejoin={st.join || 'miter'}
          />
        </svg>
      );
    });
  };

  const imageFill = visibleFills.find((f) => f.type === 'image' && f.imageSrc);

  const frameLabelColor =
    node.type === 'component' || node.type === 'component-set' || node.type === 'instance'
      ? '#9747ff'
      : isSelected
        ? '#0d99ff'
        : 'var(--fig-text-secondary)';

  const renderBooleanChildShape = (child: CanvasNode, fill: string, key?: string) => {
    const cx = child.x + child.width / 2;
    const cy = child.y + child.height / 2;
    const tParts: string[] = [];
    if (child.rotation) tParts.push(`rotate(${child.rotation} ${cx} ${cy})`);
    if (child.flipH || child.flipV) {
      tParts.push(`translate(${cx} ${cy}) scale(${child.flipH ? -1 : 1} ${child.flipV ? -1 : 1}) translate(${-cx} ${-cy})`);
    }
    const transform = tParts.length ? tParts.join(' ') : undefined;

    if (child.type === 'ellipse') {
      return (
        <ellipse
          key={key}
          cx={cx}
          cy={cy}
          rx={Math.max(0.5, child.width / 2)}
          ry={Math.max(0.5, child.height / 2)}
          transform={transform}
          fill={fill}
        />
      );
    }
    if (child.type === 'polygon') {
      const pts = polygonPointsString(child.width, child.height, child.sides || 3)
        .split(' ')
        .map((pair) => {
          const [px, py] = pair.split(',').map(Number);
          return `${(child.x + px).toFixed(2)},${(child.y + py).toFixed(2)}`;
        })
        .join(' ');
      return <polygon key={key} points={pts} transform={transform} fill={fill} />;
    }
    if (child.type === 'star') {
      const pts = starPointsString(child.width, child.height, child.sides || 5, child.innerRadius || 0.45)
        .split(' ')
        .map((pair) => {
          const [px, py] = pair.split(',').map(Number);
          return `${(child.x + px).toFixed(2)},${(child.y + py).toFixed(2)}`;
        })
        .join(' ');
      return <polygon key={key} points={pts} transform={transform} fill={fill} />;
    }
    if (child.type === 'vector' && child.vectorPoints?.length) {
      return (
        <g key={key} transform={transform}>
          <path
            d={vectorPointsToPath(child.vectorPoints, true)}
            transform={`translate(${child.x}, ${child.y})`}
            fill={fill}
          />
        </g>
      );
    }
    const r = Math.max(0, child.cornerRadius || 0);
    return (
      <rect
        key={key}
        x={child.x}
        y={child.y}
        width={Math.max(0.5, child.width)}
        height={Math.max(0.5, child.height)}
        rx={r}
        ry={r}
        transform={transform}
        fill={fill}
      />
    );
  };

  const renderBooleanSvg = () => {
    const w = Math.max(1, node.width);
    const h = Math.max(1, node.height);
    const op = node.booleanOp || 'union';
    const hasFill = !outlineMode && !!primaryFill;
    const fillVal = outlineMode
      ? 'none'
      : primaryFill
        ? primaryFill.type === 'solid'
          ? hexToRgba(primaryFill.color, primaryFill.opacity)
          : `url(#bool_grad_${node.id})`
        : 'none';
    const strokeHex = outlineMode ? '#999999' : primaryStroke ? hexToRgba(primaryStroke.color, primaryStroke.opacity) : 'none';
    const strokeW = outlineMode ? 1 / Math.max(0.1, zoom) : primaryStroke?.weight ?? 0;
    const strokeAlign = outlineMode ? 'center' : primaryStroke?.align || 'center';
    const dash = outlineMode ? undefined : primaryStroke ? strokeDashArray(primaryStroke) : undefined;
    const base = children[0];
    const rest = children.slice(1);
    const clipId = `bool_vclip_${node.id}`;
    const maskId = `bool_vmask_${node.id}`;
    const pad = Math.max(24, strokeW * 2 + 16);

    if (!base) return null;

    const gradDef =
      primaryFill && (primaryFill.type === 'linear-gradient' || primaryFill.type === 'radial-gradient') && primaryFill.gradientStops?.length ? (
        primaryFill.type === 'linear-gradient' ? (
          <linearGradient
            id={`bool_grad_${node.id}`}
            x1="0%"
            y1="0%"
            x2={`${Math.round(50 + Math.cos((((primaryFill.gradientAngle ?? 135) - 90) * Math.PI) / 180) * 50)}%`}
            y2={`${Math.round(50 + Math.sin((((primaryFill.gradientAngle ?? 135) - 90) * Math.PI) / 180) * 50)}%`}
          >
            {primaryFill.gradientStops.map((s, i) => (
              <stop key={i} offset={`${Math.round(s.offset * 100)}%`} stopColor={s.color} stopOpacity={s.opacity * primaryFill.opacity} />
            ))}
          </linearGradient>
        ) : (
          <radialGradient id={`bool_grad_${node.id}`}>
            {primaryFill.gradientStops.map((s, i) => (
              <stop key={i} offset={`${Math.round(s.offset * 100)}%`} stopColor={s.color} stopOpacity={s.opacity * primaryFill.opacity} />
            ))}
          </radialGradient>
        )
      ) : null;

    // 100% pure mathematical cubic Bezier vector rendering — zero raster filters, crisp at ANY zoom!
    if (boolVectorPath) {
      return (
        <svg
          width={w}
          height={h}
          viewBox={`0 0 ${w} ${h}`}
          shapeRendering="geometricPrecision"
          className="overflow-visible block"
          style={{ pointerEvents: 'none' }}
        >
          <defs>
            {gradDef}
            {strokeW > 0 && strokeAlign === 'inside' && (
              <clipPath id={clipId}>
                <path d={boolVectorPath} clipRule="evenodd" />
              </clipPath>
            )}
            {strokeW > 0 && strokeAlign === 'outside' && (
              <mask id={maskId} maskUnits="userSpaceOnUse" x={-pad} y={-pad} width={w + pad * 2} height={h + pad * 2}>
                <rect x={-pad} y={-pad} width={w + pad * 2} height={h + pad * 2} fill="white" />
                <path d={boolVectorPath} fill="black" fillRule="evenodd" />
              </mask>
            )}
          </defs>

          {/* Fill layer */}
          {hasFill && (
            <path
              d={boolVectorPath}
              fill={fillVal}
              fillRule="evenodd"
              style={{ pointerEvents: node.locked ? 'none' : 'visiblePainted' }}
            />
          )}

          {/* Pure vector silhouette stroke (Inside / Center / Outside) */}
          {strokeW > 0 && strokeHex !== 'none' && (
            <path
              d={boolVectorPath}
              fill="none"
              stroke={strokeHex}
              strokeWidth={strokeAlign === 'center' ? strokeW : strokeW * 2}
              strokeDasharray={dash}
              strokeLinecap={primaryStroke?.cap || 'butt'}
              strokeLinejoin={primaryStroke?.join || 'round'}
              clipPath={strokeAlign === 'inside' ? `url(#${clipId})` : undefined}
              mask={strokeAlign === 'outside' ? `url(#${maskId})` : undefined}
              style={{ pointerEvents: 'none' }}
            />
          )}
        </svg>
      );
    }

    // Vector fallback (no raster filters) if Paper.js returned empty path
    return (
      <svg
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        shapeRendering="geometricPrecision"
        className="overflow-visible block"
      >
        <defs>
          {op === 'subtract' && rest.length > 0 && (
            <mask id={maskId} maskUnits="userSpaceOnUse" x={-pad} y={-pad} width={w + pad * 2} height={h + pad * 2}>
              <rect x={-pad} y={-pad} width={w + pad * 2} height={h + pad * 2} fill="black" />
              {renderBooleanChildShape(base, 'white', 'mb')}
              {rest.map((c) => renderBooleanChildShape(c, 'black', `mr_${c.id}`))}
            </mask>
          )}
          {op === 'intersect' &&
            rest.length > 0 &&
            children.map((c, i) => (
              <clipPath key={c.id} id={`${clipId}_${i}`}>
                {renderBooleanChildShape(c, 'white', `cp_${c.id}`)}
              </clipPath>
            ))}
        </defs>
        {op === 'subtract' && rest.length > 0 ? (
          <g mask={`url(#${maskId})`}>{renderBooleanChildShape(base, hasFill ? fillVal : 'none', 'fb')}</g>
        ) : op === 'intersect' && rest.length > 0 ? (
          (() => {
            let nested: React.ReactNode = <rect x={0} y={0} width={w} height={h} fill={hasFill ? fillVal : 'none'} />;
            for (let i = children.length - 1; i >= 0; i--) {
              nested = <g clipPath={`url(#${clipId}_${i})`}>{nested}</g>;
            }
            return nested;
          })()
        ) : (
          children.map((c) => renderBooleanChildShape(c, hasFill ? fillVal : 'none', `fu_${c.id}`))
        )}
      </svg>
    );
  };

  const renderShapeSvg = () => {
    const w = Math.max(1, node.width);
    const h = Math.max(1, node.height);
    const fillVal = outlineMode ? 'none' : primaryFill ? (primaryFill.type === 'solid' ? hexToRgba(primaryFill.color, primaryFill.opacity) : `url(#svg_g_${node.id})`) : 'none';
    const strokeVal = outlineMode ? '#999999' : primaryStroke ? hexToRgba(primaryStroke.color, primaryStroke.opacity) : 'none';
    const strokeW = outlineMode ? 1 : primaryStroke?.weight ?? 0;
    const dash = outlineMode ? undefined : primaryStroke ? strokeDashArray(primaryStroke) : undefined;

    const gradDef =
      primaryFill && (primaryFill.type === 'linear-gradient' || primaryFill.type === 'radial-gradient') && primaryFill.gradientStops?.length ? (
        <defs>
          {primaryFill.type === 'linear-gradient' ? (
            <linearGradient
              id={`svg_g_${node.id}`}
              x1="0%"
              y1="0%"
              x2={`${Math.round(50 + Math.cos((((primaryFill.gradientAngle ?? 135) - 90) * Math.PI) / 180) * 50)}%`}
              y2={`${Math.round(50 + Math.sin((((primaryFill.gradientAngle ?? 135) - 90) * Math.PI) / 180) * 50)}%`}
            >
              {primaryFill.gradientStops.map((s, i) => (
                <stop key={i} offset={`${Math.round(s.offset * 100)}%`} stopColor={s.color} stopOpacity={s.opacity * primaryFill.opacity} />
              ))}
            </linearGradient>
          ) : (
            <radialGradient id={`svg_g_${node.id}`}>
              {primaryFill.gradientStops.map((s, i) => (
                <stop key={i} offset={`${Math.round(s.offset * 100)}%`} stopColor={s.color} stopOpacity={s.opacity * primaryFill.opacity} />
              ))}
            </radialGradient>
          )}
        </defs>
      ) : null;

    if (node.type === 'ellipse') {
      const offset = !outlineMode && primaryStroke ? (primaryStroke.align === 'inside' ? -strokeW / 2 : primaryStroke.align === 'outside' ? strokeW / 2 : 0) : 0;
      return (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible block" shapeRendering="geometricPrecision">
          {gradDef}
          <ellipse
            cx={w / 2}
            cy={h / 2}
            rx={Math.max(1, w / 2 + offset)}
            ry={Math.max(1, h / 2 + offset)}
            fill={fillVal}
            stroke={strokeVal}
            strokeWidth={strokeW}
            strokeDasharray={dash}
            strokeLinecap={primaryStroke?.cap || 'butt'}
          />
        </svg>
      );
    }
    if (node.type === 'polygon') {
      return (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible block" shapeRendering="geometricPrecision">
          {gradDef}
          <polygon
            points={polygonPointsString(w, h, node.sides || 3)}
            fill={fillVal}
            stroke={strokeVal}
            strokeWidth={strokeW}
            strokeDasharray={dash}
            strokeLinejoin={primaryStroke?.join || 'round'}
            strokeLinecap={primaryStroke?.cap || 'butt'}
            style={{ paintOrder: primaryStroke?.align === 'outside' ? 'stroke fill' : 'fill stroke' }}
          />
        </svg>
      );
    }
    if (node.type === 'star') {
      return (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible block" shapeRendering="geometricPrecision">
          {gradDef}
          <polygon
            points={starPointsString(w, h, node.sides || 5, node.innerRadius || 0.45)}
            fill={fillVal}
            stroke={strokeVal}
            strokeWidth={strokeW}
            strokeDasharray={dash}
            strokeLinejoin={primaryStroke?.join || 'round'}
            strokeLinecap={primaryStroke?.cap || 'butt'}
            style={{ paintOrder: primaryStroke?.align === 'outside' ? 'stroke fill' : 'fill stroke' }}
          />
        </svg>
      );
    }
    if (node.type === 'line' || node.type === 'arrow') {
      const sw = Math.max(1, strokeW);
      const midY = Math.max(12, h) / 2;
      const lineColor = strokeVal === 'none' ? '#ffffff' : strokeVal;
      const startCap: LineCapMarker =
        primaryStroke?.startCap ??
        (primaryStroke?.cap === 'round' ? 'round' : primaryStroke?.cap === 'square' ? 'square' : 'none');
      const endCap: LineCapMarker =
        primaryStroke?.endCap ??
        (node.type === 'arrow'
          ? 'line-arrow'
          : primaryStroke?.cap === 'round'
            ? 'round'
            : primaryStroke?.cap === 'square'
              ? 'square'
              : 'none');
      const startMarkerId = `cap_s_${node.id}`;
      const endMarkerId = `cap_e_${node.id}`;
      const startMarker = renderModernSvgMarker(startMarkerId, startCap, lineColor, true);
      const endMarker = renderModernSvgMarker(endMarkerId, endCap, lineColor, false);
      const x1 = startMarker ? getLineCapInset(startCap, sw) : 0;
      const x2 = Math.max(x1 + 0.5, w - (endMarker ? getLineCapInset(endCap, sw) : 0));
      const strokeLineCap: 'butt' | 'round' | 'square' =
        startCap === 'round' || endCap === 'round'
          ? 'round'
          : startCap === 'square' || endCap === 'square'
            ? 'square'
            : primaryStroke?.cap || (node.type === 'arrow' ? 'round' : 'butt');
      return (
        <svg width={w} height={Math.max(12, h)} viewBox={`0 0 ${w} ${Math.max(12, h)}`} className="overflow-visible block" shapeRendering="geometricPrecision">
          {(startMarker || endMarker) && (
            <defs>
              {startMarker}
              {endMarker}
            </defs>
          )}
          {/* Generous invisible hit stroke for easy line selection */}
          <line x1={0} y1={midY} x2={w} y2={midY} stroke="transparent" strokeWidth={Math.max(12, sw + 10)} style={{ pointerEvents: 'stroke' }} />
          <line
            x1={x1}
            y1={midY}
            x2={x2}
            y2={midY}
            stroke={lineColor}
            strokeWidth={sw}
            strokeDasharray={dash}
            strokeLinecap={strokeLineCap}
            markerStart={startMarker ? `url(#${startMarkerId})` : undefined}
            markerEnd={endMarker ? `url(#${endMarkerId})` : undefined}
          />
        </svg>
      );
    }
    if (node.type === 'vector') {
      const d = vectorPointsToPath(node.vectorPoints || [], node.closedPath);
      const vecColor = strokeVal === 'none' ? '#0d99ff' : strokeVal;
      const isOpen = !node.closedPath;
      const startCap: LineCapMarker = isOpen ? primaryStroke?.startCap ?? 'none' : 'none';
      const endCap: LineCapMarker = isOpen ? primaryStroke?.endCap ?? 'none' : 'none';
      const startMarkerId = `vcap_s_${node.id}`;
      const endMarkerId = `vcap_e_${node.id}`;
      const startMarker = isOpen ? renderModernSvgMarker(startMarkerId, startCap, vecColor, true) : null;
      const endMarker = isOpen ? renderModernSvgMarker(endMarkerId, endCap, vecColor, false) : null;
      return (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible block" shapeRendering="geometricPrecision">
          {(gradDef || startMarker || endMarker) && (
            <defs>
              {gradDef}
              {startMarker}
              {endMarker}
            </defs>
          )}
          <path
            d={d}
            fill={node.closedPath ? fillVal : 'none'}
            stroke={vecColor}
            strokeWidth={strokeW || 2}
            strokeDasharray={dash}
            strokeLinecap={primaryStroke?.cap || 'round'}
            strokeLinejoin={primaryStroke?.join || 'round'}
            markerStart={startMarker ? `url(#${startMarkerId})` : undefined}
            markerEnd={endMarker ? `url(#${endMarkerId})` : undefined}
          />
        </svg>
      );
    }
    return null;
  };

  const renderLayoutGrids = () => {
    if (!node.layoutGrids?.length) return null;
    return node.layoutGrids
      .filter((g) => g.visible)
      .map((g) => {
        const bg = hexToRgba(g.color, g.opacity);
        if (g.type === 'grid') {
          return (
            <div
              key={g.id}
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundImage: `linear-gradient(to right, ${bg} 1px, transparent 1px), linear-gradient(to bottom, ${bg} 1px, transparent 1px)`,
                backgroundSize: `${Math.max(4, g.size)}px ${Math.max(4, g.size)}px`,
              }}
            />
          );
        }
        if (g.type === 'columns') {
          return (
            <div
              key={g.id}
              className="pointer-events-none absolute inset-0 flex"
              style={{ paddingLeft: g.margin, paddingRight: g.margin, gap: g.gutter }}
            >
              {Array.from({ length: Math.max(1, g.count) }).map((_, i) => (
                <div key={i} className="h-full flex-1" style={{ backgroundColor: bg }} />
              ))}
            </div>
          );
        }
        return (
          <div
            key={g.id}
            className="pointer-events-none absolute inset-0 flex flex-col"
            style={{ paddingTop: g.margin, paddingBottom: g.margin, gap: g.gutter }}
          >
            {Array.from({ length: Math.max(1, g.count) }).map((_, i) => (
              <div key={i} className="w-full flex-1" style={{ backgroundColor: bg }} />
            ))}
          </div>
        );
      });
  };

  const textStr = node.text || '';
  const isRtl = node.textDirection === 'rtl' || (node.textDirection !== 'ltr' && detectRtl(textStr));
  const textColor = outlineMode ? '#999999' : primaryFill ? hexToRgba(primaryFill.color, primaryFill.opacity) : '#ffffff';

  // Invisible interactive hit-target wrapper for live children inside a Boolean node
  if (hitOnly) {
    const childOutline =
      isSelected || outlineMode
        ? `${Math.max(0.75, 1 / Math.max(0.1, zoom))}px solid ${isSelected ? '#0d99ff' : 'rgba(150,150,150,0.45)'}`
        : undefined;
    return (
      <div
        data-node-id={node.id}
        onPointerDown={(e) => {
          if (node.locked) return;
          onNodePointerDown(e, node);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onNodeDoubleClick?.(e, node);
        }}
        onPointerEnter={(e) => {
          e.stopPropagation();
          onNodeHover?.(node);
        }}
        onPointerLeave={() => onNodeHover?.(null)}
        style={{
          position: 'absolute',
          left: node.x,
          top: node.y,
          width: node.width,
          height: node.height,
          transform: transformParts.length ? transformParts.join(' ') : undefined,
          transformOrigin: 'center center',
          borderRadius: borderRadiusCss,
          background: 'transparent',
          outline: childOutline,
          pointerEvents: node.locked ? 'none' : 'auto',
          zIndex: isSelected ? 5 : 2,
        }}
      />
    );
  }

  return (
    <div
      data-node-id={node.id}
      style={style}
      onPointerDown={(e) => {
        if (isEditing) return;
        onNodePointerDown(e, node);
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (onNodeDoubleClick) {
          onNodeDoubleClick(e, node);
        } else if (node.type === 'text' && !node.locked) {
          onStartEditText(node.id);
        }
      }}
      onPointerEnter={(e) => {
        e.stopPropagation();
        onNodeHover?.(node);
      }}
      onPointerLeave={() => onNodeHover?.(null)}
    >
      {/* Frame / Component / Section top-left name label + Ready for dev badge */}
      {isRoot && isFrameLike && (
        <div
          className="pointer-events-auto absolute left-0 flex items-center gap-1.5 whitespace-nowrap font-medium cursor-default"
          style={{
            top: -Math.max(20, 20 / zoom),
            fontSize: `${Math.min(28, Math.max(10, 11 / zoom))}px`,
            color: frameLabelColor,
            lineHeight: 1,
          }}
          onPointerDown={(e) => onNodePointerDown(e, node)}
        >
          {(node.type === 'component' || node.type === 'component-set' || node.type === 'instance') && (
            <span className="inline-block text-[0.95em]">{node.type === 'component-set' ? '❖' : '◈'}</span>
          )}
          <span>{node.name}</span>
          {node.readyForDev && (
            <span
              className="rounded font-semibold text-white"
              style={{
                backgroundColor: '#0acf83',
                padding: `${1.5 / zoom}px ${5 / zoom}px`,
                fontSize: `${Math.max(9, 9.5 / zoom)}px`,
              }}
            >
              Ready for dev
            </span>
          )}
        </div>
      )}

      {/* Clipped inner wrapper for frame content/children so center & outside strokes never get clipped */}
      {isFrameLike && node.clipContent ? (
        <div
          className="absolute inset-0"
          style={{
            overflow: 'hidden',
            borderRadius: borderRadiusCss,
          }}
        >
          {imageFill && !outlineMode && (
            <img
              src={imageFill.imageSrc}
              alt={node.name}
              referrerPolicy="no-referrer"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full"
              style={{
                objectFit: imageFill.imageScaleMode || 'cover',
                opacity: imageFill.opacity,
              }}
            />
          )}
          {children.map((child) => (
            <CanvasNodeView
              key={child.id}
              node={child}
              allNodes={allNodes}
              zoom={zoom}
              selectedIds={selectedIds}
              outlineMode={outlineMode}
              editingTextId={editingTextId}
              onStartEditText={onStartEditText}
              onCommitText={onCommitText}
              onNodePointerDown={onNodePointerDown}
              onNodeDoubleClick={onNodeDoubleClick}
              onNodeHover={onNodeHover}
            />
          ))}
          {!outlineMode && renderLayoutGrids()}
        </div>
      ) : (
        <>
          {/* Image fill layer */}
          {imageFill && !outlineMode && (
            <img
              src={imageFill.imageSrc}
              alt={node.name}
              referrerPolicy="no-referrer"
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full"
              style={{
                objectFit: imageFill.imageScaleMode || 'cover',
                opacity: imageFill.opacity,
                borderRadius: borderRadiusCss,
              }}
            />
          )}

          {/* SVG shapes */}
          {node.type === 'boolean' && renderBooleanSvg()}
          {(node.type === 'ellipse' ||
            node.type === 'polygon' ||
            node.type === 'star' ||
            node.type === 'line' ||
            node.type === 'arrow' ||
            node.type === 'vector') &&
            renderShapeSvg()}

          {/* Text node */}
          {node.type === 'text' && (
            isEditing ? (
              <textarea
                ref={textareaRef}
                defaultValue={textStr}
                dir={isRtl ? 'rtl' : 'ltr'}
                onBlur={(e) => onCommitText(node.id, e.target.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Escape') {
                    onCommitText(node.id, e.currentTarget.value);
                  }
                }}
                className="m-0 h-full w-full resize-none bg-transparent p-0 outline-none ring-1 ring-[#0d99ff]"
                style={{
                  fontFamily: `"${node.fontFamily || 'DM Sans'}", "Vazirmatn", sans-serif`,
                  fontSize: node.fontSize || 16,
                  fontWeight: node.fontWeight || 400,
                  fontStyle: node.fontStyle || 'normal',
                  lineHeight: node.lineHeight || 1.35,
                  letterSpacing: node.letterSpacing ? `${node.letterSpacing}px` : undefined,
                  textAlign: node.textAlign || (isRtl ? 'right' : 'left'),
                  color: textColor,
                  textDecoration: node.textDecoration || 'none',
                  textTransform: node.textTransform || 'none',
                }}
              />
            ) : (
              <div
                dir={isRtl ? 'rtl' : 'ltr'}
                className="h-full w-full whitespace-pre-wrap break-words"
                style={{
                  fontFamily: `"${node.fontFamily || 'DM Sans'}", "Vazirmatn", sans-serif`,
                  fontSize: node.fontSize || 16,
                  fontWeight: node.fontWeight || 400,
                  fontStyle: node.fontStyle || 'normal',
                  lineHeight: node.lineHeight || 1.35,
                  letterSpacing: node.letterSpacing ? `${node.letterSpacing}px` : undefined,
                  textAlign: node.textAlign || (isRtl ? 'right' : 'left'),
                  color: textColor,
                  textDecoration: node.textDecoration || 'none',
                  textTransform: node.textTransform || 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent:
                    node.verticalAlign === 'middle'
                      ? 'center'
                      : node.verticalAlign === 'bottom'
                        ? 'flex-end'
                        : 'flex-start',
                }}
              >
                {textStr || 'Type something'}
              </div>
            )
          )}

          {/* Interactive hit targets for live boolean child layers (enables Ctrl+click, double-click drill-in, drag & resize!) */}
          {node.type === 'boolean' &&
            children.map((child) => (
              <CanvasNodeView
                key={`bhit_${child.id}`}
                node={child}
                allNodes={allNodes}
                zoom={zoom}
                selectedIds={selectedIds}
                outlineMode={outlineMode}
                editingTextId={editingTextId}
                onStartEditText={onStartEditText}
                onCommitText={onCommitText}
                onNodePointerDown={onNodePointerDown}
                onNodeDoubleClick={onNodeDoubleClick}
                onNodeHover={onNodeHover}
                hitOnly
              />
            ))}

          {/* Recursive children (supports masking when a child has isMask=true; boolean children are rendered as combined SVG) */}
          {node.type !== 'boolean' && (() => {
            const maskNode = children.find((c) => c.isMask && c.visible);
            if (!maskNode) {
              return children.map((child) => (
                <CanvasNodeView
                  key={child.id}
                  node={child}
                  allNodes={allNodes}
                  zoom={zoom}
                  selectedIds={selectedIds}
                  outlineMode={outlineMode}
                  editingTextId={editingTextId}
                  onStartEditText={onStartEditText}
                  onCommitText={onCommitText}
                  onNodePointerDown={onNodePointerDown}
                  onNodeDoubleClick={onNodeDoubleClick}
                  onNodeHover={onNodeHover}
                />
              ));
            }
            const maskRadius =
              maskNode.type === 'ellipse'
                ? '9999px'
                : maskNode.cornerRadius > 0
                  ? `${maskNode.cornerRadius}px`
                  : undefined;
            return (
              <>
                <CanvasNodeView
                  key={maskNode.id}
                  node={{ ...maskNode, opacity: outlineMode ? 1 : 0.001 }}
                  allNodes={allNodes}
                  zoom={zoom}
                  selectedIds={selectedIds}
                  outlineMode={outlineMode}
                  editingTextId={editingTextId}
                  onStartEditText={onStartEditText}
                  onCommitText={onCommitText}
                  onNodePointerDown={onNodePointerDown}
                  onNodeDoubleClick={onNodeDoubleClick}
                  onNodeHover={onNodeHover}
                />
                <div
                  className="pointer-events-none"
                  style={{
                    position: 'absolute',
                    left: maskNode.x,
                    top: maskNode.y,
                    width: maskNode.width,
                    height: maskNode.height,
                    overflow: 'hidden',
                    borderRadius: maskRadius,
                  }}
                >
                  <div style={{ position: 'absolute', left: -maskNode.x, top: -maskNode.y, width: node.width, height: node.height }}>
                    {children
                      .filter((c) => c.id !== maskNode.id)
                      .map((child) => (
                        <CanvasNodeView
                          key={child.id}
                          node={child}
                          allNodes={allNodes}
                          zoom={zoom}
                          selectedIds={selectedIds}
                          outlineMode={outlineMode}
                          editingTextId={editingTextId}
                          onStartEditText={onStartEditText}
                          onCommitText={onCommitText}
                          onNodePointerDown={onNodePointerDown}
                          onNodeDoubleClick={onNodeDoubleClick}
                          onNodeHover={onNodeHover}
                        />
                      ))}
                  </div>
                </div>
              </>
            );
          })()}

          {/* Layout grids overlay */}
          {isFrameLike && !outlineMode && renderLayoutGrids()}
        </>
      )}

      {/* Box node stroke overlays (exact concentric SVG arcs + individual sides) */}
      {renderBoxStrokes()}
    </div>
  );
};
