import { CanvasNode, Fill, Stroke, VectorPoint } from '../types/figma';

export interface RectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SnapLine {
  axis: 'x' | 'y';
  position: number;
  start: number;
  end: number;
}

export function getAbsolutePosition(node: CanvasNode, nodes: Record<string, CanvasNode>): { x: number; y: number } {
  let x = node.x;
  let y = node.y;
  let curParentId = node.parentId;
  const visited = new Set<string>([node.id]);
  while (curParentId && nodes[curParentId] && !visited.has(curParentId)) {
    visited.add(curParentId);
    const parent = nodes[curParentId];
    x += parent.x;
    y += parent.y;
    curParentId = parent.parentId;
  }
  return { x, y };
}

export function getAbsoluteBounds(node: CanvasNode, nodes: Record<string, CanvasNode>): RectBox {
  const pos = getAbsolutePosition(node, nodes);
  return { x: pos.x, y: pos.y, width: node.width, height: node.height };
}

export function getSelectionBounds(ids: string[], nodes: Record<string, CanvasNode>): RectBox | null {
  const valid = ids.map((id) => nodes[id]).filter(Boolean);
  if (valid.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of valid) {
    const b = getAbsoluteBounds(n, nodes);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

export function isDescendantOf(nodeId: string, ancestorId: string, nodes: Record<string, CanvasNode>): boolean {
  let cur = nodes[nodeId]?.parentId || null;
  const seen = new Set<string>();
  while (cur && !seen.has(cur)) {
    if (cur === ancestorId) return true;
    seen.add(cur);
    cur = nodes[cur]?.parentId || null;
  }
  return false;
}

/** Returns ancestor chain from outermost root down to the node itself: [root, ..., parent, node] */
export function getAncestorChain(nodeId: string, nodes: Record<string, CanvasNode>): CanvasNode[] {
  const chain: CanvasNode[] = [];
  const seen = new Set<string>();
  let cur: CanvasNode | undefined = nodes[nodeId];
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    chain.push(cur);
    cur = cur.parentId ? nodes[cur.parentId] : undefined;
  }
  chain.reverse();
  return chain;
}

/**
 * Tightly wraps a group node around its children in place, shifting child local coords
 * so absolute canvas positions remain identical. Mutates `nodes` map in place and
 * returns all modified CanvasNode objects.
 */
export function refitGroupBounds(groupId: string, nodes: Record<string, CanvasNode>, now = Date.now()): CanvasNode[] {
  const group = nodes[groupId];
  if (!group || (group.type !== 'group' && group.type !== 'boolean')) return [];
  const kids = Object.values(nodes).filter((n) => n.parentId === groupId && n.pageId === group.pageId);
  if (kids.length === 0) return [];

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const k of kids) {
    minX = Math.min(minX, k.x);
    minY = Math.min(minY, k.y);
    maxX = Math.max(maxX, k.x + k.width);
    maxY = Math.max(maxY, k.y + k.height);
  }

  const nextW = Math.max(1, Math.round((maxX - minX) * 10) / 10);
  const nextH = Math.max(1, Math.round((maxY - minY) * 10) / 10);
  const shiftX = Math.round(minX * 10) / 10;
  const shiftY = Math.round(minY * 10) / 10;

  if (
    Math.abs(shiftX) < 0.05 &&
    Math.abs(shiftY) < 0.05 &&
    Math.abs(nextW - group.width) < 0.05 &&
    Math.abs(nextH - group.height) < 0.05
  ) {
    return [];
  }

  const changed: CanvasNode[] = [];
  const nextGroup: CanvasNode = {
    ...group,
    x: Math.round((group.x + shiftX) * 10) / 10,
    y: Math.round((group.y + shiftY) * 10) / 10,
    width: nextW,
    height: nextH,
    updatedAt: now,
  };
  nodes[groupId] = nextGroup;
  changed.push(nextGroup);

  if (Math.abs(shiftX) >= 0.05 || Math.abs(shiftY) >= 0.05) {
    for (const k of kids) {
      const nextKid: CanvasNode = {
        ...k,
        x: Math.round((k.x - shiftX) * 10) / 10,
        y: Math.round((k.y - shiftY) * 10) / 10,
        updatedAt: now,
      };
      nodes[k.id] = nextKid;
      changed.push(nextKid);
    }
  }
  return changed;
}

