import { cn } from '../lib/cn';
import { CLASS_RATINGS, GRADES, GRADE_COLOR, type ClassRatings, type RatingKey } from '../types/schema';

const CX = 150;
const CY = 118;
const R = 80;
/** 由正上方順時針：傷害、生存（右上）、輔助（右下）、控制（左下）、機動（左上） */
const AXIS_ORDER: RatingKey[] = ['damage', 'survival', 'support', 'control', 'mobility'];
const AXES = AXIS_ORDER.map((key, i) => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / AXIS_ORDER.length;
  return { key, label: CLASS_RATINGS.find((r) => r.key === key)!.label, dx: Math.cos(a), dy: Math.sin(a) };
});
const ring = (radii: number[]) => AXES.map((a, i) => `${(CX + a.dx * radii[i]).toFixed(1)},${(CY + a.dy * radii[i]).toFixed(1)}`).join(' ');

/** 五項能力的雷達圖：最外圈是 S、最靠中心是 F，還沒評的項目落在中心 */
export function ClassRadar({ ratings, color, className }: { ratings: ClassRatings | undefined; color: string; className?: string }) {
  const radii = AXES.map((a) => {
    const g = ratings?.[a.key];
    return g ? (R * (GRADES.length - GRADES.indexOf(g))) / GRADES.length : 0;
  });
  return (
    <svg
      viewBox="0 0 300 222"
      role="img"
      aria-label={`能力評級：${AXES.map((a) => `${a.label} ${ratings?.[a.key] ?? '未評'}`).join('、')}`}
      className={className}
    >
      {GRADES.map((g, i) => (
        <polygon
          key={g}
          points={ring(AXES.map(() => (R * (GRADES.length - i)) / GRADES.length))}
          fill={i === 0 ? 'rgb(9 10 14 / 0.55)' : 'none'}
          stroke="#fff"
          strokeOpacity={i === 0 ? 0.28 : 0.08}
        />
      ))}
      {AXES.map((a) => (
        <line key={a.key} x1={CX} y1={CY} x2={CX + a.dx * R} y2={CY + a.dy * R} stroke="#fff" strokeOpacity={0.1} />
      ))}
      {radii.some(Boolean) && (
        <>
          <polygon points={ring(radii)} fill={color} fillOpacity={0.28} stroke={color} strokeWidth={2} strokeLinejoin="round" />
          {AXES.map((a, i) => radii[i] > 0 && <circle key={a.key} cx={CX + a.dx * radii[i]} cy={CY + a.dy * radii[i]} r={3.5} fill={color} />)}
        </>
      )}
      {AXES.map((a) => {
        const grade = ratings?.[a.key];
        const side = Math.abs(a.dx) < 0.01 ? 0 : a.dy > 0 ? 0 : Math.sign(a.dx);
        return (
          <text
            key={a.key}
            x={CX + a.dx * (R + 11)}
            y={CY + a.dy * R + (a.dy > 0 ? 24 : side === 0 ? -11 : 5)}
            textAnchor={side === 0 ? 'middle' : side > 0 ? 'start' : 'end'}
            className="fill-zinc-300 text-[14px]"
          >
            {a.label}
            <tspan dx={6} className={cn('text-[19px] font-bold', !grade && 'fill-zinc-600')} style={grade ? { fill: GRADE_COLOR[grade] } : undefined}>
              {grade ?? '—'}
            </tspan>
          </text>
        );
      })}
    </svg>
  );
}

/** 每項選 S～F；再按一次目前的等級會清空 */
export function RatingFields({ value, onChange }: { value: ClassRatings | undefined; onChange: (next: ClassRatings) => void }) {
  return (
    <div role="group" aria-label="能力評級" className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-zinc-300">能力評級（雷達圖）</span>
        <span className="text-[0.6875rem] text-zinc-500">再按一次可以清空</span>
      </div>
      <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/50 p-3">
        {CLASS_RATINGS.map(({ key, label }) => (
          <div key={key} role="group" aria-label={label} className="grid grid-cols-[2.5rem_repeat(7,1fr)] items-center gap-1.5">
            <span className="text-sm text-zinc-300">{label}</span>
            {GRADES.map((g) => {
              const on = value?.[key] === g;
              const color = GRADE_COLOR[g];
              return (
                <button
                  key={g}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${label} ${g}`}
                  onClick={() => {
                    const next = { ...value };
                    if (on) delete next[key];
                    else next[key] = g;
                    onChange(next);
                  }}
                  style={on ? { color, backgroundColor: `${color}22`, borderColor: `${color}aa` } : undefined}
                  className={cn(
                    'rounded-lg border py-1 text-sm font-bold transition-colors',
                    !on && 'border-zinc-700 bg-zinc-900 text-zinc-500 hover:text-zinc-200'
                  )}
                >
                  {g}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
