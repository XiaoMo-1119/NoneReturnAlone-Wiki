import { cn } from '../lib/cn';
import { DAMAGE_TYPE_META, DAMAGE_TYPES, type DamageType } from '../types/schema';

/** 物理／魔法的小標籤；沒有設定就不顯示 */
export function DamageTypeTag({ type, className }: { type: DamageType | undefined; className?: string }) {
  if (!type) return null;
  const { label, color, desc } = DAMAGE_TYPE_META[type];
  return (
    <span
      title={desc}
      className={cn('rounded border px-1.5 py-px text-[0.6875rem] font-medium whitespace-nowrap', className)}
      style={{ color, borderColor: `${color}55`, backgroundColor: `${color}14` }}
    >
      {label}
    </span>
  );
}

/** 選物理或魔法；再按一次目前的選項會清空 */
export function DamageTypePicker({ value, onChange }: { value: DamageType | undefined; onChange: (v: DamageType | undefined) => void }) {
  return (
    <div role="group" aria-label="攻擊屬於哪一種" className="space-y-1.5">
      <span className="text-xs font-medium text-zinc-300">吃哪一種攻擊</span>
      <div className="flex flex-wrap gap-2">
        {DAMAGE_TYPES.map((t) => {
          const { label, color, desc } = DAMAGE_TYPE_META[t];
          const on = value === t;
          return (
            <button
              key={t}
              type="button"
              title={desc}
              aria-pressed={on}
              onClick={() => onChange(on ? undefined : t)}
              style={on ? { color, backgroundColor: `${color}22`, borderColor: `${color}aa` } : undefined}
              className={cn(
                'rounded-lg border px-3 py-1.5 text-sm transition-colors',
                on ? 'font-semibold' : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
              )}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
