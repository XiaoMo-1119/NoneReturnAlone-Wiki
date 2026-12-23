import type { FactionRecord, TalentNodeDef, TalentNodeKind } from '../../types/schema';

export interface StarSectorMeta {
  id: string;
  name: string;
  englishName?: string;
  color: string;
}

/** 勢力徽記圖檔 */
export const factionEmblem = (id: string) => `./images/factions/${id}_icon.png`;

/** 勢力變體沒有自訂圖示時，用該勢力的徽記 */
export const variantEmblem = (n: TalentNodeDef) =>
  n.kind === 'variant' && !n.icon && n.group ? factionEmblem(n.group) : undefined;

export interface Point {
  x: number;
  y: number;
}

export const LANE_META = [
  { id: 'left', label: '左線', x: 200 },
  { id: 'mid', label: '中線', x: 500 },
  { id: 'right', label: '右線', x: 800 },
] as const;

/** 星盤的四圈星軌半徑（節點拖到附近會自動吸上去） */
export const STAR_RINGS = [130, 235, 325, 415];

/** 檢查新增 fromId -> toId 連線是否造成循環 */
export function createsCycle(nodes: TalentNodeDef[], fromId: string, toId: string): boolean {
  if (fromId === toId) return true;
  const map = new Map(nodes.map((n) => [n.id, n]));
  const visited = new Set<string>();
  const stack = [fromId];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    if (cur === toId) return true;
    if (visited.has(cur)) continue;
    visited.add(cur);
    const node = map.get(cur);
    if (node) for (const p of node.prereqIds) stack.push(p);
  }
  return false;
}

/** 路線起點：沒有前置。大招改造一定要掛在大招下，落單時不算起點 */
export function isRootNode(n: Pick<TalentNodeDef, 'kind' | 'prereqIds'>): boolean {
  return n.prereqIds.length === 0 && n.kind !== 'abilityMod';
}

/**
 * 大招改造的連線規則，違反時回傳原因：
 * 前面只能是終極技能或另一個大招改造，後面只能再接大招改造。
 */
export function kindLinkProblem(from: TalentNodeKind, to: TalentNodeKind): string | null {
  if (to === 'abilityMod' && from !== 'ultimate' && from !== 'abilityMod') return '大招改造只能接在終極技能後面';
  if (from === 'abilityMod' && to !== 'abilityMod') return '大招改造後面只能再接大招改造';
  return null;
}

/** 從 from 拉線到 to 是否可行，不行時回傳原因 */
export function linkProblem(nodes: TalentNodeDef[], from: TalentNodeDef, to: TalentNodeDef): string | null {
  if (to.prereqIds.includes(from.id)) return '這兩個節點已經連過了';
  return kindLinkProblem(from.kind, to.kind) ?? (createsCycle(nodes, from.id, to.id) ? '這樣會繞成一圈，不能連' : null);
}

/** 離某個位置最近、可以掛改造的終極技能 */
export function nearestUltimate(nodes: TalentNodeDef[], at: Point, forId?: string): TalentNodeDef | undefined {
  return nodes
    .filter((n) => n.kind === 'ultimate' && n.id !== forId && (!forId || !createsCycle(nodes, n.id, forId)))
    .sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y))[0];
}

/** 給定已配點 ranks，清除所有失去根節點連通的孤立節點 */
export function pruneOrphanedRanks(
  nodes: TalentNodeDef[],
  ranks: Record<string, number>
): { next: Record<string, number>; prunedCount: number } {
  const childrenMap = new Map<string, string[]>();
  for (const n of nodes) {
    for (const p of n.prereqIds) {
      const list = childrenMap.get(p) || [];
      list.push(n.id);
      childrenMap.set(p, list);
    }
  }

  const reachable = new Set<string>();
  const queue: string[] = [];
  for (const n of nodes) {
    if ((ranks[n.id] || 0) > 0 && isRootNode(n)) {
      reachable.add(n.id);
      queue.push(n.id);
    }
  }
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const kid of childrenMap.get(cur) || []) {
      if ((ranks[kid] || 0) > 0 && !reachable.has(kid)) {
        reachable.add(kid);
        queue.push(kid);
      }
    }
  }

  const next: Record<string, number> = {};
  let prunedCount = 0;
  for (const [id, r] of Object.entries(ranks)) {
    if (r <= 0) continue;
    if (reachable.has(id)) next[id] = r;
    else prunedCount++;
  }
  return { next, prunedCount };
}

export const RADIUS: Record<TalentNodeKind, number> = {
  minor: 24,
  aura: 48,
  skill: 35,
  ultimate: 43,
  abilityMod: 28,
  keystone: 47,
  unlock: 33,
  starSlot: 30,
  mastery: 33,
  affix: 30,
  variant: 40,
};

/** 沒有前置的小節點是一條路線的起點，比一般小節點大一號 */
const START_RADIUS = 31;

export function getNodeRadius(node: Pick<TalentNodeDef, 'kind' | 'prereqIds'>): number {
  if (node.kind === 'minor' && node.prereqIds.length === 0) return START_RADIUS;
  return RADIUS[node.kind] ?? RADIUS.minor;
}

