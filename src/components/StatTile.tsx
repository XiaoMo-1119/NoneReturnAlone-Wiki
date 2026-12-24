import type { LucideIcon } from 'lucide-react';
import { cn } from '../lib/cn';

/** 數值方格：職業與敵人頁共用 */
export function StatTile({
  label,
  value,
  unit,
  text = false,
  icon: Icon,
  color,
  unitColor,
  compact = false,
}: {
  label: string;
  value?: string;
  unit: string;
  text?: boolean;
  icon?: LucideIcon;
  color?: string;
  /** 單位也跟著上色，例如衝擊等級的名稱；數值是 0 時維持黯淡 */
  unitColor?: string;
  /** 一排三格的窄方格：手機上縮小邊距與圖示，讓標題維持一行 */
  compact?: boolean;
}) {
  // 數字用該欄圖示的顏色；0 顯示為黯淡灰色
  const num = value ? Number(value.replace(/[%\s]/g, '')) : NaN;
  const valueColor = value && color && num !== 0 ? color : undefined;
  return (
    <div className={cn('rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5', compact && 'max-sm:px-2.5')}>
      <div className={cn('flex items-center gap-1.5 text-[0.6875rem] text-zinc-400', compact && 'min-h-6 whitespace-nowrap max-sm:gap-1')}>
        {Icon && (
          <span
            className={cn(
              'flex size-6 shrink-0 items-center justify-center rounded-md bg-[color-mix(in_srgb,currentColor_12%,transparent)]',
              compact && 'max-sm:size-3.5 max-sm:bg-transparent'
            )}
            style={{ color }}
          >
            <Icon className="size-3.5" />
          </span>
        )}
        {label}
      </div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5 tabular-nums">
        <span
          className={cn(
            'font-bold',
            text ? 'text-lg' : 'font-display font-mono text-2xl',
            !value ? 'text-zinc-600' : num === 0 ? 'text-zinc-500' : 'text-zinc-50'
          )}
          style={valueColor ? { color: valueColor } : undefined}
        >
          {value || '—'}
        </span>
        {value && unit && (
          <span className="font-mono text-[0.6875rem] whitespace-nowrap text-zinc-500" style={unitColor && num !== 0 ? { color: unitColor } : undefined}>
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}
