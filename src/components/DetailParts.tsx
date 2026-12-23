import { useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Image as ImageIcon, Pencil, X, type LucideIcon } from 'lucide-react';
import { cn } from '../lib/cn';
import { prepareImageUpload, type PendingBinaryUpload } from '../lib/storage';
import type { DesignStatus } from '../types/schema';
import { Field, ImageDropzone, resolveAssetUrl, StatusBadge } from './ui';

const MAX_IMAGES = 3;

/** 詳細彈窗頂端的標題列：捲動時固定在上方 */
export function DetailHeader({
  name,
  id,
  status,
  noun,
  onEdit,
  onPrev,
  onNext,
  onClose,
}: {
  name: string;
  id: string;
  /** 沒有設計進度的資料（例如命定武器）可省略 */
  status?: DesignStatus;
  noun: string;
  onEdit?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onClose: () => void;
}) {
  const iconBtn =
    'flex size-9 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/5 hover:text-zinc-100 disabled:opacity-25';
  return (
    <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-3 border-b border-white/5 bg-[#0c0d13]/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <h2 className="truncate font-serif text-2xl font-bold text-zinc-50">{name}</h2>
        {status && <StatusBadge status={status} className="max-sm:hidden" />}
        <span className="hidden font-mono text-xs text-zinc-500 sm:inline">{id}</span>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            aria-label="編輯"
            className="mr-1 inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-200 hover:border-sky-500/60 hover:text-sky-200"
          >
            <Pencil className="size-4" />
            <span className="max-sm:hidden">編輯</span>
          </button>
        )}
        <button type="button" onClick={onPrev} disabled={!onPrev} aria-label={`上一${noun}`} className={cn(iconBtn, 'lg:hidden')}>
          <ChevronLeft className="size-5" />
        </button>
        <button type="button" onClick={onNext} disabled={!onNext} aria-label={`下一${noun}`} className={cn(iconBtn, 'lg:hidden')}>
          <ChevronRight className="size-5" />
        </button>
        <button type="button" onClick={onClose} aria-label="關閉" className={iconBtn}>
          <X className="size-5" />
        </button>
      </div>
    </div>
  );
}

