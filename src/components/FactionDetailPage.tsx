import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Flag,
  Images,
  ListTree,
  Pencil,
  Plus,
  Quote,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { cn } from '../lib/cn';
import { prepareImageUpload, type PendingBinaryUpload } from '../lib/storage';
import type {
  CharacterRecord,
  FactionDetailRow,
  FactionGalleryImage,
  FactionRecord,
} from '../types/schema';
import { Field, ImageDropzone, inputClass, Modal, resolveAssetUrl } from './ui';
import { FactionGlyph } from './FactionGlyph';
import { FactionEditModal } from './FactionsPage';
import { EmptyState, SectionBlock } from './CharacterDetailPage';
import { Silhouette } from './HomePage';
import { StorySection } from './StorySection';
import { SmoothImage } from './SmoothImage';

/**
 * 單一勢力的獨立頁面：
 * 概覽（旗幟、標語、基本資料）→ 勢力介紹 → 設定資料表 → 圖庫與截圖 → 所屬英雄
 * 介紹、設定表與圖庫都是可自由增減的欄位，方便之後慢慢補內容。
 */
export function FactionDetailPage({
  faction,
  factions,
  characters,
  isEditorMode,
  pendingUploads,
  onUpdateFaction,
  onQueueUpload,
  onNavigate,
  embedded = false,
}: {
  faction: FactionRecord;
  factions: FactionRecord[];
  characters: CharacterRecord[];
  isEditorMode: boolean;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onUpdateFaction: (next: FactionRecord) => void;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
  onNavigate: (hash: string) => void;
  /** 嵌在勢力分頁下：隱藏返回與上一個／下一個按鈕 */
  embedded?: boolean;
}) {
  const accent = faction.accentColor || '#22d3ee';
  const flagUrl = resolveAssetUrl(faction.flagImage, pendingUploads);
  const details = faction.details ?? [];
  const gallery = faction.gallery ?? [];
  const loreParagraphs = (faction.lore || '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const sorted = useMemo(() => [...factions].sort((a, b) => a.sortOrder - b.sortOrder), [factions]);
  const idx = sorted.findIndex((f) => f.id === faction.id);
  const prev = idx > 0 ? sorted[idx - 1] : undefined;
  const next = idx >= 0 && idx < sorted.length - 1 ? sorted[idx + 1] : undefined;

  const members = useMemo(
    () =>
      characters
        .filter((c) => c.factionId === faction.id)
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    [characters, faction.id]
  );

  const [editBasic, setEditBasic] = useState(false);
  const [loreDraft, setLoreDraft] = useState<string | null>(null);
  const [detailsDraft, setDetailsDraft] = useState<FactionDetailRow[] | null>(null);
  const [lightbox, setLightbox] = useState<number | null>(null);

  const update = (patch: Partial<FactionRecord>) => onUpdateFaction({ ...faction, ...patch });

  const basicInfo: Array<[string, string]> = [
    ['象徵', faction.symbol],
    ['主要種族', faction.mainRace],
    ['所在區域', faction.region],
    ['代表元素', faction.elements],
    ['勢力風格', faction.style],
    ['代表色', faction.colors],
  ];

  const addImages = async (file: File) => {
    const up = await prepareImageUpload(file, 'factions', `${faction.id}-gallery`);
    onQueueUpload(up);
    onUpdateFaction({ ...faction, gallery: [...(faction.gallery ?? []), { path: up.path, caption: '' }] });
  };

  const setGallery = (nextGallery: FactionGalleryImage[]) => update({ gallery: nextGallery });

  const moveItem = <T,>(list: T[], i: number, delta: number) => {
    const j = i + delta;
    if (j < 0 || j >= list.length) return list;
    const copy = [...list];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    return copy;
  };

  const navBtn =
    'inline-flex max-w-40 items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-sky-500/60 hover:text-sky-100 disabled:pointer-events-none disabled:opacity-30';

  return (
    <div className="space-y-6 pb-16">
      {/* Sticky sub-nav */}
      <div className="sticky top-16 z-20 -mx-4 border-b border-white/5 bg-zinc-950/80 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className={cn('flex items-center gap-2', embedded && 'hidden')}>
            <button
              type="button"
              onClick={() => onNavigate('#/factions')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-zinc-100"
            >
              <ArrowLeft className="size-3.5" />
              勢力背景
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={!prev}
                onClick={() => prev && onNavigate(`#/faction/${encodeURIComponent(prev.id)}`)}
                className={navBtn}
              >
                <ChevronLeft className="size-3.5 shrink-0" />
                <span className="truncate">{prev ? prev.name : '—'}</span>
              </button>
              <button
                type="button"
                disabled={!next}
                onClick={() => next && onNavigate(`#/faction/${encodeURIComponent(next.id)}`)}
                className={navBtn}
              >
                <span className="truncate">{next ? next.name : '—'}</span>
                <ChevronRight className="size-3.5 shrink-0" />
              </button>
            </div>
          </div>
          <nav aria-label="勢力段落導覽" className="hidden items-center gap-1 lg:flex">
            {[
              ['fsec-lore', '勢力介紹'],
              ...(faction.story || isEditorMode ? [['fsec-story', '勢力故事']] : []),
              ['fsec-details', '設定資料'],
              ['fsec-gallery', '圖庫'],
              ['fsec-members', '所屬英雄'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="rounded-md px-2.5 py-1 text-xs font-medium text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Hero */}
      <section
        className="relative overflow-hidden rounded-3xl border border-white/5 bg-zinc-900/60 p-5 sm:p-8"
        style={{ background: `linear-gradient(135deg, ${accent}26, transparent 55%), rgb(17 18 24 / 0.7)` }}
      >
        <div
          className="pointer-events-none absolute -top-24 -right-16 size-80 rounded-full opacity-40 blur-3xl"
          style={{ background: accent }}
        />
        <div className="relative grid gap-6 md:grid-cols-[13rem_minmax(0,1fr)] lg:grid-cols-[16rem_minmax(0,1fr)]">
          {/* Flag */}
          <div className="relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-2xl border border-white/5 bg-zinc-950/60 p-4">
            <div
              className="pointer-events-none absolute inset-0 opacity-70"
              style={{ background: `radial-gradient(70% 55% at 50% 45%, ${accent}33, transparent 70%)` }}
            />
            {flagUrl ? (
              <img
                src={flagUrl}
                alt={`${faction.name}旗幟`}
                className="relative max-h-full max-w-full object-contain drop-shadow-[0_14px_22px_rgba(0,0,0,0.65)]"
              />
            ) : (
              <Flag className="relative size-10 text-zinc-700" />
            )}
          </div>

          {/* Identity */}
          <div className="flex min-w-0 flex-col gap-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-4">
                  <span className="font-display text-6xl leading-none font-bold" style={{ color: accent }}>
                    {faction.id}
                  </span>
                  <div className="min-w-0">
                    <h1 className="font-serif text-4xl font-bold text-zinc-50 sm:text-5xl">{faction.name}</h1>
                    {faction.englishName && (
                      <div
                        className="mt-1 font-display text-sm tracking-[0.3em] uppercase sm:text-base"
                        style={{ color: accent }}
                      >
                        {faction.englishName}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate(`#/heroes/${encodeURIComponent(faction.id)}`)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950/70 px-3 py-1.5 text-xs font-medium text-zinc-200 tabular-nums hover:border-sky-500/60 hover:text-sky-200"
                >
                  <Users className="size-3.5 text-sky-400" />
                  {members.length} 名英雄
                </button>
                {isEditorMode && (
                  <button
                    type="button"
                    onClick={() => setEditBasic(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-500/60"
                  >
                    <Pencil className="size-3.5" />
                    編輯基本資料
                  </button>
                )}
              </div>
            </div>

            {faction.motto && (
              <figure
                className="relative rounded-xl border-l-2 px-5 py-3.5"
                style={{ borderColor: `${accent}b3`, background: `linear-gradient(90deg, ${accent}1f, transparent)` }}
              >
                <Quote className="absolute top-3 right-4 size-8 opacity-20" style={{ color: accent }} />
                <blockquote className="text-pretty font-serif text-lg text-zinc-100">{faction.motto}</blockquote>
                <figcaption className="mt-1 text-[0.6875rem] text-zinc-500">— {faction.name}</figcaption>
              </figure>
            )}

            <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-3">
              {basicInfo.map(([label, value]) => (
                <div key={label} className="rounded-lg border border-white/5 bg-zinc-950/50 px-3 py-2">
                  <div className="text-[0.625rem] font-medium text-zinc-500">{label}</div>
                  <div className={cn('mt-0.5 text-pretty text-sm', value ? 'text-zinc-200' : 'text-zinc-600')}>
                    {value || '—'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <FactionGlyph
          factionId={faction.id}
          color={accent}
          className="pointer-events-none absolute -right-6 -bottom-8 size-56 opacity-[0.06]"
        />
      </section>

      {/* Lore */}
      {(loreParagraphs.length > 0 || isEditorMode) && (
        <SectionBlock
          id="fsec-lore"
          icon={<BookOpen className="size-4 text-sky-400" />}
          title="勢力介紹"
          action={
            isEditorMode && (
              <EditButton onClick={() => setLoreDraft(faction.lore || '')} label="編輯介紹" />
            )
          }
        >
          {loreParagraphs.length > 0 ? (
            <div className="max-w-3xl space-y-4 font-serif text-[1.0625rem] leading-relaxed text-zinc-200">
              {loreParagraphs.map((p, i) => (
                <p key={i} className="whitespace-pre-line text-pretty">
                  {p}
                </p>
              ))}
            </div>
          ) : (
            <EmptyState
              text="還沒有勢力介紹。可以寫歷史、文化、與其他勢力的關係等。"
              actionLabel="開始撰寫"
              onAction={() => setLoreDraft('')}
            />
          )}
        </SectionBlock>
      )}

      {/* Story */}
      <StorySection
        id="fsec-story"
        title="勢力故事"
        subjectName={faction.name}
        text={faction.story}
        accent={accent}
        isEditorMode={isEditorMode}
        emptyText="還沒有勢力故事。可以寫建國、戰爭、遠征等發生過的事。"
        onSave={(story) => update({ story })}
      />

      {/* Details table */}
      {(details.length > 0 || isEditorMode) && (
        <SectionBlock
          id="fsec-details"
          icon={<ListTree className="size-4 text-sky-400" />}
          title="設定資料"
          count={details.length || undefined}
          action={
            isEditorMode && (
              <EditButton
                onClick={() => setDetailsDraft(details.length ? details.map((d) => ({ ...d })) : [{ label: '', value: '' }])}
                label="編輯設定"
              />
            )
          }
        >
          {details.length > 0 ? (
            <dl className="divide-y divide-white/5 overflow-hidden rounded-xl border border-white/5 bg-zinc-950/40">
              {details.map((row, i) => (
                <div key={i} className="grid grid-cols-[8rem_minmax(0,1fr)] gap-4 px-4 py-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
                  <dt className="text-sm font-medium text-zinc-400">{row.label || '—'}</dt>
                  <dd className="text-sm whitespace-pre-line text-zinc-100">{row.value || '—'}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <EmptyState
              text="還沒有設定資料。例如：首都、政治體制、核心理念、遠征目的、隱藏秘密。"
              actionLabel="新增第一筆"
              onAction={() => setDetailsDraft([{ label: '', value: '' }])}
            />
          )}
        </SectionBlock>
      )}

      {/* Gallery */}
      {(gallery.length > 0 || isEditorMode) && (
        <SectionBlock
          id="fsec-gallery"
          icon={<Images className="size-4 text-sky-400" />}
          title="圖庫與截圖"
          count={gallery.length || undefined}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.map((img, i) => (
              <figure key={img.path} className="overflow-hidden rounded-xl border border-white/5 bg-zinc-950/60">
                <button
                  type="button"
                  onClick={() => setLightbox(i)}
                  className="flex aspect-video w-full cursor-zoom-in items-center justify-center bg-zinc-950"
                >
                  <img
                    src={resolveAssetUrl(img.path, pendingUploads)}
                    alt={img.caption || `${faction.name} 圖 ${i + 1}`}
                    loading="lazy"
                    className="max-h-full max-w-full object-contain"
                  />
                </button>
                {isEditorMode ? (
                  <div className="flex items-center gap-1 border-t border-white/5 p-2">
                    <input
                      className={cn(inputClass, 'h-8 flex-1 py-1 text-xs')}
                      placeholder="圖片說明（選填）"
                      value={img.caption || ''}
                      onChange={(e) =>
                        setGallery(gallery.map((g, j) => (j === i ? { ...g, caption: e.target.value } : g)))
                      }
                    />
                    <IconBtn label="往前" disabled={i === 0} onClick={() => setGallery(moveItem(gallery, i, -1))}>
                      <ArrowUp className="size-3.5 -rotate-90" />
                    </IconBtn>
                    <IconBtn
                      label="往後"
                      disabled={i === gallery.length - 1}
                      onClick={() => setGallery(moveItem(gallery, i, 1))}
                    >
                      <ArrowDown className="size-3.5 -rotate-90" />
                    </IconBtn>
                    <IconBtn label="移除" danger onClick={() => setGallery(gallery.filter((_, j) => j !== i))}>
                      <Trash2 className="size-3.5" />
                    </IconBtn>
                  </div>
                ) : (
                  img.caption && (
                    <figcaption className="border-t border-white/5 px-3 py-2 text-xs text-zinc-400">{img.caption}</figcaption>
                  )
                )}
              </figure>
            ))}
            {isEditorMode && (
              <div className="flex aspect-video flex-col">
                <ImageDropzone label="拖曳或點擊新增圖片／截圖" onFile={addImages} />
              </div>
            )}
          </div>
        </SectionBlock>
      )}

      {/* Members */}
      <SectionBlock
        id="fsec-members"
        icon={<Users className="size-4 text-sky-400" />}
        title="所屬英雄"
        count={members.length}
      >
        {members.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {members.map((c) => {
              const src = resolveAssetUrl(c.coverImage, pendingUploads);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onNavigate(`#/hero/${encodeURIComponent(c.id)}`)}
                  className="group overflow-hidden rounded-xl border border-white/5 bg-zinc-950/60 text-left transition-colors hover:border-sky-500/50"
                >
                  <div className="relative aspect-[4/5] overflow-hidden bg-zinc-950">
                    {src ? (
                      <>
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 opacity-85 transition-opacity duration-500 group-hover:opacity-100"
                          style={{
                            background: `radial-gradient(ellipse 90% 72% at 50% 28%, color-mix(in oklab, ${accent} 34%, transparent), color-mix(in oklab, ${accent} 12%, transparent) 56%, transparent 84%), linear-gradient(180deg, color-mix(in oklab, ${accent} 14%, rgb(9 9 11)) 0%, rgb(15 15 19) 70%, rgb(9 9 11) 100%)`,
                          }}
                        />
                        <SmoothImage
                          src={src}
                          alt={c.name}
                          className="relative z-0 size-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                        />
                      </>
                    ) : (
                      <Silhouette accent={accent} flag={flagUrl} />
                    )}
                  </div>
                  <div className="px-3 py-2">
                    <div className="truncate font-serif text-base font-bold text-zinc-100">{c.name || '未命名'}</div>
                    <div className="truncate text-[0.6875rem] text-zinc-500">
                      {c.id}
                      {c.classTitle ? ` · ${c.classTitle}` : ''}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <EmptyState text="這個勢力目前還沒有英雄。" />
        )}
      </SectionBlock>

      {/* Basic info modal (shared with the factions list) */}
      {editBasic && (
        <FactionEditModal
          initial={faction}
          isNew={false}
          onClose={() => setEditBasic(false)}
          onSave={(draft) => {
            onUpdateFaction({ ...draft, id: faction.id });
            setEditBasic(false);
          }}
          onQueueUpload={onQueueUpload}
        />
      )}

      {/* Lore modal */}
      <Modal
        open={loreDraft !== null}
        onClose={() => setLoreDraft(null)}
        title={`勢力介紹｜${faction.name}`}
        maxWidth="max-w-3xl"
        footer={
          <ModalFooter
            onCancel={() => setLoreDraft(null)}
            onSave={() => {
              update({ lore: (loreDraft || '').trim() });
              setLoreDraft(null);
            }}
          />
        }
      >
        <Field label="介紹內容" hint="空一行就會分成新段落">
          <textarea
            rows={14}
            className={cn(inputClass, 'font-serif leading-relaxed')}
            value={loreDraft ?? ''}
            onChange={(e) => setLoreDraft(e.target.value)}
          />
        </Field>
      </Modal>

      {/* Details modal */}
      <Modal
        open={detailsDraft !== null}
        onClose={() => setDetailsDraft(null)}
        title={`設定資料｜${faction.name}`}
        maxWidth="max-w-3xl"
        footer={
          <ModalFooter
            onCancel={() => setDetailsDraft(null)}
            onSave={() => {
              update({ details: (detailsDraft || []).filter((r) => r.label.trim() || r.value.trim()) });
              setDetailsDraft(null);
            }}
          />
        }
      >
        {detailsDraft && (
          <div className="space-y-2">
            {detailsDraft.map((row, i) => (
              <div key={i} className="flex items-start gap-2">
                <input
                  className={cn(inputClass, 'w-36 shrink-0')}
                  placeholder="項目（如：首都）"
                  value={row.label}
                  onChange={(e) =>
                    setDetailsDraft(detailsDraft.map((r, j) => (j === i ? { ...r, label: e.target.value } : r)))
                  }
                />
                <textarea
                  rows={1}
                  className={cn(inputClass, 'min-h-[2.375rem] flex-1')}
                  placeholder="內容"
                  value={row.value}
                  onChange={(e) =>
                    setDetailsDraft(detailsDraft.map((r, j) => (j === i ? { ...r, value: e.target.value } : r)))
                  }
                />
                <div className="flex shrink-0 items-center pt-1">
                  <IconBtn label="上移" disabled={i === 0} onClick={() => setDetailsDraft(moveItem(detailsDraft, i, -1))}>
                    <ArrowUp className="size-3.5" />
                  </IconBtn>
                  <IconBtn
                    label="下移"
                    disabled={i === detailsDraft.length - 1}
                    onClick={() => setDetailsDraft(moveItem(detailsDraft, i, 1))}
                  >
                    <ArrowDown className="size-3.5" />
                  </IconBtn>
                  <IconBtn label="刪除" danger onClick={() => setDetailsDraft(detailsDraft.filter((_, j) => j !== i))}>
                    <X className="size-3.5" />
                  </IconBtn>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setDetailsDraft([...detailsDraft, { label: '', value: '' }])}
              className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-zinc-700 px-3 py-1.5 text-xs text-zinc-400 hover:border-sky-500/60 hover:text-sky-200"
            >
              <Plus className="size-3.5" />
              新增一列
            </button>
          </div>
        )}
      </Modal>

      {/* Lightbox */}
      {lightbox !== null && gallery[lightbox] && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" onClick={() => setLightbox(null)}>
          <div className="relative flex max-h-[92dvh] max-w-6xl flex-col items-center" onClick={(e) => e.stopPropagation()}>
            <img
              src={resolveAssetUrl(gallery[lightbox].path, pendingUploads)}
              alt={gallery[lightbox].caption || faction.name}
              className="max-h-[80dvh] rounded-xl border border-zinc-800 object-contain"
            />
            <div className="mt-3 flex w-full items-center justify-between gap-4 rounded-lg bg-zinc-900/90 px-4 py-2 text-xs text-zinc-200">
              <span>{gallery[lightbox].caption || faction.name}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={lightbox === 0}
                  onClick={() => setLightbox((i) => (i !== null && i > 0 ? i - 1 : i))}
                  className="rounded border border-zinc-700 px-2 py-1 hover:bg-zinc-800 disabled:opacity-30"
                >
                  上一張
                </button>
                <span className="font-mono text-zinc-400 tabular-nums">
                  {lightbox + 1} / {gallery.length}
                </span>
                <button
                  type="button"
                  disabled={lightbox === gallery.length - 1}
                  onClick={() => setLightbox((i) => (i !== null && i < gallery.length - 1 ? i + 1 : i))}
                  className="rounded border border-zinc-700 px-2 py-1 hover:bg-zinc-800 disabled:opacity-30"
                >
                  下一張
                </button>
                <button
                  type="button"
                  onClick={() => setLightbox(null)}
                  className="rounded bg-zinc-800 px-2.5 py-1 hover:bg-zinc-700"
                >
                  關閉
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function EditButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-500/60"
    >
      <Pencil className="size-3.5" />
      {label}
    </button>
  );
}

function IconBtn({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'rounded p-1.5 disabled:opacity-30',
        danger ? 'text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300' : 'text-zinc-400 hover:bg-zinc-800'
      )}
    >
      {children}
    </button>
  );
}

function ModalFooter({ onCancel, onSave }: { onCancel: () => void; onSave: () => void }) {
  return (
    <>
      <button
        type="button"
        onClick={onCancel}
        className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm text-zinc-200"
      >
        取消
      </button>
      <button
        type="button"
        onClick={onSave}
        className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
      >
        套用
      </button>
    </>
  );
}
