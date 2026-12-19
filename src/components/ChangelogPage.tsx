import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { cn } from '../lib/cn';
import {
  DESIGN_STATUS_OPTIONS,
  type ChangelogEntry,
  type DesignStatus,
} from '../types/schema';
import { ConfirmDialog, Field, inputClass, Modal, StatusBadge } from './ui';

export function ChangelogPage({
  changelogs,
  isEditorMode,
  onUpdateChangelogs,
}: {
  changelogs: ChangelogEntry[];
  isEditorMode: boolean;
  onUpdateChangelogs: (next: ChangelogEntry[]) => void;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modal, setModal] = useState<{ index: number | null; draft: ChangelogEntry } | null>(null);
  const [confirmIdx, setConfirmIdx] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return changelogs
      .map((entry, originalIdx) => ({ entry, originalIdx }))
      .filter(({ entry }) => {
        if (statusFilter !== 'ALL' && entry.status !== statusFilter) return false;
        if (q) {
          const hay = [
            entry.version,
            entry.target,
            entry.item,
            entry.before,
            entry.after,
            entry.reason,
            entry.date,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [changelogs, search, statusFilter]);

  const handleSave = () => {
    if (!modal) return;
    const copy = [...changelogs];
    if (modal.index === null) copy.unshift(modal.draft);
    else copy[modal.index] = modal.draft;
    onUpdateChangelogs(copy);
    setModal(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-balance text-2xl font-bold text-zinc-100">修改紀錄</h1>
          <p className="mt-1 text-pretty text-sm text-zinc-400">
            記錄角色與全局系統決策的版本演進、修改前後差異與設計理由。
          </p>
        </div>

        {isEditorMode && (
          <button
            type="button"
            onClick={() =>
              setModal({
                index: null,
                draft: {
                  id: `log-${Date.now().toString(36)}`,
                  version: 'V1.2',
                  target: '全角色',
                  item: '',
                  before: '',
                  after: '',
                  reason: '',
                  status: '初稿完成',
                  date: new Date().toISOString().slice(0, 10).replace(/-/g, '/'),
                },
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-sky-400"
          >
            <Plus className="size-4" />
            新增修改紀錄
          </button>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋角色 ID、版本、項目或理由..."
            className="w-full rounded-lg border border-zinc-800 bg-zinc-900 py-2 pr-3 pl-9 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-sky-500 focus:outline-none"
          />
        </div>
        <select
          aria-label="篩選狀態"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-200 focus:border-sky-500 focus:outline-none"
        >
          <option value="ALL">全部狀態</option>
          {DESIGN_STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-3">
        {filtered.map(({ entry, originalIdx }) => (
          <div
            key={entry.id}
            className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {entry.version && (
                  <span className="rounded bg-zinc-800 px-2 py-0.5 font-mono text-xs font-semibold text-zinc-200">
                    {entry.version}
                  </span>
                )}
                <span className="rounded bg-sky-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-sky-200">
                  {entry.target || '全局'}
                </span>
                <h2 className="text-sm font-bold text-zinc-100">{entry.item}</h2>
                <StatusBadge status={entry.status} />
                {entry.date && (
                  <span className="font-mono text-xs text-zinc-500 tabular-nums">{entry.date}</span>
                )}
              </div>

              {isEditorMode && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="編輯修改紀錄"
                    onClick={() => setModal({ index: originalIdx, draft: { ...entry } })}
                    className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="刪除修改紀錄"
                    onClick={() => setConfirmIdx(originalIdx)}
                    className="rounded p-1.5 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 text-xs md:grid-cols-2">
              {entry.before && (
                <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3">
                  <div className="text-[10px] font-medium text-zinc-500">修改前</div>
                  <p className="mt-1 text-pretty text-zinc-400">{entry.before}</p>
                </div>
              )}
              <div
                className={cn(
                  'rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3',
                  !entry.before && 'md:col-span-2'
                )}
              >
                <div className="text-[10px] font-medium text-zinc-500">修改後</div>
                <p className="mt-1 text-pretty text-zinc-200">{entry.after || '—'}</p>
              </div>
            </div>

            {entry.reason && (
              <p className="mt-2.5 text-pretty text-xs text-zinc-400">
                <span className="font-semibold text-zinc-300">設計理由：</span>
                {entry.reason}
              </p>
            )}
          </div>
        ))}
      </div>

      <Modal
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        title={modal?.index === null ? '新增修改紀錄' : '編輯修改紀錄'}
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
              儲存紀錄
            </button>
          </>
        }
      >
        {modal && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="版本">
                <input
                  className={cn(inputClass, 'font-mono')}
                  value={modal.draft.version}
                  onChange={(e) =>
                    setModal({ ...modal, draft: { ...modal.draft, version: e.target.value } })
                  }
                />
              </Field>
              <Field label="角色 ID 或範圍">
                <input
                  className={inputClass}
                  value={modal.draft.target}
                  onChange={(e) =>
                    setModal({ ...modal, draft: { ...modal.draft, target: e.target.value } })
                  }
                />
              </Field>
              <Field label="日期">
                <input
                  className={cn(inputClass, 'font-mono')}
                  value={modal.draft.date}
                  onChange={(e) =>
                    setModal({ ...modal, draft: { ...modal.draft, date: e.target.value } })
                  }
                />
              </Field>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="修改項目" className="sm:col-span-2">
                <input
                  className={inputClass}
                  value={modal.draft.item}
                  onChange={(e) =>
                    setModal({ ...modal, draft: { ...modal.draft, item: e.target.value } })
                  }
                />
              </Field>
              <Field label="狀態">
                <select
                  className={inputClass}
                  value={modal.draft.status}
                  onChange={(e) =>
                    setModal({
                      ...modal,
                      draft: { ...modal.draft, status: e.target.value as DesignStatus },
                    })
                  }
                >
                  {DESIGN_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="修改前">
              <textarea
                rows={2}
                className={inputClass}
                value={modal.draft.before}
                onChange={(e) =>
                  setModal({ ...modal, draft: { ...modal.draft, before: e.target.value } })
                }
              />
            </Field>
            <Field label="修改後">
              <textarea
                rows={2}
                className={inputClass}
                value={modal.draft.after}
                onChange={(e) =>
                  setModal({ ...modal, draft: { ...modal.draft, after: e.target.value } })
                }
              />
            </Field>
            <Field label="設計理由">
              <textarea
                rows={2}
                className={inputClass}
                value={modal.draft.reason}
                onChange={(e) =>
                  setModal({ ...modal, draft: { ...modal.draft, reason: e.target.value } })
                }
              />
            </Field>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmIdx !== null}
        title="刪除此筆修改紀錄？"
        description="刪除後於按下儲存並發布時生效。"
        onCancel={() => setConfirmIdx(null)}
        onConfirm={() => {
          if (confirmIdx !== null) {
            onUpdateChangelogs(changelogs.filter((_, i) => i !== confirmIdx));
          }
          setConfirmIdx(null);
        }}
      />
    </div>
  );
}
