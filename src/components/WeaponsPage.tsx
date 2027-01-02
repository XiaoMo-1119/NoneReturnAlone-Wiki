import { useMemo, useState, type ReactNode } from 'react';
import { Keyboard, Pencil, Plus, Ruler, Shield, ShieldHalf, Sword, Swords, Sparkles, Timer, Trash2, Wind, Zap, type LucideIcon } from 'lucide-react';
import { cn } from '../lib/cn';
import type { PendingBinaryUpload } from '../lib/storage';
import {
  ATTACK_COLOR,
  CLASS_META,
  CLASS_OPTIONS,
  DAMAGE_TYPE_META,
  DESIGN_STATUS_OPTIONS,
  emptyWeaponDef,
  GUARD_COLOR,
  IMPACT_META,
  isVariantEmpty,
  resolveWeaponInput,
  STANCE_COLOR,
  type ClassType,
  type DesignStatus,
  type FactionRecord,
  type WeaponDef,
  type WeaponInputKey,
} from '../types/schema';
import { ClassBadge, ClassIcon } from './ClassIcon';
import { DetailModal } from './DetailModal';
import { DetailHeader, DetailImages, EditorFooter, idProblem, ImageListField, nextSerialId, SectionTitle } from './DetailParts';
import { LevelPicker } from './ImpactLevel';
import { CooldownField, InputCard, SkillIdentityFields, VariantEditor, VariantTabs } from './WeaponVariants';
import { FactionGlyph } from './FactionGlyph';
import { ConfirmDialog, Field, inputClass, Modal, PageHeader, resolveAssetUrl, StatusBadge } from './ui';
import { SmoothImage } from './SmoothImage';
import { DamageField } from './PercentInput';
import { StatTile } from './StatTile';
import { DamageTypePicker, DamageTypeTag } from './DamageType';

type ClassKey = Exclude<ClassType, ''>;

const REACH_COLOR = '#c4b5fd';
const ROLL_COLOR = '#38bdf8';
const STAMINA_COLOR = '#facc15';
const RECOVERY_COLOR = '#a3e635';

/** 武器層的操作（依設計文件的按鍵配置） */
export const WEAPON_INPUTS: {
  key: WeaponInputKey;
  label: string;
  keys: string[];
  hint: string;
}[] = [
  { key: 'primaryTap', label: '主攻擊・連段', keys: ['LMB'], hint: '輕點（Tap）的連段' },
  { key: 'primaryHold', label: '主攻擊・蓄力', keys: ['LMB 長按'], hint: '按住（Hold）的蓄力攻擊，傷害和失衡都填蓄滿時的數字' },
  { key: 'jumpAttack', label: '跳劈', keys: ['空中 LMB'], hint: '跳起來再按左鍵，舉高往下劈' },
  { key: 'secondaryAction', label: '特殊動作', keys: ['RMB'], hint: '依武器為格擋、招架、瞄準、引導等' },
  { key: 'weaponSkill', label: '武器技能', keys: ['Mouse 4', 'C'], hint: '綁定此武器的勢力武學核心技，不可附帶跨職能效果' },
];

/** 不能蓄力的武器不列蓄力；遠程武器跳起來是射擊而不是劈砍 */
function weaponInputs(w: WeaponDef) {
  const rows = w.hasCharge ? WEAPON_INPUTS : WEAPON_INPUTS.filter((row) => row.key !== 'primaryHold');
  return w.ranged ? rows.map((row) => (row.key === 'jumpAttack' ? { ...row, label: '空中射擊', hint: '跳起來再按左鍵' } : row)) : rows;
}

