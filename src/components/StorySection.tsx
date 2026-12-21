import { useState } from 'react';
import { Feather, Pencil } from 'lucide-react';
import { cn } from '../lib/cn';
import { Field, inputClass, Modal } from './ui';
import { EmptyState, SectionBlock } from './CharacterDetailPage';

/** Split long-form text into paragraphs on blank lines. */
export function splitParagraphs(text: string | undefined): string[] {
  return (text || '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * 長篇故事區塊（英雄故事／勢力故事）。
 * 以書頁般的排版顯示，第一段首字放大；空一行就是新段落。
 * 訪客模式下沒有內容時整個區塊隱藏。
 */
export function StorySection({
  id,
  title,
  subjectName,
  text,
  accent = '#22d3ee',
  isEditorMode,
  emptyText,
  onSave,
}: {
  id: string;
  title: string;
  subjectName: string;
  text: string | undefined;
  accent?: string;
  isEditorMode: boolean;
  emptyText: string;
  onSave: (text: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const paragraphs = splitParagraphs(text);

  if (paragraphs.length === 0 && !isEditorMode) return null;

  return (
    <>
      <SectionBlock
        id={id}
        icon={<Feather className="size-4 text-sky-400" />}
        title={title}
        action={
          isEditorMode && (
            <button
              type="button"
              onClick={() => setDraft(text || '')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-500/60"
            >
              <Pencil className="size-3.5" />
              編輯故事
            </button>
          )
        }
      >
        {paragraphs.length > 0 ? (
          <article className="relative mx-auto max-w-3xl">
            <div
              aria-hidden="true"
              className="absolute top-1 bottom-1 -left-4 hidden w-px sm:block"
              style={{ background: `linear-gradient(to bottom, transparent, ${accent}55, transparent)` }}
            />
            <div className="space-y-5 font-serif text-[1.0625rem] leading-[1.95] tracking-wide text-zinc-200">
              {paragraphs.map((p, i) => (
                <p
                  key={i}
                  className={cn(
                    'whitespace-pre-line text-pretty',
                    i === 0 &&
                      'first-letter:float-left first-letter:mt-1 first-letter:mr-2.5 first-letter:font-display first-letter:text-[3.4rem] first-letter:leading-[0.9] first-letter:font-bold'
                  )}
                >
                  {i === 0 ? <DropCapText text={p} accent={accent} /> : p}
                </p>
              ))}
            </div>
            <div aria-hidden="true" className="mt-8 flex items-center justify-center gap-3 text-zinc-600">
              <span className="h-px w-16 bg-gradient-to-r from-transparent to-zinc-700" />
              <span className="text-xs tracking-[0.4em]" style={{ color: `${accent}aa` }}>
                ◆
              </span>
              <span className="h-px w-16 bg-gradient-to-l from-transparent to-zinc-700" />
            </div>
          </article>
        ) : (
          <EmptyState text={emptyText} actionLabel="開始撰寫" onAction={() => setDraft('')} />
        )}
      </SectionBlock>

      <Modal
        open={draft !== null}
        onClose={() => setDraft(null)}
        title={`${title}｜${subjectName}`}
        maxWidth="max-w-3xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDraft(null)}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm text-zinc-200"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                onSave((draft || '').trim());
                setDraft(null);
              }}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
            >
              套用
            </button>
          </>
        }
      >
        <Field label="故事內容" hint="空一行就會分成新段落，第一段的第一個字會放大顯示">
          <textarea
            rows={18}
            className={cn(inputClass, 'font-serif leading-relaxed')}
            value={draft ?? ''}
            onChange={(e) => setDraft(e.target.value)}
          />
        </Field>
      </Modal>
    </>
  );
}

/** Colours the first character with the accent (the ::first-letter sizing comes from the <p> classes). */
function DropCapText({ text, accent }: { text: string; accent: string }) {
  const chars = Array.from(text);
  return (
    <>
      <span style={{ color: accent, textShadow: `0 0 18px ${accent}55` }}>{chars[0]}</span>
      {chars.slice(1).join('')}
    </>
  );
}
