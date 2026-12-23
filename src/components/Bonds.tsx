import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { cn } from '../lib/cn';
import type { PendingBinaryUpload } from '../lib/storage';
import {
  CLASS_META,
  CLASS_OPTIONS,
  CLASS_BOND_TIERS,
  cleanTiers,
  emptyClassRecord,
  FACTION_BOND_TIERS,
  type BondEffects,
  type BondKey,
  type CharacterRecord,
  type ClassRecord,
  type FactionRecord,
} from '../types/schema';
import { ClassIcon } from './ClassIcon';
import { EditorFooter } from './DetailParts';
import { FactionGlyph } from './FactionGlyph';
import { Field, inputClass, Modal, resolveAssetUrl } from './ui';
import { SmoothImage } from './SmoothImage';

export interface Bond {
  key: string;
  kind: 'faction' | 'class';
  name: string;
  color: string;
  icon: (className: string) => React.ReactNode;
  tiers: readonly { key: BondKey; count: number }[];
  effects: BondEffects | undefined;
  members: CharacterRecord[];
  save: (next: BondEffects | undefined) => void;
}

/** 5 個勢力羈絆與 8 個職業羈絆；效果各自存在勢力與職業資料裡 */
export function buildBonds(
  factions: FactionRecord[],
  classes: ClassRecord[],
  heroes: CharacterRecord[],
  onUpdateFaction: (f: FactionRecord) => void,
  onUpdateClass: (c: ClassRecord) => void
): Bond[] {
  const sorted = [...heroes].sort((a, b) => a.sortOrder - b.sortOrder);
  return [
    ...[...factions]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((f): Bond => {
        const color = f.accentColor || '#22d3ee';
        return {
          key: f.id,
          kind: 'faction',
          name: f.name,
          color,
          icon: (className) => <FactionGlyph factionId={f.id} color={color} className={className} />,
          tiers: FACTION_BOND_TIERS,
          effects: f.bond,
          members: sorted.filter((h) => h.factionId === f.id),
          save: (bond) => onUpdateFaction({ ...f, bond }),
        };
      }),
    ...CLASS_OPTIONS.map((c): Bond => {
      const rec = classes.find((x) => x.id === c) || emptyClassRecord(c);
      const meta = CLASS_META[c];
      return {
        key: c,
        kind: 'class',
        name: meta.zh,
        color: meta.color,
        icon: (className) => <ClassIcon cls={c} className={className} />,
        tiers: CLASS_BOND_TIERS,
        effects: rec.bond,
        members: sorted.filter((h) => h.classType === c),
        save: (bond) => onUpdateClass({ ...rec, bond }),
      };
    }),
  ];
}

/** 一個羈絆一列：左邊是誰能湊，右邊是四個門檻的效果 */
export function BondRow({
  bond: b,
  isEditorMode,
  pendingUploads,
  currentHeroId,
  onSelectHero,
}: {
  bond: Bond;
  isEditorMode: boolean;
  pendingUploads: Map<string, PendingBinaryUpload>;
  /** 英雄視窗裡：目前這位英雄的頭像會亮框 */
  currentHeroId?: string;
  onSelectHero: (id: string) => void;
}) {
  const [draft, setDraft] = useState<BondEffects | null>(null);
  return (
    <div className="grid gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-3 lg:grid-cols-[17rem_1fr]">
      <div className="flex flex-col justify-between gap-2.5 px-1 py-0.5">
        <div className="flex items-center gap-2.5">
          {b.icon('size-9 shrink-0')}
          <div className="min-w-0 flex-1">
            <div className="truncate text-base font-bold" style={{ color: b.color }}>
              {b.name}
            </div>
            <div className="text-[0.6875rem] text-zinc-500">{b.kind === 'faction' ? '勢力羈絆' : '職業羈絆'}</div>
          </div>
          {isEditorMode && (
            <button
              type="button"
              title={`編輯${b.name}羈絆`}
              aria-label={`編輯${b.name}羈絆`}
              onClick={() => setDraft({ ...b.effects })}
              className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
            >
              <Pencil className="size-3.5" />
            </button>
          )}
        </div>
        <div className="grid grid-cols-8 gap-1">
          {b.members.map((h) => {
            const src = resolveAssetUrl(h.coverImage, pendingUploads);
            const on = h.id === currentHeroId;
            return (
              <button
                key={h.id}
                type="button"
                title={h.name || h.id}
                aria-label={`開啟英雄 ${h.name || h.id}`}
                aria-current={on ? 'true' : undefined}
                onClick={() => !on && onSelectHero(h.id)}
                style={{ borderColor: on ? b.color : undefined, backgroundColor: `${b.color}1f` }}
                className={cn(
                  'aspect-square overflow-hidden rounded-md border transition-[border-color,filter]',
                  on ? 'cursor-default' : 'border-white/10 hover:border-white/50 hover:brightness-125'
                )}
              >
                {src ? (
                  <SmoothImage src={src} alt="" className="size-full object-cover object-top" />
                ) : (
                  <span className="text-xs text-zinc-400">{(h.name || h.id).slice(0, 1)}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {b.tiers.map((t) => {
          const text = b.effects?.[t.key];
          return (
            <div key={t.key} className="min-h-[5.75rem] rounded-xl border border-zinc-800/80 bg-zinc-950/70 px-3.5 py-3">
              <div className="flex items-baseline gap-1">
                <span className="font-mono text-xl leading-none font-bold tabular-nums" style={{ color: text ? b.color : '#4d4c4f' }}>
                  {t.count}
                </span>
                <span className="text-xs text-zinc-500">位</span>
              </div>
              <p className={cn('mt-2 text-pretty text-sm whitespace-pre-line', text ? 'text-zinc-100' : 'text-zinc-600')}>{text || '—'}</p>
            </div>
          );
        })}
      </div>

      {draft && (
        <Modal
          open
          onClose={() => setDraft(null)}
          title={`編輯羈絆｜${b.name}`}
          subtitle={`${b.kind === 'faction' ? '同勢力' : '同職業'}英雄湊滿人數時觸發`}
          footer={
            <EditorFooter
              isNew={false}
              onCancel={() => setDraft(null)}
              onSave={() => {
                b.save(cleanTiers(draft));
                setDraft(null);
              }}
            />
          }
        >
          <div className="space-y-3">
            {b.tiers.map((t) => (
              <Field key={t.key} label={`${t.count} 位效果`}>
                <textarea
                  rows={2}
                  className={inputClass}
                  value={draft[t.key] || ''}
                  onChange={(e) => setDraft({ ...draft, [t.key]: e.target.value })}
                />
              </Field>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
