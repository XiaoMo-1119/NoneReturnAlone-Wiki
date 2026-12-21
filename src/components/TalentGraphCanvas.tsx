import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Compass,
  Link2,
  Maximize2,
  Minimize2,
  MousePointer2,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Unlink,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { cn } from '../lib/cn';
import {
  DESIGN_STATUS_OPTIONS,
  TALENT_NODE_KIND_META,
  type DesignStatus,
  type FactionRecord,
  type TalentNodeDef,
  type TalentNodeKind,
  type TalentTreeDef,
} from '../types/schema';
import { Field, inputClass, StatusBadge } from './ui';

export interface StarSectorMeta {
  id: string;
  name: string;
  color: string;
}

interface TalentGraphCanvasProps {
  tree: TalentTreeDef | undefined;
  layout: 'classTree' | 'starMap';
  accentColor: string;
  title: string;
  subtitle?: string;
  isEditorMode: boolean;
  /** 勢力星盤的 5 個象限資訊 */
  sectors?: StarSectorMeta[];
  /** 一鍵產生骨架範本 */
  onCreateTemplate: () => TalentTreeDef;
  onChange: (next: TalentTreeDef) => void;
}

const LANE_META = [
  { id: 'left', label: '左線', x: 200 },
  { id: 'mid', label: '中線', x: 500 },
  { id: 'right', label: '右線', x: 800 },
] as const;

const CLASS_TREE_KINDS: TalentNodeKind[] = ['minor', 'aura', 'ultimate', 'abilityMod', 'keystone'];
const STAR_MAP_KINDS: TalentNodeKind[] = ['unlock', 'starSlot'];

/** 固定亂數種子星空，避免重繪閃爍 */
const STARFIELD = Array.from({ length: 72 }, (_, i) => {
  const s1 = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  const s2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
  const s3 = Math.sin(i * 419.2 + 71.9) * 43758.5453;
  const rx = s1 - Math.floor(s1);
  const ry = s2 - Math.floor(s2);
  const rr = s3 - Math.floor(s3);
  return {
    x: Math.round((rx - 0.5) * 980),
    y: Math.round((ry - 0.5) * 980),
    r: 0.9 + rr * 1.6,
    o: 0.16 + rr * 0.45,
  };
});

/** 檢查新增 fromId -> toId 連線是否造成循環 */
function createsCycle(nodes: TalentNodeDef[], fromId: string, toId: string): boolean {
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
    if (node) {
      for (const p of node.prereqIds) stack.push(p);
    }
  }
  return false;
}

/** 給定已配點 ranks，清除所有失去根節點連通的孤立節點 */
function pruneOrphanedRanks(nodes: TalentNodeDef[], ranks: Record<string, number>): {
  next: Record<string, number>;
  prunedCount: number;
} {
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
    if ((ranks[n.id] || 0) > 0 && n.prereqIds.length === 0) {
      reachable.add(n.id);
      queue.push(n.id);
    }
  }
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const kids = childrenMap.get(cur) || [];
    for (const kid of kids) {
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
    if (reachable.has(id)) {
      next[id] = r;
    } else {
      prunedCount++;
    }
  }
  return { next, prunedCount };
}

function getNodeRadius(kind: TalentNodeKind): number {
  switch (kind) {
    case 'keystone':
      return 34;
    case 'ultimate':
      return 33;
    case 'aura':
      return 28;
    case 'abilityMod':
      return 23;
    case 'starSlot':
      return 25;
    case 'unlock':
      return 23;
    case 'minor':
    default:
      return 20;
  }
}

function polarToXY(deg: number, r: number): { x: number; y: number } {
  const rad = (deg * Math.PI) / 180;
  return { x: Math.cos(rad) * r, y: Math.sin(rad) * r };
}

function wedgePath(startDeg: number, endDeg: number, r: number): string {
  const p1 = polarToXY(startDeg, r);
  const p2 = polarToXY(endDeg, r);
  return `M 0 0 L ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A ${r} ${r} 0 0 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} Z`;
}

