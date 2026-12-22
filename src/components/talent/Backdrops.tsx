import { memo, useMemo } from 'react';
import type { TalentNodeDef, TalentNodeKind } from '../../types/schema';
import { arcPath, bandPath, LANE_META, polarToXY, STAR_RINGS, type StarSectorMeta } from './graph';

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
            <image href={`./images/factions/${s.id}_icon.png`} x={icon.x - 19} y={icon.y - 19} width={38} height={38} />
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

const TIERS: Array<{ kind: TalentNodeKind; label: string; note?: string; color: string }> = [
  { kind: 'aura', label: '團隊光環', note: '3 選 1', color: '#22d3ee' },
  { kind: 'ultimate', label: '職業大招', note: '3 選 1', color: '#e879f9' },
  { kind: 'abilityMod', label: '大招改造', color: '#c084fc' },
  { kind: 'keystone', label: '核心基石', note: '3 選 1', color: '#f59e0b' },
];

/** 職業樹底圖：三路光柱、各層級光帶（跟著節點實際高度走）與頂端職業徽記 */
export const ClassTreeBackdrop = memo(function ClassTreeBackdrop({
  uid,
  nodes,
  color,
  crest,
  crestIcon,
  bottom,
}: {
  uid: string;
  nodes: TalentNodeDef[];
  color: string;
  crest: { x: number; y: number };
  crestIcon?: string;
  bottom: number;
}) {
  const tiers = useMemo(
    () =>
      TIERS.flatMap((t) => {
        const ys = nodes.filter((n) => n.kind === t.kind).map((n) => n.y);
        // 同類節點散在不同高度時就不畫層級帶，避免誤導
        if (ys.length === 0 || Math.max(...ys) - Math.min(...ys) > 80) return [];
        return [{ ...t, y: ys.reduce((a, b) => a + b, 0) / ys.length }];
      }),
    [nodes]
  );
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
        <radialGradient id={`${uid}-crest`}>
          <stop offset="0" stopColor={color} stopOpacity="0.5" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
        {tiers.map((t) => (
          <g key={t.kind}>
            <linearGradient id={`${uid}-tier-${t.kind}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor={t.color} stopOpacity="0" />
              <stop offset="0.12" stopColor={t.color} stopOpacity="1" />
              <stop offset="0.88" stopColor={t.color} stopOpacity="1" />
              <stop offset="1" stopColor={t.color} stopOpacity="0" />
            </linearGradient>
          </g>
        ))}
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

      {tiers.map((t) => (
        <g key={t.kind}>
          <rect x={-150} y={t.y - 62} width={1300} height={124} fill={`url(#${uid}-tier-${t.kind})`} opacity={0.05} />
          <rect x={-150} y={t.y - 62} width={1300} height={1} fill={`url(#${uid}-tier-${t.kind})`} opacity={0.32} />
          <rect x={-150} y={t.y + 61} width={1300} height={1} fill={`url(#${uid}-tier-${t.kind})`} opacity={0.18} />
          <text x={20} y={t.y - (t.note ? 4 : -6)} textAnchor="end" fontSize={18} fontWeight={600} letterSpacing="0.08em" fill={t.color} opacity={0.9}>
            {t.label}
          </text>
          {t.note && (
            <text x={20} y={t.y + 19} textAnchor="end" fontSize={15} letterSpacing="0.08em" fill={t.color} opacity={0.6}>
              {t.note}
            </text>
          )}
        </g>
      ))}

      {LANE_META.map((lane) => (
        <text key={lane.id} x={lane.x} y={bottom - 8} textAnchor="middle" fontSize={17} letterSpacing="0.5em" fill={color} opacity={0.6}>
          {lane.label}
        </text>
      ))}

      {/* 頂端職業徽記 */}
      <circle cx={crest.x} cy={crest.y} r={95} fill={`url(#${uid}-crest)`} />
      <circle cx={crest.x} cy={crest.y} r={46} fill="#090b12" stroke={color} strokeWidth={2} />
      <circle cx={crest.x} cy={crest.y} r={39} fill="none" stroke={color} strokeOpacity={0.4} strokeDasharray="1.5 5" strokeWidth={2} />
      {crestIcon && <image href={crestIcon} x={crest.x - 27} y={crest.y - 27} width={54} height={54} />}
    </g>
  );
});
