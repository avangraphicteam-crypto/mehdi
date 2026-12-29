import { ColorStyle } from '../types/figma';

export const DEFAULT_STYLE_GROUP = 'General';

export function getStyleGroup(style: ColorStyle): string {
  if (style.group && style.group.trim()) return style.group.trim();
  const slashIdx = style.name.indexOf('/');
  if (slashIdx > 0) return style.name.slice(0, slashIdx).trim();
  return DEFAULT_STYLE_GROUP;
}

export function getStyleDisplayName(style: ColorStyle): string {
  const slashIdx = style.name.indexOf('/');
  if (slashIdx > 0) return style.name.slice(slashIdx + 1).trim() || style.name;
  return style.name;
}

export function listStyleGroups(styles: ColorStyle[]): string[] {
  const set = new Set<string>();
  for (const s of styles) set.add(getStyleGroup(s));
  return Array.from(set).sort((a, b) => {
    if (a === DEFAULT_STYLE_GROUP) return 1;
    if (b === DEFAULT_STYLE_GROUP) return -1;
    return a.localeCompare(b);
  });
}

export function groupColorStyles(styles: ColorStyle[]): { group: string; items: ColorStyle[] }[] {
  const map = new Map<string, ColorStyle[]>();
  for (const s of styles) {
    const g = getStyleGroup(s);
    const list = map.get(g) || [];
    list.push(s);
    map.set(g, list);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => {
      if (a === DEFAULT_STYLE_GROUP) return 1;
      if (b === DEFAULT_STYLE_GROUP) return -1;
      return a.localeCompare(b);
    })
    .map(([group, items]) => ({ group, items }));
}
