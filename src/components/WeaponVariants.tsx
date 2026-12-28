import { useState, type ReactNode } from 'react';
import { Swords } from 'lucide-react';
import { cn } from '../lib/cn';
import { prepareImageUpload, type PendingBinaryUpload } from '../lib/storage';
import {
  DESIGN_STATUS_OPTIONS,
  emptyWeaponVariant,
  IMPACT_META,
  type DesignStatus,
  type FactionRecord,
  type VariantInputKey,
  type WeaponDef,
  type WeaponVariant,
} from '../types/schema';
import { EditorFooter, IconField, ImageListField } from './DetailParts';
import { FactionGlyph } from './FactionGlyph';
import { LevelPicker } from './ImpactLevel';
import { DamageField, PercentInput } from './PercentInput';
import { Field, inputClass, Modal } from './ui';

const VARIANT_FIELDS: { key: VariantInputKey; label: string }[] = [
  { key: 'secondaryAction', label: '特殊動作（RMB）' },
  { key: 'weaponSkill', label: '武器技能（Mouse 4 / C）' },
  { key: 'weaponMechanism', label: '舊的 R 鍵機制（已停用，留作改造素材）' },
];

/** 編輯視窗裡的一個操作：標題在上，描述、傷害、衝擊等級各自一欄 */
export function InputCard({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-950/50 p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-zinc-800/80 pb-2">
        <h4 className="text-sm font-semibold text-zinc-100">{title}</h4>
        {hint && <p className="text-[0.6875rem] text-zinc-500">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

type SkillIdentity = Pick<WeaponDef, 'weaponSkillName' | 'weaponSkillIcon'>;

/** 武器技能獨有的圖示與名稱（基本版與變體共用） */
export function SkillIdentityFields({
  value,
  slug,
  namePlaceholder,
  pendingUploads,
  onQueueUpload,
  onPatch,
}: {
  value: SkillIdentity;
  /** 上傳檔名的開頭 */
  slug: string;
  namePlaceholder: string;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
  onPatch: (patch: SkillIdentity) => void;
}) {
  return (
    <>
      <IconField
        label="技能圖示"
        value={value.weaponSkillIcon || ''}
        pendingUploads={pendingUploads}
        onClear={() => onPatch({ weaponSkillIcon: '' })}
        onFile={async (file) => {
          const up = await prepareImageUpload(file, 'items', `${slug}-skill`);
          onQueueUpload(up);
          onPatch({ weaponSkillIcon: up.path });
        }}
      />
      <Field label="技能名稱">
        <input
          className={inputClass}
          value={value.weaponSkillName || ''}
          placeholder={namePlaceholder}
          onChange={(e) => onPatch({ weaponSkillName: e.target.value })}
        />
      </Field>
    </>
  );
}

/** 武器技能的冷卻時間，單位固定是秒 */
export function CooldownField({ value, onChange, placeholder = '例如：8', hint }: { value?: string; onChange: (v: string) => void; placeholder?: string; hint?: string }) {
  return (
    <Field label="冷卻時間" hint={hint}>
      <PercentInput value={value} onChange={onChange} unit="秒" placeholder={placeholder} />
    </Field>
  );
}

/** 基本版與各勢力變體的分頁；還沒設計的變體變暗 */
export function VariantTabs({
  weapon: w,
  factions,
  selected,
  onSelect,
}: {
  weapon: WeaponDef;
  factions: FactionRecord[];
  /** 勢力 ID；空字串是基本版 */
  selected: string;
  onSelect: (factionId: string) => void;
}) {
  const tabs = [
    { id: '', label: '基本版', color: '#22d3ee', sub: w.name || '未命名武器', filled: true },
    ...factions.map((f) => {
      const v = w.variants?.find((x) => x.id === f.id);
      return { id: f.id, label: f.name, color: f.accentColor || '#38bdf8', sub: v ? v.name || '未命名變體' : '尚未設計', filled: Boolean(v) };
    }),
  ];
  return (
    <div role="tablist" aria-label="武器版本" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {tabs.map((t) => {
        const on = selected === t.id;
        return (
          <button
            key={t.id || 'base'}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onSelect(t.id)}
            style={on ? { backgroundColor: `${t.color}1f`, borderColor: `${t.color}aa` } : undefined}
            className={cn(
              'flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors',
              !on && 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-600'
            )}
          >
            <span className={cn('flex size-8 shrink-0 items-center justify-center', !on && !t.filled && 'opacity-35')}>
              {t.id ? <FactionGlyph factionId={t.id} color={t.color} className="size-8" /> : <Swords className="size-5" style={{ color: t.color }} />}
            </span>
            <span className="min-w-0">
              <span className={cn('block truncate text-sm font-semibold', on ? 'text-zinc-50' : t.filled ? 'text-zinc-300' : 'text-zinc-500')}>{t.label}</span>
              <span className={cn('block truncate text-xs', t.filled ? 'text-zinc-400' : 'text-zinc-600')}>{t.sub}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** 編輯單一勢力變體：留空的欄位沿用基本版 */
export function VariantEditor({
  weapon: w,
  faction,
  pendingUploads,
  onQueueUpload,
  onCancel,
  onSave,
}: {
  weapon: WeaponDef;
  faction: FactionRecord;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
  onCancel: () => void;
  onSave: (v: WeaponVariant) => void;
}) {
  const [draft, setDraft] = useState<WeaponVariant>(() => {
    const existing = w.variants?.find((v) => v.id === faction.id);
    return existing ? structuredClone(existing) : emptyWeaponVariant(faction.id);
  });
  const set = (patch: Partial<WeaponVariant>) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <Modal
      open
      onClose={onCancel}
      maxWidth="max-w-3xl"
      title={`編輯變體｜${w.name || w.id}・${faction.name}`}
      subtitle="只填和基本版不同的部分，留空會沿用基本版。普攻連段、蓄力與跳劈固定和基本版相同。"
      footer={<EditorFooter isNew={false} onCancel={onCancel} onSave={() => onSave(draft)} />}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_10rem]">
          <Field label="變體名稱">
            <input className={inputClass} value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="這個變體自己的名字" />
          </Field>
          <Field label="設計進度">
            <select className={inputClass} value={draft.status} onChange={(e) => set({ status: e.target.value as DesignStatus })}>
              {DESIGN_STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="變體風格簡介">
          <input className={inputClass} value={draft.summary} onChange={(e) => set({ summary: e.target.value })} placeholder={w.summary || '一句話說明它和基本版差在哪'} />
        </Field>

        <Field label="武器特性" hint="不用按鍵、一直生效；留空代表這個變體沒有特性">
          <textarea rows={2} className={inputClass} value={draft.trait || ''} onChange={(e) => set({ trait: e.target.value })} />
        </Field>

        {w.guard && (
          <Field label="防禦性能" hint="留空會沿用基本版">
            <input className={inputClass} value={draft.guardRating || ''} onChange={(e) => set({ guardRating: e.target.value })} placeholder={w.guard.rating} />
          </Field>
        )}

        {VARIANT_FIELDS.map(({ key, label }) => {
          const base = w.impact?.[key];
          return (
            <InputCard key={key} title={label}>
              {key === 'weaponSkill' && (
                <SkillIdentityFields
                  value={draft}
                  slug={`${w.id || 'weapon'}-${faction.id}`}
                  namePlaceholder={`同基本版：${w.weaponSkillName || '—'}`}
                  pendingUploads={pendingUploads}
                  onQueueUpload={onQueueUpload}
                  onPatch={set}
                />
              )}
              <Field label="描述">
                <textarea
                  rows={3}
                  className={inputClass}
                  value={draft[key]}
                  placeholder={`同基本版：${w[key] || '—'}`}
                  onChange={(e) => set({ [key]: e.target.value })}
                />
              </Field>
              {key === 'weaponSkill' && (
                <CooldownField
                  value={draft.weaponSkillCooldown}
                  hint="留空會沿用基本版"
                  placeholder={`同基本版：${w.weaponSkillCooldown || '—'}`}
                  onChange={(weaponSkillCooldown) => set({ weaponSkillCooldown })}
                />
              )}
              <DamageField
                value={draft.damage?.[key]}
                hint="留空會沿用基本版"
                placeholder={`同基本版：${w.damage?.[key] || '—'}`}
                onChange={(v) => {
                  const damage = { ...draft.damage };
                  if (v) damage[key] = v;
                  else delete damage[key];
                  set({ damage });
                }}
              />
              <LevelPicker
                label="衝擊等級"
                hint={base === undefined ? '同基本版：未設定' : `同基本版：${base} ${IMPACT_META[base].label}`}
                metas={IMPACT_META}
                value={draft.impact?.[key]}
                onChange={(v) => {
                  const impact = { ...draft.impact };
                  if (v === undefined) delete impact[key];
                  else impact[key] = v;
                  set({ impact });
                }}
              />
            </InputCard>
          );
        })}

        <ImageListField
          label="變體圖片"
          images={draft.images}
          slug={`${w.id || 'weapon'}-${faction.id}`}
          pendingUploads={pendingUploads}
          onQueueUpload={onQueueUpload}
          onChange={(images) => set({ images })}
        />

        <button
          type="button"
          onClick={() => setDraft(emptyWeaponVariant(faction.id))}
          className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-400 hover:border-rose-500/50 hover:text-rose-300"
        >
          全部清空，恢復成基本版
        </button>
      </div>
    </Modal>
  );
}
