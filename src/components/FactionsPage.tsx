import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Flag, Pencil, Plus, Trash2, Users } from 'lucide-react';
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
  onUpdateFactions,
  onQueueUpload,
}: {
  factions: FactionRecord[];
  characters: CharacterRecord[];
  isEditorMode: boolean;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onJumpToFactionRoster: (factionId: string) => void;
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

  const handleSave = () => {
    if (!modal) return;
    const id = modal.draft.id.trim().toUpperCase();
    if (!id) return;
    const payload = { ...modal.draft, id };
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
          description="大陸上的四方勢力：旗幟、象徵、地理風格、命名制度與所屬角色。"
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
          const lightIconUrl = resolveAssetUrl(f.iconLightImage, pendingUploads);
          const darkIconUrl = resolveAssetUrl(f.iconDarkImage, pendingUploads);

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
                  <div className="min-w-0">
                    <div className="flex items-center gap-3">
                      <span
                        className="font-display text-4xl leading-none font-bold"
                        style={{ color: f.accentColor || '#22d3ee' }}
                      >
                        {f.id}
                      </span>
                      <h2 className="font-serif text-2xl font-bold text-zinc-50">{f.name}</h2>
                    </div>
                    {f.englishName && (
                      <p
                        className="mt-1 font-display text-xs tracking-[0.25em] uppercase"
                        style={{ color: f.accentColor || '#e4b444' }}
                      >
                        {f.englishName}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onJumpToFactionRoster(f.id)}
                      className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:border-sky-500/60 hover:text-sky-200 tabular-nums"
                    >
                      <Users className="size-3.5 text-sky-400" />
                      {memberCount} 名角色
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

                  {/* Visual Assets Column: tall flag on the right, icons below (editor) */}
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
                    {(isEditorMode || lightIconUrl) && (
                      <div className="flex w-24 shrink-0 flex-col items-center justify-center rounded-xl border border-white/5 bg-zinc-950/60 p-2.5 sm:w-auto">
                        {lightIconUrl ? (
                          <img src={lightIconUrl} alt="勢力圖示 (白)" className="h-12 object-contain" />
                        ) : (
                          <span className="font-mono text-xs text-zinc-700">WHITE</span>
                        )}
                        <span className="mt-1 text-[0.625rem] text-zinc-500">勢力圖示 (白)</span>
                      </div>
                    )}
                    {(isEditorMode || darkIconUrl) && (
                      <div className="flex w-24 shrink-0 flex-col items-center justify-center rounded-xl border border-zinc-800 bg-zinc-200 p-2.5 sm:w-auto">
                        {darkIconUrl ? (
                          <img src={darkIconUrl} alt="勢力圖示 (黑)" className="h-12 object-contain" />
                        ) : (
                          <span className="font-mono text-xs text-zinc-500">BLACK</span>
                        )}
                        <span className="mt-1 text-[0.625rem] text-zinc-700">勢力圖示 (黑)</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Faction Edit Modal */}
      <Modal
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        title={modal?.index === null ? '新增勢力' : `編輯勢力｜${modal?.draft.id} ${modal?.draft.name}`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setModal(null)}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm text-zinc-200"
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
            >
              儲存勢力
            </button>
          </>
        }
      >
        {modal && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <Field label="勢力 ID *" hint="例如 M, E, D">
                <input
                  className={cn(inputClass, 'font-mono')}
                  disabled={modal.index !== null}
                  value={modal.draft.id}
                  onChange={(e) =>
                    setModal({ ...modal, draft: { ...modal.draft, id: e.target.value.toUpperCase() } })
                  }
                />
              </Field>
              <Field label="勢力名稱" className="sm:col-span-2">
                <input
                  className={inputClass}
                  value={modal.draft.name}
                  onChange={(e) =>
                    setModal({ ...modal, draft: { ...modal.draft, name: e.target.value } })
                  }
                />
              </Field>
              <Field label="卡片代表色">
                <input
                  type="color"
                  className="h-[2.375rem] w-full cursor-pointer rounded-lg border border-zinc-700 bg-zinc-950 p-1"
                  value={modal.draft.accentColor || '#38bdf8'}
                  onChange={(e) =>
                    setModal({ ...modal, draft: { ...modal.draft, accentColor: e.target.value } })
                  }
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="英文名">
                <input
                  className={inputClass}
                  value={modal.draft.englishName}
                  onChange={(e) =>
                    setModal({ ...modal, draft: { ...modal.draft, englishName: e.target.value } })
                  }
                />
              </Field>
              <Field label="象徵">
                <input
                  className={inputClass}
                  value={modal.draft.symbol}
                  onChange={(e) =>
                    setModal({ ...modal, draft: { ...modal.draft, symbol: e.target.value } })
                  }
                />
              </Field>
              <Field label="主要種族">
                <input
                  className={inputClass}
                  value={modal.draft.mainRace}
                  onChange={(e) =>
                    setModal({ ...modal, draft: { ...modal.draft, mainRace: e.target.value } })
                  }
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="所在區域">
                <input
                  className={inputClass}
                  value={modal.draft.region}
                  onChange={(e) =>
                    setModal({ ...modal, draft: { ...modal.draft, region: e.target.value } })
                  }
                />
              </Field>
              <Field label="代表元素">
                <input
                  className={inputClass}
                  value={modal.draft.elements}
                  onChange={(e) =>
                    setModal({ ...modal, draft: { ...modal.draft, elements: e.target.value } })
                  }
                />
              </Field>
            </div>

            <Field label="勢力風格">
              <input
                className={inputClass}
                value={modal.draft.style}
                onChange={(e) =>
                  setModal({ ...modal, draft: { ...modal.draft, style: e.target.value } })
                }
              />
            </Field>
            <Field label="代表色（文字描述）">
              <input
                className={inputClass}
                value={modal.draft.colors}
                onChange={(e) =>
                  setModal({ ...modal, draft: { ...modal.draft, colors: e.target.value } })
                }
              />
            </Field>
            <Field label="命名制度">
              <textarea
                rows={2}
                className={inputClass}
                value={modal.draft.namingRule}
                onChange={(e) =>
                  setModal({ ...modal, draft: { ...modal.draft, namingRule: e.target.value } })
                }
              />
            </Field>
            <Field label="備註">
              <textarea
                rows={2}
                className={inputClass}
                value={modal.draft.notes}
                onChange={(e) =>
                  setModal({ ...modal, draft: { ...modal.draft, notes: e.target.value } })
                }
              />
            </Field>

            {/* Flag & Icon Uploads */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-2">
                <span className="text-xs font-medium text-zinc-300">勢力旗幟</span>
                <ImageDropzone
                  compact
                  label="上傳旗幟"
                  onFile={async (file) => {
                    const up = await prepareImageUpload(file, 'factions', `${modal.draft.id || 'f'}-flag`);
                    onQueueUpload(up);
                    setModal({ ...modal, draft: { ...modal.draft, flagImage: up.path } });
                  }}
                />
              </div>
              <div className="space-y-2">
                <span className="text-xs font-medium text-zinc-300">勢力圖示 (白)</span>
                <ImageDropzone
                  compact
                  label="上傳白圖示"
                  onFile={async (file) => {
                    const up = await prepareImageUpload(file, 'factions', `${modal.draft.id || 'f'}-white`);
                    onQueueUpload(up);
                    setModal({ ...modal, draft: { ...modal.draft, iconLightImage: up.path } });
                  }}
                />
              </div>
              <div className="space-y-2">
                <span className="text-xs font-medium text-zinc-300">勢力圖示 (黑)</span>
                <ImageDropzone
                  compact
                  label="上傳黑圖示"
                  onFile={async (file) => {
                    const up = await prepareImageUpload(file, 'factions', `${modal.draft.id || 'f'}-black`);
                    onQueueUpload(up);
                    setModal({ ...modal, draft: { ...modal.draft, iconDarkImage: up.path } });
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={`刪除勢力「${confirmDelete?.name}」？`}
        description="刪除勢力不會刪除原本屬於該勢力的角色，但建議先確認角色歸屬。"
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
