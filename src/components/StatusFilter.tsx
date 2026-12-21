import { useEffect, useRef, useState } from 'react';
import {
  BadgeCheck,
  Ban,
  Check,
  ChevronDown,
  CircleDashed,
  FlaskConical,
  Layers,
  Lightbulb,
  MessagesSquare,
  PencilLine,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '../lib/cn';
import { DESIGN_STATUS_OPTIONS } from '../types/schema';

const STATUS_ICON: Record<string, { icon: LucideIcon; color: string }> = {
  ALL: { icon: Layers, color: 'text-sky-400' },
  尚未設計: { icon: CircleDashed, color: 'text-zinc-400' },
  靈感提案: { icon: Lightbulb, color: 'text-indigo-400' },
  討論中: { icon: MessagesSquare, color: 'text-amber-400' },
  初稿完成: { icon: PencilLine, color: 'text-teal-400' },
  等待測試: { icon: FlaskConical, color: 'text-blue-400' },
  已定案: { icon: BadgeCheck, color: 'text-emerald-400' },
  已廢棄: { icon: Ban, color: 'text-rose-500' },
};

function StatusIcon({ status }: { status: string }) {
  const meta = STATUS_ICON[status] || STATUS_ICON.ALL;
  const Icon = meta.icon;
  return <Icon className={cn('size-4 shrink-0', meta.color)} />;
}

/** 設計進度篩選：跟勢力按鈕同風格的下拉選單 */
export function StatusFilter({
  value,
  onChange,
  counts,
  total,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  counts: Map<string, number>;
  total: number;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const active = value !== 'ALL';
  const items: { key: string; label: string; count: number }[] = [
    { key: 'ALL', label: '全部進度', count: total },
    ...DESIGN_STATUS_OPTIONS.map((st) => ({ key: st, label: st, count: counts.get(st) || 0 })),
  ];

  return (
    <div ref={ref} className={cn('relative', className)}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="篩選設計進度"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors',
          active
            ? 'border-sky-500/60 bg-sky-500/10 text-zinc-50'
            : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700 hover:text-zinc-100'
        )}
      >
        <StatusIcon status={value} />
        <span>{active ? value : '全部進度'}</span>
        <ChevronDown className={cn('size-4 text-zinc-500 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <ul
          role="listbox"
          className="absolute right-0 z-30 mt-2 w-48 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/95 p-1 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.8)] backdrop-blur"
        >
          {items.map((it) => {
            const selected = value === it.key;
            return (
              <li key={it.key}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(it.key);
                    setOpen(false);
                  }}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors',
                    selected ? 'bg-sky-500/15 text-zinc-50' : 'text-zinc-300 hover:bg-zinc-800/70 hover:text-zinc-100',
                    it.count === 0 && !selected && 'text-zinc-500'
                  )}
                >
                  <StatusIcon status={it.key} />
                  <span className="flex-1">{it.label}</span>
                  <span className="font-mono text-xs tabular-nums opacity-60">{it.count}</span>
                  <Check className={cn('size-3.5 text-sky-400', !selected && 'invisible')} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
