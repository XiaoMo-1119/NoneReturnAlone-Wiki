import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, Flag, Pencil, Plus, Quote, Trash2, Users } from 'lucide-react';
import { cn } from '../lib/cn';
import { prepareImageUpload, type PendingBinaryUpload } from '../lib/storage';
import type { CharacterRecord, FactionRecord } from '../types/schema';
import { ConfirmDialog, Field, ImageDropzone, inputClass, Modal, resolveAssetUrl, PageHeader
} from './ui';

export function FactionsPage({
  factions,
  characters,
  isEditorMode,
  pendingUploads,
  onJumpToFactionRoster,
  onOpenFaction,
  onUpdateFactions,
  onQueueUpload,
}: {
  factions: FactionRecord[];
  characters: CharacterRecord[];
  isEditorMode: boolean;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onJumpToFactionRoster: (factionId: string) => void;
  onOpenFaction: (factionId: string) => void;
  onUpdateFactions: (next: FactionRecord[]) => void;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
}) {
  const sorted = useMemo(
    () => [...factions].sort((a, b) => a.sortOrder - b.sortOrder),
    [factions]
  );

  const [modal, setModal] = useState<{ index: number | null; draft: FactionRecord } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<FactionRecord | null>(null);

  const reorder = (idx: number, delta: number) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= sorted.length) return;
    const copy = [...sorted];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    onUpdateFactions(copy.map((f, i) => ({ ...f, sortOrder: i })));
  };

  const handleSave = (draft: FactionRecord) => {
    if (!modal) return;
    const id = draft.id.trim().toUpperCase();
    if (!id) return;
    const payload = { ...draft, id };
    const copy = [...sorted];
    if (modal.index === null) {
      copy.push({ ...payload, sortOrder: copy.length });
    } else {
      copy[modal.index] = payload;
    }
    onUpdateFactions(copy.map((f, i) => ({ ...f, sortOrder: i })));
    setModal(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader
          eyebrow="Factions"
          title="勢力背景"
          description="大陸上的四方勢力：旗幟、象徵、地理風格、命名制度與所屬英雄。"
        />

        {isEditorMode && (
          <button
            type="button"
            onClick={() =>
              setModal({
                index: null,
                draft: {
                  id: '',
                  name: '',
                  englishName: '',
                  symbol: '',
                  mainRace: '',
                  region: '',
                  style: '',
                  elements: '',
                  colors: '',
                  namingRule: '',
                  notes: '',
                  accentColor: '#38bdf8',
                  flagImage: '',
                  iconLightImage: '',
                  iconDarkImage: '',
                  sortOrder: sorted.length,
                },
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-sky-400"
          >
            <Plus className="size-4" />
            新增勢力
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {sorted.map((f, idx) => {
          const memberCount = characters.filter((c) => c.factionId === f.id).length;
          const flagUrl = resolveAssetUrl(f.flagImage, pendingUploads);
          const accent = f.accentColor || '#22d3ee';

          return (
            <div
              key={f.id}
              className="group relative isolate flex flex-col overflow-hidden rounded-2xl border border-white/5 bg-zinc-900/70 transition-colors hover:border-white/10"
            >
              <div
                className="pointer-events-none absolute inset-0 -z-10"
                aria-hidden="true"
                style={{
                  background: `radial-gradient(90% 60% at 0% 0%, ${f.accentColor || '#e4b444'}2b, transparent 65%)`,
                }}
              />
              {flagUrl && (
                <img
                  src={flagUrl}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-6 -right-8 -z-10 h-64 rotate-12 object-contain opacity-[0.06] transition-all duration-700 group-hover:rotate-6 group-hover:opacity-[0.1]"
                />
              )}
              <div
                className="h-px w-full"
                style={{ background: `linear-gradient(90deg, ${f.accentColor || '#e4b444'}, transparent)` }}
              />
              <div className="flex flex-1 flex-col gap-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenFaction(f.id)}
                    className="group/title min-w-0 text-left"
                    title={`開啟${f.name}的勢力頁`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="font-display text-4xl leading-none font-bold"
                        style={{ color: f.accentColor || '#22d3ee' }}
                      >
                        {f.id}
                      </span>
                      <h2 className="font-serif text-2xl font-bold text-zinc-50 transition-colors group-hover/title:text-sky-100 group-hover/title:drop-shadow-[0_0_10px_rgba(34,211,238,0.45)]">
                        {f.name}
                      </h2>
                    </div>
                    {f.englishName && (
                      <p
                        className="mt-1 font-display text-xs tracking-[0.25em] uppercase"
                        style={{ color: f.accentColor || '#e4b444' }}
                      >
                        {f.englishName}
                      </p>
                    )}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onJumpToFactionRoster(f.id)}
                      className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:border-sky-500/60 hover:text-sky-200 tabular-nums"
                    >
                      <Users className="size-3.5 text-sky-400" />
                      {memberCount} 名英雄
                    </button>

                    {isEditorMode && (
                      <>
                        <button
                          type="button"
                          aria-label="上移勢力"
                          disabled={idx === 0}
                          onClick={() => reorder(idx, -1)}
                          className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 disabled:opacity-30"
                        >
                          <ArrowUp className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="下移勢力"
                          disabled={idx === sorted.length - 1}
                          onClick={() => reorder(idx, 1)}
                          className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 disabled:opacity-30"
                        >
                          <ArrowDown className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="編輯勢力"
                          onClick={() => setModal({ index: idx, draft: { ...f } })}
                          className="rounded p-1.5 text-zinc-300 hover:bg-zinc-800"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="刪除勢力"
                          onClick={() => setConfirmDelete(f)}
                          className="rounded p-1.5 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_9.5rem]">
                  {/* Metadata Grid */}
                  <div className="grid grid-cols-2 content-start gap-2.5 text-xs">
                    <MetaRow label="象徵" value={f.symbol} />
                    <MetaRow label="主要種族" value={f.mainRace} />
                    <MetaRow label="所在區域" value={f.region} />
                    <MetaRow label="代表元素" value={f.elements} />
                    <MetaRow label="勢力風格" value={f.style} full />
                    <MetaRow label="代表色" value={f.colors} full />
                    {f.notes && <MetaRow label="備註" value={f.notes} full />}
                  </div>

                  {/* Visual Assets Column: tall flag on the right */}
                  <div className="order-first flex flex-row gap-2.5 sm:order-last sm:flex-col">
                    <div className="relative flex min-h-48 flex-1 flex-col items-center justify-end overflow-hidden rounded-xl border border-white/5 bg-zinc-950/60 p-3">
                      <div
                        className="pointer-events-none absolute inset-0 opacity-60"
                        style={{
                          background: `radial-gradient(70% 50% at 50% 45%, ${f.accentColor || '#e4b444'}26, transparent 70%)`,
                        }}
                      />
                      {flagUrl ? (
                        <img
                          src={flagUrl}
                          alt="勢力旗幟"
                          className="absolute inset-x-3 top-3 bottom-8 m-auto size-[calc(100%-1.5rem)] max-h-[calc(100%-2.75rem)] object-contain drop-shadow-[0_10px_16px_rgba(0,0,0,0.6)] transition-transform duration-500 group-hover:-translate-y-1 group-hover:scale-105"
                        />
                      ) : (
                        <Flag className="size-6 text-zinc-700" />
                      )}
                      <span className="relative mt-2 text-[0.625rem] text-zinc-500">勢力旗幟</span>
                    </div>
                  </div>
                </div>

                {/* 勢力標語（與英雄台詞同樣式） */}
                {f.motto ? (
                  <figure
                    className="relative mt-3 rounded-xl border-l-2 px-5 py-3.5"
                    style={{
                      borderColor: `${accent}b3`,
                      background: `linear-gradient(90deg, ${accent}1f, transparent)`,
                    }}
                  >
                    <Quote className="absolute top-3 right-4 size-8 opacity-20" style={{ color: accent }} />
                    <blockquote className="text-pretty font-serif text-base text-zinc-100">{f.motto}</blockquote>
                    <figcaption className="mt-1 text-[0.6875rem] text-zinc-500">— {f.name}</figcaption>
                  </figure>
                ) : (
                  isEditorMode && (
                    <button
                      type="button"
                      onClick={() => setModal({ index: idx, draft: { ...f } })}
                      className="mt-3 w-full rounded-xl border border-dashed border-zinc-700/80 px-5 py-3 text-left text-xs text-zinc-500 transition-colors hover:border-sky-500/60 hover:text-sky-200"
                    >
                      ＋ 新增勢力標語
                    </button>
                  )
                )}

                <button
                  type="button"
                  onClick={() => onOpenFaction(f.id)}
                  className="mt-auto inline-flex items-center justify-center gap-1.5 self-end rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-white/5"
                  style={{ color: accent }}
                >
                  查看完整勢力頁
                  <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Faction Edit Modal */}
      {modal && (
        <FactionEditModal
          key={modal.index ?? 'new'}
          initial={modal.draft}
          isNew={modal.index === null}
          onClose={() => setModal(null)}
          onSave={handleSave}
          onQueueUpload={onQueueUpload}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={`刪除勢力「${confirmDelete?.name}」？`}
        description="刪除勢力不會刪除原本屬於該勢力的英雄，但建議先確認英雄歸屬。"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) {
            onUpdateFactions(sorted.filter((f) => f.id !== confirmDelete.id));
          }
          setConfirmDelete(null);
        }}
      />
    </div>
  );
}

function MetaRow({ label, value, full = false }: { label: string; value?: string; full?: boolean }) {
  return (
    <div className={cn('rounded-lg border border-white/5 bg-zinc-950/50 px-3 py-2', full && 'col-span-2')}>
      <div className="text-[0.625rem] font-medium text-zinc-500">{label}</div>
      <div className={cn('mt-0.5 text-pretty text-xs', value ? 'text-zinc-200' : 'text-zinc-600')}>
        {value || '—'}
      </div>
    </div>
  );
}

/** 勢力基本資料編輯視窗（勢力列表與勢力頁共用） */
export function FactionEditModal({
  initial,
  isNew,
  onClose,
  onSave,
  onQueueUpload,
}: {
  initial: FactionRecord;
  isNew: boolean;
  onClose: () => void;
  onSave: (draft: FactionRecord) => void;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
}) {
  const [draft, setDraft] = useState<FactionRecord>(initial);
  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? '新增勢力' : `編輯勢力｜${draft.id} ${draft.name}`}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm text-zinc-200"
          >
            取消
          </button>
          <button
            type="button"
            disabled={isNew && !/^[A-Z]{2}$/.test(draft.id)}
            onClick={() => onSave(draft)}
            className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
          >
            儲存勢力
          </button>
        </>
      }
    >
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <Field label="勢力 ID *" hint="兩個英文字母，例如 MO、OE、DI">
                <input
                  className={cn(inputClass, 'font-mono')}
                  disabled={!isNew}
                  maxLength={2}
                  value={draft.id}
                  onChange={(e) =>
                    setDraft({ ...draft, id: e.target.value.toUpperCase() })
                  }
                />
              </Field>
              <Field label="勢力名稱" className="sm:col-span-2">
                <input
                  className={inputClass}
                  value={draft.name}
                  onChange={(e) =>
                    setDraft({ ...draft, name: e.target.value })
                  }
                />
              </Field>
              <Field label="卡片代表色">
                <input
                  type="color"
                  className="h-[2.375rem] w-full cursor-pointer rounded-lg border border-zinc-700 bg-zinc-950 p-1"
                  value={draft.accentColor || '#38bdf8'}
                  onChange={(e) =>
                    setDraft({ ...draft, accentColor: e.target.value })
                  }
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="英文名">
                <input
                  className={inputClass}
                  value={draft.englishName}
                  onChange={(e) =>
                    setDraft({ ...draft, englishName: e.target.value })
                  }
                />
              </Field>
              <Field label="象徵">
                <input
                  className={inputClass}
                  value={draft.symbol}
                  onChange={(e) =>
                    setDraft({ ...draft, symbol: e.target.value })
                  }
                />
              </Field>
              <Field label="主要種族">
                <input
                  className={inputClass}
                  value={draft.mainRace}
                  onChange={(e) =>
                    setDraft({ ...draft, mainRace: e.target.value })
                  }
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="所在區域">
                <input
                  className={inputClass}
                  value={draft.region}
                  onChange={(e) =>
                    setDraft({ ...draft, region: e.target.value })
                  }
                />
              </Field>
              <Field label="代表元素">
                <input
                  className={inputClass}
                  value={draft.elements}
                  onChange={(e) =>
                    setDraft({ ...draft, elements: e.target.value })
                  }
                />
              </Field>
            </div>

            <Field label="勢力風格">
              <input
                className={inputClass}
                value={draft.style}
                onChange={(e) =>
                  setDraft({ ...draft, style: e.target.value })
                }
              />
            </Field>
            <Field label="代表色（文字描述）">
              <input
                className={inputClass}
                value={draft.colors}
                onChange={(e) =>
                  setDraft({ ...draft, colors: e.target.value })
                }
              />
            </Field>
            <Field label="命名制度">
              <textarea
                rows={2}
                className={inputClass}
                value={draft.namingRule}
                onChange={(e) =>
                  setDraft({ ...draft, namingRule: e.target.value })
                }
              />
            </Field>
            <Field label="勢力標語">
              <input
                className={cn(inputClass, 'font-serif')}
                placeholder="例如：「我們守望，直到最後一盞燈熄滅。」"
                value={draft.motto || ''}
                onChange={(e) => setDraft({ ...draft, motto: e.target.value })}
              />
            </Field>
            <Field label="備註">
              <textarea
                rows={2}
                className={inputClass}
                value={draft.notes}
                onChange={(e) =>
                  setDraft({ ...draft, notes: e.target.value })
                }
              />
            </Field>

            {/* Flag Upload */}
            <div className="grid grid-cols-1 gap-3">
              <div className="space-y-2">
                <span className="text-xs font-medium text-zinc-300">勢力旗幟</span>
                <ImageDropzone
                  compact
                  label="上傳旗幟"
                  onFile={async (file) => {
                    const up = await prepareImageUpload(file, 'factions', `${draft.id || 'f'}-flag`);
                    onQueueUpload(up);
                    setDraft({ ...draft, flagImage: up.path });
                  }}
                />
              </div>
            </div>
          </div>
    </Modal>
  );
}