/** Cascades group refitting upward from any set of starting group IDs. */
export function refitAncestorGroups(groupIds: Iterable<string>, nodes: Record<string, CanvasNode>, now = Date.now()): CanvasNode[] {
  const changedMap = new Map<string, CanvasNode>();
  const queue = Array.from(groupIds);
  const visited = new Set<string>();

  while (queue.length > 0) {
    const gid = queue.shift()!;
    if (!gid || visited.has(gid)) continue;
    visited.add(gid);
    const g = nodes[gid];
    if (!g) continue;
    if (g.type === 'group' || g.type === 'boolean') {
      const updates = refitGroupBounds(gid, nodes, now);
      for (const u of updates) changedMap.set(u.id, u);
    }
    if (g.parentId && (nodes[g.parentId]?.type === 'group' || nodes[g.parentId]?.type === 'boolean')) {
      queue.push(g.parentId);
    }
  }
  return Array.from(changedMap.values());
}

export function getChildrenSorted(parentId: string | null, pageId: string, nodes: Record<string, CanvasNode>): CanvasNode[] {
  return Object.values(nodes)
    .filter((n) => n.pageId === pageId && n.parentId === parentId)
    .sort((a, b) => a.order - b.order);
}

export function polygonPointsString(width: number, height: number, sides = 3): string {
  const cx = width / 2;
  const cy = height / 2;
  const rx = width / 2;
  const ry = height / 2;
  const pts: string[] = [];
  const count = Math.max(3, Math.round(sides));
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
    pts.push(`${(cx + rx * Math.cos(angle)).toFixed(2)},${(cy + ry * Math.sin(angle)).toFixed(2)}`);
  }
  return pts.join(' ');
}

export function starPointsString(width: number, height: number, points = 5, innerRatio = 0.45): string {
  const cx = width / 2;
  const cy = height / 2;
  const rx = width / 2;
  const ry = height / 2;
  const pts: string[] = [];
  const count = Math.max(3, Math.round(points));
  for (let i = 0; i < count * 2; i++) {
    const angle = (Math.PI * i) / count - Math.PI / 2;
    const r = i % 2 === 0 ? 1 : Math.max(0.1, Math.min(0.95, innerRatio));
    pts.push(`${(cx + rx * r * Math.cos(angle)).toFixed(2)},${(cy + ry * r * Math.sin(angle)).toFixed(2)}`);
  }
  return pts.join(' ');
}