/** 主圖加縮圖切換 */
export function DetailImages({
  paths,
  alt,
  pendingUploads,
  fallback: Fallback,
}: {
  paths: string[];
  alt: string;
  pendingUploads: Map<string, PendingBinaryUpload>;
  fallback: LucideIcon;
}) {
  const images = paths.map((p) => resolveAssetUrl(p, pendingUploads)).filter(Boolean);
  const [active, setActive] = useState(0);
  return (
    <div className="flex shrink-0 flex-col gap-2">
      <div className="flex size-44 items-center justify-center overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/70">
        {images[active] ? (
          <img src={images[active]} alt={alt} className="size-full object-contain" />
        ) : (
          <Fallback className="size-10 text-zinc-700" />
        )}
      </div>
      {images.length > 1 && (
        <div className="flex gap-2">
          {images.map((src, i) => (
            <button
              key={src}
              type="button"
              aria-label={`第 ${i + 1} 張圖`}
              onClick={() => setActive(i)}
              className={cn(
                'size-12 overflow-hidden rounded-lg border bg-zinc-950',
                i === active ? 'border-sky-500' : 'border-zinc-800 opacity-70 hover:opacity-100'
              )}
            >
              <img src={src} alt="" className="size-full object-contain" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** 彈窗內的區塊標題 */
export function SectionTitle({ icon: Icon, children, note }: { icon: LucideIcon; children: ReactNode; note?: string }) {
  return (
    <h3 className="mb-3 flex flex-wrap items-center gap-2 text-sm font-semibold text-zinc-200">
      <Icon className="size-4 text-sky-400" />
      {children}
      {note && <span className="text-xs font-normal text-zinc-500">{note}</span>}
    </h3>
  );
}

/** 編輯視窗裡的圖片欄位（最多 3 張，第一張當封面） */
export function ImageListField({
  label,
  images,
  slug,
  pendingUploads,
  onQueueUpload,
  onChange,
}: {
  label: string;
  images: string[];
  /** 檔名前綴，通常是資料 ID */
  slug: string;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
  onChange: (next: string[]) => void;
}) {
  return (
    <div className="space-y-2">
      <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
        <ImageIcon className="size-3.5 text-zinc-500" />
        {label}（最多 {MAX_IMAGES} 張，第一張當封面）
      </span>
      {images.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {images.map((p, i) => (
            <div key={p} className="relative size-20 overflow-hidden rounded-lg border border-zinc-700 bg-zinc-950">
              <img src={resolveAssetUrl(p, pendingUploads)} alt="" className="size-full object-contain" />
              <button
                type="button"
                aria-label="移除圖片"
                onClick={() => onChange(images.filter((_, j) => j !== i))}
                className="absolute top-1 right-1 rounded bg-zinc-950/80 p-0.5 text-zinc-300 hover:text-rose-300"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
      {images.length < MAX_IMAGES && (
        <ImageDropzone
          compact
          label={`上傳${label}`}
          onFile={async (file) => {
            const up = await prepareImageUpload(file, 'items', slug);
            onQueueUpload(up);
            onChange([...images, up.path]);
          }}
        />
      )}
    </div>
  );
}

/** 編輯視窗底部的取消與確認 */
export function EditorFooter({
  isNew,
  error,
  onCancel,
  onSave,
}: {
  isNew: boolean;
  /** 有值時不能儲存，並顯示原因 */
  error?: string;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
    <>
      {error && <span className="mr-auto self-center text-xs text-rose-300">{error}</span>}
      <button type="button" onClick={onCancel} className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm text-zinc-200">
        取消
      </button>
      <button
        type="button"
        onClick={onSave}
        disabled={Boolean(error)}
        className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400 disabled:opacity-40"
      >
        {isNew ? '新增' : '套用修改'}
      </button>
    </>
  );
}

/** 下一個沒用過的流水號，例如 W004、E012 */
export function nextSerialId(prefix: string, items: { id: string }[]): string {
  const ids = new Set(items.map((x) => x.id));
  let n = items.length + 1;
  while (ids.has(`${prefix}${String(n).padStart(3, '0')}`)) n++;
  return `${prefix}${String(n).padStart(3, '0')}`;
}

/** 新增時檢查 ID；沒問題回傳 undefined */
export function idProblem(isNew: boolean, id: string, items: { id: string }[]): string | undefined {
  if (!isNew) return undefined;
  if (!id) return '請填 ID';
  return items.some((x) => x.id === id) ? `ID「${id}」已經有人用了` : undefined;
}

/** 圖示上傳欄位（預覽 + 移除 + 拖曳上傳） */
export function IconField({
  label,
  value,
  pendingUploads,
  onClear,
  onFile,
}: {
  label: string;
  value: string;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onClear: () => void;
  onFile: (file: File) => void | Promise<void>;
}) {
  return (
    <Field label={label}>
      <div className="flex items-center gap-3">
        <div className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/70">
          {value ? (
            <>
              <img src={resolveAssetUrl(value, pendingUploads)} alt="" className="size-full object-contain p-1.5" />
              <button
                type="button"
                title="移除圖示"
                onClick={onClear}
                className="absolute top-1 right-1 rounded-md bg-black/70 p-0.5 text-zinc-300 hover:text-white"
              >
                <X className="size-3.5" />
              </button>
            </>
          ) : (
            <ImageIcon className="size-6 text-zinc-700" />
          )}
        </div>
        <div className="flex-1">
          <ImageDropzone compact label="拖曳或點擊上傳圖檔" onFile={onFile} />
        </div>
      </div>
    </Field>
  );
}
