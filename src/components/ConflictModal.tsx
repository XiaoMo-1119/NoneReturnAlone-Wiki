import { useEffect, useState } from 'react';
import { GitMerge } from 'lucide-react';
import { cn } from '../lib/cn';
import type { ConflictChoice, MergeConflict } from '../lib/merge';
import { Modal } from './ui';

function preview(v: unknown): string {
  if (v === undefined) return '（已刪除）';
  if (v === '' || v === null) return '（空白）';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Array.isArray(v) && v.every((x) => typeof x === 'string')) return v.join('、') || '（空白）';
  return JSON.stringify(v, null, 2);
}

/**
 * 存檔時發現自己和別人改到同一個欄位：逐項選擇要保留哪一邊。
 */
export function ConflictModal({
  conflicts,
  onDone,
}: {
  conflicts: MergeConflict[];
  onDone: (choices: Record<string, ConflictChoice> | null) => void;
}) {
  const [choices, setChoices] = useState<Record<string, ConflictChoice>>({});
  useEffect(() => setChoices({}), [conflicts]);

  const allChosen = conflicts.every((c) => choices[c.key]);
  const setAll = (choice: ConflictChoice) =>
    setChoices(Object.fromEntries(conflicts.map((c) => [c.key, choice])));

  return (
    <Modal
      open
      onClose={() => onDone(null)}
      title="有人同時改了相同的內容"
      maxWidth="max-w-4xl"
      footer={
        <>
          <button
            type="button"
            onClick={() => onDone(null)}
            className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm text-zinc-200"
          >
            取消存檔
          </button>
          <button
            type="button"
            disabled={!allChosen}
            onClick={() => onDone(choices)}
            className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            確定並存檔
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="flex max-w-2xl items-start gap-2 text-sm leading-relaxed text-zinc-300">
            <GitMerge className="mt-0.5 size-4 shrink-0 text-sky-400" />
            <span>
              {`你開始編輯之後，有其他人也存檔了。其他不衝突的修改都已自動合併，只有下面 ${conflicts.length} 個地方兩邊改得不一樣，請選擇要保留哪一個版本。`}
            </span>
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setAll('mine')}
              className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-500/60"
            >
              全部用我的
            </button>
            <button
              type="button"
              onClick={() => setAll('theirs')}
              className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-amber-500/60"
            >
              全部用對方的
            </button>
          </div>
        </div>

        {conflicts.map((c) => (
          <div key={c.key} className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
            <div className="mb-3 text-sm font-semibold text-zinc-100">{c.label}</div>
            <div className="grid gap-3 md:grid-cols-2">
              {(
                [
                  ['mine', '我的版本', c.mine, 'sky'],
                  ['theirs', '對方剛存的版本', c.theirs, 'amber'],
                ] as const
              ).map(([choice, title, value, tone]) => {
                const active = choices[c.key] === choice;
                return (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => setChoices((prev) => ({ ...prev, [c.key]: choice }))}
                    className={cn(
                      'flex flex-col rounded-lg border p-3 text-left transition-colors',
                      active
                        ? tone === 'sky'
                          ? 'border-sky-400/70 bg-sky-500/10'
                          : 'border-amber-400/70 bg-amber-500/10'
                        : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-600'
                    )}
                  >
                    <span
                      className={cn(
                        'mb-2 text-xs font-semibold',
                        tone === 'sky' ? 'text-sky-300' : 'text-amber-300'
                      )}
                    >
                      {active ? '✓ ' : ''}
                      {title}
                    </span>
                    <span
                      className={cn(
                        'max-h-48 overflow-auto leading-relaxed whitespace-pre-wrap text-zinc-300',
                        typeof value === 'object' && value !== null ? 'font-mono text-xs' : 'text-sm'
                      )}
                    >
                      {preview(value)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}
