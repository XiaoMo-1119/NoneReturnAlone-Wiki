import React, { useEffect, useRef, useState } from 'react';
import { Plus, Upload, X } from 'lucide-react';
import { cn } from '../lib/cn';
import { ROLE_OPTIONS, type DesignStatus, type RoleType } from '../types/schema';
import type { PendingBinaryUpload } from '../lib/storage';

export function resolveAssetUrl(
  path: string | undefined,
  pendingUploads: Map<string, PendingBinaryUpload>
): string {
  if (!path) return '';
  const pending = pendingUploads.get(path);
  if (pending) return pending.previewUrl;
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  return `./${path.replace(/^\/+/, '')}`;
}

export function StatusBadge({ status, className }: { status: DesignStatus | string; className?: string }) {
  const styles: Record<string, string> = {
    已定案: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    等待測試: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    初稿完成: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
    討論中: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    靈感提案: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    尚未設計: 'bg-zinc-800 text-zinc-400 border-zinc-700',
    已廢棄: 'bg-rose-500/15 text-rose-300 border-rose-500/30 line-through',
  };
  const label = status || '未標記';
  return (
    <span
      className={cn(
        'inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        styles[label] || 'bg-zinc-800 text-zinc-400 border-zinc-700',
        className
      )}
    >
      {label}
    </span>
  );
}

export function RoleBadge({ role, subtle = false }: { role: RoleType | string; subtle?: boolean }) {
  if (!role) return null;
  const styles: Record<string, string> = {
    Tank: subtle
      ? 'bg-blue-500/10 text-blue-300 border-blue-500/20'
      : 'bg-blue-500/15 text-blue-200 border-blue-500/35',
    DPS: subtle
      ? 'bg-rose-500/10 text-rose-300 border-rose-500/20'
      : 'bg-rose-500/15 text-rose-200 border-rose-500/35',
    Sup: subtle
      ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
      : 'bg-emerald-500/15 text-emerald-200 border-emerald-500/35',
    CC: subtle
      ? 'bg-violet-500/10 text-violet-300 border-violet-500/20'
      : 'bg-violet-500/15 text-violet-200 border-violet-500/35',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold',
        styles[role] || 'bg-zinc-800 text-zinc-300 border-zinc-700'
      )}
    >
      {role}
    </span>
  );
}

