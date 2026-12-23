import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Compass,
  Magnet,
  Maximize2,
  Minimize2,
  Minus,
  Pencil,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Scan,
  Undo2,
  Wand2,
} from 'lucide-react';
import { cn } from '../lib/cn';
import type { PendingBinaryUpload } from '../lib/storage';
import {
  CLASS_MAX_LEVEL,
  CLASS_START_POINTS,
  CLASS_TALENT_POINTS,
  classLevelForPoints,
  TALENT_NODE_KIND_META,
  WEAPON_MASTERY_MAX,
  type ClassRecord,
  type TalentNodeDef,
  type TalentNodeKind,
  type TalentTreeDef,
  type TalentTreeLayout,
} from '../types/schema';
import { ConfirmDialog, resolveAssetUrl } from './ui';
import { ClassTreeBackdrop, StarMapBackdrop, TierBands, TierColumns, WeaponTreeBackdrop } from './talent/Backdrops';
import { BuildPanel, NodeInfo } from './talent/BuildPanel';
import {
  CREST_RADIUS,
  isRootNode,
  kindLinkProblem,
  linkProblem,
  nearestUltimate,
  bundleEdges,
  edgePath,
  type EdgeBundle,
  type EdgeFlow,
  getNodeRadius,
  LANE_META,
  mixHex,
  polarToXY,
  pruneOrphanedRanks,
  sectorIndexAt,
  STAR_RINGS,
  variantEmblem,
  type Point,
  type StarSectorMeta,
} from './talent/graph';
import { EditCheatSheet, MultiNodeEditor, NodeEditor, type ArrangeAction } from './talent/NodeEditor';
import { GLYPH_PREFIX, glyphFor } from './talent/NodeGlyph';
import { NodeColorDefs, TalentNodeView, type NodeState } from './talent/TalentNodeView';

interface TalentGraphCanvasProps {
  tree: TalentTreeDef | undefined;
  layout: TalentTreeLayout;
  accentColor: string;
  title: string;
  /** 標題旁與樹頂端的徽記圖片 */
  crestIcon?: string;
  isEditorMode: boolean;
  /** 五大勢力（星盤的象限、武器變體的顏色） */
  sectors?: StarSectorMeta[];
  /** 職業樹：可以連到節點的職業技能與終極技能 */
  skillSource?: Pick<ClassRecord, 'skills' | 'ultimates'>;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
  /** 一鍵產生骨架範本 */
  onCreateTemplate: () => TalentTreeDef;
  onChange: (next: TalentTreeDef) => void;
}

const CLASS_TREE_KINDS: TalentNodeKind[] = ['skill', 'ultimate', 'abilityMod', 'minor', 'aura', 'keystone'];
const WEAPON_TREE_KINDS: TalentNodeKind[] = ['mastery', 'minor', 'affix', 'variant', 'keystone'];
const STAR_MAP_KINDS: TalentNodeKind[] = ['unlock', 'starSlot'];
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2.5;
const HISTORY_LIMIT = 100;

interface View {
  x: number;
  y: number;
  k: number;
}

type Drag =
  | { type: 'pan'; start: Point; orig: View; moved: boolean; clickId?: string }
  | { type: 'nodes'; start: Point; primary: string; orig: Map<string, Point>; moved: boolean }
  | { type: 'marquee'; from: Point; moved: boolean }
  | { type: 'link'; fromId: string; moved: boolean }
  | { type: 'pinch'; dist: number; mid: Point; orig: View };

/** 三種版面各自的用詞與預設點數 */
const LAYOUT_TEXT: Record<TalentTreeLayout, { budget: number; points: string; cap: string; empty: string; template: string }> = {
  classTree: { budget: CLASS_TALENT_POINTS, points: '天賦點', cap: '點數上限', empty: '天賦樹還沒建立', template: '範本有三條路線、共 34 個節點，會自動帶入已經寫好的技能。' },
  starMap: { budget: 6, points: '星槽', cap: '星槽上限', empty: '星盤還沒建立', template: '範本有五個勢力、共 30 個節點。' },
  weaponTree: { budget: WEAPON_MASTERY_MAX, points: '專精點', cap: '專精上限', empty: '專精樹還沒建立', template: '範本由左往右、共 27 個節點，一排只能選一個，剛好用完 10 點。' },
};

/** 一條連線的描邊：底影、光暈、本體、流動光點 */
function EdgeStroke({
  d,
  color,
  lit,
  open,
  picked = false,
  touching = false,
  broken = false,
  muted,
}: {
  d: string;
  color: string;
  lit: boolean;
  open: boolean;
  picked?: boolean;
  touching?: boolean;
  broken?: boolean;
  /** 試點時沒走到的線用灰色 */
  muted: boolean;
}) {
  const strong = lit || picked;
  return (
    <>
      <path d={d} fill="none" stroke="#04050a" strokeWidth={6} strokeOpacity={0.75} />
      {strong && <path d={d} fill="none" stroke={color} strokeWidth={9} strokeOpacity={0.24} strokeLinecap="round" />}
      <path
        d={d}
        fill="none"
        stroke={strong || open || touching || broken ? color : muted ? '#46506a' : mixHex(color, '#4a5468', 0.6)}
        strokeWidth={strong ? 3 : 2}
        strokeOpacity={strong ? 1 : touching ? 0.95 : open ? 0.55 : muted ? 0.5 : 0.75}
        strokeLinecap="round"
        strokeDasharray={broken ? '7 7' : undefined}
      />
      {lit && <path d={d} fill="none" stroke="#fff" strokeOpacity={0.85} strokeWidth={1.8} strokeLinecap="round" className="talent-flow" />}
    </>
  );
}

const clampZoom = (k: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k));
const edgeKey = (from: string, to: string) => `${from}→${to}`;
/** LV1 預設點亮的節點 */
const presetRanks = (nodes: TalentNodeDef[]): Record<string, number> => Object.fromEntries(nodes.filter((n) => n.preset).map((n) => [n.id, 1]));
/** 沒有接到任何大招的大招改造 */
const isLooseMod = (n: TalentNodeDef) => n.kind === 'abilityMod' && n.prereqIds.length === 0;

