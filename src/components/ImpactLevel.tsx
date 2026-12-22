import { IMPACT_LEVELS, type ImpactLevel, type LevelMeta } from '../types/schema';
import { cn } from '../lib/cn';

/** 0～3 級的單選按鈕；再按一次目前的等級會清空（尚未設定） */
export function LevelPicker({
  label,
  hint,
  metas,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  metas: Record<ImpactLevel, LevelMeta>;
  value: ImpactLevel | undefined;
  onChange: (v: ImpactLevel | undefined) => void;
}) {
  return (
    <div role="group" aria-label={label} className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-zinc-300">{label}</span>
        <span className="text-[0.6875rem] text-zinc-500">{value === undefined ? hint : metas[value].example}</span>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {IMPACT_LEVELS.map((lv) => {
          const meta = metas[lv];
          const on = value === lv;
          return (
            <button
              key={lv}
              type="button"
              aria-pressed={on}
              title={meta.example}
              onClick={() => onChange(on ? undefined : lv)}
              style={on ? { color: meta.color, backgroundColor: `${meta.color}22`, borderColor: `${meta.color}aa` } : undefined}
              className={cn(
                'flex flex-col items-center rounded-lg border px-1 py-1.5 transition-colors',
                on ? 'font-semibold' : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
              )}
            >
              <span className="font-mono text-base leading-tight font-bold">{lv}</span>
              <span className="text-[0.6875rem] whitespace-nowrap">{meta.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
