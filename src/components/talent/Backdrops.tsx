import { memo, useMemo } from 'react';
import { Swords } from 'lucide-react';
import type { TalentNodeDef, TalentNodeKind } from '../../types/schema';
import { factionEmblem, arcPath, bandPath, CREST_RADIUS, LANE_META, mixHex, polarToXY, taperedArc, STAR_RINGS, type StarSectorMeta } from './graph';

/** 固定種子亂數，避免重繪時閃爍 */
const seeded = (i: number, k: number) => {
  const s = Math.sin(i * k + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const STARS = Array.from({ length: 150 }, (_, i) => {
  const size = seeded(i, 419.2);
  const { x, y } = polarToXY(seeded(i, 127.1) * 360, 40 + Math.sqrt(seeded(i, 269.5)) * 440);
  return { x, y, r: 0.6 + size * size * 1.7, o: 0.18 + size * 0.5 };
});

const SPARKLES = Array.from({ length: 14 }, (_, i) => {
  const { x, y } = polarToXY(i * 25.7 + 9, 90 + seeded(i, 91.3) * 370);
  return { x, y, s: 3.5 + seeded(i, 53.9) * 5 };
});

/** 星盤底圖：五勢力星雲、刻度環與勢力名環帶、中央晶核 */
export const StarMapBackdrop = memo(function StarMapBackdrop({ uid, sectors }: { uid: string; sectors: StarSectorMeta[] }) {
  return (
    <g pointerEvents="none">
      <defs>
        {sectors.map((s, i) => (
          <g key={s.id}>
            <radialGradient id={`${uid}-nebula-${i}`}>
              <stop offset="0" stopColor={s.color} stopOpacity="0.26" />
              <stop offset="0.55" stopColor={s.color} stopOpacity="0.09" />
              <stop offset="1" stopColor={s.color} stopOpacity="0" />
            </radialGradient>
          </g>
        ))}
        <radialGradient id={`${uid}-core`}>
          <stop offset="0" stopColor="#a5f3fc" stopOpacity="0.5" />
          <stop offset="0.35" stopColor="#38bdf8" stopOpacity="0.18" />
          <stop offset="1" stopColor="#6366f1" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-disc`}>
          <stop offset="0" stopColor="#0f1424" />
          <stop offset="0.7" stopColor="#090c16" />
          <stop offset="1" stopColor="#070910" />
        </radialGradient>
        <clipPath id={`${uid}-disc-clip`}>
          <circle r={484} />
        </clipPath>
      </defs>

      <circle r={484} fill={`url(#${uid}-disc)`} />
      <g clipPath={`url(#${uid}-disc-clip)`}>
        {sectors.map((s, i) => {
          const c = polarToXY(-90 + i * 72, 315);
          return <circle key={s.id} cx={c.x} cy={c.y} r={270} fill={`url(#${uid}-nebula-${i})`} />;
        })}
        {STARS.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#dbeafe" opacity={s.o} />
        ))}
        {SPARKLES.map(({ x, y, s }, i) => (
          <path
            key={i}
            d={`M 0 ${-s} Q ${s * 0.12} ${-s * 0.12} ${s} 0 Q ${s * 0.12} ${s * 0.12} 0 ${s} Q ${-s * 0.12} ${s * 0.12} ${-s} 0 Q ${-s * 0.12} ${-s * 0.12} 0 ${-s} Z`}
            transform={`translate(${x} ${y})`}
            fill="#e0f2fe"
            opacity={0.55}
          />
        ))}
      </g>

      {/* 星軌 */}
      {STAR_RINGS.map((r, i) => (
        <circle key={r} r={r} fill="none" stroke="#a9b8d4" strokeOpacity={0.16} strokeWidth={i % 2 ? 1 : 1.4} strokeDasharray={i % 2 ? '2 7' : undefined} />
      ))}

      {/* 象限分隔線 */}
      {sectors.map((s, i) => {
        const deg = -126 + i * 72;
        const [a, b] = [polarToXY(deg, 78), polarToXY(deg, 484)];
        const m = polarToXY(deg, 484);
        return (
          <g key={s.id}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#a9b8d4" strokeOpacity={0.2} />
            <polygon points="0,-7 5,0 0,7 -5,0" fill="#0b0e18" stroke="#c7d2e6" strokeOpacity={0.6} transform={`translate(${m.x} ${m.y}) rotate(${deg + 90})`} />
          </g>
        );
      })}

      {/* 刻度環 */}
      {Array.from({ length: 120 }, (_, i) => {
        const deg = i * 3;
        const long = i % 5 === 0;
        const [a, b] = [polarToXY(deg, 484), polarToXY(deg, long ? 472 : 478)];
        return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#c7d2e6" strokeOpacity={long ? 0.42 : 0.2} />;
      })}
      <circle r={484} fill="none" stroke="#c7d2e6" strokeOpacity={0.32} strokeWidth={1.4} />

      {/* 勢力名環帶 */}
      {sectors.map((s, i) => {
        const mid = -90 + i * 72;
        const flip = Math.sin((mid * Math.PI) / 180) > 0.3;
        const r = flip ? 519 : 504;
        const icon = polarToXY(mid, 512);
        // 下半圈反向走弧線，文字才不會上下顛倒
        const left = flip ? arcPath(mid + 33, mid + 4, r, 0) : arcPath(mid - 33, mid - 4, r);
        const right = flip ? arcPath(mid - 4, mid - 33, r, 0) : arcPath(mid + 4, mid + 33, r);
        return (
          <g key={s.id}>
            <path d={bandPath(mid - 35.2, mid + 35.2, 492, 532)} fill={s.color} fillOpacity={0.09} stroke={s.color} strokeOpacity={0.35} />
            <path id={`${uid}-name-${i}`} d={left} fill="none" />
            <path id={`${uid}-en-${i}`} d={right} fill="none" />
            <text fontSize={23} fontWeight={700} fill={s.color} letterSpacing="0.18em" className="font-serif">
              <textPath href={`#${uid}-name-${i}`} startOffset="50%" textAnchor="middle">
                {s.name}
              </textPath>
            </text>
            <text fontSize={15} fontWeight={600} fill={s.color} fillOpacity={0.8} letterSpacing="0.1em" className="font-display">
              <textPath href={`#${uid}-en-${i}`} startOffset="50%" textAnchor="middle">
                {(s.englishName || '').toUpperCase()}
              </textPath>
            </text>
            <circle cx={icon.x} cy={icon.y} r={30} fill="#0a0d16" stroke={s.color} strokeWidth={1.6} />
            <circle cx={icon.x} cy={icon.y} r={25} fill={s.color} fillOpacity={0.1} stroke={s.color} strokeOpacity={0.3} />
            <image href={factionEmblem(s.id)} x={icon.x - 19} y={icon.y - 19} width={38} height={38} />
          </g>
        );
      })}

      {/* 中央晶核 */}
      <circle r={125} fill={`url(#${uid}-core)`} />
      <circle r={64} fill="#080b14" stroke="#67e8f9" strokeOpacity={0.5} strokeWidth={1.4} />
      <circle r={57} fill="none" stroke="#67e8f9" strokeOpacity={0.25} strokeDasharray="1.5 5" strokeWidth={2} />
      <image href="./logo.png" x={-44} y={-44} width={88} height={88} />
    </g>
  );
});

const TIER_KINDS: Array<{ kind: TalentNodeKind; label: string; color: string }> = [
  { kind: 'skill', label: '職業技能', color: '#60a5fa' },
  { kind: 'aura', label: '團隊光環', color: '#22d3ee' },
  { kind: 'ultimate', label: '終極技能', color: '#e879f9' },
  { kind: 'keystone', label: '核心基石', color: '#f59e0b' },
];

/** 同類節點上下相距在這個範圍內算同一層，更遠就另成一層 */
const TIER_GAP = 100;
const TIER_PAD = 62;
/** 區塊左右留白；同一層的節點左右隔太遠會拆成兩塊 */
const ZONE_PAD = 112;
const ZONE_GAP = 220;
/** 兩層重疊超過這個高度，就不能各自佔滿整排 */
const MAX_OVERLAP = 30;
/** 改造離上一個節點超過這個高度，就不算在同一層裡 */
const MOD_REACH = 180;

/** 把排序好的節點依間距切成一段一段 */
function splitByGap(nodes: TalentNodeDef[], axis: 'x' | 'y', gap: number): TalentNodeDef[][] {
  const runs: TalentNodeDef[][] = [];
  for (const n of [...nodes].sort((a, b) => a[axis] - b[axis])) {
    const run = runs[runs.length - 1];
    if (run && n[axis] - run[run.length - 1][axis] <= gap) run.push(n);
    else runs.push([n]);
  }
  return runs;
}

/**
 * 依節點實際位置標出每一層：
 * 獨占一排的畫成整排色帶；和別種節點混在同一高度的，改畫只圍住自己的區塊。
 */
function buildTiers(nodes: TalentNodeDef[]) {
  const groupSize = new Map<string, number>();
  for (const n of nodes) {
    if (n.exclusiveGroup) groupSize.set(n.exclusiveGroup, (groupSize.get(n.exclusiveGroup) || 0) + 1);
  }
  /** 大招這一層連同掛在下面的改造一起圍起來 */
  const withMods = (row: TalentNodeDef[]) => {
    if (row[0].kind !== 'ultimate') return row;
    const all = [...row];
    for (const n of all) {
      for (const m of nodes) {
        if (m.kind === 'abilityMod' && m.prereqIds.includes(n.id) && !all.includes(m) && Math.abs(m.y - n.y) <= MOD_REACH) all.push(m);
      }
    }
    return all;
  };
  const extent = (row: TalentNodeDef[]) => {
    const ys = row.map((n) => n.y);
    return { top: Math.min(...ys) - TIER_PAD, bottom: Math.max(...ys) + TIER_PAD };
  };
  const rows = TIER_KINDS.flatMap((meta) =>
    splitByGap(nodes.filter((n) => n.kind === meta.kind), 'y', TIER_GAP).map((row) => ({ ...meta, row, ...extent(withMods(row)) }))
  );

  const bands = [];
  const zones = [];
  for (const r of rows) {
    const mixed = rows.some((o) => o !== r && Math.min(o.bottom, r.bottom) - Math.max(o.top, r.top) > MAX_OVERLAP);
    if (!mixed) {
      const group = r.row[0].exclusiveGroup;
      const total = group && r.row.every((n) => n.exclusiveGroup === group) ? groupSize.get(group)! : 0;
      bands.push({ ...r, note: total > 1 ? `${total} 選 1` : '' });
      continue;
    }
    for (const part of splitByGap(r.row, 'x', ZONE_GAP)) {
      const left = part[0].x - ZONE_PAD;
      zones.push({ ...r, ...extent(part), left, width: part[part.length - 1].x + ZONE_PAD - left });
    }
  }
  return { bands, zones };
}

/** 層級帶（職業技能／光環／大招／基石，改造併在大招裡），拖曳節點時即時跟著移動 */
export function TierBands({ uid, nodes }: { uid: string; nodes: TalentNodeDef[] }) {
  const { bands, zones } = useMemo(() => buildTiers(nodes), [nodes]);
  return (
    <g pointerEvents="none">
      <defs>
        {TIER_KINDS.map((t) => (
          <linearGradient key={t.kind} id={`${uid}-tier-${t.kind}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={t.color} stopOpacity="0" />
            <stop offset="0.12" stopColor={t.color} stopOpacity="1" />
            <stop offset="0.88" stopColor={t.color} stopOpacity="1" />
            <stop offset="1" stopColor={t.color} stopOpacity="0" />
          </linearGradient>
        ))}
      </defs>
      {bands.map((t) => {
        const fill = `url(#${uid}-tier-${t.kind})`;
        const mid = (t.top + t.bottom) / 2;
        return (
          <g key={`${t.kind}-${t.row[0].id}`} data-tier={t.kind}>
            <rect x={-150} y={t.top} width={1300} height={t.bottom - t.top} fill={fill} opacity={0.05} />
            <rect x={-150} y={t.top} width={1300} height={1} fill={fill} opacity={0.32} />
            <rect x={-150} y={t.bottom - 1} width={1300} height={1} fill={fill} opacity={0.18} />
            <text x={20} y={mid + (t.note ? -4 : 6)} textAnchor="end" fontSize={18} fontWeight={600} letterSpacing="0.08em" fill={t.color} opacity={0.9}>
              {t.label}
            </text>
            {t.note && (
              <text x={20} y={mid + 19} textAnchor="end" fontSize={15} letterSpacing="0.08em" fill={t.color} opacity={0.6}>
                {t.note}
              </text>
            )}
          </g>
        );
      })}
      {zones.map((t) => (
        <g key={`${t.kind}-${t.left}-${t.top}`} data-tier={t.kind}>
          <rect x={t.left} y={t.top - 8} width={t.width} height={t.bottom - t.top + 8} rx={18} fill={t.color} fillOpacity={0.045} stroke={t.color} strokeOpacity={0.24} />
          <text x={t.left + 12} y={t.top + 11} fontSize={14} fontWeight={600} letterSpacing="0.06em" fill={t.color} opacity={0.85}>
            {t.label}
          </text>
        </g>
      ))}
    </g>
  );
}

/** 左右超過這個距離就算另一排 */
const COLUMN_GAP = 60;
const COLUMN_KINDS: Array<{ kind: TalentNodeKind; label: string; color: string; note?: string }> = [
  { kind: 'minor', label: '小節點', color: '#94a3b8' },
  { kind: 'affix', label: '詞條', color: '#a78bfa' },
  { kind: 'variant', label: '勢力變體', color: '#cbd5e1', note: '需星盤權限' },
  { kind: 'keystone', label: '核心基石', color: '#f59e0b' },
];
const COLUMN_PAD = 62;

/** 武器專精樹的直欄標示：位置跟著節點走，和別種節點混在一起時只留標題 */
export function TierColumns({ nodes }: { nodes: TalentNodeDef[] }) {
  const columns = useMemo(() => {
    const cols = COLUMN_KINDS.flatMap((meta) =>
      splitByGap(nodes.filter((n) => n.kind === meta.kind), 'x', COLUMN_GAP).map((run) => ({
        ...meta,
        key: `${meta.kind}-${run[0].id}`,
        left: run[0].x - COLUMN_PAD,
        right: run[run.length - 1].x + COLUMN_PAD,
        rowTop: Math.min(...run.map((n) => n.y)),
        pick: run.length > 1 && run[0].exclusiveGroup && run.every((n) => n.exclusiveGroup === run[0].exclusiveGroup) ? `${run.length} 選 1` : '',
      }))
    );
    return cols.map((c) => ({
      ...c,
      mixed: cols.some((o) => o !== c && Math.min(o.right, c.right) - Math.max(o.left, c.left) > MAX_OVERLAP),
    }));
  }, [nodes]);
  if (nodes.length === 0) return null;
  const top = Math.min(...nodes.map((n) => n.y)) - 134;
  const bottom = Math.max(...nodes.map((n) => n.y)) + 92;
  return (
    <g pointerEvents="none">
      {columns.map((c) => {
        const y = c.mixed ? c.rowTop - 62 : top + 24;
        return (
          <g key={c.key} data-tier={c.kind}>
            {!c.mixed && (
              <rect x={c.left} y={top} width={c.right - c.left} height={bottom - top} rx={18} fill={c.color} fillOpacity={0.04} stroke={c.color} strokeOpacity={0.16} />
            )}
            <text x={(c.left + c.right) / 2} y={y} textAnchor="middle" fontSize={17} fontWeight={600} letterSpacing="0.08em" fill={c.color} opacity={0.9}>
              {c.label}
            </text>
            {!c.mixed &&
              [c.pick, c.note].filter(Boolean).map((line, i) => (
                <text key={line} x={(c.left + c.right) / 2} y={y + 20 + i * 18} textAnchor="middle" fontSize={13} letterSpacing="0.06em" fill={c.color} opacity={0.65}>
                  {line}
                </text>
              ))}
          </g>
        );
      })}
    </g>
  );
}

/** 一道頭尾收尖、半徑微微內旋的弧光；轉 180 度再畫一次就成對環繞 */
const SWIRL = taperedArc(95, 215, CREST_RADIUS + 5, 6.5, 9);

/** 徽記用的漸層與發光濾鏡 */
function CrestDefs({ uid, color }: { uid: string; color: string }) {
  return (
    <>
      <linearGradient id={`${uid}-swirl`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={mixHex(color, '#ffffff', 0.5)} />
        <stop offset="1" stopColor={mixHex(color, '#0b0d15', 0.2)} />
      </linearGradient>
      <filter id={`${uid}-crest-glow`} x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur in="SourceGraphic" stdDeviation="9" result="wide" />
        <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="near" />
        <feMerge>
          <feMergeNode in="wide" />
          <feMergeNode in="near" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <radialGradient id={`${uid}-crest`}>
        <stop offset="0" stopColor={color} stopOpacity="0.32" />
        <stop offset="1" stopColor={color} stopOpacity="0" />
      </radialGradient>
    </>
  );
}

/** 樹的起點徽記：不加框，圖標發光，外圍兩道弧光環繞 */
function Crest({ uid, at, icon }: { uid: string; at: { x: number; y: number }; icon?: string }) {
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      <circle r={CREST_RADIUS * 1.7} fill={`url(#${uid}-crest)`} />
      <path d={SWIRL} fill={`url(#${uid}-swirl)`} opacity={0.8} />
      <path d={SWIRL} fill={`url(#${uid}-swirl)`} opacity={0.5} transform="rotate(180)" />
      {icon && <image href={icon} x={-58} y={-58} width={116} height={116} filter={`url(#${uid}-crest-glow)`} />}
    </g>
  );
}

/** 武器專精樹底圖：橫向光帶與左端武器徽記 */
export const WeaponTreeBackdrop = memo(function WeaponTreeBackdrop({
  uid,
  color,
  crest,
  crestIcon,
  right,
}: {
  uid: string;
  color: string;
  crest: { x: number; y: number };
  crestIcon?: string;
  right: number;
}) {
  const width = right - crest.x;
  return (
    <g pointerEvents="none">
      <defs>
        <radialGradient id={`${uid}-flow`}>
          <stop offset="0" stopColor={color} stopOpacity="0.13" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
        <CrestDefs uid={uid} color={color} />
      </defs>
      <ellipse cx={crest.x} cy={crest.y} rx={width * 0.9} ry={420} fill={`url(#${uid}-flow)`} />
      {STARS.map((s, i) => (
        <circle key={i} cx={crest.x + width / 2 + s.x * (width / 960)} cy={crest.y + s.y * 0.7} r={s.r} fill="#dbeafe" opacity={s.o * 0.5} />
      ))}
      <Crest uid={uid} at={crest} icon={crestIcon} />
      {!crestIcon && <Swords x={crest.x - 30} y={crest.y - 30} width={60} height={60} color={mixHex(color, '#ffffff', 0.3)} strokeWidth={1.4} />}
    </g>
  );
});

/** 職業樹底圖：三路光柱與頂端職業徽記 */
export const ClassTreeBackdrop = memo(function ClassTreeBackdrop({
  uid,
  color,
  crest,
  crestIcon,
  bottom,
}: {
  uid: string;
  color: string;
  crest: { x: number; y: number };
  crestIcon?: string;
  bottom: number;
}) {
  const top = crest.y;

  return (
    <g pointerEvents="none">
      <defs>
        <linearGradient id={`${uid}-beam`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={color} stopOpacity="0" />
          <stop offset="0.5" stopColor={color} stopOpacity="0.11" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${uid}-fade`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.18" stopColor="#fff" />
          <stop offset="0.85" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id={`${uid}-beam-mask`} maskUnits="userSpaceOnUse" x={0} y={top} width={1000} height={bottom - top}>
          <rect x={0} y={top} width={1000} height={bottom - top} fill={`url(#${uid}-fade)`} />
        </mask>
        <CrestDefs uid={uid} color={color} />
      </defs>

      {crestIcon && <image href={crestIcon} x={180} y={(top + bottom) / 2 - 320} width={640} height={640} opacity={0.035} />}
      <g mask={`url(#${uid}-beam-mask)`}>
        {LANE_META.map((lane) => (
          <rect key={lane.id} x={lane.x - 150} y={top} width={300} height={bottom - top} fill={`url(#${uid}-beam)`} />
        ))}
        {STARS.map((s, i) => (
          <circle key={i} cx={500 + s.x * 1.05} cy={(top + bottom) / 2 + s.y * ((bottom - top) / 960)} r={s.r} fill="#dbeafe" opacity={s.o * 0.55} />
        ))}
      </g>

      {LANE_META.map((lane) => (
        <text key={lane.id} x={lane.x} y={bottom - 8} textAnchor="middle" fontSize={17} letterSpacing="0.5em" fill={color} opacity={0.6}>
          {lane.label}
        </text>
      ))}

      <Crest uid={uid} at={crest} icon={crestIcon} />
    </g>
  );
});
