import paper from 'paper';
import { BooleanOp, CanvasNode } from '../types/figma';
import { polygonPointsString, starPointsString, vectorPointsToPath } from './geometry';

let scopeInstance: paper.PaperScope | null = null;

function getScope(): paper.PaperScope {
  if (!scopeInstance) {
    scopeInstance = new paper.PaperScope();
    // Headless virtual canvas — never attached to DOM, zero rasterization!
    scopeInstance.setup(new scopeInstance.Size(1, 1));
  }
  return scopeInstance;
}

function buildPaperItemFromChild(scope: paper.PaperScope, child: CanvasNode): paper.PathItem | null {
  const w = Math.max(0.5, child.width);
  const h = Math.max(0.5, child.height);
  const cx = child.x + w / 2;
  const cy = child.y + h / 2;
  let item: paper.PathItem | null = null;

  if (child.type === 'ellipse') {
    item = new scope.Path.Ellipse({
      point: [child.x, child.y],
      size: [w, h],
    });
  } else if (child.type === 'polygon') {
    const pts = polygonPointsString(w, h, child.sides || 3)
      .split(' ')
      .map((pair) => {
        const [px, py] = pair.split(',').map(Number);
        return new scope.Point(child.x + px, child.y + py);
      });
    const path = new scope.Path(pts);
    path.closed = true;
    item = path;
  } else if (child.type === 'star') {
    const pts = starPointsString(w, h, child.sides || 5, child.innerRadius || 0.45)
      .split(' ')
      .map((pair) => {
        const [px, py] = pair.split(',').map(Number);
        return new scope.Point(child.x + px, child.y + py);
      });
    const path = new scope.Path(pts);
    path.closed = true;
    item = path;
  } else if (child.type === 'vector' && child.vectorPoints?.length) {
    const d = vectorPointsToPath(child.vectorPoints, true);
    if (d) {
      const p = new scope.CompoundPath(d);
      p.translate(new scope.Point(child.x, child.y));
      item = p;
    }
  } else {
    const r = Math.min(Math.max(0, child.cornerRadius || 0), w / 2, h / 2);
    item = new scope.Path.Rectangle({
      rectangle: new scope.Rectangle(child.x, child.y, w, h),
      radius: r,
    });
  }

  if (!item) return null;

  if (child.flipH || child.flipV) {
    item.scale(child.flipH ? -1 : 1, child.flipV ? -1 : 1, new scope.Point(cx, cy));
  }
  if (child.rotation) {
    item.rotate(child.rotation, new scope.Point(cx, cy));
  }
  return item;
}

/**
 * Pure vector corner rounding for sharp vertices of any closed Paper.js Path.
 * Keeps smooth curve segments (circles/ellipses) completely untouched and converts
 * straight-corner intersections into crisp quadratic/cubic Bézier arcs.
 */