export function TalentGraphCanvas({
  tree,
  layout,
  accentColor,
  title,
  crestIcon,
  isEditorMode,
  sectors = [],
  skillSource,
  pendingUploads,
  onQueueUpload,
  onCreateTemplate,
  onChange,
}: TalentGraphCanvasProps) {
  const isStarMap = layout === 'starMap';
  const isWeapon = layout === 'weaponTree';
  const text = LAYOUT_TEXT[layout];
  const flow: EdgeFlow = isStarMap ? 'straight' : isWeapon ? 'horizontal' : 'vertical';
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const effectiveTree = useMemo<TalentTreeDef>(
    () => (tree?.nodes.length ? tree : { layout, budget: LAYOUT_TEXT[layout].budget, nodes: [] }),
    [tree, layout]
  );
  const nodes = effectiveTree.nodes;
  const isEmpty = nodes.length === 0;
  const kindChoices = isStarMap ? STAR_MAP_KINDS : isWeapon ? WEAPON_TREE_KINDS : CLASS_TREE_KINDS;
  /** 尚未建立時，畫面上淡淡畫出範本當預覽 */
  const ghostNodes = useMemo(() => (isEmpty ? onCreateTemplate().nodes : []), [isEmpty]);

  const [mode, setMode] = useState<'playtest' | 'edit'>('playtest');
  const editing = mode === 'edit' && isEditorMode;
  const [snap, setSnap] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [ranks, setRanks] = useState<Record<string, number>>(() => presetRanks(nodes));
  const [hintMsg, setHintMsg] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [confirmTemplate, setConfirmTemplate] = useState(false);
  const [focusNameTick, setFocusNameTick] = useState(0);

  // 拖曳中的暫時狀態：放開才寫回資料，拖曳過程不會觸發整站重算
  const [dragPos, setDragPos] = useState<Map<string, Point> | null>(null);
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  const [marquee, setMarquee] = useState<{ from: Point; to: Point } | null>(null);
  const [linkDraft, setLinkDraft] = useState<{ fromId: string; to: Point; targetId: string | null } | null>(null);
  const [paletteGhost, setPaletteGhost] = useState<{ kind: TalentNodeKind; x: number; y: number } | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const pointers = useRef(new Map<number, Point>());

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const posOf = (n: TalentNodeDef): Point => dragPos?.get(n.id) ?? n;

  // ---------- 視野（平移／縮放） ----------
  const [svgEl, setSvgEl] = useState<SVGSVGElement | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const viewRef = useRef(view);
  viewRef.current = view;
  /** 使用者自己動過視野後，就不再自動置中 */
  const viewTouched = useRef(false);

  const layoutNodes = isEmpty ? ghostNodes : nodes;
  /** 套用拖曳中位置的節點，讓層級帶即時跟著移動 */
  const placedNodes = useMemo(
    () => (dragPos ? layoutNodes.map((n) => ({ ...n, ...dragPos.get(n.id) })) : layoutNodes),
    [layoutNodes, dragPos]
  );
  const crest = useMemo<Point>(() => {
    const roots = layoutNodes.filter(isRootNode);
    if (isWeapon) {
      const ys = roots.map((n) => n.y);
      return {
        x: (roots.length ? Math.min(...roots.map((n) => n.x)) : 100) - 155,
        y: ys.length ? (Math.min(...ys) + Math.max(...ys)) / 2 : 320,
      };
    }
    return { x: 500, y: (roots.length ? Math.min(...roots.map((n) => n.y)) : 80) - 155 };
  }, [layoutNodes, isWeapon]);
  const classBottom = useMemo(() => Math.max(300, ...layoutNodes.map((n) => n.y)) + 118, [layoutNodes]);

  /** 武器樹的範圍：左邊到徽記，其餘包住所有節點與欄位標題 */
  const weaponBox = useMemo(
    () => ({
      x0: crest.x - CREST_RADIUS - 14,
      y0: Math.min(crest.y - 140, ...layoutNodes.map((n) => n.y - 144)),
      x1: Math.max(crest.x + 700, ...layoutNodes.map((n) => n.x + 96)),
      y1: Math.max(crest.y + 140, ...layoutNodes.map((n) => n.y + 104)),
    }),
    [layoutNodes, crest]
  );

  const fitView = useCallback(() => {
    if (!size.w || !size.h) return;
    const box = isStarMap
      ? { x0: -548, y0: -548, x1: 548, y1: 548 }
      : isWeapon
        ? weaponBox
        : // 窄螢幕犧牲左側的層級名稱，讓節點大一點
          { x0: size.w < 640 ? 40 : -110, y0: crest.y - CREST_RADIUS - 8, x1: size.w < 640 ? 960 : 1110, y1: classBottom };
    const pad = size.w < 640 ? 6 : 14;
    const k = clampZoom(Math.min((size.w - pad * 2) / (box.x1 - box.x0), (size.h - pad * 2) / (box.y1 - box.y0)));
    if (isWeapon && size.w < 640) {
      // 手機放不下整棵橫向樹：填滿高度、從最左邊開始，往右滑著看
      const tall = clampZoom((size.h - pad * 2) / (box.y1 - box.y0));
      setView({ k: tall, x: pad - box.x0 * tall, y: size.h / 2 - ((box.y0 + box.y1) / 2) * tall });
      return;
    }
    setView({
      k,
      x: size.w / 2 - ((box.x0 + box.x1) / 2) * k,
      y: size.h / 2 - ((box.y0 + box.y1) / 2) * k,
    });
  }, [size, isStarMap, isWeapon, weaponBox, crest.y, classBottom]);

  useEffect(() => {
    if (!svgEl) return;
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(svgEl);
    return () => ro.disconnect();
  }, [svgEl]);

  const fitRef = useRef(fitView);
  fitRef.current = fitView;
  useEffect(() => {
    if (!viewTouched.current) fitRef.current();
  }, [size, isEmpty]);

  const zoomAt = useCallback((px: number, py: number, factor: number) => {
    viewTouched.current = true;
    setView((v) => {
      const k = clampZoom(v.k * factor);
      const f = k / v.k;
      return { k, x: px - (px - v.x) * f, y: py - (py - v.y) * f };
    });
  }, []);

  // 編輯或全螢幕時滾輪直接縮放；平常要按 Ctrl，才不會卡住整頁捲動
  const wheelZooms = editing || expanded;
  useEffect(() => {
    if (!svgEl || isEmpty) return;
    const onWheel = (e: WheelEvent) => {
      if (!wheelZooms && !e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rect = svgEl.getBoundingClientRect();
      const step = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY;
      zoomAt(e.clientX - rect.left, e.clientY - rect.top, Math.exp(-step * (e.ctrlKey ? 0.004 : 0.0014)));
    };
    svgEl.addEventListener('wheel', onWheel, { passive: false });
    return () => svgEl.removeEventListener('wheel', onWheel);
  }, [svgEl, wheelZooms, zoomAt, isEmpty]);

  const clientToWorld = (clientX: number, clientY: number): Point => {
    const rect = svgEl?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    const v = viewRef.current;
    return { x: (clientX - rect.left - v.x) / v.k, y: (clientY - rect.top - v.y) / v.k };
  };

  const toggleExpanded = () => {
    viewTouched.current = false;
    setExpanded((v) => !v);
  };

  useEffect(() => {
    if (!expanded) return;
    // 移到最上層時會失去焦點，補回來 Esc 與快捷鍵才有作用
    rootRef.current?.focus({ preventScroll: true });
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = prev;
    };
  }, [expanded]);

  // ---------- 狀態清理 ----------
  useEffect(() => {
    if (!isEditorMode) setMode('playtest');
  }, [isEditorMode]);

  useEffect(() => {
    setSelectedIds((prev) => (prev.every((id) => nodeMap.has(id)) ? prev : prev.filter((id) => nodeMap.has(id))));
    setHoverId((prev) => (prev && nodeMap.has(prev) ? prev : null));
    setRanks((prev) => {
      const entries = Object.entries(prev).filter(([id, r]) => nodeMap.has(id) && r > 0);
      if (entries.length === Object.keys(prev).length) return prev;
      return pruneOrphanedRanks(nodes, Object.fromEntries(entries)).next;
    });
  }, [nodes, nodeMap]);

  useEffect(() => {
    if (!hintMsg) return;
    const t = window.setTimeout(() => setHintMsg(''), 3500);
    return () => window.clearTimeout(t);
  }, [hintMsg]);

  // ---------- 顏色 ----------
  const sectorColors = useMemo(() => new Map(sectors.map((s) => [s.id, s.color])), [sectors]);
  const colorOf = useCallback(
    (n: TalentNodeDef): string => {
      if (isStarMap) return sectorColors.get(n.group || '') || '#38bdf8';
      if (isWeapon && n.kind === 'minor') return '#cbd5e1';
      if (n.kind === 'variant') return sectorColors.get(n.group || '') || accentColor;
      if (n.kind === 'mastery') return '#67e8f9';
      if (n.kind === 'affix') return '#a78bfa';
      if (n.kind === 'keystone') return '#f59e0b';
      if (n.kind === 'skill') return '#60a5fa';
      if (n.kind === 'ultimate') return '#e879f9';
      if (n.kind === 'abilityMod') return '#c084fc';
      if (n.kind === 'aura') return '#22d3ee';
      return accentColor;
    },
    [isStarMap, sectorColors, accentColor]
  );
  const colors = useMemo(() => [...new Set(layoutNodes.map(colorOf))], [layoutNodes, colorOf]);
  const iconOf = (n: TalentNodeDef) =>
    n.icon && !n.icon.startsWith(GLYPH_PREFIX) ? resolveAssetUrl(n.icon, pendingUploads) : '';

  /** 星盤已依勢力分區，畫布上的名稱省略「勢力名・」前綴 */
  const labelOf = (n: TalentNodeDef) => {
    const name = n.name || n.id;
    const prefix = isStarMap ? `${sectors.find((s) => s.id === n.group)?.name}・` : '';
    return prefix && name.startsWith(prefix) ? name.slice(prefix.length) : name;
  };

  // ---------- 試點 ----------
  const { usedBudget, unlockedCount, activeNodes } = useMemo(() => {
    const active = nodes.flatMap((node) => (ranks[node.id] > 0 ? [{ node, rank: ranks[node.id] }] : []));
    return {
      activeNodes: active,
      unlockedCount: active.filter((a) => a.node.kind === 'unlock').length,
      usedBudget: active.reduce((sum, { node, rank }) => sum + (node.kind === 'unlock' ? 0 : (node.cost ?? 1) * rank), 0),
    };
  }, [nodes, ranks]);

  const isAvailable = (n: TalentNodeDef) => isRootNode(n) || n.prereqIds.some((pid) => ranks[pid] > 0);

  const refund = (node: TalentNodeDef) => {
    setSelectedIds([node.id]);
    const cur = ranks[node.id] || 0;
    if (cur <= 0) return;
    const { next, prunedCount } = pruneOrphanedRanks(nodes, { ...ranks, [node.id]: cur - 1 });
    setRanks(next);
    if (prunedCount > 0) setHintMsg(`後面 ${prunedCount} 個失去前置的節點也一起退回了`);
  };

  const invest = (node: TalentNodeDef) => {
    setSelectedIds([node.id]);
    const name = node.name || node.id;
    const cur = ranks[node.id] || 0;
    const maxRank = Math.max(1, node.maxRank || 1);
    if (cur >= maxRank) {
      if (maxRank === 1) refund(node);
      else setHintMsg(`「${name}」已滿級，按右鍵退回`);
      return;
    }
    if (!isAvailable(node)) {
      if (node.prereqIds.length === 0) {
        setHintMsg(`「${name}」還沒接到終極技能`);
        return;
      }
      const names = node.prereqIds.map((id) => nodeMap.get(id)?.name || id);
      setHintMsg(`要先點亮${names.map((n) => `「${n}」`).join('或')}`);
      return;
    }

    let next = { ...ranks };
    let swapped = '';
    if (node.exclusiveGroup && cur === 0) {
      const conflicts = nodes.filter(
        (o) => o.id !== node.id && o.exclusiveGroup === node.exclusiveGroup && (next[o.id] || 0) > 0
      );
      if (conflicts.length > 0) {
        for (const c of conflicts) delete next[c.id];
        // 先放上新的再清掉斷線的節點：後面的節點如果也接得到新的這個，就能保留
        next = pruneOrphanedRanks(nodes, { ...next, [node.id]: 1 }).next;
        const kept = next[node.id] > 0;
        delete next[node.id];
        // 換掉互斥節點後，這個節點的前置可能也跟著退回了
        if (!kept) {
          setHintMsg(`「${name}」的前置要經過「${conflicts[0].name || conflicts[0].id}」，不能互換`);
          return;
        }
        swapped = conflicts.map((c) => c.name || c.id).join('、');
      }
    }

    const cost = node.kind === 'unlock' ? 0 : Math.max(0, node.cost ?? 1);
    const spent = nodes.reduce((sum, n) => sum + (n.kind === 'unlock' ? 0 : (n.cost ?? 1) * (next[n.id] || 0)), 0);
    if (spent + cost > effectiveTree.budget) {
      setHintMsg(`${text.points}不夠，還剩 ${Math.max(0, effectiveTree.budget - spent)}，需要 ${cost}`);
      return;
    }
    next[node.id] = cur + 1;
    setRanks(next);
    if (swapped) setHintMsg(`只能選 1 個，已換掉「${swapped}」`);
  };

  // ---------- 編輯：寫回資料與復原紀錄 ----------
  const history = useRef<{ past: TalentTreeDef[]; future: TalentTreeDef[]; key: string; at: number }>({
    past: [],
    future: [],
    key: '',
    at: 0,
  });
  const lastEmitted = useRef<TalentTreeDef | undefined>(tree);
  // 資料從外面被換掉（放棄變更、合併別人的修改）時，舊的復原紀錄就不能再用
  if (tree !== lastEmitted.current) {
    if (JSON.stringify(tree) !== JSON.stringify(lastEmitted.current)) {
      history.current = { past: [], future: [], key: '', at: 0 };
    }
    lastEmitted.current = tree;
  }

  const emit = (next: TalentTreeDef) => {
    lastEmitted.current = next;
    onChange(next);
  };

  /** mergeKey 相同且間隔很短的連續修改（打字）合併成一步復原 */
  const commitTree = (next: TalentTreeDef, mergeKey = '') => {
    const h = history.current;
    const now = Date.now();
    if (!mergeKey || h.key !== mergeKey || now - h.at > 1200) {
      h.past = [...h.past.slice(-HISTORY_LIMIT + 1), effectiveTree];
    }
    h.future = [];
    h.key = mergeKey;
    h.at = now;
    emit(next);
  };
  const commitNodes = (nextNodes: TalentNodeDef[], mergeKey?: string) =>
    commitTree({ ...effectiveTree, nodes: nextNodes }, mergeKey);

  const undo = () => {
    const h = history.current;
    const prev = h.past.pop();
    if (!prev) return;
    h.future.push(effectiveTree);
    h.key = '';
    emit(prev);
  };
  const redo = () => {
    const h = history.current;
    const next = h.future.pop();
    if (!next) return;
    h.past.push(effectiveTree);
    h.key = '';
    emit(next);
  };

  const patchNode = (id: string, patch: Partial<TalentNodeDef>) =>
    commitNodes(
      nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
      `${id}:${Object.keys(patch).join()}`
    );

  /** 新的變體節點先選這棵樹還沒有的勢力 */
  const nextFaction = () => (sectors.find((s) => !nodes.some((n) => n.kind === 'variant' && n.group === s.id)) ?? sectors[0])?.id;

  /** 改類型時一併整理連線：不合規則的拿掉，變成大招改造的自動接到最近的大招 */
  const changeKind = (id: string, patch: Partial<TalentNodeDef> & { kind: TalentNodeKind }) => {
    const group = patch.kind === 'variant' ? nextFaction() : undefined;
    const changed = nodes.map((n) => (n.id === id ? { ...n, ...patch, ...(group ? { group } : {}) } : n));
    const byId = new Map(changed.map((n) => [n.id, n]));
    let removed = 0;
    const next = changed.map((n) => {
      const kept = n.prereqIds.filter((p) => {
        const from = byId.get(p);
        return !from || (n.id !== id && p !== id) || !kindLinkProblem(from.kind, n.kind);
      });
      removed += n.prereqIds.length - kept.length;
      return kept.length === n.prereqIds.length ? n : { ...n, prereqIds: kept };
    });
    const self = next.find((n) => n.id === id)!;
    let attached = '';
    if (self.kind === 'abilityMod' && self.prereqIds.length === 0) {
      const ult = nearestUltimate(next, self, id);
      if (!ult) {
        setHintMsg('要先有一個終極技能，才能加大招改造');
        return;
      }
      next[next.indexOf(self)] = { ...self, prereqIds: [ult.id] };
      attached = ult.name || ult.id;
    }
    commitNodes(next);
    const notes = [removed > 0 && `拿掉 ${removed} 條不合規則的連線`, attached && `接到「${attached}」`].filter(Boolean);
    if (notes.length) setHintMsg(`已${notes.join('，並')}`);
  };

  /** 夾在畫布範圍內；星盤用極座標吸附（星軌＋每 2 度），職業樹用 10 單位方格 */
  const place = (p: Point, snapping = snap): Point => {
    if (isStarMap) {
      let r = Math.min(455, Math.max(90, Math.hypot(p.x, p.y)));
      let deg = (Math.atan2(p.y, p.x) * 180) / Math.PI;
      if (snapping) {
        r = STAR_RINGS.find((ring) => Math.abs(ring - r) < 16) ?? Math.round(r / 5) * 5;
        deg = Math.round(deg / 2) * 2;
      }
      const q = polarToXY(deg, r);
      return { x: Math.round(q.x), y: Math.round(q.y) };
    }
    const step = snapping ? 10 : 1;
    if (isWeapon) {
      return {
        x: Math.min(2400, Math.max(60, Math.round(p.x / step) * step)),
        y: Math.min(1000, Math.max(20, Math.round(p.y / step) * step)),
      };
    }
    return {
      x: Math.min(940, Math.max(60, Math.round(p.x / step) * step)),
      y: Math.min(1400, Math.max(50, Math.round(p.y / step) * step)),
    };
  };

  /** 依位置決定分組；武器樹的分組是變體所屬勢力，不隨位置改變 */
  const groupAt = (p: Point, current?: string) =>
    isWeapon ? current : isStarMap ? sectors[sectorIndexAt(p)]?.id : p.x < 350 ? 'left' : p.x > 650 ? 'right' : 'mid';

  const newId = (taken: Set<string>) => {
    let id = '';
    do {
      id = `${isStarMap ? 'STAR' : 'NODE'}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    } while (taken.has(id));
    taken.add(id);
    return id;
  };

  /** 武器樹：加進既有的一排時，自動加入那一排的互斥群組 */
  const columnGroup = (p: Point, kind: TalentNodeKind) =>
    isWeapon ? nodes.find((n) => n.kind === kind && n.exclusiveGroup && Math.abs(n.x - p.x) <= 40)?.exclusiveGroup : undefined;

  const addNode = (at: Point, kind: TalentNodeKind = isStarMap ? 'starSlot' : 'minor', fromId?: string) => {
    const p = place(at);
    let parentId = fromId;
    if (kind === 'abilityMod' && !parentId) {
      const ult = nearestUltimate(nodes, p);
      if (!ult) {
        setHintMsg('要先有一個終極技能，才能加大招改造');
        return;
      }
      parentId = ult.id;
      setHintMsg(`已接到最近的「${ult.name || ult.id}」`);
    }
    const id = newId(new Set(nodes.map((n) => n.id)));
    commitNodes([
      ...nodes,
      {
        id,
        name: isStarMap ? '新星點' : `新${TALENT_NODE_KIND_META[kind].label}`,
        kind,
        ...p,
        group: groupAt(p, kind === 'variant' ? nextFaction() : undefined),
        exclusiveGroup: columnGroup(p, kind) ?? (['aura', 'ultimate', 'keystone'].includes(kind) ? kind : undefined),
        cost: TALENT_NODE_KIND_META[kind].defaultCost,
        maxRank: 1,
        prereqIds: parentId ? [parentId] : [],
        effect: '',
        status: '靈感提案',
      },
    ]);
    setSelectedIds([id]);
    setSelectedEdge(null);
  };

  const deleteNodes = (ids: string[]) => {
    if (ids.length === 0) return;
    const gone = new Set(ids);
    const next = nodes
      .filter((n) => !gone.has(n.id))
      .map((n) => (n.prereqIds.some((p) => gone.has(p)) ? { ...n, prereqIds: n.prereqIds.filter((p) => !gone.has(p)) } : n));
    commitNodes(next);
    setSelectedIds([]);
    const loose = next.filter((n) => isLooseMod(n) && !isLooseMod(nodeMap.get(n.id)!)).length;
    setHintMsg(
      loose > 0
        ? `已刪除 ${ids.length} 個節點，有 ${loose} 個大招改造要重新接到大招`
        : `已刪除 ${ids.length} 個節點，Ctrl+Z 可以復原`
    );
  };

  const duplicateNodes = (ids: string[]) => {
    if (ids.length === 0) return;
    const taken = new Set(nodes.map((n) => n.id));
    const idMap = new Map(ids.map((id) => [id, newId(taken)]));
    const copies = nodes
      .filter((n) => idMap.has(n.id))
      .map((n) => ({
        ...n,
        id: idMap.get(n.id)!,
        skillId: undefined,
        preset: undefined,
        ...place({ x: n.x + 50, y: n.y + 50 }),
        // 一起複製的節點之間保留連線，其他前置維持原樣
        prereqIds: n.prereqIds.map((p) => idMap.get(p) ?? p),
      }));
    commitNodes([...nodes, ...copies]);
    setSelectedIds(copies.map((c) => c.id));
  };

  const removeEdge = (key: string) => {
    const [from, to] = key.split('→');
    commitNodes(nodes.map((n) => (n.id === to ? { ...n, prereqIds: n.prereqIds.filter((p) => p !== from) } : n)));
    setSelectedEdge(null);
  };

  const addEdge = (from: string, to: string) => {
    const target = nodeMap.get(to);
    const source = nodeMap.get(from);
    if (!target || !source) return;
    const problem = linkProblem(nodes, source, target);
    if (problem) setHintMsg(problem);
    else commitNodes(nodes.map((n) => (n.id === to ? { ...n, prereqIds: [...n.prereqIds, from] } : n)));
  };

  const nudge = (dx: number, dy: number) => {
    const ids = new Set(selectedIds);
    commitNodes(
      nodes.map((n) => (ids.has(n.id) ? { ...n, ...place({ x: n.x + dx, y: n.y + dy }, false) } : n)),
      `nudge:${selectedIds.join()}`
    );
  };

  const arrange = (action: ArrangeAction) => {
    const picked = nodes.filter((n) => selectedIds.includes(n.id));
    const axis = action === 'row' || action === 'spreadY' ? 'y' : 'x';
    const next = new Map<string, number>();
    if (action === 'row' || action === 'column') {
      const avg = Math.round(picked.reduce((s, n) => s + n[axis], 0) / picked.length / 5) * 5;
      for (const n of picked) next.set(n.id, avg);
    } else {
      const sorted = [...picked].sort((a, b) => a[axis] - b[axis]);
      const first = sorted[0][axis];
      const gap = (sorted[sorted.length - 1][axis] - first) / (sorted.length - 1);
      sorted.forEach((n, i) => next.set(n.id, Math.round(first + gap * i)));
    }
    commitNodes(nodes.map((n) => (next.has(n.id) ? { ...n, [axis]: next.get(n.id)! } : n)));
  };

  // ---------- 指標操作 ----------
  const hitNode = (p: Point, except?: string, slack = 16): string | null => {
    let best: string | null = null;
    let bestDist = Infinity;
    for (const n of nodes) {
      if (n.id === except) continue;
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      if (d < getNodeRadius(n) + slack && d < bestDist) [best, bestDist] = [n.id, d];
    }
    return best;
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (isEmpty) return;
    rootRef.current?.focus({ preventScroll: true });
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (e.button === 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);

    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      dragRef.current = {
        type: 'pinch',
        dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        orig: viewRef.current,
      };
      setDragPos(null);
      setMarquee(null);
      setLinkDraft(null);
      return;
    }

    const el = e.target as Element;
    const start = { x: e.clientX, y: e.clientY };
    const nodeId = el.closest('[data-node-id]')?.getAttribute('data-node-id') || undefined;
    const pan = (): Drag => ({ type: 'pan', start, orig: viewRef.current, moved: false, clickId: editing ? undefined : nodeId });

    if (!editing || e.button === 1) {
      dragRef.current = pan();
      return;
    }

    const handleId = el.closest('[data-link-handle]')?.getAttribute('data-link-handle');
    if (handleId) {
      dragRef.current = { type: 'link', fromId: handleId, moved: false };
      setLinkDraft({ fromId: handleId, to: clientToWorld(e.clientX, e.clientY), targetId: null });
      return;
    }

    const edge = el.closest('[data-edge]')?.getAttribute('data-edge');
    if (edge && !nodeId) {
      setSelectedEdge(edge);
      setSelectedIds([]);
      return;
    }

    if (nodeId) {
      setSelectedEdge(null);
      if (e.shiftKey) {
        setSelectedIds((prev) => (prev.includes(nodeId) ? prev.filter((x) => x !== nodeId) : [...prev, nodeId]));
        return;
      }
      const group = selectedIds.includes(nodeId) ? selectedIds : [nodeId];
      if (group !== selectedIds) setSelectedIds(group);
      dragRef.current = {
        type: 'nodes',
        start,
        primary: nodeId,
        orig: new Map(group.map((id) => [id, { x: nodeMap.get(id)!.x, y: nodeMap.get(id)!.y }])),
        moved: false,
      };
      return;
    }

    dragRef.current = e.shiftKey ? { type: 'marquee', from: clientToWorld(e.clientX, e.clientY), moved: false } : pan();
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const drag = dragRef.current;
    if (!drag) {
      if (e.pointerType === 'mouse') {
        const id = (e.target as Element).closest('[data-node-id]')?.getAttribute('data-node-id') || null;
        if (id !== hoverId) setHoverId(id);
      }
      return;
    }

    if (drag.type === 'pinch') {
      const [a, b] = [...pointers.current.values()];
      const rect = svgEl?.getBoundingClientRect();
      if (!a || !b || !rect) return;
      viewTouched.current = true;
      const k = clampZoom((drag.orig.k * Math.hypot(a.x - b.x, a.y - b.y)) / drag.dist);
      const f = k / drag.orig.k;
      setView({
        k,
        x: (a.x + b.x) / 2 - rect.left - (drag.mid.x - rect.left - drag.orig.x) * f,
        y: (a.y + b.y) / 2 - rect.top - (drag.mid.y - rect.top - drag.orig.y) * f,
      });
      return;
    }

    const world = clientToWorld(e.clientX, e.clientY);
    if (drag.type === 'link') {
      drag.moved = true;
      setLinkDraft({ fromId: drag.fromId, to: world, targetId: hitNode(world, drag.fromId) });
      return;
    }
    if (drag.type === 'marquee') {
      drag.moved = true;
      setMarquee({ from: drag.from, to: world });
      return;
    }

    const dx = e.clientX - drag.start.x;
    const dy = e.clientY - drag.start.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    if (drag.type === 'pan') {
      viewTouched.current = true;
      setHoverId(null);
      setView({ ...drag.orig, x: drag.orig.x + dx, y: drag.orig.y + dy });
      return;
    }

    // 拖曳節點：先看能不能對齊其他節點，不行再吸附格線
    const k = viewRef.current.k;
    const origin = drag.orig.get(drag.primary)!;
    const raw = { x: origin.x + dx / k, y: origin.y + dy / k };
    const target = place(raw);
    const nextGuides: { x?: number; y?: number } = {};
    if (snap && !isStarMap) {
      for (const n of nodes) {
        if (drag.orig.has(n.id)) continue;
        if (nextGuides.x === undefined && Math.abs(n.x - raw.x) < 8) nextGuides.x = target.x = n.x;
        if (nextGuides.y === undefined && Math.abs(n.y - raw.y) < 8) nextGuides.y = target.y = n.y;
      }
    }
    setGuides(nextGuides);
    const [mx, my] = [target.x - origin.x, target.y - origin.y];
    setDragPos(
      new Map([...drag.orig].map(([id, p]) => [id, id === drag.primary ? target : place({ x: p.x + mx, y: p.y + my }, false)]))
    );
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    const cancelled = e.type === 'pointercancel';
    const world = clientToWorld(e.clientX, e.clientY);

    if (drag.type === 'pan' && !drag.moved && !cancelled) {
      const node = drag.clickId ? nodeMap.get(drag.clickId) : undefined;
      if (node) invest(node);
      else {
        setSelectedIds([]);
        setSelectedEdge(null);
      }
    } else if (drag.type === 'nodes' && dragPos && !cancelled) {
      const moved = nodes.some((n) => {
        const p = dragPos.get(n.id);
        return p && (p.x !== n.x || p.y !== n.y);
      });
      if (moved) {
        commitNodes(
          nodes.map((n) => {
            const p = dragPos.get(n.id);
            return p ? { ...n, x: p.x, y: p.y, group: groupAt(p, n.group) } : n;
          })
        );
      }
    } else if (drag.type === 'marquee' && !cancelled) {
      const [x0, x1] = [drag.from.x, world.x].sort((a, b) => a - b);
      const [y0, y1] = [drag.from.y, world.y].sort((a, b) => a - b);
      setSelectedIds(nodes.filter((n) => n.x >= x0 && n.x <= x1 && n.y >= y0 && n.y <= y1).map((n) => n.id));
    } else if (drag.type === 'link' && !cancelled) {
      const from = nodeMap.get(drag.fromId);
      const targetId = hitNode(world, drag.fromId);
      if (targetId) addEdge(drag.fromId, targetId);
      else if (from && drag.moved && Math.hypot(world.x - from.x, world.y - from.y) > getNodeRadius(from) + 36) {
        // 大招改造後面只能再接大招改造，其他節點長出小節點
        addNode(world, from.kind === 'abilityMod' ? 'abilityMod' : undefined, drag.fromId);
      }
    }
    setDragPos(null);
    setGuides({});
    setMarquee(null);
    setLinkDraft(null);
  };

  const handleDoubleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!editing) return;
    // 指標已被 svg 捕捉，e.target 不可靠，改用座標判斷
    const world = clientToWorld(e.clientX, e.clientY);
    // slack 涵蓋節點旁的拉線把手
    if (hitNode(world, undefined, 34)) setFocusNameTick((t) => t + 1);
    else if (!selectedEdge) addNode(world);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const target = e.target as HTMLElement;
    if (e.nativeEvent.isComposing || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    const ctrl = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();

    if (key === 'escape') {
      if (selectedIds.length || selectedEdge) {
        setSelectedIds([]);
        setSelectedEdge(null);
      } else if (expanded) toggleExpanded();
      return;
    }
    if (!editing) {
      const node = nodeMap.get(target.getAttribute('data-node-id') || '');
      if (node && (key === 'enter' || key === ' ')) {
        e.preventDefault();
        invest(node);
      }
      return;
    }

    const arrows: Record<string, [number, number]> = {
      arrowleft: [-1, 0],
      arrowright: [1, 0],
      arrowup: [0, -1],
      arrowdown: [0, 1],
    };
    if (ctrl && key === 'z') (e.shiftKey ? redo : undo)();
    else if (ctrl && key === 'y') redo();
    else if (ctrl && key === 'd') duplicateNodes(selectedIds);
    else if (ctrl && key === 'a') setSelectedIds(nodes.map((n) => n.id));
    else if (key === 'delete' || key === 'backspace') {
      if (selectedEdge) removeEdge(selectedEdge);
      else deleteNodes(selectedIds);
    } else if (arrows[key] && selectedIds.length) {
      const step = e.shiftKey ? 20 : 5;
      nudge(arrows[key][0] * step, arrows[key][1] * step);
    } else return;
    e.preventDefault();
  };

  // 從工具列把節點類型拖進畫布；只點一下則加在畫面中央
  const paletteHandlers = (kind: TalentNodeKind) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      setPaletteGhost({ kind, x: e.clientX, y: e.clientY });
    },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (paletteGhost) setPaletteGhost({ kind, x: e.clientX, y: e.clientY });
    },
    onPointerCancel: () => setPaletteGhost(null),
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!paletteGhost) return;
      setPaletteGhost(null);
      const rect = svgEl?.getBoundingClientRect();
      if (rect && e.clientX > rect.left && e.clientX < rect.right && e.clientY > rect.top && e.clientY < rect.bottom) {
        addNode(clientToWorld(e.clientX, e.clientY), kind);
      }
    },
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      const rect = svgEl?.getBoundingClientRect();
      const chip = e.currentTarget.getBoundingClientRect();
      // 放開時還在按鈕上才算「點一下」（拖到畫布的情況已在 pointerup 處理）
      const onChip = e.detail === 0 || (e.clientX >= chip.left && e.clientX <= chip.right && e.clientY >= chip.top && e.clientY <= chip.bottom);
      if (!rect || !onChip) return;
      const center = clientToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2);
      // 連續點擊時錯開，避免疊在一起
      while (hitNode(center)) center.y += 70;
      addNode(center, kind);
    },
  });

  const startTemplate = () => {
    const template = onCreateTemplate();
    commitTree(template);
    setRanks(presetRanks(template.nodes));
    setSelectedIds([]);
    setMode('edit');
    viewTouched.current = false;
  };

  // ---------- 繪製 ----------
  const selectedNode = selectedIds.length === 1 ? nodeMap.get(selectedIds[0]) ?? null : null;
  const selectedSet = new Set(selectedIds);
  const hovered = hoverId && !dragRef.current ? nodeMap.get(hoverId) : undefined;

  const stateOf = (n: TalentNodeDef): NodeState =>
    editing || isEmpty ? 'edit' : ranks[n.id] > 0 ? 'active' : isAvailable(n) ? 'available' : 'locked';

  const drawnMap = isEmpty ? new Map(ghostNodes.map((n) => [n.id, n])) : nodeMap;
  const rootEdges = layoutNodes.filter(isRootNode);

  const renderEdge = (from: Point, to: TalentNodeDef, fromR: number, fromId: string | null, lit: boolean, open: boolean, broken = false) => {
    const color = broken ? '#fb7185' : colorOf(to);
    const d = edgePath(from, posOf(to), fromR, getNodeRadius(to), flow);
    const key = fromId ? edgeKey(fromId, to.id) : `hub-${to.id}`;
    const picked = selectedEdge === key;
    const touching = editing && fromId && (selectedSet.has(fromId) || selectedSet.has(to.id));
    return (
      <g key={key} data-edge={fromId ? key : undefined} className={editing && fromId ? 'cursor-pointer' : undefined}>
        {editing && fromId && <path d={d} fill="none" stroke="transparent" strokeWidth={20} />}
        <EdgeStroke d={d} color={picked ? '#fb7185' : color} lit={lit} open={open} picked={picked} touching={Boolean(touching)} broken={broken} muted={!editing && !isEmpty} />
      </g>
    );
  };

  const edgeList = layoutNodes.flatMap((to) =>
    to.prereqIds.flatMap((pid) => {
      const from = drawnMap.get(pid);
      if (!from) return [];
      const fromLit = ranks[pid] > 0;
      return [{ from, to, lit: !editing && fromLit && ranks[to.id] > 0, open: !editing && fromLit }];
    })
  );
  // 亮的線畫在上層
  edgeList.sort((a, b) => Number(a.lit) - Number(b.lit));

  const bundles = isWeapon ? bundleEdges(layoutNodes) : [];
  const bundled = new Set(bundles.flatMap((b) => b.targets.map((t) => t.id)));
  /** 收束的線平常不逐條畫；選到節點或連線時才單獨顯示，方便刪除 */
  const isDrawn = (e: (typeof edgeList)[number]) =>
    !bundled.has(e.to.id) ||
    (editing && (selectedSet.has(e.from.id) || selectedSet.has(e.to.id) || selectedEdge === edgeKey(e.from.id, e.to.id)));

  const renderBundle = (b: EdgeBundle) => {
    const from = b.sources.map((n) => ({ n, p: posOf(n), r: getNodeRadius(n) }));
    const to = b.targets.map((n) => ({ n, p: posOf(n), r: getNodeRadius(n) }));
    const ys = [...from, ...to].map((o) => o.p.y);
    const hub = {
      x: (Math.max(...from.map((o) => o.p.x + o.r)) + Math.min(...to.map((o) => o.p.x - o.r))) / 2,
      y: (Math.min(...ys) + Math.max(...ys)) / 2,
    };
    const anySource = !editing && b.sources.some((n) => ranks[n.id] > 0);
    const litTarget = editing ? undefined : b.targets.find((n) => anySource && ranks[n.id] > 0);
    const palette = [...new Set(b.targets.map(colorOf))];
    const shared = palette.length === 1 ? palette[0] : '#cbd5e1';
    const halves = [
      ...from.map((o) => ({
        key: o.n.id,
        d: edgePath(o.p, hub, o.r, 0, flow),
        color: litTarget ? colorOf(litTarget) : shared,
        lit: Boolean(litTarget) && ranks[o.n.id] > 0,
        open: !editing && ranks[o.n.id] > 0,
      })),
      ...to.map((o) => ({
        key: o.n.id,
        d: edgePath(hub, o.p, 0, o.r, flow),
        color: colorOf(o.n),
        lit: o.n === litTarget,
        open: anySource,
      })),
    ].sort((a, c) => Number(a.lit) - Number(c.lit));
    const hubColor = litTarget ? colorOf(litTarget) : anySource ? shared : editing ? mixHex(shared, '#4a5468', 0.6) : '#46506a';
    return (
      <g key={b.key} pointerEvents="none">
        {halves.map((h) => (
          <EdgeStroke key={h.key} d={h.d} color={h.color} lit={h.lit} open={h.open} muted={!editing && !isEmpty} />
        ))}
        <polygon points="0,-6 6,0 0,6 -6,0" transform={`translate(${hub.x} ${hub.y})`} fill="#0b0e17" stroke={hubColor} strokeWidth={2} />
      </g>
    );
  };

  const pickedEdge = selectedEdge && editing ? edgeList.find((e) => edgeKey(e.from.id, e.to.id) === selectedEdge) : undefined;
  const linkFrom = linkDraft ? nodeMap.get(linkDraft.fromId) : undefined;
  const linkTo = linkDraft?.targetId ? nodeMap.get(linkDraft.targetId) : undefined;
  /** 正在拉線時，不能接的節點與原因 */
  const blocked = new Map<string, string>();
  if (linkFrom) {
    for (const n of nodes) {
      const problem = n.id === linkFrom.id ? null : linkProblem(nodes, linkFrom, n);
      if (problem) blocked.set(n.id, problem);
    }
  }
  const linkBlocked = linkTo ? blocked.get(linkTo.id) : undefined;

  const scene = (
    <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
      {isStarMap ? (
        <StarMapBackdrop uid={uid} sectors={sectors} />
      ) : isWeapon ? (
        <>
          <WeaponTreeBackdrop uid={uid} color={accentColor} crest={crest} crestIcon={crestIcon} right={weaponBox.x1} />
          <TierColumns nodes={placedNodes} />
        </>
      ) : (
        <>
          <ClassTreeBackdrop uid={uid} color={accentColor} crest={crest} crestIcon={crestIcon} bottom={classBottom} />
          <TierBands uid={uid} nodes={placedNodes} />
        </>
      )}
      <g opacity={isEmpty ? 0.3 : 1} pointerEvents={isEmpty ? 'none' : undefined}>
        {/* 對齊輔助線 */}
        {guides.x !== undefined && <line x1={guides.x} x2={guides.x} y1={isWeapon ? weaponBox.y0 : crest.y} y2={isWeapon ? weaponBox.y1 : classBottom} stroke="#f472b6" strokeDasharray="5 5" />}
        {guides.y !== undefined && <line x1={0} x2={isWeapon ? weaponBox.x1 : 1000} y1={guides.y} y2={guides.y} stroke="#f472b6" strokeDasharray="5 5" />}

        {rootEdges.map((n) =>
          renderEdge(isStarMap ? { x: 0, y: 0 } : crest, n, isStarMap ? 64 : CREST_RADIUS, null, !editing && ranks[n.id] > 0, !editing)
        )}
        {bundles.map(renderBundle)}
        {edgeList.filter(isDrawn).map((e) => renderEdge(posOf(e.from), e.to, getNodeRadius(e.from), e.from.id, e.lit, e.open, editing && Boolean(kindLinkProblem(e.from.kind, e.to.kind))))}

        {layoutNodes.map((n) => {
          const p = posOf(n);
          return (
            <TalentNodeView
              key={n.id}
              uid={uid}
              node={n}
              label={labelOf(n)}
              iconUrl={iconOf(n)}
              emblem={variantEmblem(n)}
              x={p.x}
              y={p.y}
              color={colorOf(n)}
              state={stateOf(n)}
              rank={ranks[n.id] || 0}
              selected={selectedSet.has(n.id)}
              linkTarget={linkDraft?.targetId === n.id ? (linkBlocked ? 'blocked' : 'ok') : undefined}
              dimmed={blocked.has(n.id)}
              loose={editing && isLooseMod(n)}
              showHandle={editing && selectedNode?.id === n.id}
              focusable={!editing && !isEmpty}
            />
          );
        })}

        {/* 選中連線的移除鈕 */}
        {pickedEdge && (
          <g
            transform={`translate(${(pickedEdge.from.x + pickedEdge.to.x) / 2} ${(pickedEdge.from.y + pickedEdge.to.y) / 2})`}
            className="cursor-pointer"
            onPointerDown={(e) => {
              e.stopPropagation();
              removeEdge(selectedEdge!);
            }}
          >
            <circle r={14} fill="#3b0d18" stroke="#fb7185" strokeWidth={1.8} />
            <path d="M -4.5 -4.5 L 4.5 4.5 M 4.5 -4.5 L -4.5 4.5" stroke="#fecdd3" strokeWidth={2.2} strokeLinecap="round" />
          </g>
        )}

        {/* 正在拉的線 */}
        {linkDraft && linkFrom && (
          <g pointerEvents="none">
            <path
              d={edgePath(linkFrom, linkTo ?? linkDraft.to, getNodeRadius(linkFrom), linkTo ? getNodeRadius(linkTo) : 12, flow)}
              fill="none"
              stroke={linkBlocked ? '#fb7185' : '#34d399'}
              strokeWidth={3}
              strokeDasharray="8 7"
              strokeLinecap="round"
            />
            {!linkTo && (
              <g transform={`translate(${linkDraft.to.x} ${linkDraft.to.y})`}>
                <circle r={12} fill="#0b1a16" stroke="#34d399" strokeWidth={2} />
                <path d="M -5 0 H 5 M 0 -5 V 5" stroke="#6ee7b7" strokeWidth={2} strokeLinecap="round" />
              </g>
            )}
          </g>
        )}
        {marquee && (
          <rect
            x={Math.min(marquee.from.x, marquee.to.x)}
            y={Math.min(marquee.from.y, marquee.to.y)}
            width={Math.abs(marquee.to.x - marquee.from.x)}
            height={Math.abs(marquee.to.y - marquee.from.y)}
            fill="#22d3ee"
            fillOpacity={0.08}
            stroke="#22d3ee"
            strokeWidth={1.2 / view.k}
          />
        )}
      </g>
    </g>
  );

  const iconBtn =
    'inline-flex size-9 items-center justify-center rounded-lg text-zinc-300 transition-colors hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-30';
  const GhostIcon = paletteGhost ? glyphFor(paletteGhost.kind)! : null;

  // 懸停提示：放在節點右側，空間不夠就換到左側
  let tooltip: React.ReactNode = null;
  if (hovered && !editing && !isEmpty) {
    const r = getNodeRadius(hovered) * view.k;
    const sx = view.x + hovered.x * view.k;
    const sy = view.y + hovered.y * view.k;
    const left = sx + r + 300 > size.w;
    tooltip = (
      <div
        className="pointer-events-none absolute z-10 w-64 rounded-xl border bg-[#0b0e17]/95 p-3.5 shadow-[0_18px_50px_-10px_#000]"
        style={{
          left: left ? undefined : sx + r + 16,
          right: left ? size.w - sx + r + 16 : undefined,
          top: Math.min(Math.max(10, sy - 50), Math.max(10, size.h - 190)),
          borderColor: `${colorOf(hovered)}66`,
        }}
      >
        <NodeInfo node={hovered} color={colorOf(hovered)} iconUrl={iconOf(hovered)} rank={ranks[hovered.id] || 0} isStarMap={isStarMap} />
      </div>
    );
  }

  const budget = effectiveTree.budget;
  const preset = presetRanks(nodes);
  const hasPreset = Object.keys(preset).length > 0;
  const atPreset = activeNodes.length === Object.keys(preset).length && activeNodes.every((a) => preset[a.node.id] === a.rank);
  const content = (
    <div
      ref={rootRef}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      data-editing={editing || undefined}
      data-expanded={expanded || undefined}
      data-esc-layer={selectedIds.length > 0 || selectedEdge ? '' : undefined}
      className={cn(
        'talent-canvas flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#090b12] shadow-[0_20px_60px_-20px_rgba(0,0,0,0.85)] outline-none',
        expanded && 'fixed inset-3 z-40'
      )}
    >
      {/* 標題列 */}
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2.5 border-b border-white/10 bg-zinc-950/60 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          {crestIcon ? <img src={crestIcon} alt="" className="size-7 object-contain" /> : <Compass className="size-5 text-sky-400" />}
          <h3 className="font-serif text-lg font-bold text-zinc-50">{title}</h3>
        </div>

        {!isEmpty && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {/* 點數／星槽 */}
            <div className="flex items-center gap-2.5 text-sm">
              <span className="text-zinc-400">{text.points}</span>
              {budget <= 30 && (
                <span className="hidden items-center gap-1 sm:flex" aria-hidden="true">
                  {Array.from({ length: budget }, (_, i) => (
                    <span
                      key={i}
                      className={cn('size-2 rotate-45 rounded-[1px] transition-colors', i >= usedBudget && 'bg-zinc-700/70')}
                      style={i < usedBudget ? { backgroundColor: accentColor, boxShadow: `0 0 8px ${accentColor}` } : undefined}
                    />
                  ))}
                </span>
              )}
              <span className="font-mono font-semibold text-zinc-100 tabular-nums">
                {usedBudget}/{budget}
              </span>
              {layout === 'classTree' && (
                <span
                  className="text-xs text-zinc-400"
                  title={`LV1 有 ${CLASS_START_POINTS} 點，每升一級多 1 點，滿等 LV${CLASS_MAX_LEVEL} 共 ${CLASS_TALENT_POINTS} 點`}
                >
                  需要 LV{classLevelForPoints(usedBudget)}，滿等 LV{CLASS_MAX_LEVEL}
                </span>
              )}
              {isStarMap && <span className="text-xs text-zinc-500">已解鎖 {unlockedCount}</span>}
            </div>

            {!editing && (
              <button
                type="button"
                onClick={() => setRanks(preset)}
                disabled={atPreset}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 px-3 py-1.5 text-sm text-zinc-300 hover:border-zinc-600 hover:text-white disabled:opacity-35"
              >
                <RotateCcw className="size-4" />
                {hasPreset ? '回到 LV1 預設' : '全部洗點'}
              </button>
            )}

            {isEditorMode && (
              <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5 text-sm">
                {(
                  [
                    ['playtest', '試點', Play],
                    ['edit', '編輯', Pencil],
                  ] as const
                ).map(([value, label, Icon]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={mode === value}
                    onClick={() => {
                      setMode(value);
                      setSelectedEdge(null);
                      setSelectedIds((ids) => ids.slice(0, 1));
                    }}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition-colors',
                      mode === value ? 'bg-sky-500 font-semibold text-zinc-950' : 'text-zinc-400 hover:text-zinc-100'
                    )}
                  >
                    <Icon className="size-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 編輯工具列 */}
      {editing && !isEmpty && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-white/10 bg-zinc-900/50 px-4 py-2 text-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-zinc-500">拖進畫布</span>
            {kindChoices.map((k) => {
              const Icon = glyphFor(k)!;
              return (
                <button
                  key={k}
                  type="button"
                  title={`${TALENT_NODE_KIND_META[k].desc}（拖進畫布，或點一下加在中央）`}
                  {...paletteHandlers(k)}
                  className="inline-flex cursor-grab touch-none items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 select-none hover:border-sky-500/60 hover:text-sky-100 active:cursor-grabbing"
                >
                  <Icon className="size-3.5" />
                  {TALENT_NODE_KIND_META[k].label}
                </button>
              );
            })}
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-1">
            <button type="button" className={iconBtn} onClick={undo} disabled={history.current.past.length === 0} title="復原（Ctrl+Z）" aria-label="復原">
              <Undo2 className="size-4" />
            </button>
            <button type="button" className={iconBtn} onClick={redo} disabled={history.current.future.length === 0} title="重做（Ctrl+Y）" aria-label="重做">
              <Redo2 className="size-4" />
            </button>
            <button
              type="button"
              className={cn(iconBtn, snap && 'bg-sky-500/15 text-sky-200')}
              onClick={() => setSnap((v) => !v)}
              aria-pressed={snap}
              title={snap ? '自動對齊：開' : '自動對齊：關'}
              aria-label="自動對齊"
            >
              <Magnet className="size-4" />
            </button>
            <button type="button" className={iconBtn} onClick={() => setConfirmTemplate(true)} title="重設成範本" aria-label="重設成範本">
              <Wand2 className="size-4" />
            </button>
            <label className="ml-1.5 inline-flex items-center gap-1.5 text-xs text-zinc-400">
              {text.cap}
              <input
                type="number"
                min={1}
                max={99}
                value={budget}
                onChange={(e) => commitTree({ ...effectiveTree, budget: Math.min(99, Math.max(1, Number(e.target.value) || 1)) }, 'budget')}
                className="w-14 rounded-md border border-zinc-700 bg-zinc-950 px-1.5 py-1 text-center font-mono text-sm text-zinc-100 focus:border-sky-500 focus:outline-none"
              />
            </label>
          </div>
        </div>
      )}

      {/* 畫布＋側欄 */}
      <div
        className={cn(
          'grid min-h-0 grid-cols-1',
          !isEmpty && 'lg:grid-cols-[1fr_19rem]',
          expanded ? 'flex-1 grid-rows-[minmax(0,1fr)_auto] lg:grid-rows-1' : isWeapon
              ? 'lg:h-[clamp(30rem,calc(100dvh-15rem),44rem)]'
              : 'lg:h-[clamp(34rem,calc(100dvh-9rem),58rem)]'
        )}
      >
        <div className={cn('relative min-h-0 overflow-hidden bg-[#070910] select-none', expanded ? 'h-full' : 'h-[68dvh] lg:h-full')}>
          <svg
            ref={setSvgEl}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={() => setHoverId(null)}
            onDoubleClick={handleDoubleClick}
            onContextMenu={(e) => {
              e.preventDefault();
              const node = nodeMap.get((e.target as Element).closest('[data-node-id]')?.getAttribute('data-node-id') || '');
              if (node && !editing) refund(node);
            }}
            className={cn('block size-full', isEmpty ? undefined : 'cursor-grab touch-none active:cursor-grabbing')}
          >
            <defs>
              <NodeColorDefs uid={uid} colors={colors} />
            </defs>
            {scene}
          </svg>

          {tooltip}

          {isEmpty && (
            <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(closest-side,rgb(7_9_16/0.9),rgb(7_9_16/0.35))] p-6">
              <div className="max-w-md text-center">
                <h4 className="font-serif text-2xl font-bold text-zinc-50">{text.empty}</h4>
                {isEditorMode ? (
                  <>
                    <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                      {text.template}載入後都可以自由修改。
                    </p>
                    <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={startTemplate}
                        className="inline-flex items-center gap-2 rounded-xl bg-sky-400 px-5 py-2.5 text-sm font-bold text-zinc-950 hover:bg-sky-300"
                      >
                        <Wand2 className="size-4" />
                        載入範本
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('edit');
                          addNode(isStarMap ? { x: 0, y: -130 } : isWeapon ? { x: 100, y: 320 } : { x: 500, y: 80 });
                        }}
                        className="inline-flex items-center gap-2 rounded-xl border border-zinc-600 bg-zinc-900 px-5 py-2.5 text-sm font-medium text-zinc-200 hover:border-zinc-400"
                      >
                        <Plus className="size-4" />
                        從空白開始
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-zinc-400">還在設計中，敬請期待。</p>
                )}
              </div>
            </div>
          )}

          {/* 提示訊息 */}
          {(linkBlocked || hintMsg) && (
            <div role="status" className="pointer-events-none absolute inset-x-0 top-4 flex justify-center px-4">
              <span className="rounded-full border border-white/15 bg-[#0b0e17]/95 px-4 py-2 text-sm font-medium text-zinc-100 shadow-xl">{linkBlocked || hintMsg}</span>
            </div>
          )}

          {/* 右上角：縮放 */}
          {!isEmpty && (
            <div className="absolute top-3 right-3 inline-flex items-center gap-0.5 rounded-xl border border-white/10 bg-[#0b0e17]/90 p-1 shadow-lg">
              <button type="button" className={iconBtn} onClick={() => zoomAt(size.w / 2, size.h / 2, 1 / 1.2)} title="縮小" aria-label="縮小">
                <Minus className="size-4" />
              </button>
              <span className="w-11 text-center font-mono text-xs text-zinc-400 tabular-nums">{Math.round(view.k * 100)}%</span>
              <button
                type="button"
                className={iconBtn}
                onClick={() => zoomAt(size.w / 2, size.h / 2, 1.2)}
                title={wheelZooms ? '放大（滾輪也可以）' : '放大（Ctrl＋滾輪也可以）'}
                aria-label="放大"
              >
                <Plus className="size-4" />
              </button>
              <button
                type="button"
                className={iconBtn}
                onClick={() => {
                  viewTouched.current = false;
                  fitView();
                }}
                title="看全部"
                aria-label="看全部"
              >
                <Scan className="size-4" />
              </button>
              <button type="button" className={iconBtn} onClick={toggleExpanded} title={expanded ? '離開全螢幕' : '全螢幕'} aria-label={expanded ? '離開全螢幕' : '全螢幕'}>
                {expanded ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
              </button>
            </div>
          )}
        </div>

        {!isEmpty && (
          <aside
            className={cn(
              'flex min-h-0 flex-col border-t border-white/10 bg-zinc-950/60 lg:border-t-0 lg:border-l',
              expanded && 'max-h-[38dvh] lg:max-h-none'
            )}
          >
            {!editing ? (
              <BuildPanel
                selected={selectedNode}
                active={activeNodes}
                ranks={ranks}
                isStarMap={isStarMap}
                colorOf={colorOf}
                iconOf={iconOf}
                onSelect={(id) => setSelectedIds([id])}
                onInvest={invest}
                onRefund={refund}
              />
            ) : selectedNode ? (
              <NodeEditor
                skillSource={skillSource}
                key={selectedNode.id}
                node={selectedNode}
                nodeMap={nodeMap}
                kinds={kindChoices}
                groups={layout !== 'classTree' ? sectors.map((s) => ({ id: s.id, label: s.name })) : LANE_META.map((l) => ({ id: l.id, label: l.label }))}
                layout={layout}
                color={colorOf(selectedNode)}
                pendingUploads={pendingUploads}
                focusNameTick={focusNameTick}
                onQueueUpload={onQueueUpload}
                onPatch={(patch) => (patch.kind ? changeKind(selectedNode.id, { ...patch, kind: patch.kind }) : patchNode(selectedNode.id, patch))}
                onDuplicate={() => duplicateNodes([selectedNode.id])}
                onDelete={() => deleteNodes([selectedNode.id])}
              />
            ) : selectedIds.length > 1 ? (
              <MultiNodeEditor
                count={selectedIds.length}
                onArrange={arrange}
                onDuplicate={() => duplicateNodes(selectedIds)}
                onDelete={() => deleteNodes(selectedIds)}
              />
            ) : (
              <EditCheatSheet layout={layout} />
            )}
          </aside>
        )}
      </div>

      {paletteGhost && GhostIcon &&
        createPortal(
          <span
            className="pointer-events-none fixed z-50 flex size-12 -translate-1/2 items-center justify-center rounded-full border-2 border-sky-400 bg-zinc-950/90 text-sky-200 shadow-[0_0_24px_-4px_#22d3ee]"
            style={{ left: paletteGhost.x, top: paletteGhost.y }}
          >
            <GhostIcon className="size-6" />
          </span>,
          document.body
        )}
      <ConfirmDialog
        open={confirmTemplate}
        title="重設成範本？"
        description="目前畫布上的節點會全部換成範本。按錯了可以用復原（Ctrl+Z）救回來。"
        confirmLabel="重設"
        onCancel={() => setConfirmTemplate(false)}
        onConfirm={() => {
          setConfirmTemplate(false);
          startTemplate();
        }}
      />
    </div>
  );

  if (!expanded) return content;
  return createPortal(
    <>
      <div className="fixed inset-0 z-40 bg-black/80" />
      {content}
    </>,
    document.body
  );
}