/** 兩排節點全部互相連通時，把線收束到中間一點，避免交叉成一團 */
export interface EdgeBundle {
  key: string;
  sources: TalentNodeDef[];
  targets: TalentNodeDef[];
}

export function bundleEdges(nodes: TalentNodeDef[]): EdgeBundle[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const bySources = new Map<string, TalentNodeDef[]>();
  for (const n of nodes) {
    if (n.prereqIds.length < 2) continue;
    const key = [...n.prereqIds].sort().join('|');
    bySources.set(key, [...(bySources.get(key) ?? []), n]);
  }
  return [...bySources]
    .filter(([, targets]) => targets.length > 1)
    .map(([key, targets]) => ({
      key,
      targets,
      sources: targets[0].prereqIds.flatMap((id) => byId.get(id) ?? []),
    }));
}

/** 職業樹頂端徽記的半徑 */
export const CREST_RADIUS = 62;

export function polarToXY(deg: number, r: number): Point {
  const rad = (deg * Math.PI) / 180;
  return { x: Math.cos(rad) * r, y: Math.sin(rad) * r };
}

const xy = (p: Point) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;

/** 圓弧；sweep 1 為順時針 */
export function arcPath(startDeg: number, endDeg: number, r: number, sweep: 0 | 1 = 1): string {
  return `M ${xy(polarToXY(startDeg, r))} A ${r} ${r} 0 0 ${sweep} ${xy(polarToXY(endDeg, r))}`;
}

/** 環帶的一段（內外半徑之間） */
export function bandPath(startDeg: number, endDeg: number, inner: number, outer: number): string {
  return `M ${xy(polarToXY(startDeg, outer))} A ${outer} ${outer} 0 0 1 ${xy(polarToXY(endDeg, outer))} L ${xy(polarToXY(endDeg, inner))} A ${inner} ${inner} 0 0 0 ${xy(polarToXY(startDeg, inner))} Z`;
}

/** 兩色混合（#rrggbb），t=0 為 a、t=1 為 b */
export function mixHex(a: string, b: string, t: number): string {
  const parse = (h: string) => {
    const s = h.replace('#', '');
    const full = s.length === 3 ? s.split('').map((c) => c + c).join('') : s.slice(0, 6);
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) || 0);
  };
  const [pa, pb] = [parse(a), parse(b)];
  return `#${pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

/** 連線走向：職業樹垂直曲線、武器樹水平曲線、星盤直線 */
export type EdgeFlow = 'vertical' | 'horizontal' | 'straight';

/** 連線路徑，兩端都停在節點邊緣外 */
export function edgePath(from: Point, to: Point, fromR: number, toR: number, flow: EdgeFlow): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (flow === 'horizontal' && Math.abs(dx) > fromR + toR + 12) {
    const dir = Math.sign(dx);
    const x1 = from.x + dir * fromR;
    const x2 = to.x - dir * toR;
    const bend = (x2 - x1) * 0.5;
    return `M ${x1} ${from.y} C ${x1 + bend} ${from.y} ${x2 - bend} ${to.y} ${x2} ${to.y}`;
  }
  if (flow === 'vertical' && Math.abs(dy) > fromR + toR + 12) {
    const dir = Math.sign(dy);
    const y1 = from.y + dir * fromR;
    const y2 = to.y - dir * toR;
    const bend = (y2 - y1) * 0.5;
    return `M ${from.x} ${y1} C ${from.x} ${y1 + bend} ${to.x} ${y2 - bend} ${to.x} ${y2}`;
  }
  const len = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / len, dy / len];
  return `M ${xy({ x: from.x + ux * fromR, y: from.y + uy * fromR })} L ${xy({ x: to.x - ux * toR, y: to.y - uy * toR })}`;
}

/** 由星盤座標判斷落在哪一個勢力象限 */
export function sectorIndexAt(p: Point): number {
  const deg = (Math.atan2(p.y, p.x) * 180) / Math.PI;
  return Math.floor(((deg + 90 + 36 + 360) % 360) / 72) % 5;
}

/** 由資料庫勢力陣列整理出五象限星盤的 5 個扇區定義 */
export function buildStarSectors(factions: FactionRecord[]): StarSectorMeta[] {
  const list: StarSectorMeta[] = [...factions]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .slice(0, 5)
    .map((f) => ({
      id: f.id,
      name: f.name,
      englishName: f.englishName,
      color: f.accentColor || '#38bdf8',
    }));
  while (list.length < 5) {
    list.push({ id: `F${list.length + 1}`, name: '第五勢力（規劃中）', color: '#22c55e' });
  }
  return list;
}

/** 頭尾收尖的弧形飾條：從 startDeg 掃過 sweep 度，外緣半徑從 r 漸變為 r - drift */
export function taperedArc(startDeg: number, sweep: number, r: number, width: number, drift = 0): string {
  const steps = 40;
  const outer: string[] = [];
  const inner: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const deg = startDeg + t * sweep;
    const edge = r - t * drift;
    const a = polarToXY(deg, edge);
    const b = polarToXY(deg, edge - width * Math.sin(Math.PI * t) ** 1.3);
    outer.push(`${a.x.toFixed(1)} ${a.y.toFixed(1)}`);
    inner.unshift(`${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
  }
  return `M ${[...outer, ...inner].join(' L ')} Z`;
}
