import { useEffect, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { cn } from '../lib/cn';
import { CLASS_META, CLASS_OPTIONS, type ClassType } from '../types/schema';

/** 六大職業圖標（24×24 線條圖示，顏色跟隨 currentColor） */
const CLASS_PATHS: Record<Exclude<ClassType, ''>, React.ReactNode> = {
  // 守護者：盾牌
  Guardian: (
    <>
      <path d="M12 2.8 19.5 5.6v5.6c0 4.7-3.1 8.4-7.5 10-4.4-1.6-7.5-5.3-7.5-10V5.6z" />
      <path d="M12 6.6 15.6 8v3.4c0 2.6-1.5 4.7-3.6 5.7-2.1-1-3.6-3.1-3.6-5.7V8z" />
    </>
  ),
  // 征服者：交叉雙劍
  Conqueror: (
    <>
      <path d="M4 4l10.5 10.5" />
      <path d="M20 4 9.5 14.5" />
      <path d="M12.5 17.5l5-5" />
      <path d="M6.5 12.5l5 5" />
      <path d="M15.5 15.5 20 20" />
      <path d="M8.5 15.5 4 20" />
    </>
  ),
  // 追獵者：三道爪痕
  Predator: (
    <>
      <path d="M6.5 3.5c1.6 4.8 1.4 10.4-1.5 16" />
      <path d="M12.5 3c1.6 5 1.4 11-1.5 17.5" />
      <path d="M18.5 3.5c1.6 4.8 1.4 10.4-1.5 16" />
    </>
  ),
  // 秘法師：法球與星芒
  Arcanist: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 6.2l1.6 4.2 4.2 1.6-4.2 1.6L12 17.8l-1.6-4.2L6.2 12l4.2-1.6z" />
    </>
  ),
  // 救贖使：聖光之心
  Redeemer: (
    <>
      <path d="M12 20.5s-7.5-4.6-7.5-10.4A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 2.5c0 5.8-7.5 10.4-7.5 10.4z" />
      <path d="M12 10.5v6" />
      <path d="M9 13.5h6" />
      <path d="M9.5 3.6h5" />
    </>
  ),
  // 戰術家：羅盤準星
  Tactician: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22" />
      <path d="M12 7.5l2.2 4.5-2.2 4.5-2.2-4.5z" />
    </>
  ),
};

export function ClassIcon({ cls, className }: { cls: ClassType | string; className?: string }) {
  const paths = CLASS_PATHS[cls as Exclude<ClassType, ''>];
  if (!paths) return null;
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('size-4 shrink-0', className)}
    >
      {paths}
    </svg>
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
      <ClassIcon cls={cls!} className={size === 'md' ? 'size-3.5' : 'size-3'} />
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
                  <ClassIcon cls={c} className="size-4" />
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
