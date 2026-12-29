import { CanvasNode, FigmaDocument } from '../types/figma';
import {
  buildCornerRadiusPath,
  detectRtl,
  getChildrenSorted,
  hexToRgba,
  polygonPointsString,
  starPointsString,
  strokeDashArray,
  vectorPointsToPath,
} from './geometry';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderNodeToSvg(
  node: CanvasNode,
  allNodes: Record<string, CanvasNode>,
  defs: string[],
  offsetX = 0,
  offsetY = 0
): string {
  if (!node.visible) return '';
  const x = node.x - offsetX;
  const y = node.y - offsetY;
  const cx = node.width / 2;
  const cy = node.height / 2;
  const transforms: string[] = [`translate(${x}, ${y})`];
  if (node.rotation) transforms.push(`rotate(${node.rotation} ${cx} ${cy})`);
  if (node.flipH || node.flipV) {
    transforms.push(`translate(${cx} ${cy}) scale(${node.flipH ? -1 : 1} ${node.flipV ? -1 : 1}) translate(${-cx} ${-cy})`);
  }

  let fillAttr = 'none';
  let fillOpacity = 1;
  let imageTag = '';
  const primaryFill = node.fills.find((f) => f.visible);
  if (primaryFill) {
    if (primaryFill.type === 'solid') {
      fillAttr = primaryFill.color;
      fillOpacity = primaryFill.opacity;
    } else if (primaryFill.type === 'linear-gradient' && primaryFill.gradientStops?.length) {
      const gid = `lg_${node.id}`;
      const rad = (((primaryFill.gradientAngle ?? 135) - 90) * Math.PI) / 180;
      const x1 = 50 - Math.cos(rad) * 50;
      const y1 = 50 - Math.sin(rad) * 50;
      const x2 = 50 + Math.cos(rad) * 50;
      const y2 = 50 + Math.sin(rad) * 50;
      const stops = primaryFill.gradientStops
        .map((s) => `<stop offset="${Math.round(s.offset * 100)}%" stop-color="${s.color}" stop-opacity="${s.opacity * primaryFill.opacity}" />`)
        .join('');
      defs.push(`<linearGradient id="${gid}" x1="${x1.toFixed(1)}%" y1="${y1.toFixed(1)}%" x2="${x2.toFixed(1)}%" y2="${y2.toFixed(1)}%">${stops}</linearGradient>`);
      fillAttr = `url(#${gid})`;
    } else if (primaryFill.type === 'radial-gradient' && primaryFill.gradientStops?.length) {
      const gid = `rg_${node.id}`;
      const stops = primaryFill.gradientStops
        .map((s) => `<stop offset="${Math.round(s.offset * 100)}%" stop-color="${s.color}" stop-opacity="${s.opacity * primaryFill.opacity}" />`)
        .join('');
      defs.push(`<radialGradient id="${gid}">${stops}</radialGradient>`);
      fillAttr = `url(#${gid})`;
    } else if (primaryFill.type === 'image' && primaryFill.imageSrc) {
      const preserve = primaryFill.imageScaleMode === 'contain' ? 'xMidYMid meet' : primaryFill.imageScaleMode === 'fill' ? 'none' : 'xMidYMid slice';
      imageTag = `<image href="${primaryFill.imageSrc}" width="${node.width}" height="${node.height}" preserveAspectRatio="${preserve}" opacity="${primaryFill.opacity}" />`;
    }
  }

  let strokeAttrs = '';
  const primaryStroke = node.strokes.find((s) => s.visible);
  if (primaryStroke) {
    const dash = strokeDashArray(primaryStroke);
    strokeAttrs = `stroke="${primaryStroke.color}" stroke-opacity="${primaryStroke.opacity}" stroke-width="${primaryStroke.weight}"${dash ? ` stroke-dasharray="${dash}"` : ''} stroke-linecap="${primaryStroke.cap || 'round'}" stroke-linejoin="${primaryStroke.join || 'round'}"`;
  }

  let filterAttr = '';
  const shadow = node.effects.find((e) => e.visible && e.type === 'drop-shadow');
  const blur = node.effects.find((e) => e.visible && e.type === 'layer-blur');
  if (shadow || blur) {
    const fid = `flt_${node.id}`;
    const parts: string[] = [];
    if (shadow) {
      parts.push(`<feDropShadow dx="${shadow.x}" dy="${shadow.y}" stdDeviation="${shadow.blur / 2}" flood-color="${shadow.color}" flood-opacity="${shadow.opacity}" />`);
    }
    if (blur) {
      parts.push(`<feGaussianBlur stdDeviation="${blur.blur / 2}" />`);
    }
    defs.push(`<filter id="${fid}" x="-50%" y="-50%" width="200%" height="200%">${parts.join('')}</filter>`);
    filterAttr = `filter="url(#${fid})"`;
  }

  let clipAttr = '';
  if ((node.type === 'frame' || node.type === 'component' || node.type === 'instance') && node.clipContent) {
    const cid = `clip_${node.id}`;
    const r = node.independentCorners && node.cornerRadii
      ? `<path d="${buildCornerRadiusPath(node.width, node.height, node.cornerRadii)}" />`
      : `<rect width="${node.width}" height="${node.height}" rx="${node.cornerRadius}" ry="${node.cornerRadius}" />`;
    defs.push(`<clipPath id="${cid}">${r}</clipPath>`);
    clipAttr = `clip-path="url(#${cid})"`;
  }

  let body = '';
  if (node.type === 'ellipse') {
    body = `<ellipse cx="${cx}" cy="${cy}" rx="${cx}" ry="${cy}" fill="${fillAttr}" fill-opacity="${fillOpacity}" ${strokeAttrs} />`;
  } else if (node.type === 'polygon') {
    body = `<polygon points="${polygonPointsString(node.width, node.height, node.sides || 3)}" fill="${fillAttr}" fill-opacity="${fillOpacity}" ${strokeAttrs} />`;
  } else if (node.type === 'star') {
    body = `<polygon points="${starPointsString(node.width, node.height, node.sides || 5, node.innerRadius || 0.45)}" fill="${fillAttr}" fill-opacity="${fillOpacity}" ${strokeAttrs} />`;
  } else if (node.type === 'line' || node.type === 'arrow') {
    const lineColor = primaryStroke ? hexToRgba(primaryStroke.color, primaryStroke.opacity) : '#ffffff';
    const sw = Math.max(1, primaryStroke?.weight ?? 2);
    const startCap = primaryStroke?.startCap ?? 'none';
    const endCap = primaryStroke?.endCap ?? (node.type === 'arrow' ? 'line-arrow' : 'none');
    const makeMarkerDef = (mid: string, cap: string, isStart: boolean) => {
      const orient = isStart ? 'auto-start-reverse' : 'auto';
      if (cap === 'line-arrow') {
        return `<marker id="${mid}" viewBox="0 0 12 12" refX="9.4" refY="6" markerWidth="6.5" markerHeight="6.5" markerUnits="strokeWidth" orient="${orient}"><path d="M 3.2 2.2 L 9.4 6 L 3.2 9.8" fill="none" stroke="${lineColor}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></marker>`;
      }
      if (cap === 'triangle-arrow') {
        return `<marker id="${mid}" viewBox="0 0 12 12" refX="9.5" refY="6" markerWidth="6" markerHeight="6" markerUnits="strokeWidth" orient="${orient}"><path d="M 1.8 2.2 L 10.2 6 L 1.8 9.8 L 3.1 6 Z" fill="${lineColor}"/></marker>`;
      }
      if (cap === 'reversed-triangle') {
        return `<marker id="${mid}" viewBox="0 0 12 12" refX="2.5" refY="6" markerWidth="6" markerHeight="6" markerUnits="strokeWidth" orient="${orient}"><path d="M 10.2 2.2 L 1.8 6 L 10.2 9.8 Z" fill="${lineColor}"/></marker>`;
      }
      if (cap === 'circle-arrow') {
        return `<marker id="${mid}" viewBox="0 0 12 12" refX="6" refY="6" markerWidth="5.2" markerHeight="5.2" markerUnits="strokeWidth" orient="${orient}"><circle cx="6" cy="6" r="3.4" fill="none" stroke="${lineColor}" stroke-width="1.5"/></marker>`;
      }
      if (cap === 'diamond-arrow') {
        return `<marker id="${mid}" viewBox="0 0 12 12" refX="6" refY="6" markerWidth="5.8" markerHeight="5.8" markerUnits="strokeWidth" orient="${orient}"><path d="M 6 1.8 L 10.2 6 L 6 10.2 L 1.8 6 Z" fill="${lineColor}"/></marker>`;
      }
      return '';
    };
    const sDef = makeMarkerDef(`ms_${node.id}`, startCap, true);
    const eDef = makeMarkerDef(`me_${node.id}`, endCap, false);
    if (sDef) defs.push(sDef);
    if (eDef) defs.push(eDef);
    const mStart = sDef ? `marker-start="url(#ms_${node.id})"` : '';
    const mEnd = eDef ? `marker-end="url(#me_${node.id})"` : '';
    body = `<line x1="0" y1="${node.height / 2}" x2="${node.width}" y2="${node.height / 2}" ${strokeAttrs || `stroke="${lineColor}" stroke-width="${sw}"`} ${mStart} ${mEnd} />`;
  } else if (node.type === 'vector') {
    const d = vectorPointsToPath(node.vectorPoints || [], node.closedPath);
    body = `<path d="${d}" fill="${node.closedPath ? fillAttr : 'none'}" fill-opacity="${fillOpacity}" ${strokeAttrs} />`;
  } else if (node.type === 'text') {
    const text = node.text || '';
    const isRtl = node.textDirection === 'rtl' || (node.textDirection !== 'ltr' && detectRtl(text));
    const fs = node.fontSize || 16;
    const lh = fs * (node.lineHeight || 1.35);
    const lines = text.split('\n');
    const anchor = node.textAlign === 'center' ? 'middle' : node.textAlign === 'right' ? 'end' : 'start';
    const tx = node.textAlign === 'center' ? node.width / 2 : node.textAlign === 'right' ? node.width : 0;
    const tspans = lines
      .map((line, i) => `<tspan x="${tx}" dy="${i === 0 ? fs : lh}">${escapeXml(line)}</tspan>`)
      .join('');
    body = `<text fill="${fillAttr === 'none' ? '#ffffff' : hexToRgba(primaryFill?.color || '#ffffff', primaryFill?.opacity ?? 1)}" font-family="${escapeXml(node.fontFamily || 'DM Sans')}, sans-serif" font-size="${fs}" font-weight="${node.fontWeight || 400}" text-anchor="${anchor}" direction="${isRtl ? 'rtl' : 'ltr'}" letter-spacing="${node.letterSpacing || 0}">${tspans}</text>`;
  } else {
    const rectEl = node.independentCorners && node.cornerRadii
      ? `<path d="${buildCornerRadiusPath(node.width, node.height, node.cornerRadii)}" fill="${fillAttr}" fill-opacity="${fillOpacity}" ${strokeAttrs} />`
      : `<rect width="${node.width}" height="${node.height}" rx="${node.cornerRadius}" ry="${node.cornerRadius}" fill="${fillAttr}" fill-opacity="${fillOpacity}" ${strokeAttrs} />`;
    const children = getChildrenSorted(node.id, node.pageId, allNodes);
    const childrenSvg = children.map((c) => renderNodeToSvg(c, allNodes, defs)).join('');
    body = `${rectEl}${imageTag}${clipAttr ? `<g ${clipAttr}>${childrenSvg}</g>` : childrenSvg}`;
  }

  return `<g transform="${transforms.join(' ')}" opacity="${node.opacity}" ${filterAttr}>${body}</g>`;
}

