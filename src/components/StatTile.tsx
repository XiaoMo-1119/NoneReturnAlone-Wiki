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
}: {
  label: string;
  value?: string;
  unit: string;
  text?: boolean;
  icon?: LucideIcon;
  color?: string;
}) {
  // 數字用該欄圖示的顏色；0 顯示為黯淡灰色
  const num = value ? Number(value.replace(/[%\s]/g, '')) : NaN;
  const valueColor = value && color && num !== 0 ? color : undefined;
  return (
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5">
      <div className="flex items-center gap-1.5 text-[0.6875rem] text-zinc-400">
        {Icon && (
          <span
            className="flex size-6 shrink-0 items-center justify-center rounded-md"
            style={{ color, backgroundColor: `${color}1f` }}
          >
            <Icon className="size-3.5" />
          </span>
        )}
        {label}
      </div>
      <div className="mt-1 flex items-baseline gap-1.5 tabular-nums">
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
        {value && unit && <span className="font-mono text-[0.6875rem] text-zinc-500">{unit}</span>}
      </div>
    </div>
  );
}
