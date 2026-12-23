import { useState } from 'react';
import { Pencil, Star } from 'lucide-react';
import { cn } from '../lib/cn';
import { cleanTiers, STAR_LEVELS, type CharacterRecord, type StarEffects } from '../types/schema';
import { SectionBlock } from './CharacterDetailPage';
import { EditorFooter } from './DetailParts';
import { Field, inputClass, Modal } from './ui';

const STAR_COLOR = '#facc15';

/** 三顆星，亮到第 level 顆 */
export function StarRow({ level, className = 'size-4' }: { level: number; className?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {STAR_LEVELS.map((s) => (
        <Star
          key={s.key}
          className={className}
          style={s.level <= level ? { color: STAR_COLOR, fill: STAR_COLOR } : { color: '#4d4c4f' }}
        />
      ))}
    </span>
  );
}

/** 1～3 星效果的三個輸入欄，英雄視窗與快速編輯共用 */
export function StarFields({ value, onChange }: { value: StarEffects | undefined; onChange: (next: StarEffects) => void }) {
  return (
    <div className="space-y-3">
      {STAR_LEVELS.map((s) => (
        <Field key={s.key} label={`${s.level} 星效果`} hint={s.level === 1 ? '拿到這張卡就有' : undefined}>
          <textarea
            rows={2}
            className={inputClass}
            value={value?.[s.key] || ''}
            onChange={(e) => onChange({ ...value, [s.key]: e.target.value })}
          />
        </Field>
      ))}
    </div>
  );
}

/** 英雄視窗：這張英雄卡升到 1～3 星各有什麼效果 */
export function StarSection({
  id,
  hero,
  isEditorMode,
  onSave,
}: {
  id: string;
  hero: CharacterRecord;
  isEditorMode: boolean;
  onSave: (next: StarEffects | undefined) => boolean;
}) {
  const [draft, setDraft] = useState<StarEffects | null>(null);
  return (
    <>
      <SectionBlock
        id={id}
        icon={<Star className="size-4 text-sky-400" />}
        title="星級效果"
        action={
          isEditorMode && (
            <button
              type="button"
              onClick={() => setDraft({ ...hero.starEffects })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-500/60"
            >
              <Pencil className="size-3.5" />
              編輯星級效果
            </button>
          )
        }
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {STAR_LEVELS.map((s) => {
            const text = hero.starEffects?.[s.key];
            return (
              <div key={s.key} className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-zinc-200">{s.level} 星</span>
                  <StarRow level={s.level} />
                </div>
                <p className={cn('mt-2.5 text-pretty text-sm leading-relaxed whitespace-pre-line', text ? 'text-zinc-100' : 'text-zinc-600')}>
                  {text || '—'}
                </p>
              </div>
            );
          })}
        </div>
      </SectionBlock>

      {draft && (
        <Modal
          open
          onClose={() => setDraft(null)}
          title={`編輯星級效果｜${hero.name || hero.id}`}
          footer={
            <EditorFooter
              isNew={false}
              onCancel={() => setDraft(null)}
              onSave={() => {
                if (onSave(cleanTiers(draft))) setDraft(null);
              }}
            />
          }
        >
          <StarFields value={draft} onChange={setDraft} />
        </Modal>
      )}
    </>
  );
}