function roundSharpCornersOnPath(scope: paper.PaperScope, path: paper.Path, radius: number): paper.Path {
  const segs = path.segments;
  if (!path.closed || segs.length < 3 || radius <= 0.1) return path.clone() as paper.Path;

  const isSharpCorner = (seg: paper.Segment): boolean => {
    const hasIn = seg.handleIn.length > 0.25;
    const hasOut = seg.handleOut.length > 0.25;
    if (!hasIn && !hasOut) return true;
    const prev = seg.previous;
    const next = seg.next;
    const v1 = hasIn ? seg.handleIn : prev.point.subtract(seg.point);
    const v2 = hasOut ? seg.handleOut : next.point.subtract(seg.point);
    if (v1.length < 0.01 || v2.length < 0.01) return false;
    const angle = Math.abs(v1.normalize().dot(v2.normalize()));
    // If angle is not nearly collinear (parallel opposite directions => dot ~ -1)
    return angle < 0.94;
  };

  // Check if any corner actually needs rounding
  if (!segs.some(isSharpCorner)) return path.clone() as paper.Path;

  const out = new scope.Path();
  out.closed = true;
  // Constant for circular arc approximation using cubic Bézier handles
  const KAPPA = 0.5522847498;

  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    const prev = seg.previous;
    const next = seg.next;

    if (!isSharpCorner(seg) || seg.handleIn.length > 0.25 || seg.handleOut.length > 0.25) {
      // Keep curved segments intact (don't distort circles/arcs!)
      out.add(new scope.Segment(seg.point.clone(), seg.handleIn.clone(), seg.handleOut.clone()));
      continue;
    }

    const vIn = prev.point.subtract(seg.point);
    const vOut = next.point.subtract(seg.point);
    const lenIn = vIn.length;
    const lenOut = vOut.length;
    if (lenIn < 0.5 || lenOut < 0.5) {
      out.add(seg.point.clone());
      continue;
    }

    // Clamp radius to avoid overlapping adjacent corners
    const maxR = Math.min(lenIn, lenOut) * (isSharpCorner(prev) && isSharpCorner(next) ? 0.49 : 0.45);
    const r = Math.min(radius, maxR);
    if (r < 0.2) {
      out.add(seg.point.clone());
      continue;
    }

    const pStart = seg.point.add(vIn.normalize(r));
    const pEnd = seg.point.add(vOut.normalize(r));

    const cosTheta = Math.max(-0.999, Math.min(0.999, vIn.normalize().dot(vOut.normalize())));
    const halfAngle = Math.acos(cosTheta) / 2;
    // Scale handle strength accurately for arbitrary corner angles (90deg -> KAPPA)
    const tanHalf = Math.tan(Math.max(0.05, Math.min(Math.PI / 2 - 0.05, halfAngle)));
    const handleLen = r * (4 / 3) * Math.tan((Math.PI - halfAngle * 2) / 4) / Math.max(0.15, tanHalf);
    const clampedHandle = Math.min(r * 0.92, Math.max(r * 0.2, isFinite(handleLen) ? handleLen : r * KAPPA));

    const hOut = seg.point.subtract(pStart).normalize(clampedHandle);
    const hIn = seg.point.subtract(pEnd).normalize(clampedHandle);

    out.add(new scope.Segment(pStart, new scope.Point(0, 0), hOut));
    out.add(new scope.Segment(pEnd, hIn, new scope.Point(0, 0)));
  }

  return out;
}

function roundPaperItemCorners(scope: paper.PaperScope, item: paper.PathItem, radius: number): paper.PathItem {
  if (radius <= 0.1) return item;
  if (item instanceof scope.CompoundPath) {
    const roundedChildren: paper.Path[] = [];
    for (const child of item.children) {
      if (child instanceof scope.Path) {
        roundedChildren.push(roundSharpCornersOnPath(scope, child, radius));
      }
    }
    const compound = new scope.CompoundPath({ children: roundedChildren });
    item.remove();
    return compound;
  }
  if (item instanceof scope.Path) {
    const rounded = roundSharpCornersOnPath(scope, item, radius);
    item.remove();
    return rounded;
  }
  return item;
}

/**
 * Computes an exact, 100% pure mathematical cubic Bézier SVG path `d` string
 * for a boolean node's live children (zero rasterization at ANY zoom level!).
 */
export function computeBooleanSvgPath(
  children: CanvasNode[],
  op: BooleanOp,
  cornerRadius = 0
): string | null {
  if (children.length === 0) return null;
  const scope = getScope();
  scope.project.activeLayer.removeChildren();

  const items: paper.PathItem[] = [];
  try {
    for (const child of children) {
      if (!child.visible) continue;
      const it = buildPaperItemFromChild(scope, child);
      if (it) items.push(it);
    }
    if (items.length === 0) return null;

    let result: paper.PathItem = items[0];
    for (let i = 1; i < items.length; i++) {
      const next = items[i];
      let combined: paper.PathItem;
      if (op === 'subtract') combined = result.subtract(next);
      else if (op === 'intersect') combined = result.intersect(next);
      else if (op === 'exclude') combined = result.exclude(next);
      else combined = result.unite(next);
      result.remove();
      next.remove();
      result = combined;
    }

    if (cornerRadius > 0) {
      result = roundPaperItemCorners(scope, result, cornerRadius);
    }

    const d = result.pathData;
    result.remove();
    return d || null;
  } catch {
    scope.project.activeLayer.removeChildren();
    return null;
  }
}