export function RoleMultiSelect({
  roles,
  editable,
  onChange,
  size = 'sm',
}: {
  roles: Exclude<RoleType, ''>[];
  editable: boolean;
  onChange?: (next: RoleType[]) => void;
  size?: 'sm' | 'md';
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const remaining = ROLE_OPTIONS.filter((r) => !roles.includes(r));

  const roleStyleMap: Record<string, string> = {
    Tank: 'bg-blue-500/15 text-blue-200 border-blue-500/35',
    DPS: 'bg-rose-500/15 text-rose-200 border-rose-500/35',
    Sup: 'bg-emerald-500/15 text-emerald-200 border-emerald-500/35',
    CC: 'bg-violet-500/15 text-violet-200 border-violet-500/35',
  };

  const roleDotMap: Record<string, string> = {
    Tank: 'bg-blue-400',
    DPS: 'bg-rose-400',
    Sup: 'bg-emerald-400',
    CC: 'bg-violet-400',
  };

  if (!editable) {
    if (roles.length === 0) return null;
    return (
      <div className="inline-flex flex-wrap items-center gap-1">
        {roles.map((r, i) => (
          <RoleBadge key={r} role={r} subtle={i > 0} />
        ))}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative inline-flex flex-wrap items-center gap-1.5">
      {roles.map((r) => (
        <span
          key={r}
          className={cn(
            'inline-flex items-center gap-1 rounded border font-mono font-semibold',
            size === 'md' ? 'px-2 py-0.5 text-xs' : 'px-1.5 py-0.5 text-[11px]',
            roleStyleMap[r] || 'bg-zinc-800 text-zinc-200 border-zinc-700'
          )}
        >
          <span>{r}</span>
          <button
            type="button"
            aria-label={`移除定位 ${r}`}
            onClick={() => onChange?.(roles.filter((x) => x !== r))}
            className="rounded p-0.5 opacity-70 transition-opacity hover:bg-black/25 hover:opacity-100"
          >
            <X className="size-2.5" />
          </button>
        </span>
      ))}

      {remaining.length > 0 && (
        <button
          type="button"
          aria-label="新增角色定位"
          onClick={() => setOpen((v) => !v)}
          className={cn(
            'inline-flex items-center gap-0.5 rounded border border-dashed border-zinc-600 bg-zinc-950 font-medium text-zinc-300 transition-colors hover:border-sky-400 hover:bg-sky-500/10 hover:text-sky-200',
            size === 'md' ? 'px-2 py-0.5 text-xs' : 'px-1.5 py-0.5 text-[11px]'
          )}
        >
          <Plus className="size-3" />
          {roles.length === 0 && <span>新增定位</span>}
        </button>
      )}

      {open && remaining.length > 0 && (
        <div
          role="menu"
          className="absolute top-full left-0 z-40 mt-1.5 min-w-[7.5rem] overflow-hidden rounded-lg border border-zinc-700 bg-zinc-900 p-1 shadow-xl"
        >
          {remaining.map((r) => (
            <button
              key={r}
              type="button"
              role="menuitem"
              onClick={() => {
                const next = [...roles, r];
                onChange?.(next);
                if (remaining.length <= 1) setOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left font-mono text-xs font-semibold text-zinc-200 transition-colors hover:bg-zinc-800"
            >
              <span className={cn('size-2 rounded-full', roleDotMap[r] || 'bg-zinc-400')} />
              <span>{r}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const MOUSE_KEYS: Record<string, { part: 'L' | 'R' | 'M' | 'M4' | 'M5'; label: string }> = {
  LMB: { part: 'L', label: '左鍵' },
  M1: { part: 'L', label: '左鍵' },
  RMB: { part: 'R', label: '右鍵' },
  M2: { part: 'R', label: '右鍵' },
  MMB: { part: 'M', label: '滾輪' },
  M3: { part: 'M', label: '滾輪' },
  M4: { part: 'M4', label: '側鍵 4' },
  MB4: { part: 'M4', label: '側鍵 4' },
  M5: { part: 'M5', label: '側鍵 5' },
  MB5: { part: 'M5', label: '側鍵 5' },
};

const LIT = '#f4c25a';
const DIM = 'rgb(255 255 255 / 0.07)';
const EDGE = 'rgb(255 255 255 / 0.28)';

/** 滑鼠圖示：左右鍵、滾輪與兩顆側鍵，觸發的那一顆會發亮 */
function MouseGlyph({ part }: { part: 'L' | 'R' | 'M' | 'M4' | 'M5' }) {
  const on = (p: string) => (part === p ? LIT : DIM);
  return (
    <svg viewBox="0 0 40 52" className="h-12 w-10 overflow-visible" aria-hidden="true">
      <defs>
        <filter id="mouse-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {/* body */}
      <path d="M20 2C10 2 5 9 5 19v14c0 10 6 17 15 17s15-7 15-17V19C35 9 30 2 20 2z" fill="rgb(255 255 255 / 0.03)" stroke={EDGE} strokeWidth="1.4" />
      {/* left / right buttons */}
      <path d="M19.2 3.2C11 3.6 6.4 10 6.4 19v1.6h12.8z" fill={on('L')} filter={part === 'L' ? 'url(#mouse-glow)' : undefined} />
      <path d="M20.8 3.2C29 3.6 33.6 10 33.6 19v1.6H20.8z" fill={on('R')} filter={part === 'R' ? 'url(#mouse-glow)' : undefined} />
      <path d="M20 3v17.6M5.6 20.6h28.8" stroke={EDGE} strokeWidth="1" />
      {/* wheel */}
      <rect x="17.6" y="8" width="4.8" height="9" rx="2.4" fill={part === 'M' ? LIT : '#15171e'} stroke={EDGE} strokeWidth="1" filter={part === 'M' ? 'url(#mouse-glow)' : undefined} />
      {/* side buttons (left flank): M5 forward (upper), M4 back (lower) */}
      <rect x="1.2" y="23" width="4.4" height="7" rx="1.6" fill={part === 'M5' ? LIT : '#15171e'} stroke={EDGE} strokeWidth="1" filter={part === 'M5' ? 'url(#mouse-glow)' : undefined} />
      <rect x="1.2" y="31.5" width="4.4" height="7" rx="1.6" fill={part === 'M4' ? LIT : '#15171e'} stroke={EDGE} strokeWidth="1" filter={part === 'M4' ? 'url(#mouse-glow)' : undefined} />
    </svg>
  );
}

/** 被動技能：常駐運轉的符文環 */
function PassiveGlyph() {
  return (
    <svg viewBox="0 0 40 40" className="size-11" aria-hidden="true">
      <g className="origin-center animate-[spin_18s_linear_infinite]" style={{ transformBox: 'fill-box' }}>
        <circle cx="20" cy="20" r="17" fill="none" stroke="rgb(228 180 68 / 0.55)" strokeWidth="1.2" strokeDasharray="3 4" />
      </g>
      <path d="M20 6l12 7v14l-12 7-12-7V13z" fill="rgb(228 180 68 / 0.08)" stroke="rgb(228 180 68 / 0.7)" strokeWidth="1.2" />
      <path d="M20 12.5c1.2 3.7 3.8 6.3 7.5 7.5-3.7 1.2-6.3 3.8-7.5 7.5-1.2-3.7-3.8-6.3-7.5-7.5 3.7-1.2 6.3-3.8 7.5-7.5z" fill="#f4df97" />
    </svg>
  );
}

/**
 * 技能前方的大型按鍵提示（約兩行高的方格）
 * - 滑鼠鍵：滑鼠圖示，觸發鍵發亮
 * - 鍵盤鍵：立體鍵帽
 * - 被動：符文環
 * - 終極技：外圈加上金色光暈與 ULT 標記
 */
export function KeybindBadge({ keybind, type }: { keybind: string; type?: string }) {
  const key = (keybind || '').trim().toUpperCase();
  const isUlt = type === '終極';
  const isPassive = !key && type === '被動';
  const mouse = MOUSE_KEYS[key];

  return (
    <div
      className={cn(
        'relative flex size-[4.5rem] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border',
        isUlt
          ? 'border-sky-300/60 bg-gradient-to-b from-sky-400/20 to-sky-900/20 shadow-[0_0_22px_-4px_rgb(228_180_68/0.75)]'
          : 'border-white/10 bg-gradient-to-b from-zinc-800/70 to-zinc-950/80'
      )}
      title={mouse ? `滑鼠${mouse.label}（${key}）` : isPassive ? '被動技能（常駐生效）' : key || undefined}
    >
      {isUlt && (
        <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full border border-sky-300/60 bg-zinc-950 px-1.5 font-display text-[9px] font-bold tracking-widest text-sky-200">
          ULT
        </span>
      )}

      {isPassive ? (
        <>
          <PassiveGlyph />
          <span className="text-[10px] font-medium text-sky-200/80">被動</span>
        </>
      ) : mouse ? (
        <>
          <MouseGlyph part={mouse.part} />
          <span className="text-[10px] font-medium text-zinc-300">{mouse.label}</span>
        </>
      ) : (
        <span
          className={cn(
            'flex items-center justify-center rounded-lg border border-white/15 border-b-[4px] border-b-black/60 bg-gradient-to-b from-zinc-600 to-zinc-800 font-display font-bold text-zinc-50 shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_2px_6px_rgb(0_0_0/0.5)]',
            key.length <= 1 ? 'size-11 text-xl' : key.length <= 3 ? 'h-10 min-w-11 px-1.5 text-sm' : 'h-9 min-w-12 px-1.5 text-[10px] tracking-wide',
            !key && 'text-zinc-500',
            isUlt && 'from-sky-500 to-sky-700 text-zinc-950 border-sky-200/50'
          )}
        >
          {key || '—'}
        </span>
      )}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          'flex max-h-[90dvh] w-full animate-fade-up flex-col overflow-hidden rounded-xl border border-zinc-700/70 bg-zinc-900 shadow-2xl shadow-black/60',
          maxWidth
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-zinc-800 px-5 py-4">
          <div>
            <h2 className="text-balance text-base font-semibold text-zinc-100">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-zinc-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉視窗"
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-zinc-800 bg-zinc-950/50 px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = '確認刪除',
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      maxWidth="max-w-md"
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-zinc-700 bg-zinc-800 px-3.5 py-1.5 text-sm font-medium text-zinc-200 hover:bg-zinc-700"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-rose-500"
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-pretty text-sm text-zinc-300">{description}</p>
    </Modal>
  );
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-zinc-300">{label}</span>
        {hint && <span className="text-[11px] text-zinc-500">{hint}</span>}
      </div>
      {children}
    </label>
  );
}

export const inputClass =
  'w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500';

export function ImageDropzone({
  label = '拖曳圖片到這裡，或點擊選擇圖檔',
  accept = 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml',
  onFile,
  compact = false,
}: {
  label?: string;
  accept?: string;
  onFile: (file: File) => void;
  compact?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = React.useState(false);

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (file && file.type.startsWith('image/')) {
      onFile(file);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      onClick={() => inputRef.current?.click()}
      className={cn(
        'flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed text-center transition-colors',
        dragging
          ? 'border-sky-400 bg-sky-500/10 text-sky-200'
          : 'border-zinc-700 bg-zinc-950/70 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200',
        compact ? 'px-3 py-3' : 'px-4 py-6'
      )}
    >
      <Upload className={cn('mb-1.5 text-zinc-400', compact ? 'size-4' : 'size-5')} />
      <span className="text-xs font-medium">{label}</span>
      <span className="mt-0.5 text-[11px] text-zinc-500">支援 PNG / JPG / WebP / GIF / SVG</span>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
    </div>
  );
}

/** 全站共用：卷軸風格的頁首（眉標 + 金色標題 + 說明 + 右側動作） */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex animate-fade-up flex-col gap-4 pt-2 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div className="mb-2 flex items-center gap-2 font-display text-[11px] font-semibold tracking-[0.3em] text-sky-400/90 uppercase">
          <span className="h-px w-6 bg-sky-400/60" />
          {eyebrow}
        </div>
        <h1 className="font-serif text-balance text-3xl font-bold text-zinc-50 sm:text-4xl">{title}</h1>
        {description && (
          <p className="mt-2 max-w-2xl text-pretty text-sm leading-relaxed text-zinc-400">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** 品牌徽記：盾形外框裡的一盞燈火（呼應「無人獨歸」） */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="bm-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6e2a4" />
          <stop offset="1" stopColor="#c9962a" />
        </linearGradient>
        <radialGradient id="bm-f" cx="0.5" cy="0.6" r="0.5">
          <stop offset="0" stopColor="#fff6d8" />
          <stop offset="1" stopColor="#e4b444" />
        </radialGradient>
      </defs>
      <path d="M16 3.5l10 5.2v8.1c0 6.4-4.3 10.6-10 11.7C10.3 27.4 6 23.2 6 16.8V8.7z" fill="none" stroke="url(#bm-g)" strokeWidth="1.5" />
      <path d="M16 3.5v25" stroke="url(#bm-g)" strokeWidth="0.6" opacity="0.35" />
      <path d="M16 10.2c2.4 2.5 3.5 4.6 3.5 6.3a3.5 3.5 0 0 1-7 0c0-1.7 1.1-3.8 3.5-6.3z" fill="url(#bm-f)" />
      <circle cx="16" cy="17" r="1.2" fill="#fffbe9" />
    </svg>
  );
}
