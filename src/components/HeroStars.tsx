import { useState } from 'react';
import { Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { cn } from '../lib/cn';
import {
  ATTACK_COLOR,
  BOOST_STATS,
  cleanStatBoosts,
  cleanTiers,
  formatBoost,
  MAX_STAT_BOOSTS,
  newStatBoost,
  STAR_LEVELS,
  type CharacterRecord,
  type StarEffects,
  type StatBoost,
} from '../types/schema';
import { SectionBlock } from './CharacterDetailPage';
import { EditorFooter } from './DetailParts';
import { PercentInput } from './PercentInput';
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

/** 1～3 種屬性提升，每種各填三個星級的 %；英雄視窗與快速編輯共用 */
export function BoostFields({ value = [], onChange }: { value?: StatBoost[]; onChange: (next: StatBoost[]) => void }) {
  const set = (id: string, patch: Partial<StatBoost>) => onChange(value.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  return (
    <div role="group" aria-label="屬性提升" className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-zinc-300">屬性提升（1～3 種）</span>
        <span className="text-[0.6875rem] text-zinc-500">填該星級的總提升，不是每星再加多少</span>
      </div>
      {value.map((b) => (
        <div key={b.id} className="grid grid-cols-[1fr_1fr_1fr] gap-2 rounded-xl border border-zinc-800 bg-zinc-950/50 p-3 sm:grid-cols-[9rem_1fr_1fr_1fr_2.25rem]">
          <select
            aria-label="屬性"
            className={cn(inputClass, 'max-sm:col-span-2')}
            value={b.stat}
            onChange={(e) => set(b.id, { stat: e.target.value })}
          >
            {!(BOOST_STATS as readonly string[]).includes(b.stat) && <option value={b.stat}>{b.stat}</option>}
            {BOOST_STATS.map((s) => (
              <option key={s} value={s} disabled={value.some((x) => x.id !== b.id && x.stat === s)}>
                {s}
              </option>
            ))}
          </select>
          {STAR_LEVELS.map((s) => (
            <PercentInput
              key={s.key}
              label={`${b.stat} ${s.level} 星`}
              prefix={`${s.level} 星`}
              value={b[s.key]}
              onChange={(v) => set(b.id, { [s.key]: v })}
            />
          ))}
          <button
            type="button"
            aria-label={`移除${b.stat}`}
            onClick={() => onChange(value.filter((x) => x.id !== b.id))}
            className="flex items-center justify-center rounded-lg text-zinc-500 hover:bg-rose-500/10 hover:text-rose-300 max-sm:col-start-3 max-sm:row-start-1"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}
      {value.length < MAX_STAT_BOOSTS && (
        <button
          type="button"
          onClick={() => onChange([...value, newStatBoost(value)])}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-zinc-700 py-2 text-xs text-zinc-400 hover:border-sky-500/60 hover:text-sky-200"
        >
          <Plus className="size-3.5" />
          新增屬性
        </button>
      )}
    </div>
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

/** 英雄視窗：這張英雄卡升到 1～3 星各提升多少屬性、有什麼效果 */
export function StarSection({
  id,
  hero,
  isEditorMode,
  onSave,
}: {
  id: string;
  hero: CharacterRecord;
  isEditorMode: boolean;
  onSave: (patch: Pick<CharacterRecord, 'starEffects' | 'statBoosts'>) => boolean;
}) {
  const [draft, setDraft] = useState<{ effects: StarEffects; boosts: StatBoost[] } | null>(null);
  const boosts = hero.statBoosts ?? [];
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
              onClick={() => setDraft({ effects: { ...hero.starEffects }, boosts: hero.statBoosts ?? [] })}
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
                <dl className="mt-3 space-y-1 border-b border-zinc-800/80 pb-3 text-sm">
                  {boosts.map((b) => (
                    <div key={b.id} className="flex items-baseline justify-between gap-2">
                      <dt className="text-zinc-300">{b.stat}</dt>
                      <dd
                        className={cn('font-mono text-base font-bold tabular-nums', !b[s.key] && 'text-zinc-600')}
                        style={b[s.key] ? { color: ATTACK_COLOR } : undefined}
                      >
                        {b[s.key] ? formatBoost(b[s.key]!) : '—'}
                      </dd>
                    </div>
                  ))}
                  {boosts.length === 0 && (
                    <div className="flex items-baseline justify-between gap-2 text-zinc-600">
                      <dt>屬性提升</dt>
                      <dd className="text-base">—</dd>
                    </div>
                  )}
                </dl>
                <p className={cn('mt-3 text-pretty text-sm leading-relaxed whitespace-pre-line', text ? 'text-zinc-100' : 'text-zinc-600')}>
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
                if (onSave({ starEffects: cleanTiers(draft.effects), statBoosts: cleanStatBoosts(draft.boosts) })) setDraft(null);
              }}
            />
          }
        >
          <div className="space-y-4">
            <BoostFields value={draft.boosts} onChange={(boosts) => setDraft({ ...draft, boosts })} />
            <StarFields value={draft.effects} onChange={(effects) => setDraft({ ...draft, effects })} />
          </div>
        </Modal>
      )}
    </>
  );
}
