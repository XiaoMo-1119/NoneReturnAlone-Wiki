import { useEffect, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { cn } from '../lib/cn';
import { CLASS_META, CLASS_OPTIONS, type ClassType } from '../types/schema';

/** 六大職業圖標：使用 public/images/classes/<職業英文>.png（彩色、透明背景） */
export function ClassIcon({ cls, className }: { cls: ClassType | string; className?: string }) {
  if (!cls || !CLASS_META[cls as Exclude<ClassType, ''>]) return null;
  return (
    <img
      src={`./images/classes/${cls}.png`}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={cn('size-4 shrink-0 object-contain', className)}
    />
  );
}

/** 職業徽章：圖標 + 中文名（可選英文） */
export function ClassBadge({
  cls,
  size = 'sm',
  showEnglish = false,
  className,
}: {
  cls: ClassType | string | undefined;
  size?: 'sm' | 'md';
  showEnglish?: boolean;
  className?: string;
}) {
  const meta = cls ? CLASS_META[cls as Exclude<ClassType, ''>] : undefined;
  if (!meta) return null;
  return (
    <span
      title={`${meta.zh} ${meta.en}`}
      className={cn(
        'inline-flex items-center gap-1 rounded-md border font-medium whitespace-nowrap',
        size === 'md' ? 'px-2 py-0.5 text-xs' : 'px-1.5 py-0.5 text-[0.6875rem]',
        className
      )}
      style={{ color: meta.color, borderColor: `${meta.color}55`, backgroundColor: `${meta.color}1a` }}
    >
      <ClassIcon cls={cls!} className={size === 'md' ? 'size-6' : 'size-5'} />
      {meta.zh}
      {showEnglish && <span className="font-display tracking-wider opacity-70">{meta.en}</span>}
    </span>
  );
}

/** 職業選擇器（每個角色只有一個職業） */
export function ClassPicker({
  value,
  editable,
  onChange,
  size = 'sm',
}: {
  value: ClassType | undefined;
  editable: boolean;
  onChange?: (next: ClassType) => void;
  size?: 'sm' | 'md';
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!editable) return value ? <ClassBadge cls={value} size={size} /> : null;

  return (
    <div ref={ref} className="relative inline-flex">
      <button
        type="button"
        aria-label="選擇職業"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'inline-flex items-center gap-1 rounded-md transition-colors',
          !value &&
            'border border-dashed border-zinc-600 bg-zinc-950 px-2 py-0.5 text-xs text-zinc-300 hover:border-sky-400 hover:text-sky-200'
        )}
      >
        {value ? <ClassBadge cls={value} size={size} /> : <span>選擇職業</span>}
        <ChevronDown className="size-3 text-zinc-500" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute top-full left-0 z-40 mt-1.5 w-52 overflow-hidden rounded-lg border border-zinc-700 bg-zinc-900 p-1 shadow-xl"
        >
          {CLASS_OPTIONS.map((c) => {
            const meta = CLASS_META[c];
            return (
              <button
                key={c}
                type="button"
                role="menuitem"
                onClick={() => {
                  onChange?.(c);
                  setOpen(false);
                }}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-zinc-800',
                  value === c && 'bg-zinc-800'
                )}
              >
                <span style={{ color: meta.color }}>
                  <ClassIcon cls={c} className="size-6" />
                </span>
                <span className="text-zinc-100">{meta.zh}</span>
                <span className="ml-auto font-display text-[0.6875rem] tracking-wider text-zinc-500">{meta.en}</span>
              </button>
            );
          })}
          {value && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onChange?.('');
                setOpen(false);
              }}
              className="mt-1 flex w-full items-center gap-2.5 rounded-md border-t border-zinc-800 px-2.5 py-1.5 text-left text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
            >
              <X className="size-3.5" />
              清除職業
            </button>
          )}
        </div>
      )}
    </div>
  );
}