export function WeaponsPage({
  weapons,
  factions,
  banner,
  isEditorMode,
  pendingUploads,
  onUpdateWeapons,
  onQueueUpload,
}: {
  weapons: WeaponDef[];
  factions: FactionRecord[];
  /** 武器彈窗底部的未儲存提示 */
  banner?: ReactNode;
  isEditorMode: boolean;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onUpdateWeapons: (next: WeaponDef[]) => void;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
}) {
  const [classFilter, setClassFilter] = useState<'ALL' | ClassKey>('ALL');
  const [draft, setDraft] = useState<{ isNew: boolean; weapon: WeaponDef } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<WeaponDef | null>(null);

  const filtered = useMemo(
    () => (classFilter === 'ALL' ? weapons : weapons.filter((w) => w.classes.includes(classFilter))),
    [weapons, classFilter]
  );

  const save = (w: WeaponDef) => {
    const exists = weapons.some((x) => x.id === w.id);
    onUpdateWeapons(exists ? weapons.map((x) => (x.id === w.id ? w : x)) : [...weapons, w]);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Weapons"
        title="武器"
        description="每把武器有基本版與五個勢力變體。每次出發都拿基本版，遠征中在鍛造台升到藍階時，從星盤已點亮的勢力裡選一個覺醒。"
        actions={
          isEditorMode && (
            <button
              type="button"
              onClick={() => setDraft({ isNew: true, weapon: emptyWeaponDef(nextSerialId('W', weapons)) })}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-2 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
            >
              <Plus className="size-4" />
              新增武器
            </button>
          )
        }
      />

      {/* 職業篩選 */}
      <div className="flex flex-wrap gap-2">
        {(['ALL', ...CLASS_OPTIONS] as const).map((c) => {
          const meta = c === 'ALL' ? undefined : CLASS_META[c];
          const active = classFilter === c;
          const count = c === 'ALL' ? weapons.length : weapons.filter((w) => w.classes.includes(c)).length;
          return (
            <button
              key={c}
              type="button"
              onClick={() => setClassFilter(c)}
              style={
                active && meta
                  ? { color: meta.color, backgroundColor: `${meta.color}22`, borderColor: `${meta.color}99` }
                  : undefined
              }
              className={cn(
                'inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                active
                  ? meta
                    ? 'font-semibold'
                    : 'border-sky-500 bg-sky-500 font-semibold text-zinc-950'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
              )}
            >
              {meta && <ClassIcon cls={c} className={cn('size-5', !active && 'opacity-70')} />}
              {meta ? meta.zh : '全部'}
              <span className="font-mono text-[0.6875rem] tabular-nums opacity-70">{count}</span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 px-6 py-16 text-center">
          <Swords className="mb-3 size-8 text-zinc-600" />
          <p className="text-sm text-zinc-400">
            {weapons.length === 0 ? '還沒有任何武器。' : '這個職業還沒有可用的武器。'}
          </p>
          {isEditorMode && weapons.length === 0 && (
            <p className="mt-1 text-xs text-zinc-500">點右上角「新增武器」開始建立。</p>
          )}
        </div>
      ) : (
        <WeaponGrid
          weapons={filtered}
          factions={factions}
          banner={banner}
          isEditorMode={isEditorMode}
          pendingUploads={pendingUploads}
          onQueueUpload={onQueueUpload}
          onUpdateWeapon={save}
          onEdit={(w) => setDraft({ isNew: false, weapon: structuredClone(w) })}
          onDelete={setConfirmDelete}
        />
      )}

      {draft && (
        <WeaponEditor
          draft={draft.weapon}
          isNew={draft.isNew}
          error={idProblem(draft.isNew, draft.weapon.id, weapons)}
          pendingUploads={pendingUploads}
          onQueueUpload={onQueueUpload}
          onChange={(weapon) => setDraft({ ...draft, weapon })}
          onCancel={() => setDraft(null)}
          onSave={() => {
            save({ ...draft.weapon, name: draft.weapon.name.trim() || '未命名武器' });
            setDraft(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!confirmDelete}
        title="刪除武器"
        description={`確定要刪除「${confirmDelete?.name || confirmDelete?.id}」嗎？`}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) onUpdateWeapons(weapons.filter((x) => x.id !== confirmDelete.id));
          setConfirmDelete(null);
        }}
      />
    </div>
  );
}

/** 武器卡片牆：武器頁與職業頁共用，點擊開啟完整內容 */
export function WeaponGrid({
  weapons,
  factions,
  banner,
  isEditorMode,
  pendingUploads,
  onQueueUpload,
  onUpdateWeapon,
  onEdit,
  onDelete,
}: {
  weapons: WeaponDef[];
  factions: FactionRecord[];
  banner?: ReactNode;
  isEditorMode: boolean;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
  onUpdateWeapon: (w: WeaponDef) => void;
  /** 有提供時，編輯模式會顯示編輯與刪除 */
  onEdit?: (w: WeaponDef) => void;
  onDelete?: (w: WeaponDef) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const index = weapons.findIndex((w) => w.id === openId);
  const current = weapons[index];
  const prev = weapons[index - 1];
  const next = index >= 0 ? weapons[index + 1] : undefined;
  return (
    <>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {weapons.map((w) => (
          <WeaponCard
            key={w.id}
            weapon={w}
            pendingUploads={pendingUploads}
            onOpen={() => setOpenId(w.id)}
            actions={
              isEditorMode &&
              onEdit &&
              onDelete && (
                <>
                  <button
                    type="button"
                    aria-label="編輯武器"
                    onClick={() => onEdit(w)}
                    className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="刪除武器"
                    onClick={() => onDelete(w)}
                    className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </>
              )
            }
          />
        ))}
      </div>
      {current && (
        <WeaponDetail
          weapon={current}
          factions={factions}
          banner={banner}
          isEditorMode={isEditorMode}
          pendingUploads={pendingUploads}
          onQueueUpload={onQueueUpload}
          onUpdateWeapon={onUpdateWeapon}
          onEdit={isEditorMode && onEdit ? () => onEdit(current) : undefined}
          onPrev={prev && (() => setOpenId(prev.id))}
          onNext={next && (() => setOpenId(next.id))}
          onClose={() => setOpenId(null)}
        />
      )}
    </>
  );
}

function WeaponCard({
  weapon: w,
  pendingUploads,
  onOpen,
  actions,
}: {
  weapon: WeaponDef;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onOpen: () => void;
  actions?: ReactNode;
}) {
  const img = resolveAssetUrl(w.images[0], pendingUploads);
  return (
    <article
      id={`weapon-${w.id}`}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onOpen();
        }
      }}
      className="panel flex cursor-pointer gap-4 rounded-2xl p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-500/40 hover:shadow-[0_16px_36px_-20px_rgba(34,211,238,0.6)] focus-visible:outline-2 focus-visible:outline-sky-400"
    >
      <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/70">
        {img ? <SmoothImage src={img} alt={w.name} className="size-full object-contain" /> : <Swords className="size-7 text-zinc-700" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate font-serif text-xl font-bold text-zinc-50">{w.name || '未命名武器'}</h3>
              <StatusBadge status={w.status} />
            </div>
            <p className="mt-0.5 font-mono text-[0.6875rem] text-zinc-500">{w.id}</p>
          </div>
          {actions && (
            <div className="flex shrink-0 items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
              {actions}
            </div>
          )}
        </div>
        {w.summary && <p className="mt-2 line-clamp-2 text-pretty text-sm text-zinc-300">{w.summary}</p>}
        <WeaponClassBadges classes={w.classes} />
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500">
          <WeaponStat icon={Sword} label="攻擊力" value={w.attackPower} color={ATTACK_COLOR} />
          <WeaponStat icon={Zap} label="普攻耐力" value={w.staminaCost?.primaryTap} color={STAMINA_COLOR} />
          {w.guard && <WeaponStat icon={ShieldHalf} label="防禦性能" value={w.guard.rating} color={GUARD_COLOR} />}
          <DamageTypeTag type={w.damageType} />
        </div>
        {Boolean(w.variants?.length) && (
          <div className="mt-2.5 flex items-center gap-1.5 text-xs text-zinc-500">
            變體
            {w.variants?.map((v) => (
              <span key={v.id} title={v.name}>
                <FactionGlyph factionId={v.id} className="size-5" />
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

/** 武器卡上的一項數值；沒填或 0 顯示為黯淡 */
function WeaponStat({ icon: Icon, label, value, color }: { icon: LucideIcon; label: string; value?: string; color: string }) {
  const filled = Boolean(value) && Number(value) !== 0;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <Icon className={cn('size-3.5', !filled && 'opacity-50')} style={{ color }} />
      {label}
      <span className={cn('font-mono text-sm font-bold tabular-nums', !filled && 'text-zinc-600')} style={filled ? { color } : undefined}>
        {value || '—'}
      </span>
    </span>
  );
}

function WeaponClassBadges({ classes }: { classes: WeaponDef['classes'] }) {
  return (
    <div className="mt-2.5 flex flex-wrap gap-1.5">
      {classes.length === 0 ? (
        <span className="text-xs text-zinc-500">尚未指定職業</span>
      ) : (
        CLASS_OPTIONS.filter((c) => classes.includes(c)).map((c) => <ClassBadge key={c} cls={c} />)
      )}
    </div>
  );
}

/** 武器完整內容：基本資料、四個操作與勢力變體 */
function WeaponDetail({
  weapon: w,
  factions,
  banner,
  isEditorMode,
  pendingUploads,
  onQueueUpload,
  onUpdateWeapon,
  onEdit,
  onPrev,
  onNext,
  onClose,
}: {
  weapon: WeaponDef;
  factions: FactionRecord[];
  banner?: ReactNode;
  isEditorMode: boolean;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
  onUpdateWeapon: (w: WeaponDef) => void;
  onEdit?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onClose: () => void;
}) {
  const orderedFactions = useMemo(() => [...factions].sort((a, b) => a.sortOrder - b.sortOrder), [factions]);
  const [factionId, setFactionId] = useState('');
  const [editingVariant, setEditingVariant] = useState(false);
  const faction = orderedFactions.find((f) => f.id === factionId);
  const variant = faction && w.variants?.find((v) => v.id === faction.id);
  const accent = faction?.accentColor || '#38bdf8';
  const name = w.name || '未命名武器';
  const images = variant?.images.length ? variant.images : w.images;
  const summary = variant?.summary || w.summary;
  const trait = variant ? variant.trait : w.trait;
  const sharedTrait = variant && w.traitShared ? w.trait : '';
  const guardRating = variant?.guardRating || w.guard?.rating;
  const retired = variant?.weaponMechanism || (variant ? '' : w.weaponMechanism);
  return (
    <DetailModal
      label={`武器：${name}`}
      noun="把武器"
      width="max-w-[92rem] sm:h-auto sm:max-h-full sm:min-h-[min(39rem,100%)]"
      contentKey={w.id}
      onClose={onClose}
      onPrev={onPrev}
      onNext={onNext}
      banner={banner}
    >
      <DetailHeader name={name} id={w.id} status={w.status} noun="把武器" onEdit={onEdit} onPrev={onPrev} onNext={onNext} onClose={onClose} />
      <div className="space-y-7 py-5">
        <VariantTabs weapon={w} factions={orderedFactions} selected={faction?.id ?? ''} onSelect={setFactionId} />

        <div className="flex flex-col gap-5 sm:flex-row">
          <DetailImages key={`${w.id}-${faction?.id ?? ''}`} paths={images} alt={variant?.name || name} pendingUploads={pendingUploads} fallback={Swords} />
          <div className="min-w-0 flex-1">
            {faction && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className={cn('font-serif text-xl font-bold', !variant && 'text-zinc-500')} style={variant && { color: accent }}>
                    {variant ? variant.name || '未命名變體' : `${faction.name}變體尚未設計`}
                  </h3>
                  {variant && <StatusBadge status={variant.status} />}
                </div>
                {isEditorMode && (
                  <button
                    type="button"
                    onClick={() => setEditingVariant(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-200 hover:border-sky-500/60 hover:text-sky-200"
                  >
                    {variant ? <Pencil className="size-4" /> : <Plus className="size-4" />}
                    {variant ? '編輯變體' : '設計變體'}
                  </button>
                )}
              </div>
            )}
            <p className={cn('text-pretty text-base leading-relaxed', summary ? 'text-zinc-200' : 'text-zinc-600')}>
              {summary || '尚無武器風格簡介'}
            </p>
            <WeaponClassBadges classes={w.classes} />
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
              <StatTile icon={Sword} color={ATTACK_COLOR} label="基礎攻擊力" value={w.attackPower} unit={w.damageType ? DAMAGE_TYPE_META[w.damageType].label : ''} />
              {w.reach && <StatTile icon={Ruler} color={REACH_COLOR} label="普攻距離" value={w.reach} unit="公尺" />}
              <StatTile icon={Timer} color={RECOVERY_COLOR} label="普攻後搖（格擋／翻滾）" value={w.recovery} unit="秒" />
              <StatTile icon={Wind} color={ROLL_COLOR} label="翻滾耐力消耗" value={w.rollCost} unit="" />
              <StatTile icon={ShieldHalf} color={GUARD_COLOR} label="防禦性能" value={guardRating || '不能格擋'} text={!guardRating} unit="" />
              {w.guard && <StatTile icon={Shield} color={GUARD_COLOR} label="格擋擋掉的傷害" value={w.guard.block} unit="%" />}
            </div>
            {w.notes && (
              <p className="mt-4 text-pretty text-sm whitespace-pre-line text-zinc-400">
                <span className="font-semibold text-zinc-500">備註　</span>
                {w.notes}
              </p>
            )}
          </div>
        </div>

        {(trait || sharedTrait) && (
          <section>
            <SectionTitle icon={Sparkles} note="不用按鍵，一直生效">
              武器特性
            </SectionTitle>
            {trait && (
              <p
                className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5 text-sm text-pretty whitespace-pre-line text-zinc-200"
                style={variant ? { borderColor: `${accent}99`, backgroundColor: `${accent}12` } : undefined}
              >
                {trait}
              </p>
            )}
            {sharedTrait && (
              <p className="mt-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5 text-sm text-pretty whitespace-pre-line text-zinc-400">
                <span className="mb-1 block text-xs text-zinc-500">同基本版</span>
                {sharedTrait}
              </p>
            )}
          </section>
        )}

        <section>
          <SectionTitle icon={Keyboard} note={variant && '亮框是這個變體改變的操作，其餘同基本版'}>
            武器操作
          </SectionTitle>
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:auto-cols-fr xl:grid-flow-col xl:grid-cols-none">
            {weaponInputs(w).map((row) => {
              const { name: skillName, icon: skillIcon, cooldown, text: val, impact, damage, changed } = resolveWeaponInput(w, variant, row.key);
              return (
                <div
                  key={row.key}
                  data-changed={changed || undefined}
                  style={changed ? { borderColor: `${accent}99`, backgroundColor: `${accent}12` } : undefined}
                  className={cn(
                    'flex flex-col rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5',
                    variant && !changed && 'opacity-55'
                  )}
                >
                  <dt className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-sm font-semibold text-zinc-200">{row.label}</span>
                    <span className="flex flex-wrap gap-1">
                      {row.keys.map((k) => (
                        <kbd key={k} className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-px font-mono text-[0.625rem] text-zinc-400">
                          {k}
                        </kbd>
                      ))}
                    </span>
                  </dt>
                  {(skillName || skillIcon) && (
                    <dd className="mt-2.5 flex items-center gap-2.5">
                      {skillIcon && (
                        <span className="flex size-12 shrink-0 items-center justify-center">
                          <SmoothImage src={resolveAssetUrl(skillIcon, pendingUploads)} alt="" className="size-full object-contain" />
                        </span>
                      )}
                      <span className={cn('min-w-0 text-sm font-semibold', skillName ? 'text-zinc-100' : 'text-zinc-600')}>
                        {skillName || '未命名技能'}
                        {variant && !changed && <span className="mt-0.5 block text-xs font-normal text-zinc-400">和基本版同一招</span>}
                      </span>
                    </dd>
                  )}
                  <dd className={cn('mt-2 text-pretty text-sm whitespace-pre-line', val ? 'text-zinc-300' : 'text-zinc-600')}>{val || '—'}</dd>
                  {row.key === 'weaponSkill' && (
                    <dd className="mt-auto pt-3">
                      <span className="flex h-8 items-end justify-between gap-2 border-t border-zinc-800/80 text-xs leading-5">
                        <span className="text-zinc-500">冷卻時間</span>
                        {cooldown ? (
                          <span className="font-semibold whitespace-nowrap text-zinc-100">
                            <span className="mr-0.5 font-mono text-sm font-bold">{cooldown}</span>秒
                          </span>
                        ) : (
                          <span className="text-zinc-600">—</span>
                        )}
                      </span>
                    </dd>
                  )}
                  <dd className={row.key === 'weaponSkill' ? 'pt-2' : 'mt-auto pt-3'}>
                    <span className="flex h-8 items-end justify-between gap-2 border-t border-zinc-800/80 text-xs leading-5">
                      <span className="text-zinc-500">傷害</span>
                      {damage === '0' ? (
                        <span className="text-zinc-400">不造成傷害</span>
                      ) : damage ? (
                        <span className="font-semibold whitespace-nowrap" style={{ color: ATTACK_COLOR }}>
                          <span className="mr-0.5 font-mono text-sm font-bold">{damage}</span>% {w.damageType ? DAMAGE_TYPE_META[w.damageType].attack : '攻擊力'}
                        </span>
                      ) : (
                        <span className="text-zinc-600">—</span>
                      )}
                    </span>
                  </dd>
                  <dd className="pt-2">
                    <span className="flex h-8 items-end justify-between gap-2 border-t border-zinc-800/80 text-xs leading-5">
                      <span className="text-zinc-500">失衡</span>
                      {w.stance?.[row.key] ? (
                        <span className="font-mono text-sm font-bold whitespace-nowrap" style={{ color: STANCE_COLOR }}>
                          {w.stance[row.key]}
                        </span>
                      ) : (
                        <span className="text-zinc-600">—</span>
                      )}
                    </span>
                  </dd>
                  <dd className="pt-2">
                    <span className="flex h-8 items-end justify-between gap-2 border-t border-zinc-800/80 text-xs leading-5">
                      <span className="text-zinc-500">耐力消耗</span>
                      {row.key === 'secondaryAction' && w.guard ? (
                        <span className="whitespace-nowrap text-zinc-300">等於剩下的衝擊</span>
                      ) : w.staminaCost?.[row.key] ? (
                        <span className="font-mono text-sm font-bold whitespace-nowrap" style={{ color: STAMINA_COLOR }}>
                          {w.staminaCost[row.key]}
                        </span>
                      ) : (
                        <span className="text-zinc-600">—</span>
                      )}
                    </span>
                  </dd>
                  <dd className="pt-2">
                    <span className="flex h-8 items-end justify-between gap-2 border-t border-zinc-800/80 text-xs leading-5">
                      <span className="text-zinc-500">衝擊等級</span>
                      {impact === undefined ? (
                        <span className="text-zinc-600">—</span>
                      ) : (
                        <span className="font-semibold whitespace-nowrap" style={{ color: IMPACT_META[impact].color }}>
                          <span className="mr-1 font-mono text-sm font-bold">{impact}</span>
                          {IMPACT_META[impact].label}
                        </span>
                      )}
                    </span>
                  </dd>
                </div>
              );
            })}
          </dl>
          {isEditorMode && retired && (
            <p className="mt-3 rounded-xl border border-dashed border-zinc-800 px-3.5 py-3 text-sm text-pretty whitespace-pre-line text-zinc-500">
              <span className="font-semibold text-zinc-400">舊的 R 鍵機制（已停用，留作改造素材，訪客看不到）　</span>
              {retired}
            </p>
          )}
        </section>

        {editingVariant && faction && (
          <VariantEditor
            weapon={w}
            faction={faction}
            pendingUploads={pendingUploads}
            onQueueUpload={onQueueUpload}
            onCancel={() => setEditingVariant(false)}
            onSave={(next) => {
              const byId = new Map((w.variants ?? []).map((v) => [v.id, v]));
              if (isVariantEmpty(next)) byId.delete(next.id);
              else byId.set(next.id, next);
              // 依勢力順序存放，兩個人各自新增時也不會亂掉
              const rank = (id: string) => orderedFactions.findIndex((f) => f.id === id);
              onUpdateWeapon({ ...w, variants: [...byId.values()].sort((a, b) => rank(a.id) - rank(b.id)) });
              setEditingVariant(false);
            }}
          />
        )}
      </div>
    </DetailModal>
  );
}

function WeaponEditor({
  draft,
  isNew,
  error,
  pendingUploads,
  onQueueUpload,
  onChange,
  onCancel,
  onSave,
}: {
  draft: WeaponDef;
  isNew: boolean;
  error?: string;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
  onChange: (w: WeaponDef) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  const toggleClass = (c: ClassKey) =>
    onChange({
      ...draft,
      classes: draft.classes.includes(c) ? draft.classes.filter((x) => x !== c) : [...draft.classes, c],
    });

  return (
    <Modal
      open
      onClose={onCancel}
      maxWidth="max-w-3xl"
      title={isNew ? '新增武器' : `編輯武器｜${draft.name || draft.id}`}
      footer={<EditorFooter isNew={isNew} error={error} onCancel={onCancel} onSave={onSave} />}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_8rem_10rem]">
          <Field label="武器名稱">
            <input
              className={inputClass}
              value={draft.name}
              onChange={(e) => onChange({ ...draft, name: e.target.value })}
              placeholder="例如：劍盾、長弓"
            />
          </Field>
          <Field label="ID">
            <input
              className={cn(inputClass, 'font-mono')}
              value={draft.id}
              disabled={!isNew}
              onChange={(e) => onChange({ ...draft, id: e.target.value.trim() })}
            />
          </Field>
          <Field label="設計進度">
            <select
              className={inputClass}
              value={draft.status}
              onChange={(e) => onChange({ ...draft, status: e.target.value as DesignStatus })}
            >
              {DESIGN_STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-medium text-zinc-300">可使用的職業（可複選）</span>
          <div className="flex flex-wrap gap-2">
            {CLASS_OPTIONS.map((c) => {
              const meta = CLASS_META[c];
              const on = draft.classes.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleClass(c)}
                  style={on ? { color: meta.color, backgroundColor: `${meta.color}22`, borderColor: `${meta.color}aa` } : undefined}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-sm transition-colors',
                    on ? 'font-semibold' : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                  )}
                >
                  <ClassIcon cls={c} className={cn('size-5', !on && 'opacity-60')} />
                  {meta.zh}
                </button>
              );
            })}
          </div>
        </div>

        <Field label="武器風格簡介">
          <input
            className={inputClass}
            value={draft.summary}
            onChange={(e) => onChange({ ...draft, summary: e.target.value })}
            placeholder="一句話描述這把武器的戰鬥風格"
          />
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="基礎攻擊力">
            <input
              className={cn(inputClass, 'font-mono')}
              value={draft.attackPower || ''}
              onChange={(e) => onChange({ ...draft, attackPower: e.target.value })}
              placeholder="例如：100"
            />
          </Field>
          {(
            [
              ['recovery', '普攻後搖（秒，格擋／翻滾）', '例如：0.30／0.40'],
              ['rollCost', '翻滾耐力消耗', '例如：22'],
              ['reach', '普攻距離（公尺，揮砍／突刺）', '例如：3.2／4.0'],
            ] as const
          ).map(([key, label, placeholder]) => (
            <Field key={key} label={label}>
              <input
                className={cn(inputClass, 'font-mono')}
                value={draft[key] || ''}
                onChange={(e) => onChange({ ...draft, [key]: e.target.value })}
                placeholder={placeholder}
              />
            </Field>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(
            [
              ['rating', '防禦性能（%）', '不能格擋就兩格都留空'],
              ['block', '格擋擋掉的傷害（%）', '盾牌是 100'],
            ] as const
          ).map(([key, label, hint]) => (
            <Field key={key} label={label} hint={hint}>
              <input
                className={cn(inputClass, 'font-mono')}
                value={draft.guard?.[key] || ''}
                onChange={(e) => {
                  const guard = { rating: '', block: '', ...draft.guard, [key]: e.target.value };
                  onChange({ ...draft, guard: guard.rating || guard.block ? guard : undefined });
                }}
              />
            </Field>
          ))}
        </div>
        <DamageTypePicker value={draft.damageType} onChange={(damageType) => onChange({ ...draft, damageType })} />
        <label className="flex items-center gap-2 text-sm text-zinc-300">
          <input type="checkbox" checked={Boolean(draft.hasCharge)} onChange={(e) => onChange({ ...draft, hasCharge: e.target.checked || undefined })} />
          可以按住蓄力
        </label>
        <label className="flex items-center gap-2 text-sm text-zinc-300">
          <input type="checkbox" checked={Boolean(draft.ranged)} onChange={(e) => onChange({ ...draft, ranged: e.target.checked || undefined })} />
          遠程武器（跳起來是射擊，不是跳劈）
        </label>

        <Field label="武器特性" hint="不用按鍵、一直生效的效果">
          <textarea
            rows={2}
            className={inputClass}
            value={draft.trait || ''}
            onChange={(e) => onChange({ ...draft, trait: e.target.value })}
          />
        </Field>

        {weaponInputs(draft).map((row) => (
          <InputCard key={row.key} title={`${row.label}（${row.keys.join(' / ')}）`} hint={row.hint}>
            {row.key === 'weaponSkill' && (
              <SkillIdentityFields
                value={draft}
                slug={draft.id || 'weapon'}
                namePlaceholder="這招的名字"
                pendingUploads={pendingUploads}
                onQueueUpload={onQueueUpload}
                onPatch={(patch) => onChange({ ...draft, ...patch })}
              />
            )}
            <Field label="描述">
              <textarea
                rows={3}
                className={inputClass}
                value={draft[row.key] || ''}
                placeholder="按下去會做什麼、有什麼效果"
                onChange={(e) => onChange({ ...draft, [row.key]: e.target.value })}
              />
            </Field>
            {row.key === 'weaponSkill' && (
              <CooldownField
                value={draft.weaponSkillCooldown}
                onChange={(weaponSkillCooldown) => onChange({ ...draft, weaponSkillCooldown })}
              />
            )}
            <DamageField
              value={draft.damage?.[row.key]}
              onChange={(v) => {
                const damage = { ...draft.damage };
                if (v) damage[row.key] = v;
                else delete damage[row.key];
                onChange({ ...draft, damage });
              }}
            />
            <Field label="失衡（命中一下）">
              <input
                className={cn(inputClass, 'font-mono')}
                value={draft.stance?.[row.key] || ''}
                onChange={(e) => {
                  const stance = { ...draft.stance };
                  if (e.target.value) stance[row.key] = e.target.value;
                  else delete stance[row.key];
                  onChange({ ...draft, stance });
                }}
              />
            </Field>
            <Field label="耐力消耗" hint={row.key === 'secondaryAction' ? '格擋不用填，扣的耐力等於剩下的衝擊' : undefined}>
              <input
                className={cn(inputClass, 'font-mono')}
                value={draft.staminaCost?.[row.key] || ''}
                onChange={(e) => {
                  const staminaCost = { ...draft.staminaCost };
                  if (e.target.value) staminaCost[row.key] = e.target.value;
                  else delete staminaCost[row.key];
                  onChange({ ...draft, staminaCost });
                }}
              />
            </Field>
            <LevelPicker
              label="衝擊等級"
              metas={IMPACT_META}
              value={draft.impact?.[row.key]}
              onChange={(v) => {
                const impact = { ...draft.impact };
                if (v === undefined) delete impact[row.key];
                else impact[row.key] = v;
                onChange({ ...draft, impact });
              }}
            />
          </InputCard>
        ))}

        <Field label="舊的 R 鍵機制（已停用，留作改造素材）">
          <textarea
            rows={2}
            className={inputClass}
            value={draft.weaponMechanism}
            onChange={(e) => onChange({ ...draft, weaponMechanism: e.target.value })}
          />
        </Field>

        <Field label="備註">
          <input className={inputClass} value={draft.notes} onChange={(e) => onChange({ ...draft, notes: e.target.value })} />
        </Field>

        <ImageListField
          label="武器圖片"
          images={draft.images}
          slug={draft.id || 'weapon'}
          pendingUploads={pendingUploads}
          onQueueUpload={onQueueUpload}
          onChange={(images) => onChange({ ...draft, images })}
        />
      </div>
    </Modal>
  );
}