export function TalentGraphCanvas({
  tree,
  layout,
  accentColor,
  title,
  subtitle,
  isEditorMode,
  sectors = [],
  onCreateTemplate,
  onChange,
}: TalentGraphCanvasProps) {
  const isStarMap = layout === 'starMap';
  const effectiveTree: TalentTreeDef = tree ?? {
    layout,
    budget: isStarMap ? 6 : 15,
    nodes: [],
  };
  const nodes = effectiveTree.nodes;

  const [mode, setMode] = useState<'playtest' | 'edit'>('playtest');
  const [tool, setTool] = useState<'select' | 'link'>('select');
  const [snapGrid, setSnapGrid] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [linkSourceId, setLinkSourceId] = useState<string | null>(null);
  const [ranks, setRanks] = useState<Record<string, number>>({});
  const [hintMsg, setHintMsg] = useState<string>('');
  const [expanded, setExpanded] = useState(false);
  const [confirmTemplate, setConfirmTemplate] = useState(false);

  // Pan & Zoom state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{
    type: 'node' | 'pan';
    nodeId?: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  // 非編輯者自動切回試點模式
  useEffect(() => {
    if (!isEditorMode && mode === 'edit') {
      setMode('playtest');
      setTool('select');
      setLinkSourceId(null);
    }
  }, [isEditorMode, mode]);

  // 切換不同職業或重設節點時，清掉不存在的 selectedId 與 ranks
  useEffect(() => {
    const idSet = new Set(nodes.map((n) => n.id));
    setSelectedId((prev) => (prev && idSet.has(prev) ? prev : null));
    setLinkSourceId((prev) => (prev && idSet.has(prev) ? prev : null));
    setRanks((prev) => {
      const cleaned: Record<string, number> = {};
      let changed = false;
      for (const [k, v] of Object.entries(prev)) {
        if (idSet.has(k) && v > 0) cleaned[k] = v;
        else changed = true;
      }
      return changed ? cleaned : prev;
    });
  }, [nodes]);

  // 暫時提示 4 秒自動淡出
  useEffect(() => {
    if (!hintMsg) return;
    const t = window.setTimeout(() => setHintMsg(''), 4000);
    return () => window.clearTimeout(t);
  }, [hintMsg]);

  const sectorColorMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sectors) map.set(s.id, s.color);
    return map;
  }, [sectors]);

  const getNodeAccent = (n: TalentNodeDef): string => {
    if (isStarMap && n.group && sectorColorMap.has(n.group)) {
      return sectorColorMap.get(n.group)!;
    }
    if (n.kind === 'keystone') return '#f59e0b';
    if (n.kind === 'ultimate') return '#e879f9';
    if (n.kind === 'aura') return '#22d3ee';
    if (n.kind === 'unlock') return '#f4c25a';
    return accentColor;
  };

  // 試點統計
  const { usedBudget, unlockedCount, activeNodes } = useMemo(() => {
    let budget = 0;
    let unlocks = 0;
    const active: Array<{ node: TalentNodeDef; rank: number }> = [];
    for (const n of nodes) {
      const r = ranks[n.id] || 0;
      if (r <= 0) continue;
      active.push({ node: n, rank: r });
      if (n.kind === 'unlock') {
        unlocks++;
      } else {
        budget += (n.cost ?? 1) * r;
      }
    }
    return { usedBudget: budget, unlockedCount: unlocks, activeNodes: active };
  }, [nodes, ranks]);

  const isNodeAvailable = (n: TalentNodeDef): boolean => {
    if (n.prereqIds.length === 0) return true;
    return n.prereqIds.some((pid) => (ranks[pid] || 0) > 0);
  };

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedId) || null,
    [nodes, selectedId]
  );

  // 把螢幕座標轉為 SVG 世界座標（已扣除 pan/zoom）
  const clientToWorld = (clientX: number, clientY: number): { x: number; y: number } => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const local = pt.matrixTransform(ctm.inverse());
    return {
      x: (local.x - pan.x) / zoom,
      y: (local.y - pan.y) / zoom,
    };
  };

  const clampAndSnap = (x: number, y: number): { x: number; y: number } => {
    let nx = x;
    let ny = y;
    if (isStarMap) {
      const dist = Math.hypot(nx, ny);
      if (dist > 455) {
        const scale = 455 / dist;
        nx *= scale;
        ny *= scale;
      }
      if (snapGrid) {
        nx = Math.round(nx / 10) * 10;
        ny = Math.round(ny / 10) * 10;
      } else {
        nx = Math.round(nx);
        ny = Math.round(ny);
      }
    } else {
      nx = Math.max(60, Math.min(940, nx));
      ny = Math.max(50, Math.min(1010, ny));
      if (snapGrid) {
        nx = Math.round(nx / 20) * 20;
        ny = Math.round(ny / 20) * 20;
      } else {
        nx = Math.round(nx);
        ny = Math.round(ny);
      }
    }
    return { x: nx, y: ny };
  };

  // --- 試點互動 ---
  const handlePlaytestInvest = (node: TalentNodeDef) => {
    setSelectedId(node.id);
    const cur = ranks[node.id] || 0;
    const maxR = Math.max(1, node.maxRank || 1);

    // 單級節點再點一次直接退回，對觸控板超友善
    if (cur >= maxR) {
      if (maxR === 1) {
        handlePlaytestRefund(node);
      } else {
        setHintMsg(`「${node.name || node.id}」已達最高等級（右鍵可退回 1 點）。`);
      }
      return;
    }

    if (!isNodeAvailable(node)) {
      setHintMsg(`需先點亮「${node.name || node.id}」的任一前置節點。`);
      return;
    }

    let nextRanks = { ...ranks };
    let swappedLabel = '';

    // 處理互斥群組（如光環 3 選 1、基石 3 選 1）
    if (node.exclusiveGroup && cur === 0) {
      const conflicts = nodes.filter(
        (other) =>
          other.id !== node.id &&
          other.exclusiveGroup === node.exclusiveGroup &&
          (nextRanks[other.id] || 0) > 0
      );
      if (conflicts.length > 0) {
        for (const c of conflicts) {
          delete nextRanks[c.id];
        }
        const pruned = pruneOrphanedRanks(nodes, nextRanks);
        nextRanks = pruned.next;
        swappedLabel = conflicts.map((c) => c.name || c.id).join('、');
      }
    }

    // 檢查預算
    const cost = node.kind === 'unlock' ? 0 : Math.max(0, node.cost ?? 1);
    let projectedBudget = 0;
    for (const n of nodes) {
      const r = nextRanks[n.id] || 0;
      if (r > 0 && n.kind !== 'unlock') projectedBudget += (n.cost ?? 1) * r;
    }
    if (projectedBudget + cost > effectiveTree.budget) {
      setHintMsg(
        isStarMap
          ? `星槽不足（需 ${cost} 槽，剩餘 ${Math.max(0, effectiveTree.budget - projectedBudget)} 槽）。`
          : `天賦點數不足（需 ${cost} 點，剩餘 ${Math.max(0, effectiveTree.budget - projectedBudget)} 點）。`
      );
      return;
    }

    nextRanks[node.id] = cur + 1;
    setRanks(nextRanks);
    if (swappedLabel) {
      setHintMsg(`互斥群組「${node.exclusiveGroup}」已自動切換，取代「${swappedLabel}」。`);
    }
  };

  const handlePlaytestRefund = (node: TalentNodeDef) => {
    setSelectedId(node.id);
    const cur = ranks[node.id] || 0;
    if (cur <= 0) return;
    const nextRanks = { ...ranks };
    if (cur <= 1) delete nextRanks[node.id];
    else nextRanks[node.id] = cur - 1;

    const { next, prunedCount } = pruneOrphanedRanks(nodes, nextRanks);
    setRanks(next);
    if (prunedCount > 0) {
      setHintMsg(`已退回「${node.name || node.id}」，並連動退回 ${prunedCount} 個失去前置的下游節點。`);
    }
  };

  // --- 編輯互動 ---
  const commitNodes = (nextNodes: TalentNodeDef[]) => {
    onChange({ ...effectiveTree, nodes: nextNodes });
  };

  const updateNode = (updated: TalentNodeDef) => {
    commitNodes(nodes.map((n) => (n.id === updated.id ? updated : n)));
  };

  const deleteNode = (id: string) => {
    const nextNodes = nodes
      .filter((n) => n.id !== id)
      .map((n) =>
        n.prereqIds.includes(id) ? { ...n, prereqIds: n.prereqIds.filter((p) => p !== id) } : n
      );
    commitNodes(nextNodes);
    if (selectedId === id) setSelectedId(null);
    if (linkSourceId === id) setLinkSourceId(null);
  };

  const addNodeAt = (rawX: number, rawY: number, linkFromId?: string | null) => {
    const { x, y } = clampAndSnap(rawX, rawY);
    const id = `${isStarMap ? 'STAR' : 'NODE'}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
    let group: string | undefined;
    if (isStarMap && sectors.length > 0) {
      // 根據角度自動判斷落在哪一個勢力象限
      const deg = (Math.atan2(y, x) * 180) / Math.PI;
      const norm = ((deg + 90 + 36 + 360) % 360);
      const secIdx = Math.floor(norm / 72) % sectors.length;
      group = sectors[secIdx]?.id;
    } else if (!isStarMap) {
      group = x < 350 ? 'left' : x > 650 ? 'right' : 'mid';
    }

    const defaultKind: TalentNodeKind = isStarMap ? 'starSlot' : 'minor';
    const nextNode: TalentNodeDef = {
      id,
      name: isStarMap ? '新星點' : '新天賦節點',
      kind: defaultKind,
      x,
      y,
      group,
      cost: TALENT_NODE_KIND_META[defaultKind].defaultCost,
      maxRank: 1,
      prereqIds: linkFromId ? [linkFromId] : [],
      effect: '',
      status: '靈感提案',
    };
    commitNodes([...nodes, nextNode]);
    setSelectedId(id);
  };

  const toggleLink = (fromId: string, toId: string) => {
    const target = nodes.find((n) => n.id === toId);
    if (!target || fromId === toId) return;
    if (target.prereqIds.includes(fromId)) {
      updateNode({ ...target, prereqIds: target.prereqIds.filter((p) => p !== fromId) });
      setHintMsg('已移除前置連線。');
      return;
    }
    if (createsCycle(nodes, fromId, toId)) {
      setHintMsg('無法連線：這會形成循環依賴。');
      return;
    }
    updateNode({ ...target, prereqIds: [...target.prereqIds, fromId] });
    setHintMsg('已建立前置連線。');
  };

  // --- Pointer 事件（拖曳節點 / 平移畫布） ---
  const handleNodePointerDown = (e: React.PointerEvent, node: TalentNodeDef) => {
    if (e.button === 2) return; // 右鍵交給 onContextMenu
    e.stopPropagation();

    if (mode === 'edit' && tool === 'link') {
      if (!linkSourceId) {
        setLinkSourceId(node.id);
        setSelectedId(node.id);
      } else if (linkSourceId === node.id) {
        setLinkSourceId(null);
      } else {
        toggleLink(linkSourceId, node.id);
        setLinkSourceId(null);
      }
      return;
    }

    if (mode === 'edit' && tool === 'select') {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      dragRef.current = {
        type: 'node',
        nodeId: node.id,
        startClientX: e.clientX,
        startClientY: e.clientY,
        origX: node.x,
        origY: node.y,
        moved: false,
      };
      setSelectedId(node.id);
      return;
    }

    // Playtest mode
    handlePlaytestInvest(node);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    if (mode === 'edit' && tool === 'link' && linkSourceId) {
      setLinkSourceId(null);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      type: 'pan',
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: pan.x,
      origY: pan.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    if (!drag.moved && Math.hypot(dx, dy) > 4) {
      drag.moved = true;
    }
    if (!drag.moved) return;

    const svg = svgRef.current;
    if (!svg) return;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const scaleX = ctm.a || 1;
    const scaleY = ctm.d || 1;

    if (drag.type === 'pan') {
      setPan({
        x: drag.origX + dx / scaleX,
        y: drag.origY + dy / scaleY,
      });
    } else if (drag.type === 'node' && drag.nodeId) {
      const worldDx = dx / (scaleX * zoom);
      const worldDy = dy / (scaleY * zoom);
      const snapped = clampAndSnap(drag.origX + worldDx, drag.origY + worldDy);
      commitNodes(
        nodes.map((n) => (n.id === drag.nodeId ? { ...n, x: snapped.x, y: snapped.y } : n))
      );
    }
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (mode !== 'edit' || !isEditorMode) return;
    if ((e.target as HTMLElement).closest('[data-talent-node="true"]')) return;
    const world = clientToWorld(e.clientX, e.clientY);
    addNodeAt(world.x, world.y, null);
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const edges = useMemo(() => {
    const list: Array<{ from: TalentNodeDef; to: TalentNodeDef; lit: boolean }> = [];
    for (const to of nodes) {
      for (const pid of to.prereqIds) {
        const from = nodeMap.get(pid);
        if (!from) continue;
        const lit = (ranks[from.id] || 0) > 0 && (ranks[to.id] || 0) > 0;
        list.push({ from, to, lit });
      }
    }
    return list;
  }, [nodes, nodeMap, ranks]);

  const viewBox = isStarMap ? '-520 -520 1040 1040' : '0 0 1000 1060';
  const kindChoices = isStarMap ? STAR_MAP_KINDS : CLASS_TREE_KINDS;

  const content = (
    <div
      className={cn(
        'flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#090b12]/90 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.85)]',
        expanded && 'fixed inset-4 z-50 h-[calc(100dvh-2rem)]'
      )}
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 bg-zinc-950/85 px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            {isStarMap ? (
              <Compass className="size-4 text-sky-400" />
            ) : (
              <Sparkles className="size-4" style={{ color: accentColor }} />
            )}
            <h3 className="text-sm font-bold text-zinc-100">{title}</h3>
          </div>

          {/* 試點 / 編輯 切換 */}
          <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900/90 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setMode('playtest');
                setTool('select');
                setLinkSourceId(null);
              }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors',
                mode === 'playtest'
                  ? 'bg-sky-500/20 text-sky-200 shadow-[inset_0_0_0_1px_rgba(34,211,238,0.45)]'
                  : 'text-zinc-400 hover:text-zinc-200'
              )}
            >
              <Play className="size-3.5" />
              試點模擬
            </button>
            {isEditorMode && (
              <button
                type="button"
                onClick={() => setMode('edit')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors',
                  mode === 'edit'
                    ? 'bg-amber-500/20 text-amber-200 shadow-[inset_0_0_0_1px_rgba(245,158,11,0.45)]'
                    : 'text-zinc-400 hover:text-zinc-200'
                )}
              >
                <Pencil className="size-3.5" />
                編輯設計
              </button>
            )}
          </div>

          {/* 試點預算徽章 */}
          <div className="flex items-center gap-2 text-xs">
            <span
              className={cn(
                'rounded-md border px-2 py-1 font-mono font-semibold tabular-nums',
                usedBudget >= effectiveTree.budget
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                  : 'border-zinc-800 bg-zinc-900/80 text-zinc-200'
              )}
            >
              {isStarMap ? '星槽' : '天賦點'} {usedBudget} / {effectiveTree.budget}
            </span>
            {isStarMap && (
              <span className="rounded-md border border-amber-500/25 bg-amber-500/10 px-2 py-1 font-mono text-amber-200 tabular-nums">
                永久解鎖 {unlockedCount}
              </span>
            )}
          </div>
        </div>

        {/* 右側動作列 */}
        <div className="flex flex-wrap items-center gap-1.5">
          {mode === 'playtest' ? (
            <button
              type="button"
              onClick={() => {
                setRanks({});
                setHintMsg('已重置所有試點。');
              }}
              disabled={Object.keys(ranks).length === 0}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-300 hover:border-zinc-700 hover:text-white disabled:opacity-40"
            >
              <RotateCcw className="size-3.5" />
              全部洗點
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setTool('select');
                  setLinkSourceId(null);
                }}
                className={cn(
                  'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium',
                  tool === 'select'
                    ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                )}
              >
                <MousePointer2 className="size-3.5" />
                拖曳
              </button>
              <button
                type="button"
                onClick={() => {
                  setTool(tool === 'link' ? 'select' : 'link');
                  setLinkSourceId(null);
                }}
                className={cn(
                  'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium',
                  tool === 'link'
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                )}
                title="點擊前置節點，再點目標節點建立或移除連線"
              >
                <Link2 className="size-3.5" />
                連線模式
              </button>
              <button
                type="button"
                onClick={() => {
                  const base = selectedNode
                    ? { x: selectedNode.x + (isStarMap ? 40 : 0), y: selectedNode.y + (isStarMap ? 40 : 110) }
                    : isStarMap
                      ? { x: 0, y: -150 }
                      : { x: 500, y: 120 };
                  addNodeAt(base.x, base.y, selectedNode?.id ?? null);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
              >
                <Plus className="size-3.5" />
                新增節點
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={snapGrid}
                  onChange={(e) => setSnapGrid(e.target.checked)}
                  className="accent-sky-400"
                />
                吸附
              </label>
              <div className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-zinc-400">
                <span>上限</span>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={effectiveTree.budget}
                  onChange={(e) =>
                    onChange({
                      ...effectiveTree,
                      budget: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="w-11 rounded bg-zinc-950 px-1.5 py-0.5 text-center font-mono text-zinc-100 focus:outline-none"
                />
              </div>
              {nodes.length > 0 && (
                confirmTemplate ? (
                  <div className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2 py-1 text-xs text-amber-200">
                    <span>覆蓋為範本？</span>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(onCreateTemplate());
                        setRanks({});
                        setSelectedId(null);
                        setConfirmTemplate(false);
                      }}
                      className="rounded bg-amber-400 px-1.5 py-0.5 font-bold text-zinc-950"
                    >
                      確定
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmTemplate(false)}
                      className="px-1 text-zinc-300 hover:text-white"
                    >
                      取消
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmTemplate(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-400 hover:border-amber-500/40 hover:text-amber-200"
                    title="以預設範本重設畫布"
                  >
                    <Wand2 className="size-3.5" />
                    重設範本
                  </button>
                )
              )}
            </>
          )}

          {/* 縮放（+/- 按鈕）與全螢幕 */}
          <div className="ml-1 inline-flex items-center rounded-lg border border-zinc-800 bg-zinc-900">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.15).toFixed(2))))}
              className="inline-flex items-center gap-0.5 px-2 py-1.5 font-mono text-xs font-bold text-zinc-300 hover:text-white"
              title="縮小畫布"
              aria-label="縮小畫布"
            >
              <ZoomOut className="size-3.5" />
              <span>−</span>
            </button>
            <button
              type="button"
              onClick={resetView}
              className="border-x border-zinc-800 px-2 py-1.5 font-mono text-[0.6875rem] text-zinc-400 hover:text-white"
              title="重設視角與縮放"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.75, Number((z + 0.15).toFixed(2))))}
              className="inline-flex items-center gap-0.5 px-2 py-1.5 font-mono text-xs font-bold text-zinc-300 hover:text-white"
              title="放大畫布"
              aria-label="放大畫布"
            >
              <span>+</span>
              <ZoomIn className="size-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 hover:border-zinc-700 hover:text-white"
            title={expanded ? '退出全寬檢視' : '全寬放大檢視'}
          >
            {expanded ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
          </button>
        </div>
      </div>

      {/* 子說明與操作提示條 */}
      {(subtitle || hintMsg || (mode === 'edit' && tool === 'link')) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 bg-zinc-950/60 px-4 py-1.5 text-xs">
          <span className="text-zinc-400">
            {mode === 'edit' && tool === 'link'
              ? linkSourceId
                ? `連線模式：已選定前置「${nodeMap.get(linkSourceId)?.name || linkSourceId}」，請點選目標節點建立或取消連線（點空白處取消）。`
                : '連線模式：請先點擊前置節點，再點選目標節點建立或移除連線。'
              : mode === 'edit'
                ? '編輯模式：拖曳節點調整位置、雙擊空白處新增節點、拖曳背景平移，使用右上或右下 +/- 縮放。'
                : subtitle || '試點模式：左鍵點亮節點、再點或右鍵退回；拖曳背景平移，使用 +/- 按鈕縮放。'}
          </span>
          {hintMsg && <span className="font-medium text-sky-300">{hintMsg}</span>}
        </div>
      )}

      {/* 主內容：左側畫布 ＋ 右側檢視／編輯面板 */}
      <div className={cn('grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1fr_20rem]', !expanded && 'lg:h-[40rem]')}>
        {/* SVG 互動畫布 */}
        <div className="relative min-h-[26rem] overflow-hidden bg-[#070910] select-none">
          {nodes.length === 0 ? (
            <div className="flex h-full min-h-[24rem] flex-col items-center justify-center gap-4 p-8 text-center">
              <div
                className="flex size-16 items-center justify-center rounded-2xl border border-white/10 bg-zinc-900/80"
                style={{ boxShadow: `0 0 40px -10px ${accentColor}` }}
              >
                {isStarMap ? (
                  <Compass className="size-8 text-sky-400" />
                ) : (
                  <Sparkles className="size-8" style={{ color: accentColor }} />
                )}
              </div>
              <div className="max-w-md space-y-1.5">
                <h4 className="font-serif text-lg font-bold text-zinc-100">
                  {isStarMap ? '五象限勢力星盤尚未建立' : '此職業尚未建立天賦樹'}
                </h4>
                <p className="text-xs leading-relaxed text-zinc-400">
                  {isStarMap
                    ? '一鍵載入《夢之形》式五角星盤範本（含 4 勢力＋第五勢力象限、永久解鎖與星槽節點），即可開始自由拖曳、連線與試點。'
                    : '一鍵載入精簡版《暗潮》三線交叉天賦樹範本（含 29 節點、光環 3 選 1、三線 M5 大招 3 選 1 與專屬改造、核心基石 3 選 1），馬上開始調整與試點。'}
                </p>
              </div>
              {isEditorMode ? (
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onChange(onCreateTemplate());
                      setMode('edit');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-400 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-sky-300"
                  >
                    <Wand2 className="size-4" />
                    {isStarMap ? '載入五象限星盤範本' : '載入三線交叉樹範本'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('edit');
                      addNodeAt(isStarMap ? 0 : 500, isStarMap ? -140 : 90, null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-500"
                  >
                    <Plus className="size-4" />
                    從空白新增第一顆節點
                  </button>
                </div>
              ) : (
                <p className="text-xs text-zinc-500">請切換為編輯模式以建立節點。</p>
              )}
            </div>
          ) : (
            <svg
              ref={svgRef}
              viewBox={viewBox}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onDoubleClick={handleCanvasDoubleClick}
              onContextMenu={(e) => e.preventDefault()}
              className={cn(
                'h-full w-full touch-none',
                mode === 'edit' && tool === 'link' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
              )}
            >
              <defs>
                <filter id="node-glow" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <radialGradient id="star-center-glow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.22" />
                  <stop offset="50%" stopColor="#6366f1" stopOpacity="0.07" />
                  <stop offset="100%" stopColor="#070910" stopOpacity="0" />
                </radialGradient>
              </defs>

              <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                {/* 背景幾何指引 */}
                {isStarMap ? (
                  <g pointerEvents="none">
                    <circle cx={0} cy={0} r={480} fill="url(#star-center-glow)" />
                    {/* 星空粒子 */}
                    {STARFIELD.map((s, i) => (
                      <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#e0f2fe" opacity={s.o} />
                    ))}
                    {/* 5 個勢力扇區底色與分割線 */}
                    {sectors.map((sec, idx) => {
                      const centerDeg = -90 + idx * 72;
                      const startDeg = centerDeg - 36;
                      const endDeg = centerDeg + 36;
                      const divEnd = polarToXY(startDeg, 470);
                      const labelPos = polarToXY(centerDeg, 472);
                      return (
                        <g key={sec.id}>
                          <path d={wedgePath(startDeg, endDeg, 465)} fill={sec.color} opacity={0.055} />
                          <line
                            x1={0}
                            y1={0}
                            x2={divEnd.x}
                            y2={divEnd.y}
                            stroke={sec.color}
                            strokeOpacity={0.22}
                            strokeWidth={1.2}
                            strokeDasharray="4 6"
                          />
                          <text
                            x={labelPos.x}
                            y={labelPos.y}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            fill={sec.color}
                            fontSize={16}
                            fontWeight={700}
                            letterSpacing="0.1em"
                            opacity={0.85}
                          >
                            {sec.name}
                          </text>
                        </g>
                      );
                    })}
                    {/* 同心星軌 */}
                    {[130, 235, 325, 415].map((r) => (
                      <circle
                        key={r}
                        cx={0}
                        cy={0}
                        r={r}
                        fill="none"
                        stroke="#94a3b8"
                        strokeOpacity={0.14}
                        strokeWidth={1}
                        strokeDasharray={r === 130 ? undefined : '3 6'}
                      />
                    ))}
                    {/* 中心星核 */}
                    <circle cx={0} cy={0} r={26} fill="#0b101d" stroke="#38bdf8" strokeOpacity={0.55} strokeWidth={1.8} />
                    <polygon
                      points="0,-15 4,-4 15,0 4,4 0,15 -4,4 -15,0 -4,-4"
                      fill="#38bdf8"
                      opacity={0.85}
                    />
                    {/* 起始星點連向中心星核的微光線 */}
                    {nodes
                      .filter((n) => n.prereqIds.length === 0)
                      .map((n) => (
                        <line
                          key={`hub-${n.id}`}
                          x1={0}
                          y1={0}
                          x2={n.x}
                          y2={n.y}
                          stroke={getNodeAccent(n)}
                          strokeWidth={(ranks[n.id] || 0) > 0 ? 2.4 : 1.2}
                          strokeOpacity={(ranks[n.id] || 0) > 0 ? 0.7 : 0.25}
                          strokeDasharray={(ranks[n.id] || 0) > 0 ? undefined : '4 4'}
                        />
                      ))}
                  </g>
                ) : (
                  <g pointerEvents="none">
                    {/* 職業三路背景柱與層級線 */}
                    {LANE_META.map((lane) => (
                      <g key={lane.id}>
                        <rect
                          x={lane.x - 125}
                          y={24}
                          width={250}
                          height={1010}
                          rx={18}
                          fill={accentColor}
                          opacity={lane.id === 'mid' ? 0.03 : 0.045}
                        />
                        <text
                          x={lane.x}
                          y={44}
                          textAnchor="middle"
                          fill={accentColor}
                          fontSize={13}
                          fontWeight={600}
                          opacity={0.6}
                          letterSpacing="0.2em"
                        >
                          {lane.label}
                        </text>
                      </g>
                    ))}
                    {[
                      { y: 310, label: '光環層 (3 選 1)' },
                      { y: 560, label: 'M5 職業大招層 (3 選 1)' },
                      { y: 695, label: '大招專屬改造' },
                      { y: 960, label: '核心基石 (3 選 1)' },
                    ].map((tier) => (
                      <g key={tier.y}>
                        <line
                          x1={35}
                          y1={tier.y}
                          x2={965}
                          y2={tier.y}
                          stroke="#94a3b8"
                          strokeOpacity={0.12}
                          strokeDasharray="4 8"
                        />
                        <text
                          x={44}
                          y={tier.y - 8}
                          fill="#64748b"
                          fontSize={11}
                          fontWeight={600}
                        >
                          {tier.label}
                        </text>
                      </g>
                    ))}
                  </g>
                )}

                {/* 節點前置連線 */}
                <g pointerEvents="none">
                  {edges.map(({ from, to, lit }) => {
                    const edgeColor = lit ? getNodeAccent(to) : '#475569';
                    const isSelectedEdge =
                      selectedId !== null && (from.id === selectedId || to.id === selectedId);
                    return (
                      <g key={`${from.id}->${to.id}`}>
                        {lit && (
                          <line
                            x1={from.x}
                            y1={from.y}
                            x2={to.x}
                            y2={to.y}
                            stroke={edgeColor}
                            strokeWidth={6}
                            strokeOpacity={0.22}
                            strokeLinecap="round"
                          />
                        )}
                        <line
                          x1={from.x}
                          y1={from.y}
                          x2={to.x}
                          y2={to.y}
                          stroke={isSelectedEdge && !lit ? '#38bdf8' : edgeColor}
                          strokeWidth={lit ? 2.8 : isSelectedEdge ? 2.2 : 1.6}
                          strokeOpacity={lit ? 0.95 : isSelectedEdge ? 0.75 : 0.4}
                          strokeLinecap="round"
                        />
                      </g>
                    );
                  })}
                </g>

                {/* 節點本體 */}
                {nodes.map((node) => {
                  const r = getNodeRadius(node.kind);
                  const curRank = ranks[node.id] || 0;
                  const maxR = Math.max(1, node.maxRank || 1);
                  const active = curRank > 0;
                  const avail = isNodeAvailable(node);
                  const selected = selectedId === node.id;
                  const isLinkSrc = linkSourceId === node.id;
                  const nodeColor = getNodeAccent(node);

                  const fillColor = active
                    ? `${nodeColor}36`
                    : avail || mode === 'edit'
                      ? '#121623'
                      : '#0a0c13';
                  const strokeColor = isLinkSrc
                    ? '#34d399'
                    : selected
                      ? '#ffffff'
                      : active
                        ? nodeColor
                        : avail || mode === 'edit'
                          ? `${nodeColor}99`
                          : '#334155';

                  return (
                    <g
                      key={node.id}
                      data-talent-node="true"
                      transform={`translate(${node.x}, ${node.y})`}
                      onPointerDown={(e) => handleNodePointerDown(e, node)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (mode === 'playtest') handlePlaytestRefund(node);
                      }}
                      className="cursor-pointer"
                    >
                      {/* 選取／連線起點外圈 */}
                      {(selected || isLinkSrc) && (
                        <circle
                          r={r + 8}
                          fill="none"
                          stroke={isLinkSrc ? '#34d399' : '#38bdf8'}
                          strokeWidth={2}
                          strokeDasharray="5 4"
                        />
                      )}

                      {/* 依節點類型繪製辨識幾何形 */}
                      {node.kind === 'keystone' ? (
                        <g filter={active ? 'url(#node-glow)' : undefined}>
                          <polygon
                            points={`0,${-r} ${r},0 0,${r} ${-r},0`}
                            fill={fillColor}
                            stroke={strokeColor}
                            strokeWidth={active ? 3 : 2}
                          />
                          <polygon
                            points={`0,${-(r - 7)} ${r - 7},0 0,${r - 7} ${-(r - 7)},0`}
                            fill="none"
                            stroke={nodeColor}
                            strokeOpacity={active ? 0.85 : 0.35}
                            strokeWidth={1.2}
                          />
                        </g>
                      ) : node.kind === 'ultimate' ? (
                        <g filter={active ? 'url(#node-glow)' : undefined}>
                          <polygon
                            points={`0,${-r} ${(r * 0.87).toFixed(1)},${(-r * 0.5).toFixed(1)} ${(r * 0.87).toFixed(1)},${(r * 0.5).toFixed(1)} 0,${r} ${(-r * 0.87).toFixed(1)},${(r * 0.5).toFixed(1)} ${(-r * 0.87).toFixed(1)},${(-r * 0.5).toFixed(1)}`}
                            fill={fillColor}
                            stroke={strokeColor}
                            strokeWidth={active ? 3 : 2.1}
                          />
                          <polygon
                            points={`0,${-(r - 6)} ${((r - 6) * 0.87).toFixed(1)},${(-(r - 6) * 0.5).toFixed(1)} ${((r - 6) * 0.87).toFixed(1)},${((r - 6) * 0.5).toFixed(1)} 0,${r - 6} ${(-(r - 6) * 0.87).toFixed(1)},${((r - 6) * 0.5).toFixed(1)} ${(-(r - 6) * 0.87).toFixed(1)},${(-(r - 6) * 0.5).toFixed(1)}`}
                            fill="none"
                            stroke={nodeColor}
                            strokeOpacity={active ? 0.9 : 0.4}
                            strokeWidth={1.2}
                          />
                        </g>
                      ) : node.kind === 'aura' ? (
                        <g filter={active ? 'url(#node-glow)' : undefined}>
                          <circle r={r} fill={fillColor} stroke={strokeColor} strokeWidth={active ? 2.8 : 2} />
                          <circle
                            r={r - 6}
                            fill="none"
                            stroke={nodeColor}
                            strokeOpacity={active ? 0.9 : 0.4}
                            strokeWidth={1.2}
                            strokeDasharray="4 3"
                          />
                        </g>
                      ) : node.kind === 'abilityMod' ? (
                        <rect
                          x={-r * 0.86}
                          y={-r * 0.86}
                          width={r * 1.72}
                          height={r * 1.72}
                          rx={7}
                          fill={fillColor}
                          stroke={strokeColor}
                          strokeWidth={active ? 2.6 : 1.8}
                          filter={active ? 'url(#node-glow)' : undefined}
                        />
                      ) : node.kind === 'unlock' ? (
                        <polygon
                          points={`0,${-r} ${r * 0.85},0 0,${r} ${-r * 0.85},0`}
                          fill={fillColor}
                          stroke={strokeColor}
                          strokeWidth={active ? 2.6 : 1.8}
                          filter={active ? 'url(#node-glow)' : undefined}
                        />
                      ) : (
                        <circle
                          r={r}
                          fill={fillColor}
                          stroke={strokeColor}
                          strokeWidth={active ? 2.6 : 1.8}
                          filter={active ? 'url(#node-glow)' : undefined}
                        />
                      )}

                      {/* 節點中央簡碼或等級 */}
                      <text
                        y={1}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill={active ? '#ffffff' : avail || mode === 'edit' ? '#cbd5e1' : '#64748b'}
                        fontSize={node.kind === 'minor' ? 10.5 : 11.5}
                        fontWeight={700}
                        pointerEvents="none"
                      >
                        {mode === 'playtest' && active
                          ? maxR > 1
                            ? `${curRank}/${maxR}`
                            : '✓'
                          : TALENT_NODE_KIND_META[node.kind].short}
                      </text>

                      {/* 星槽耗費小角標（僅 starMap 且 cost > 0） */}
                      {isStarMap && node.kind === 'starSlot' && (
                        <g transform={`translate(${r - 3}, ${-r + 3})`} pointerEvents="none">
                          <circle r={8.5} fill="#090b12" stroke={nodeColor} strokeWidth={1.2} />
                          <text
                            y={0.5}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            fill="#e2e8f0"
                            fontSize={9.5}
                            fontWeight={700}
                          >
                            {node.cost}
                          </text>
                        </g>
                      )}

                      {/* 節點下方名稱標籤 */}
                      <text
                        y={r + 16}
                        textAnchor="middle"
                        fill={active ? '#f8fafc' : avail || mode === 'edit' ? '#cbd5e1' : '#64748b'}
                        fontSize={12}
                        fontWeight={active || selected ? 700 : 500}
                        pointerEvents="none"
                        style={{ textShadow: '0 2px 6px rgba(0,0,0,0.95)' }}
                      >
                        {node.name || node.id}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          )}

          {/* 右下角浮動 +/- 縮放控制 */}
          {nodes.length > 0 && (
            <div className="absolute right-3 bottom-3 inline-flex items-center overflow-hidden rounded-lg border border-white/10 bg-zinc-950/90 shadow-lg backdrop-blur">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.15).toFixed(2))))}
                className="flex size-8 items-center justify-center font-mono text-base font-bold text-zinc-200 hover:bg-zinc-800 hover:text-white"
                title="縮小"
                aria-label="縮小"
              >
                −
              </button>
              <button
                type="button"
                onClick={resetView}
                className="border-x border-white/10 px-2 font-mono text-[0.6875rem] text-zinc-400 hover:bg-zinc-800 hover:text-white"
                title="重設縮放與視角"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.75, Number((z + 0.15).toFixed(2))))}
                className="flex size-8 items-center justify-center font-mono text-base font-bold text-zinc-200 hover:bg-zinc-800 hover:text-white"
                title="放大"
                aria-label="放大"
              >
                +
              </button>
            </div>
          )}

          {/* 左下角圖例 */}
          {nodes.length > 0 && (
            <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-2 rounded-lg border border-white/5 bg-zinc-950/80 px-2.5 py-1.5 text-[0.6875rem] text-zinc-400 backdrop-blur">
              {kindChoices.map((k) => (
                <span key={k} className="inline-flex items-center gap-1">
                  <span
                    className={cn(
                      'inline-block size-2.5 border border-zinc-400',
                      k === 'keystone' || k === 'unlock'
                        ? 'rotate-45'
                        : k === 'abilityMod'
                          ? 'rounded-[2px]'
                          : 'rounded-full'
                    )}
                  />
                  {TALENT_NODE_KIND_META[k].label}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* 右側檢視／編輯／Build 彙總面板 */}
        <aside className="flex min-h-0 flex-col border-t border-white/5 bg-zinc-950/80 lg:border-t-0 lg:border-l">
          {mode === 'edit' && isEditorMode ? (
            selectedNode ? (
              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-zinc-500">{selectedNode.id}</span>
                  <button
                    type="button"
                    onClick={() => deleteNode(selectedNode.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-xs text-rose-300 hover:bg-rose-500/20"
                  >
                    <Trash2 className="size-3.5" />
                    刪除
                  </button>
                </div>

                <Field label="節點名稱">
                  <input
                    className={inputClass}
                    value={selectedNode.name}
                    onChange={(e) => updateNode({ ...selectedNode, name: e.target.value })}
                  />
                </Field>

                <div className="grid grid-cols-2 gap-2">
                  <Field label="節點類型">
                    <select
                      className={inputClass}
                      value={selectedNode.kind}
                      onChange={(e) => {
                        const kind = e.target.value as TalentNodeKind;
                        updateNode({
                          ...selectedNode,
                          kind,
                          cost: TALENT_NODE_KIND_META[kind].defaultCost,
                          exclusiveGroup:
                            kind === 'aura'
                              ? 'aura'
                              : kind === 'ultimate'
                                ? 'ultimate'
                                : kind === 'keystone'
                                  ? 'keystone'
                                  : selectedNode.exclusiveGroup,
                        });
                      }}
                    >
                      {kindChoices.map((k) => (
                        <option key={k} value={k}>
                          {TALENT_NODE_KIND_META[k].label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label={isStarMap ? '所屬勢力象限' : '所屬天賦線'}>
                    <select
                      className={inputClass}
                      value={selectedNode.group || ''}
                      onChange={(e) => updateNode({ ...selectedNode, group: e.target.value })}
                    >
                      {isStarMap
                        ? sectors.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))
                        : LANE_META.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.label}
                            </option>
                          ))}
                    </select>
                  </Field>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Field label={isStarMap ? '星槽消耗' : '天賦點消耗'}>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      disabled={selectedNode.kind === 'unlock'}
                      className={cn(inputClass, 'font-mono disabled:opacity-50')}
                      value={selectedNode.kind === 'unlock' ? 0 : selectedNode.cost}
                      onChange={(e) =>
                        updateNode({ ...selectedNode, cost: Math.max(0, Number(e.target.value) || 0) })
                      }
                    />
                  </Field>
                  <Field label="最大等級">
                    <input
                      type="number"
                      min={1}
                      max={5}
                      className={cn(inputClass, 'font-mono')}
                      value={selectedNode.maxRank}
                      onChange={(e) =>
                        updateNode({ ...selectedNode, maxRank: Math.max(1, Number(e.target.value) || 1) })
                      }
                    />
                  </Field>
                </div>

                {!isStarMap && (
                  <Field label="互斥群組（同組試點僅能選 1）">
                    <div className="space-y-1.5">
                      <input
                        className={cn(inputClass, 'font-mono text-xs')}
                        value={selectedNode.exclusiveGroup || ''}
                        placeholder="留空代表不互斥（如 aura / keystone）"
                        onChange={(e) =>
                          updateNode({ ...selectedNode, exclusiveGroup: e.target.value.trim() || undefined })
                        }
                      />
                      <div className="flex flex-wrap gap-1.5 text-[0.6875rem]">
                        {[
                          { v: '', l: '無' },
                          { v: 'aura', l: 'aura (光環)' },
                          { v: 'ultimate', l: 'ultimate (大招)' },
                          { v: 'keystone', l: 'keystone (基石)' },
                        ].map((opt) => (
                          <button
                            key={opt.l}
                            type="button"
                            onClick={() =>
                              updateNode({ ...selectedNode, exclusiveGroup: opt.v || undefined })
                            }
                            className="rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-zinc-400 hover:border-sky-500/40 hover:text-sky-200"
                          >
                            {opt.l}
                          </button>
                        ))}
                      </div>
                    </div>
                  </Field>
                )}

                <Field label="設計進度">
                  <select
                    className={inputClass}
                    value={selectedNode.status || '靈感提案'}
                    onChange={(e) => updateNode({ ...selectedNode, status: e.target.value as DesignStatus })}
                  >
                    {DESIGN_STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="效果說明">
                  <textarea
                    rows={3}
                    className={inputClass}
                    value={selectedNode.effect}
                    placeholder="填寫數值或機制觸發條件…"
                    onChange={(e) => updateNode({ ...selectedNode, effect: e.target.value })}
                  />
                </Field>

                <Field label="前置節點（滿足任一即可點亮）">
                  <div className="flex flex-wrap gap-1.5">
                    {selectedNode.prereqIds.length === 0 ? (
                      <span className="text-xs text-zinc-500">無（起始節點，可直接點亮）</span>
                    ) : (
                      selectedNode.prereqIds.map((pid) => {
                        const p = nodeMap.get(pid);
                        return (
                          <button
                            key={pid}
                            type="button"
                            onClick={() =>
                              updateNode({
                                ...selectedNode,
                                prereqIds: selectedNode.prereqIds.filter((x) => x !== pid),
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-xs text-zinc-200 hover:border-rose-500/50 hover:text-rose-200"
                            title="點擊移除此連線"
                          >
                            {p?.name || pid}
                            <Unlink className="size-3" />
                          </button>
                        );
                      })
                    )}
                  </div>
                </Field>

                <Field label="備註">
                  <input
                    className={inputClass}
                    value={selectedNode.notes || ''}
                    onChange={(e) => updateNode({ ...selectedNode, notes: e.target.value })}
                  />
                </Field>
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-xs text-zinc-500">
                <Pencil className="mb-2 size-5 text-zinc-600" />
                點選畫布上任意節點以編輯名稱、類型、效果與前置連線；或雙擊空白處新增節點。
              </div>
            )
          ) : (
            /* 試點模式右側：選中節點詳情 ＋ 目前 Build 彙總 */
            <div className="flex min-h-0 flex-1 flex-col divide-y divide-white/5 overflow-y-auto">
              {/* 選中節點卡片 */}
              <div className="p-4">
                {selectedNode ? (
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span
                            className="rounded px-1.5 py-0.5 text-[0.6875rem] font-semibold"
                            style={{
                              color: getNodeAccent(selectedNode),
                              backgroundColor: `${getNodeAccent(selectedNode)}22`,
                            }}
                          >
                            {TALENT_NODE_KIND_META[selectedNode.kind].label}
                          </span>
                          {selectedNode.exclusiveGroup && (
                            <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[0.6875rem] text-amber-200">
                              互斥：{selectedNode.exclusiveGroup}
                            </span>
                          )}
                        </div>
                        <h4 className="mt-1.5 text-base font-bold text-zinc-50">
                          {selectedNode.name || selectedNode.id}
                        </h4>
                      </div>
                      {selectedNode.status && <StatusBadge status={selectedNode.status} />}
                    </div>

                    <p className="text-xs leading-relaxed whitespace-pre-line text-zinc-300">
                      {selectedNode.effect || '尚未填寫效果說明。'}
                    </p>

                    <div className="flex items-center justify-between pt-1 text-xs">
                      <span className="font-mono text-zinc-400">
                        {selectedNode.kind === 'unlock'
                          ? '永久解鎖（不佔星槽）'
                          : `${isStarMap ? '消耗星槽' : '消耗點數'}：${selectedNode.cost} ｜ 等級 ${ranks[selectedNode.id] || 0}/${selectedNode.maxRank}`}
                      </span>
                      <div className="flex gap-1.5">
                        {(ranks[selectedNode.id] || 0) > 0 && (
                          <button
                            type="button"
                            onClick={() => handlePlaytestRefund(selectedNode)}
                            className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-zinc-300 hover:text-white"
                          >
                            退回
                          </button>
                        )}
                        {(ranks[selectedNode.id] || 0) < Math.max(1, selectedNode.maxRank || 1) && (
                          <button
                            type="button"
                            onClick={() => handlePlaytestInvest(selectedNode)}
                            className="inline-flex items-center gap-1 rounded-md bg-sky-500 px-2.5 py-1 font-semibold text-zinc-950 hover:bg-sky-400"
                          >
                            <Check className="size-3" />
                            點亮
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500">
                    點擊任意節點查看效果並試點模擬；右鍵或再次點擊可退回。
                  </p>
                )}
              </div>

              {/* 已啟用 Build 效果清單 */}
              <div className="flex-1 space-y-2 p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-zinc-300">
                  <span>{isStarMap ? '目前啟用星盤效果' : '目前 Build 配點總覽'}</span>
                  <span className="font-mono text-zinc-500">{activeNodes.length} 項</span>
                </div>
                {activeNodes.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/40 p-3 text-xs text-zinc-500">
                    尚未點亮任何節點。從起始節點開始點擊，即時模擬配裝效果。
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {activeNodes.map(({ node, rank }) => (
                      <li
                        key={node.id}
                        onClick={() => setSelectedId(node.id)}
                        className="cursor-pointer rounded-lg border border-white/5 bg-zinc-900/70 p-2.5 transition-colors hover:border-sky-500/40"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-zinc-100">
                            {node.name || node.id}
                            {node.maxRank > 1 && (
                              <span className="ml-1 font-mono text-sky-300">
                                ({rank}/{node.maxRank})
                              </span>
                            )}
                          </span>
                          <span
                            className="shrink-0 rounded px-1.5 py-0.5 text-[0.625rem] font-semibold"
                            style={{
                              color: getNodeAccent(node),
                              backgroundColor: `${getNodeAccent(node)}20`,
                            }}
                          >
                            {TALENT_NODE_KIND_META[node.kind].short}
                          </span>
                        </div>
                        {node.effect && (
                          <p className="mt-1 line-clamp-2 text-[0.7rem] leading-relaxed text-zinc-400">
                            {node.effect}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );

  if (expanded) {
    return (
      <>
        <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm" onClick={() => setExpanded(false)} />
        {content}
      </>
    );
  }
  return content;
}

/** 輔助：由資料庫勢力陣列整理出五象限星盤的 5 個扇區定義 */
export function buildStarSectors(factions: FactionRecord[]): StarSectorMeta[] {
  const sorted = [...factions].sort((a, b) => a.sortOrder - b.sortOrder);
  const list: StarSectorMeta[] = sorted.slice(0, 5).map((f) => ({
    id: f.id,
    name: f.name,
    color: f.accentColor || '#38bdf8',
  }));
  while (list.length < 5) {
    const idx = list.length + 1;
    list.push({
      id: `F${idx}`,
      name: '第五勢力（規劃中）',
      color: '#22c55e',
    });
  }
  return list;
}