export function vectorPointsToPath(points: VectorPoint[], closed = false): string {
  if (!points || points.length === 0) return '';
  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    if (
      prev.handleOutX !== undefined ||
      prev.handleOutY !== undefined ||
      curr.handleInX !== undefined ||
      curr.handleInY !== undefined
    ) {
      const c1x = prev.handleOutX ?? prev.x;
      const c1y = prev.handleOutY ?? prev.y;
      const c2x = curr.handleInX ?? curr.x;
      const c2y = curr.handleInY ?? curr.y;
      d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`;
    } else {
      d += ` L ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`;
    }
  }
  if (closed && points.length > 2) {
    const last = points[points.length - 1];
    const first = points[0];
    if (
      last.handleOutX !== undefined ||
      last.handleOutY !== undefined ||
      first.handleInX !== undefined ||
      first.handleInY !== undefined
    ) {
      d += ` C ${(last.handleOutX ?? last.x).toFixed(2)} ${(last.handleOutY ?? last.y).toFixed(2)}, ${(first.handleInX ?? first.x).toFixed(2)} ${(first.handleInY ?? first.y).toFixed(2)}, ${first.x.toFixed(2)} ${first.y.toFixed(2)} Z`;
    } else {
      d += ' Z';
    }
  }
  return d;
}

export function hexToRgba(hex: string, alpha = 1): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

export function fillToCss(fill: Fill | undefined): string {
  if (!fill || !fill.visible) return 'transparent';
  if (fill.type === 'solid') return hexToRgba(fill.color, fill.opacity);
  if (fill.type === 'linear-gradient' && fill.gradientStops?.length) {
    const stops = fill.gradientStops
      .map((s) => `${hexToRgba(s.color, s.opacity * fill.opacity)} ${Math.round(s.offset * 100)}%`)
      .join(', ');
    return `linear-gradient(${fill.gradientAngle ?? 135}deg, ${stops})`;
  }
  if (fill.type === 'radial-gradient' && fill.gradientStops?.length) {
    const stops = fill.gradientStops
      .map((s) => `${hexToRgba(s.color, s.opacity * fill.opacity)} ${Math.round(s.offset * 100)}%`)
      .join(', ');
    return `radial-gradient(circle, ${stops})`;
  }
  return 'transparent';
}

export function strokeDashArray(stroke: Stroke): string | undefined {
  if (stroke.dashPattern && stroke.dashPattern.trim()) return stroke.dashPattern.trim();
  if (stroke.style === 'dashed') return `${stroke.weight * 4} ${stroke.weight * 3}`;
  if (stroke.style === 'dotted') return `${stroke.weight} ${stroke.weight * 2.2}`;
  return undefined;
}

export function applyAutoLayout(parent: CanvasNode, allNodes: Record<string, CanvasNode>): CanvasNode[] {
  if (!parent.autoLayout?.enabled) return [];
  const al = parent.autoLayout;
  const children = getChildrenSorted(parent.id, parent.pageId, allNodes).filter((c) => c.visible);
  if (children.length === 0) return [];

  const isRow = al.direction === 'horizontal';
  const innerW = Math.max(0, parent.width - al.paddingLeft - al.paddingRight);
  const innerH = Math.max(0, parent.height - al.paddingTop - al.paddingBottom);
  const totalMainSize =
    children.reduce((sum, c) => sum + (isRow ? c.width : c.height), 0) +
    Math.max(0, children.length - 1) * al.gap;

  let cursor = isRow ? al.paddingLeft : al.paddingTop;
  let dynamicGap = al.gap;
  if (al.justifyContent === 'center') {
    cursor += ((isRow ? innerW : innerH) - totalMainSize) / 2;
  } else if (al.justifyContent === 'end') {
    cursor += (isRow ? innerW : innerH) - totalMainSize;
  } else if (al.justifyContent === 'space-between' && children.length > 1) {
    const itemsOnly = children.reduce((sum, c) => sum + (isRow ? c.width : c.height), 0);
    dynamicGap = Math.max(0, ((isRow ? innerW : innerH) - itemsOnly) / (children.length - 1));
  }

  const updates: CanvasNode[] = [];
  for (const child of children) {
    let nx = child.x;
    let ny = child.y;
    if (isRow) {
      nx = cursor;
      if (al.alignItems === 'start') ny = al.paddingTop;
      else if (al.alignItems === 'center') ny = al.paddingTop + (innerH - child.height) / 2;
      else ny = al.paddingTop + innerH - child.height;
      cursor += child.width + dynamicGap;
    } else {
      ny = cursor;
      if (al.alignItems === 'start') nx = al.paddingLeft;
      else if (al.alignItems === 'center') nx = al.paddingLeft + (innerW - child.width) / 2;
      else nx = al.paddingLeft + innerW - child.width;
      cursor += child.height + dynamicGap;
    }
    if (Math.abs(nx - child.x) > 0.01 || Math.abs(ny - child.y) > 0.01) {
      updates.push({ ...child, x: Math.round(nx * 10) / 10, y: Math.round(ny * 10) / 10, updatedAt: Date.now() });
    }
  }
  return updates;
}

export function computeSnap(
  movingBox: RectBox,
  otherBoxes: RectBox[],
  threshold = 6
): { dx: number; dy: number; lines: SnapLine[] } {
  let bestDx = 0;
  let bestDy = 0;
  let minDistX = threshold + 1;
  let minDistY = threshold + 1;
  const lines: SnapLine[] = [];

  const mXs = [movingBox.x, movingBox.x + movingBox.width / 2, movingBox.x + movingBox.width];
  const mYs = [movingBox.y, movingBox.y + movingBox.height / 2, movingBox.y + movingBox.height];

  let snapXTarget: { pos: number; ref: RectBox } | null = null;
  let snapYTarget: { pos: number; ref: RectBox } | null = null;

  for (const ref of otherBoxes) {
    const rXs = [ref.x, ref.x + ref.width / 2, ref.x + ref.width];
    const rYs = [ref.y, ref.y + ref.height / 2, ref.y + ref.height];
    for (const mx of mXs) {
      for (const rx of rXs) {
        const d = Math.abs(rx - mx);
        if (d < minDistX) {
          minDistX = d;
          bestDx = rx - mx;
          snapXTarget = { pos: rx, ref };
        }
      }
    }
    for (const my of mYs) {
      for (const ry of rYs) {
        const d = Math.abs(ry - my);
        if (d < minDistY) {
          minDistY = d;
          bestDy = ry - my;
          snapYTarget = { pos: ry, ref };
        }
      }
    }
  }

  if (snapXTarget) {
    lines.push({
      axis: 'x',
      position: snapXTarget.pos,
      start: Math.min(movingBox.y, snapXTarget.ref.y) - 16,
      end: Math.max(movingBox.y + movingBox.height, snapXTarget.ref.y + snapXTarget.ref.height) + 16,
    });
  }
  if (snapYTarget) {
    lines.push({
      axis: 'y',
      position: snapYTarget.pos,
      start: Math.min(movingBox.x, snapYTarget.ref.x) - 16,
      end: Math.max(movingBox.x + movingBox.width, snapYTarget.ref.x + snapYTarget.ref.width) + 16,
    });
  }

  return { dx: minDistX <= threshold ? bestDx : 0, dy: minDistY <= threshold ? bestDy : 0, lines };
}

export function generateCssCode(node: CanvasNode): string {
  const lines: string[] = [];
  lines.push(`/* ${node.name} */`);
  lines.push(`width: ${Math.round(node.width)}px;`);
  lines.push(`height: ${Math.round(node.height)}px;`);
  if (node.rotation) lines.push(`transform: rotate(${Math.round(node.rotation)}deg);`);
  if (node.opacity < 1) lines.push(`opacity: ${node.opacity.toFixed(2)};`);
  if (node.cornerRadius > 0 || node.independentCorners) {
    if (node.independentCorners && node.cornerRadii) {
      lines.push(`border-radius: ${node.cornerRadii.map((r) => `${r}px`).join(' ')};`);
    } else {
      lines.push(`border-radius: ${node.cornerRadius}px;`);
    }
  }
  if (node.type === 'ellipse') lines.push(`border-radius: 9999px;`);
  const fill = node.fills.find((f) => f.visible);
  if (fill) {
    if (node.type === 'text') {
      lines.push(`color: ${hexToRgba(fill.color, fill.opacity)};`);
    } else if (fill.type === 'solid') {
      lines.push(`background: ${hexToRgba(fill.color, fill.opacity)};`);
    } else if (fill.type.includes('gradient')) {
      lines.push(`background: ${fillToCss(fill)};`);
    }
  }
  const stroke = node.strokes.find((s) => s.visible);
  if (stroke) {
    lines.push(`border: ${stroke.weight}px ${stroke.style} ${hexToRgba(stroke.color, stroke.opacity)};`);
  }
  const shadow = node.effects.find((e) => e.visible && (e.type === 'drop-shadow' || e.type === 'inner-shadow'));
  if (shadow) {
    const inset = shadow.type === 'inner-shadow' ? 'inset ' : '';
    lines.push(`box-shadow: ${inset}${shadow.x}px ${shadow.y}px ${shadow.blur}px ${shadow.spread}px ${hexToRgba(shadow.color, shadow.opacity)};`);
  }
  const blur = node.effects.find((e) => e.visible && e.type === 'layer-blur');
  if (blur) lines.push(`filter: blur(${blur.blur}px);`);
  const bgBlur = node.effects.find((e) => e.visible && e.type === 'background-blur');
  if (bgBlur) lines.push(`backdrop-filter: blur(${bgBlur.blur}px);`);
  if (node.autoLayout?.enabled) {
    lines.push(`display: flex;`);
    lines.push(`flex-direction: ${node.autoLayout.direction === 'horizontal' ? 'row' : 'column'};`);
    lines.push(`gap: ${node.autoLayout.gap}px;`);
    lines.push(`padding: ${node.autoLayout.paddingTop}px ${node.autoLayout.paddingRight}px ${node.autoLayout.paddingBottom}px ${node.autoLayout.paddingLeft}px;`);
  }
  if (node.type === 'text') {
    lines.push(`font-family: "${node.fontFamily || 'DM Sans'}", sans-serif;`);
    lines.push(`font-size: ${node.fontSize || 16}px;`);
    lines.push(`font-weight: ${node.fontWeight || 400};`);
    if (node.lineHeight) lines.push(`line-height: ${node.lineHeight};`);
    if (node.letterSpacing) lines.push(`letter-spacing: ${node.letterSpacing}px;`);
    if (node.textAlign) lines.push(`text-align: ${node.textAlign};`);
  }
  return lines.join('\n');
}

export function generateTailwindCode(node: CanvasNode): string {
  const cls: string[] = [`w-[${Math.round(node.width)}px]`, `h-[${Math.round(node.height)}px]`];
  if (node.type === 'ellipse') cls.push('rounded-full');
  else if (node.cornerRadius > 0) cls.push(`rounded-[${node.cornerRadius}px]`);
  if (node.opacity < 1) cls.push(`opacity-${Math.round(node.opacity * 100)}`);
  const fill = node.fills.find((f) => f.visible && f.type === 'solid');
  if (fill) cls.push(node.type === 'text' ? `text-[${fill.color}]` : `bg-[${fill.color}]`);
  const stroke = node.strokes.find((s) => s.visible);
  if (stroke) cls.push(`border-[${stroke.weight}px] border-[${stroke.color}]`);
  if (node.autoLayout?.enabled) {
    cls.push('flex', node.autoLayout.direction === 'horizontal' ? 'flex-row' : 'flex-col', `gap-[${node.autoLayout.gap}px]`);
  }
  if (node.type === 'text') {
    cls.push(`text-[${node.fontSize || 16}px] font-[${node.fontWeight || 400}]`);
  }
  return `className="${cls.join(' ')}"`;
}

export function detectRtl(text: string): boolean {
  return /[\u0591-\u07FF\uFB1D-\uFDFD\uFE70-\uFEFC]/.test(text);
}

export function buildCornerRadiusPath(
  w: number,
  h: number,
  radii: [number, number, number, number],
  x = 0,
  y = 0
): string {
  const maxR = Math.max(0, Math.min(w, h) / 2);
  let tl = Math.min(maxR, Math.max(0, radii[0]));
  let tr = Math.min(maxR, Math.max(0, radii[1]));
  let br = Math.min(maxR, Math.max(0, radii[2]));
  let bl = Math.min(maxR, Math.max(0, radii[3]));

  // Proportionally scale adjacent corners if their sum exceeds edge length (CSS/Figma corner clamping rule)
  const scaleTop = tl + tr > 0 ? Math.min(1, w / (tl + tr)) : 1;
  const scaleRight = tr + br > 0 ? Math.min(1, h / (tr + br)) : 1;
  const scaleBottom = br + bl > 0 ? Math.min(1, w / (br + bl)) : 1;
  const scaleLeft = bl + tl > 0 ? Math.min(1, h / (bl + tl)) : 1;
  const f = Math.min(scaleTop, scaleRight, scaleBottom, scaleLeft);
  tl *= f;
  tr *= f;
  br *= f;
  bl *= f;

  const r = (n: number) => n.toFixed(2);
  const segs: string[] = [`M ${r(x + tl)} ${r(y)}`];
  segs.push(`L ${r(x + w - tr)} ${r(y)}`);
  if (tr > 0.01) segs.push(`A ${r(tr)} ${r(tr)} 0 0 1 ${r(x + w)} ${r(y + tr)}`);
  segs.push(`L ${r(x + w)} ${r(y + h - br)}`);
  if (br > 0.01) segs.push(`A ${r(br)} ${r(br)} 0 0 1 ${r(x + w - br)} ${r(y + h)}`);
  segs.push(`L ${r(x + bl)} ${r(y + h)}`);
  if (bl > 0.01) segs.push(`A ${r(bl)} ${r(bl)} 0 0 1 ${r(x)} ${r(y + h - bl)}`);
  segs.push(`L ${r(x)} ${r(y + tl)}`);
  if (tl > 0.01) segs.push(`A ${r(tl)} ${r(tl)} 0 0 1 ${r(x + tl)} ${r(y)}`);
  segs.push('Z');
  return segs.join(' ');
}

export type BoxAnchor = 'top' | 'right' | 'bottom' | 'left';

export function getBoxAnchorPoint(box: RectBox, anchor: BoxAnchor): { x: number; y: number } {
  switch (anchor) {
    case 'top': return { x: box.x + box.width / 2, y: box.y };
    case 'right': return { x: box.x + box.width, y: box.y + box.height / 2 };
    case 'bottom': return { x: box.x + box.width / 2, y: box.y + box.height };
    case 'left': return { x: box.x, y: box.y + box.height / 2 };
  }
}

export function getClosestAnchor(box: RectBox, px: number, py: number): BoxAnchor {
  const anchors: BoxAnchor[] = ['top', 'right', 'bottom', 'left'];
  let best: BoxAnchor = 'right';
  let bestDist = Infinity;
  for (const a of anchors) {
    const pt = getBoxAnchorPoint(box, a);
    const d = Math.hypot(px - pt.x, py - pt.y);
    if (d < bestDist) {
      bestDist = d;
      best = a;
    }
  }
  return best;
}

export function pickAutoAnchors(from: RectBox, to: RectBox): { fromAnchor: BoxAnchor; toAnchor: BoxAnchor } {
  const fcx = from.x + from.width / 2;
  const fcy = from.y + from.height / 2;
  const tcx = to.x + to.width / 2;
  const tcy = to.y + to.height / 2;
  const dx = tcx - fcx;
  const dy = tcy - fcy;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? { fromAnchor: 'right', toAnchor: 'left' } : { fromAnchor: 'left', toAnchor: 'right' };
  }
  return dy >= 0 ? { fromAnchor: 'bottom', toAnchor: 'top' } : { fromAnchor: 'top', toAnchor: 'bottom' };
}

export function buildConnectorPath(
  x1: number,
  y1: number,
  a1: BoxAnchor,
  x2: number,
  y2: number,
  a2: BoxAnchor,
  routing: 'elbow' | 'curved' | 'straight' = 'elbow'
): { d: string; midX: number; midY: number } {
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;

  if (routing === 'straight') {
    return {
      d: `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`,
      midX,
      midY,
    };
  }

  if (routing === 'curved') {
    const dist = Math.max(40, Math.min(180, Math.hypot(x2 - x1, y2 - y1) * 0.45));
    const dir = (a: BoxAnchor) =>
      a === 'right' ? [1, 0] : a === 'left' ? [-1, 0] : a === 'bottom' ? [0, 1] : [0, -1];
    const [d1x, d1y] = dir(a1);
    const [d2x, d2y] = dir(a2);
    const c1x = x1 + d1x * dist;
    const c1y = y1 + d1y * dist;
    const c2x = x2 + d2x * dist;
    const c2y = y2 + d2y * dist;
    return {
      d: `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`,
      midX: 0.125 * x1 + 0.375 * c1x + 0.375 * c2x + 0.125 * x2,
      midY: 0.125 * y1 + 0.375 * c1y + 0.375 * c2y + 0.125 * y2,
    };
  }

  // Orthogonal elbow with subtle rounded corners
  const pts: [number, number][] = [[x1, y1]];
  const horizStart = a1 === 'left' || a1 === 'right';
  const horizEnd = a2 === 'left' || a2 === 'right';
  const stub = 24;
  const s1x = a1 === 'right' ? x1 + stub : a1 === 'left' ? x1 - stub : x1;
  const s1y = a1 === 'bottom' ? y1 + stub : a1 === 'top' ? y1 - stub : y1;
  const e2x = a2 === 'right' ? x2 + stub : a2 === 'left' ? x2 - stub : x2;
  const e2y = a2 === 'bottom' ? y2 + stub : a2 === 'top' ? y2 - stub : y2;

  if (horizStart && horizEnd) {
    const mx = (s1x + e2x) / 2;
    if ((a1 === 'right' && x2 >= x1) || (a1 === 'left' && x2 <= x1)) {
      pts.push([(x1 + x2) / 2, y1], [(x1 + x2) / 2, y2], [x2, y2]);
    } else {
      pts.push([s1x, y1], [s1x, midY], [e2x, midY], [e2x, y2], [x2, y2]);
      void mx;
    }
  } else if (!horizStart && !horizEnd) {
    if ((a1 === 'bottom' && y2 >= y1) || (a1 === 'top' && y2 <= y1)) {
      pts.push([x1, (y1 + y2) / 2], [x2, (y1 + y2) / 2], [x2, y2]);
    } else {
      pts.push([x1, s1y], [midX, s1y], [midX, e2y], [x2, e2y], [x2, y2]);
    }
  } else if (horizStart) {
    pts.push([x2, y1], [x2, y2]);
  } else {
    pts.push([x1, y2], [x2, y2]);
  }

  // Round corners subtly via quadratic curve
  const radius = 10;
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1];
    const [cx, cy] = pts[i];
    const [nx, ny] = pts[i + 1];
    const l1 = Math.hypot(cx - px, cy - py);
    const l2 = Math.hypot(nx - cx, ny - cy);
    const r = Math.min(radius, l1 / 2, l2 / 2);
    if (r < 0.5) {
      d += ` L ${cx.toFixed(1)} ${cy.toFixed(1)}`;
    } else {
      const p1x = cx - ((cx - px) / l1) * r;
      const p1y = cy - ((cy - py) / l1) * r;
      const p2x = cx + ((nx - cx) / l2) * r;
      const p2y = cy + ((ny - cy) / l2) * r;
      d += ` L ${p1x.toFixed(1)} ${p1y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${p2x.toFixed(1)} ${p2y.toFixed(1)}`;
    }
  }
  const last = pts[pts.length - 1];
  d += ` L ${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
  return { d, midX, midY };
}