export function buildExportSvg(nodesToExport: CanvasNode[], allNodes: Record<string, CanvasNode>, padding = 0): string {
  if (nodesToExport.length === 0) return '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"></svg>';
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const n of nodesToExport) {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + n.width);
    maxY = Math.max(maxY, n.y + n.height);
  }
  const w = Math.max(1, Math.ceil(maxX - minX + padding * 2));
  const h = Math.max(1, Math.ceil(maxY - minY + padding * 2));
  const defs: string[] = [];
  const body = nodesToExport
    .map((n) => renderNodeToSvg(n, allNodes, defs, minX - padding, minY - padding))
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n<defs>${defs.join('\n')}</defs>\n${body}\n</svg>`;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportNodes(
  nodesToExport: CanvasNode[],
  allNodes: Record<string, CanvasNode>,
  format: 'svg' | 'png' | 'jpg' | 'webp',
  scale: number,
  filename: string
) {
  const svgStr = buildExportSvg(nodesToExport, allNodes);
  if (format === 'svg') {
    downloadBlob(new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' }), `${filename}.svg`);
    return;
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const n of nodesToExport) {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + n.width);
    maxY = Math.max(maxY, n.y + n.height);
  }
  const w = Math.max(1, Math.ceil((maxX - minX) * scale));
  const h = Math.max(1, Math.ceil((maxY - minY) * scale));
  const img = new Image();
  const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = (e) => reject(e);
    img.src = url;
  });
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  if (format === 'jpg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(img, 0, 0, w, h);
  URL.revokeObjectURL(url);
  const mime = format === 'jpg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
  await new Promise<void>((resolve) => {
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `${filename}.${format}`);
      resolve();
    }, mime, 0.95);
  });
}

export function exportDocumentJson(doc: FigmaDocument) {
  const json = JSON.stringify(doc, null, 2);
  downloadBlob(new Blob([json], { type: 'application/json' }), `${doc.name.replace(/[^a-z0-9-_]/gi, '_')}.fig.json`);
}
