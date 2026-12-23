import { memo } from 'react';
import type { TalentNodeDef } from '../../types/schema';
import { RADIUS, bandPath, getNodeRadius, mixHex } from './graph';
import { glyphFor } from './NodeGlyph';

export type NodeState = 'active' | 'available' | 'locked' | 'edit';

const STEEL = '#5a6478';

/** 各顏色共用的漸層：光暈、點亮時的金屬框與內底 */
export function NodeColorDefs({ uid, colors }: { uid: string; colors: string[] }) {
  return (
    <>
      <linearGradient id={`${uid}-steel`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#4a5266" />
        <stop offset="0.5" stopColor="#262b38" />
        <stop offset="1" stopColor="#363d4e" />
      </linearGradient>
      <radialGradient id={`${uid}-ink`} cx="0.5" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#1d2230" />
        <stop offset="1" stopColor="#090b12" />
      </radialGradient>
      {colors.map((c) => {
        const k = c.slice(1);
        return (
          <g key={c}>
            <radialGradient id={`${uid}-halo-${k}`}>
              <stop offset="0.3" stopColor={c} stopOpacity="0.55" />
              <stop offset="0.6" stopColor={c} stopOpacity="0.16" />
              <stop offset="1" stopColor={c} stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`${uid}-frame-${k}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={mixHex(c, '#ffffff', 0.65)} />
              <stop offset="0.45" stopColor={c} />
              <stop offset="1" stopColor={mixHex(c, '#05060a', 0.45)} />
            </linearGradient>
            <radialGradient id={`${uid}-core-${k}`} cx="0.5" cy="0.95" r="1">
              <stop offset="0" stopColor={mixHex(c, '#0b0d15', 0.25)} />
              <stop offset="0.55" stopColor={mixHex(c, '#0b0d15', 0.7)} />
              <stop offset="1" stopColor="#0b0d15" />
            </radialGradient>
          </g>
        );
      })}
    </>
  );
}

const points = (r: number, count: number, startDeg: number) =>
  Array.from({ length: count }, (_, i) => {
    const a = ((startDeg + (360 / count) * i) * Math.PI) / 180;
    return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
  }).join(' ');

/** 依節點類型決定外形：圓＝基礎／光環／星槽、六角＝大招／勢力變體、方＝職業技能、切角方＝改造／詞條、菱形＝基石／解鎖 */
function Shape({ kind, r, ...rest }: { kind: TalentNodeDef['kind']; r: number } & React.SVGProps<SVGPolygonElement> & React.SVGProps<SVGCircleElement>) {
  if (kind === 'ultimate') return <polygon points={points(r, 6, -90)} strokeLinejoin="round" {...rest} />;
  if (kind === 'variant') return <polygon points={points(r, 6, 0)} strokeLinejoin="round" {...rest} />;
  if (kind === 'abilityMod' || kind === 'affix') return <polygon points={points(r * 1.04, 8, 22.5)} strokeLinejoin="round" {...rest} />;
  if (kind === 'skill') return <polygon points={points(r * 1.18, 4, 45)} strokeLinejoin="round" {...rest} />;
  if (kind === 'keystone' || kind === 'unlock')
    return <polygon points={points(r, 4, -90)} strokeLinejoin="round" {...rest} />;
  return <circle r={r} {...rest} />;
}

/** 光環的核心圓比外框內縮多少 */
const AURA_INSET = 13;
const AURA_ARC = bandPath(-78, 18, RADIUS.aura - 7.5, RADIUS.aura - 2.5);

/** 特殊節點的外圍裝飾 */
function Ornament({ kind, r, color, lit }: { kind: TalentNodeDef['kind']; r: number; color: string; lit: boolean }) {
  const stroke = { fill: 'none', stroke: color, strokeOpacity: lit ? 0.85 : 0.35, strokeWidth: 1.2 };
  if (kind === 'ultimate') {
    return (
      <>
        <polygon points={points(r + 7, 6, -90)} strokeLinejoin="round" {...stroke} />
        {[-90, 90].map((d) => (
          <polygon key={d} points="0,-6 4,0 0,6 -4,0" fill={color} opacity={lit ? 1 : 0.5} transform={`translate(0 ${d > 0 ? r + 7 : -r - 7})`} />
        ))}
      </>
    );
  }
  if (kind === 'mastery') return <circle r={r + 7} {...stroke} />;
  if (kind === 'variant') {
    return (
      <>
        <polygon points={points(r + 7, 6, 0)} strokeLinejoin="round" {...stroke} />
        {[-1, 1].map((d) => (
          <polygon key={d} points="-6,0 0,4 6,0 0,-4" fill={color} opacity={lit ? 1 : 0.5} transform={`translate(${d * (r + 7)} 0)`} />
        ))}
      </>
    );
  }
  if (kind === 'keystone') {
    const o = r + 8;
    return (
      <>
        <polygon points={points(o, 4, -90)} strokeLinejoin="round" {...stroke} />
        {[
          [0, -o],
          [o, 0],
          [0, o],
          [-o, 0],
        ].map(([x, y]) => (
          <polygon key={`${x},${y}`} points="0,-6 6,0 0,6 -6,0" fill={color} opacity={lit ? 1 : 0.5} transform={`translate(${x} ${y})`} />
        ))}
      </>
    );
  }
  if (kind === 'aura') {
    return (
      <>
        {/* 圓形外框：深色底盤、細環，三段等寬圓環之間各嵌一顆菱形 */}
        <circle r={r + 1} fill="#000" opacity={0.55} cy={4} />
        <circle r={r} fill="#090b12" stroke={color} strokeOpacity={lit ? 0.9 : 0.45} strokeWidth={1.3} />
        {[0, 120, 240].map((d) => (
          <g key={d} fill={color} transform={`rotate(${d})`}>
            <path d={AURA_ARC} opacity={lit ? 1 : 0.6} />
            <polygon points={`0,${-r - 2} 5,${-r + 5} 0,${-r + 12} -5,${-r + 5}`} fill={lit ? '#ffffff' : color} />
          </g>
        ))}
      </>
    );
  }
  if (kind === 'starSlot') {
    return (
      <>
        {[0, 90, 180, 270].map((d) => (
          <path key={d} d={`M -5 ${-r - 1} L 0 ${-r - 10} L 5 ${-r - 1} Z`} fill={color} opacity={lit ? 0.95 : 0.45} transform={`rotate(${d})`} />
        ))}
      </>
    );
  }
  return null;
}

interface TalentNodeViewProps {
  uid: string;
  node: TalentNodeDef;
  /** 節點下方顯示的名稱 */
  label: string;
  /** 自訂圖示的實際網址 */
  iconUrl?: string;
  /** 沒有自訂圖示時改放的徽記圖片（勢力變體用） */
  emblem?: string;
  x: number;
  y: number;
  color: string;
  state: NodeState;
  rank: number;
  selected: boolean;
  /** 連線拖曳時游標停在此節點上，以及能不能接 */
  linkTarget?: 'ok' | 'blocked';
  /** 正在拉線但不能接到這裡 */
  dimmed: boolean;
  /** 大招改造還沒接到大招 */
  loose: boolean;
  /** 顯示拉線把手（編輯模式） */
  showHandle: boolean;
  /** 起點節點可用鍵盤點亮（試點模式） */
  focusable: boolean;
}

export const TalentNodeView = memo(function TalentNodeView({
  uid,
  node,
  label,
  iconUrl,
  emblem,
  x,
  y,
  color,
  state,
  rank,
  selected,
  linkTarget,
  dimmed,
  loose,
  showHandle,
  focusable,
}: TalentNodeViewProps) {
  const r = getNodeRadius(node);
  /** 本體大小；光環的外框算在半徑內，本體較小 */
  const body = node.kind === 'aura' ? r - AURA_INSET : r;
  const key = color.slice(1);
  const lit = state === 'active';
  const locked = state === 'locked';
  const big = node.kind === 'ultimate' || node.kind === 'keystone';
  const maxRank = Math.max(1, node.maxRank || 1);
  const Glyph = glyphFor(node.kind, node.icon);
  const glyphSize = body * (node.kind === 'keystone' ? 0.8 : node.kind === 'unlock' ? 0.78 : 1);
  const glyphColor = lit ? '#ffffff' : locked ? '#8791a6' : mixHex(color, '#ffffff', 0.45);
  const clipId = `${uid}-clip-${node.id}`;
  const slotCost = node.kind !== 'unlock' && node.cost > 1 ? node.cost : 0;

  return (
    <g
      data-node-id={node.id}
      transform={`translate(${x} ${y})`}
      className="talent-node cursor-pointer outline-none"
      tabIndex={focusable ? 0 : undefined}
      role={focusable ? 'button' : undefined}
      aria-label={focusable ? label : undefined}
      aria-pressed={focusable ? lit : undefined}
      opacity={dimmed ? 0.35 : undefined}
    >
      {/* 光暈 */}
      {(lit || state === 'available') && (
        <circle
          r={r * (lit ? 2.3 : 1.9)}
          fill={`url(#${uid}-halo-${key})`}
          opacity={lit ? 1 : undefined}
          className={lit ? undefined : 'talent-pulse'}
          pointerEvents="none"
        />
      )}
      {(selected || linkTarget) && (
        <circle
          r={r + 16}
          fill={linkTarget === 'blocked' ? '#fb718526' : linkTarget ? '#34d39926' : '#22d3ee14'}
          stroke={linkTarget === 'blocked' ? '#fb7185' : linkTarget ? '#34d399' : '#67e8f9'}
          strokeWidth={1.6}
          strokeDasharray={linkTarget ? undefined : '6 5'}
          pointerEvents="none"
        />
      )}

      {loose && (
        <g pointerEvents="none">
          <circle r={r + 8} fill="none" stroke="#fb7185" strokeWidth={1.6} strokeDasharray="5 5" />
          <text y={-r - 17} textAnchor="middle" fontSize={15} fontWeight={600} fill="#fda4af" stroke="#070910" strokeWidth={5} strokeLinejoin="round" paintOrder="stroke">
            還沒接到大招
          </text>
        </g>
      )}

      <g className="talent-body" opacity={locked ? 0.85 : 1}>
        <Ornament kind={node.kind} r={r} color={locked ? STEEL : color} lit={lit} />
        {/* 投影、金屬框、內底 */}
        <Shape kind={node.kind} r={body + 1} fill="#000" opacity={0.55} transform="translate(0 4)" />
        <Shape kind={node.kind} r={body} fill={lit ? `url(#${uid}-frame-${key})` : `url(#${uid}-steel)`} stroke="#05060a" strokeWidth={1.5} />
        <Shape
          kind={node.kind}
          r={body - (big ? 5 : 3.6)}
          fill={lit ? `url(#${uid}-core-${key})` : `url(#${uid}-ink)`}
          stroke={lit ? mixHex(color, '#ffffff', 0.4) : locked ? '#1a1e29' : color}
          strokeOpacity={lit ? 0.9 : 0.75}
          strokeWidth={1.3}
        />
        {/* 圖示 */}
        {emblem ? (
          <image
            href={emblem}
            x={-body * 0.68}
            y={-body * 0.68}
            width={body * 1.36}
            height={body * 1.36}
            opacity={locked ? 0.6 : 1}
            pointerEvents="none"
          />
        ) : Glyph ? (
          <Glyph
            x={-glyphSize / 2}
            y={-glyphSize / 2}
            width={glyphSize}
            height={glyphSize}
            color={glyphColor}
            strokeWidth={big ? 1.6 : 1.8}
            pointerEvents="none"
          />
        ) : (
          <>
            <clipPath id={clipId}>
              <Shape kind={node.kind} r={body - (big ? 6 : 4.6)} />
            </clipPath>
            <image
              href={iconUrl}
              x={-body}
              y={-body}
              width={body * 2}
              height={body * 2}
              preserveAspectRatio="xMidYMid slice"
              clipPath={`url(#${clipId})`}
              opacity={locked ? 0.45 : 1}
              pointerEvents="none"
            />
          </>
        )}
      </g>

      {/* 等級／消耗 */}
      {maxRank > 1 && (
        <g transform={`translate(0 ${r + 1})`} pointerEvents="none">
          <rect x={-15} y={-8} width={30} height={16} rx={8} fill="#090b12" stroke={locked ? '#363d4e' : color} strokeWidth={1.1} />
          <text y={0.5} textAnchor="middle" dominantBaseline="central" fontSize={10.5} fontWeight={700} fill={lit ? '#fff' : '#a8b0c0'}>
            {rank}/{maxRank}
          </text>
        </g>
      )}
      {slotCost > 0 && (
        <g transform={`translate(${r * 0.78} ${-r * 0.78})`} pointerEvents="none">
          <circle r={9.5} fill="#090b12" stroke={locked ? '#363d4e' : color} strokeWidth={1.2} />
          <text y={0.5} textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight={700} fill="#eef2f7">
            {slotCost}
          </text>
        </g>
      )}

      {/* 名稱 */}
      <text
        y={r + (big ? 35 : node.kind === 'starSlot' ? 29 : 23) + (maxRank > 1 ? 5 : 0)}
        textAnchor="middle"
        fontSize={big ? 20 : 18}
        fontWeight={big || lit ? 700 : 500}
        fill={lit ? '#ffffff' : locked ? '#98a1b4' : '#dfe3ea'}
        stroke="#070910"
        strokeWidth={5}
        strokeLinejoin="round"
        paintOrder="stroke"
        pointerEvents="none"
      >
        {label}
      </text>

      {/* 拉線把手：從這裡拖到另一個節點建立連線，拖到空白處長出新節點 */}
      <g data-link-handle={node.id} className={showHandle ? 'cursor-crosshair' : 'talent-handle cursor-crosshair'}>
        <rect x={r - 6} y={-16} width={40} height={32} fill="transparent" />
        <line x1={r + 2} x2={r + 12} stroke="#34d399" strokeWidth={2} />
        <circle cx={r + 21} r={10} fill="#0b1a16" stroke="#34d399" strokeWidth={1.6} />
        <path d={`M ${r + 16.5} 0 H ${r + 25.5} M ${r + 21} -4.5 V 4.5`} stroke="#6ee7b7" strokeWidth={1.8} strokeLinecap="round" />
      </g>
    </g>
  );
});
