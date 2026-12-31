import { useMemo, useState, type ReactNode } from 'react';
import {
  BowArrow,
  Crosshair,
  Footprints,
  Gauge,
  Heart,
  Pencil,
  Plus,
  ScrollText,
  ShieldHalf,
  Signal,
  Skull,
  Sword,
  Swords,
  Target,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from '../lib/cn';
import type { PendingBinaryUpload } from '../lib/storage';
import {
  BARRIER_GUARD_BONUS,
  CLASS_META,
  CLASS_OPTIONS,
  DESIGN_STATUS_OPTIONS,
  DIFFICULTY_LABELS,
  emptyEnemyDef,
  emptyEnemyMechanic,
  emptyEnemyMove,
  ELEMENT_RESIST,
  ELEMENT_WEAK,
  ENEMY_COUNTERS,
  ENEMY_ELEMENT_META,
  ENEMY_ELEMENTS,
  ENEMY_FAMILIES,
  ENEMY_FAMILY_META,
  ENEMY_PRESETS,
  ENEMY_RANGE_META,
  ENEMY_RANGES,
  ENEMY_ROLE_META,
  ENEMY_ROLES,
  ENEMY_TIER_META,
  ENEMY_TIER_RESIST,
  ENEMY_TIERS,
  HIT_OUTCOMES,
  hitOutcome,
  IMPACT_LEVELS,
  IMPACT_META,
  STAGGER_RESIST_META,
  STAGGER_RESULT_META,
  STANCE_COLOR,
  staggerResult,
  type DesignStatus,
  type EnemyDef,
  type EnemyElement,
  type EnemyFamily,
  type EnemyMechanic,
  type EnemyMove,
  type EnemyRange,
  type EnemyRole,
  type EnemyTier,
  type WeaponDef,
} from '../types/schema';
import { ClassIcon } from './ClassIcon';
import { DetailModal } from './DetailModal';
import { DetailHeader, DetailImages, EditorFooter, idProblem, ImageListField, nextSerialId, SectionTitle } from './DetailParts';
import { LevelPicker } from './ImpactLevel';
import { StatTile } from './StatTile';
import { ConfirmDialog, Field, inputClass, Modal, PageHeader, resolveAssetUrl, StatusBadge } from './ui';
import { SmoothImage } from './SmoothImage';

const RANGE_ICON = { melee: Sword, ranged: BowArrow } as const;

const threatOf = (enemy: EnemyDef, cls: (typeof CLASS_OPTIONS)[number]) => enemy.threat[cls] ?? 1;

/** 招式表拿來對照的防守方式，數字直接讀武器資料 */
function guardColumns(weapons: WeaponDef[]): { label: string; guard?: number }[] {
  const rating = (id: string) => Number(weapons.find((w) => w.id === id)?.guard?.rating) || 0;
  const shield = rating('W001');
  return [
    { label: '守護者站定', guard: shield + BARRIER_GUARD_BONUS },
    { label: '守護劍盾', guard: shield },
    { label: '王者之劍', guard: rating('W012') },
    { label: '沒格擋' },
  ];
}

/** 敵人圖鑑：依層級篩選，點開看數值、仇恨倍率與機制 */
export function EnemiesPage({
  enemies,
  weapons,
  banner,
  isEditorMode,
  pendingUploads,
  onUpdateEnemies,
  onQueueUpload,
}: {
  enemies: EnemyDef[];
  weapons: WeaponDef[];
  /** 敵人彈窗底部的未儲存提示 */
  banner?: ReactNode;
  isEditorMode: boolean;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onUpdateEnemies: (next: EnemyDef[]) => void;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
}) {
  const [tier, setTier] = useState<'ALL' | EnemyTier>('ALL');
  const [role, setRole] = useState<'ALL' | EnemyRole>('ALL');
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ isNew: boolean; enemy: EnemyDef } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<EnemyDef | null>(null);

  // 由弱到強排列，同層級維持新增順序
  const shown = useMemo(
    () => ENEMY_TIERS.flatMap((t) => (tier === 'ALL' || tier === t ? enemies.filter((e) => e.tier === t && (role === 'ALL' || e.role === role)) : [])),
    [enemies, tier, role]
  );
  const index = shown.findIndex((e) => e.id === openId);
  const current = shown[index];
  const prev = shown[index - 1];
  const next = index >= 0 ? shown[index + 1] : undefined;

  const edit = (e: EnemyDef) => setDraft({ isNew: false, enemy: structuredClone(e) });
  const save = () => {
    if (!draft) return;
    const enemy = { ...draft.enemy, name: draft.enemy.name.trim() || '未命名敵人' };
    onUpdateEnemies(draft.isNew ? [...enemies, enemy] : enemies.map((x) => (x.id === enemy.id ? enemy : x)));
    setDraft(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Enemies"
        title="敵人"
        description="每種敵人的層級、數值、弱點與機制，以及對各職業的仇恨倍率。"
        actions={
          isEditorMode && (
            <button
              type="button"
              onClick={() => setDraft({ isNew: true, enemy: { ...emptyEnemyDef(nextSerialId('E', enemies)), tier: tier === 'ALL' ? 'minion' : tier } })}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-2 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
            >
              <Plus className="size-4" />
              新增敵人
            </button>
          )
        }
      />

      <HitRules />

      {/* 層級篩選 */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {(['ALL', ...ENEMY_TIERS] as const).map((t) => {
          const meta = t === 'ALL' ? undefined : ENEMY_TIER_META[t];
          const active = tier === t;
          return (
            <button
              key={t}
              type="button"
              aria-pressed={active}
              title={meta?.desc}
              onClick={() => setTier(t)}
              style={active && meta ? { color: meta.color, backgroundColor: `${meta.color}22`, borderColor: `${meta.color}99` } : undefined}
              className={cn(
                'inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? meta
                    ? 'font-semibold'
                    : 'border-sky-500 bg-sky-500 font-semibold text-zinc-950'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
              )}
            >
              {meta && <span className="size-2 rotate-45 rounded-[1px]" style={{ backgroundColor: meta.color }} />}
              {meta ? meta.label : '全部'}
              <span className="font-mono text-[0.6875rem] tabular-nums opacity-70">
                {t === 'ALL' ? enemies.length : enemies.filter((e) => e.tier === t).length}
              </span>
            </button>
          );
        })}
      </div>

      {/* 職責篩選 */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="職責">
        {(['ALL', ...ENEMY_ROLES] as const).map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={role === r}
            title={r === 'ALL' ? undefined : ENEMY_ROLE_META[r].desc}
            onClick={() => setRole(r)}
            className={cn(
              'grow rounded-lg border px-3 py-1.5 text-sm whitespace-nowrap transition-colors',
              role === r ? 'border-sky-500/70 bg-sky-500/15 font-semibold text-sky-200' : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
            )}
          >
            {r === 'ALL' ? '所有職責' : ENEMY_ROLE_META[r].label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 px-6 py-16 text-center">
          <Skull className="mb-3 size-8 text-zinc-600" />
          <p className="text-sm text-zinc-400">{enemies.length === 0 ? '還沒有任何敵人。' : '這個分類還沒有敵人。'}</p>
          {isEditorMode && <p className="mt-1 text-xs text-zinc-500">點右上角「新增敵人」開始建立。</p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((e) => (
            <EnemyCard
              key={e.id}
              enemy={e}
              pendingUploads={pendingUploads}
              onOpen={() => setOpenId(e.id)}
              onEdit={isEditorMode ? () => edit(e) : undefined}
              onDelete={isEditorMode ? () => setConfirmDelete(e) : undefined}
            />
          ))}
        </div>
      )}

      {current && (
        <EnemyDetail
          enemy={current}
          weapons={weapons}
          banner={banner}
          pendingUploads={pendingUploads}
          onEdit={isEditorMode ? () => edit(current) : undefined}
          onPrev={prev && (() => setOpenId(prev.id))}
          onNext={next && (() => setOpenId(next.id))}
          onClose={() => setOpenId(null)}
        />
      )}

      {draft && (
        <EnemyEditor
          draft={draft.enemy}
          isNew={draft.isNew}
          error={idProblem(draft.isNew, draft.enemy.id, enemies)}
          pendingUploads={pendingUploads}
          onQueueUpload={onQueueUpload}
          onChange={(enemy) => setDraft({ ...draft, enemy })}
          onCancel={() => setDraft(null)}
          onSave={save}
        />
      )}

      <ConfirmDialog
        open={!!confirmDelete}
        title="刪除敵人"
        description={`確定要刪除「${confirmDelete?.name || confirmDelete?.id}」嗎？`}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) onUpdateEnemies(enemies.filter((x) => x.id !== confirmDelete.id));
          setConfirmDelete(null);
        }}
      />
    </div>
  );
}

/** 衝擊力怎麼變成結果 */
function HitRules() {
  return (
    <section className="panel rounded-2xl p-4 sm:p-5">
      <h2 className="text-sm font-semibold text-zinc-100">被打的時候</h2>
      <p className="mt-1 text-pretty text-sm text-zinc-400">
        剩下的衝擊 = 招式的衝擊力 ×（100% − 武器的防禦性能）。格擋扣的耐力也是這個數字。
      </p>
      <ol className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {HIT_OUTCOMES.map((o, i) => {
          const next = HIT_OUTCOMES[i + 1];
          return (
            <li key={o.from} className="rounded-xl border bg-zinc-950/60 px-3.5 py-3" style={{ borderColor: `${o.color}55` }}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold" style={{ color: o.color }}>
                  {o.guarded}
                  {o.open !== o.guarded && <span className="text-xs font-medium text-zinc-400">　沒格擋：{o.open}</span>}
                </span>
                <span className="font-mono text-xs whitespace-nowrap text-zinc-400">{next ? `${o.from}～${next.from - 1}` : `${o.from} 以上`}</span>
              </div>
              <p className="mt-1 text-pretty text-xs text-zinc-500">{o.guardedDesc}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function MoveTable({ moves, weapons }: { moves: EnemyMove[]; weapons: WeaponDef[] }) {
  const columns = guardColumns(weapons);
  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-800">
      <table className="w-full min-w-[42rem] text-sm">
        <thead>
          <tr className="border-b border-zinc-800 bg-zinc-900/60 text-xs whitespace-nowrap text-zinc-400">
            <th className="px-3.5 py-2.5 text-left font-medium">招式</th>
            <th className="px-3 py-2.5 text-right font-medium">衝擊力</th>
            {columns.map((c) => (
              <th key={c.label} className="px-3 py-2.5 text-left font-medium">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {moves.map((m) => (
            <tr key={m.id} className="border-b border-zinc-800/70 last:border-0">
              <td className="px-3.5 py-2.5 text-zinc-100">
                {m.name || '未命名招式'}
                {m.unblockable && <span className="ml-2 rounded border border-rose-500/50 bg-rose-500/10 px-1.5 py-px text-xs whitespace-nowrap text-rose-300">擋不住</span>}
              </td>
              <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-zinc-100">{m.impact || '—'}</td>
              {columns.map((c) => {
                const r = m.impact ? hitOutcome(m, c.guard) : undefined;
                return (
                  <td key={c.label} className="px-3 py-2.5 whitespace-nowrap" style={{ color: r?.color }}>
                    {r ? r.label : '—'}
                    {r && c.guard !== undefined && !m.unblockable && <span className="ml-1.5 font-mono text-xs text-zinc-500">{r.left}</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TierBadge({ tier }: { tier: EnemyTier }) {
  const meta = ENEMY_TIER_META[tier];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap"
      style={{ color: meta.color, backgroundColor: `${meta.color}1a`, borderColor: `${meta.color}55` }}
    >
      <span className="size-1.5 rotate-45" style={{ backgroundColor: meta.color }} />
      {meta.label}
    </span>
  );
}

function RangeBadge({ range }: { range: EnemyRange }) {
  const meta = ENEMY_RANGE_META[range];
  const Icon = RANGE_ICON[range];
  return (
    <span
      className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap"
      style={{ color: meta.color, backgroundColor: `${meta.color}1a`, borderColor: `${meta.color}55` }}
    >
      <Icon className="size-3.5" />
      {meta.label}
    </span>
  );
}

function PlainBadge({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <span title={title} className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-zinc-300">
      {children}
    </span>
  );
}

/** 職責、族群、怕和抗的屬性，沒有填的不顯示 */
function KindBadges({ enemy: e }: { enemy: EnemyDef }) {
  const elements = [
    { el: e.weakTo, word: '怕', times: ELEMENT_WEAK },
    { el: e.resistTo, word: '抗', times: ELEMENT_RESIST },
  ];
  return (
    <>
      {e.role && <PlainBadge title={ENEMY_ROLE_META[e.role].desc}>{ENEMY_ROLE_META[e.role].label}</PlainBadge>}
      {e.family && <PlainBadge title={ENEMY_FAMILY_META[e.family].desc}>{ENEMY_FAMILY_META[e.family].label}</PlainBadge>}
      {elements.map(({ el, word, times }) => {
        if (!el) return null;
        const meta = ENEMY_ELEMENT_META[el];
        return (
          <span
            key={word}
            title={`${meta.label}屬性的傷害和累積 ×${times}`}
            className="rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap"
            style={{ color: meta.color, backgroundColor: `${meta.color}1a`, borderColor: `${meta.color}55` }}
          >
            {word}
            {meta.label} ×{times}
          </span>
        );
      })}
    </>
  );
}

function EnemyCard({
  enemy: e,
  pendingUploads,
  onOpen,
  onEdit,
  onDelete,
}: {
  enemy: EnemyDef;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onOpen: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const color = ENEMY_TIER_META[e.tier].color;
  const img = resolveAssetUrl(e.images[0], pendingUploads);
  return (
    <article
      id={`enemy-${e.id}`}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(ev) => {
        if (ev.target === ev.currentTarget && (ev.key === 'Enter' || ev.key === ' ')) {
          ev.preventDefault();
          onOpen();
        }
      }}
      className="panel flex cursor-pointer gap-4 rounded-2xl p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-500/40 hover:shadow-[0_16px_36px_-20px_rgba(34,211,238,0.6)] focus-visible:outline-2 focus-visible:outline-sky-400"
    >
      <div
        className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-zinc-950/70"
        style={{ borderColor: `${color}55` }}
      >
        {img ? <SmoothImage src={img} alt={e.name} className="size-full object-contain" /> : <Skull className="size-7" style={{ color, opacity: 0.55 }} />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-serif text-xl font-bold text-zinc-50">{e.name || '未命名敵人'}</h3>
            <p className="mt-0.5 font-mono text-[0.6875rem] text-zinc-500">{e.id}</p>
          </div>
          {onEdit && onDelete && (
            <div className="flex shrink-0 items-center gap-0.5" onClick={(ev) => ev.stopPropagation()}>
              <button type="button" aria-label="編輯敵人" onClick={onEdit} className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100">
                <Pencil className="size-4" />
              </button>
              <button type="button" aria-label="刪除敵人" onClick={onDelete} className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-500/15 hover:text-rose-300">
                <Trash2 className="size-4" />
              </button>
            </div>
          )}
        </div>
        {e.summary && <p className="mt-2 line-clamp-2 text-pretty text-sm text-zinc-300">{e.summary}</p>}
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <TierBadge tier={e.tier} />
          <RangeBadge range={e.range} />
          <KindBadges enemy={e} />
          <StatusBadge status={e.status} />
        </div>
      </div>
    </article>
  );
}

function EnemyDetail({
  enemy: e,
  weapons,
  banner,
  pendingUploads,
  onEdit,
  onPrev,
  onNext,
  onClose,
}: {
  enemy: EnemyDef;
  weapons: WeaponDef[];
  banner?: ReactNode;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onEdit?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onClose: () => void;
}) {
  const name = e.name || '未命名敵人';
  return (
    <DetailModal label={`敵人：${name}`} noun="種敵人" contentKey={e.id} onClose={onClose} onPrev={onPrev} onNext={onNext} banner={banner}>
      <DetailHeader name={name} id={e.id} status={e.status} noun="種敵人" onEdit={onEdit} onPrev={onPrev} onNext={onNext} onClose={onClose} />
      <div className="space-y-7 py-5">
        <div className="flex flex-col gap-5 sm:flex-row">
          <DetailImages key={e.id} paths={e.images} alt={name} pendingUploads={pendingUploads} fallback={Skull} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap gap-1.5">
              <TierBadge tier={e.tier} />
              <RangeBadge range={e.range} />
              <KindBadges enemy={e} />
            </div>
            <p className={cn('mt-3 text-pretty text-base leading-relaxed', e.summary ? 'text-zinc-200' : 'text-zinc-600')}>
              {e.summary || '尚無職責說明'}
            </p>
            {e.notes && (
              <p className="mt-4 text-pretty text-sm whitespace-pre-line text-zinc-400">
                <span className="font-semibold text-zinc-500">備註　</span>
                {e.notes}
              </p>
            )}
          </div>
        </div>

        <section>
          <SectionTitle icon={Heart} note="以難度 II 為基準">
            數值
          </SectionTitle>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <StatTile label="生命" value={e.hp} unit="" icon={Heart} color="#f87171" />
            <StatTile label="傷害" value={e.damage} unit="" icon={Swords} color="#fbbf24" />
            <StatTile label="移動速度" value={e.moveSpeed} unit="m/s" icon={Footprints} color="#4ade80" />
            <StatTile label="弱點倍率" value={e.weakPointMultiplier} unit="倍" icon={Crosshair} color="#f472b6" />
            <div className="col-span-2 lg:col-span-1 [&>div]:h-full">
              <StatTile label="最早出現難度" value={DIFFICULTY_LABELS[e.firstDifficulty - 1]} unit="" text icon={Signal} color="#38bdf8" />
            </div>
          </div>
        </section>

        {Boolean(e.moves?.length) && (
          <section>
            <SectionTitle icon={Swords} note="結果後面的數字是格擋會扣的耐力">
              每一招的衝擊力
            </SectionTitle>
            <MoveTable moves={e.moves ?? []} weapons={weapons} />
          </section>
        )}

        <section>
          <SectionTitle icon={ShieldHalf} note="衝擊等級比抗衝擊高才會踉蹌">
            受擊反應
          </SectionTitle>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-[1fr_1fr_1fr_3fr]">
            <StatTile
              label="抗衝擊等級"
              value={e.staggerResist?.toString()}
              unit={e.staggerResist === undefined ? '' : STAGGER_RESIST_META[e.staggerResist].label}
              icon={ShieldHalf}
              color="#a78bfa"
            />
            <StatTile label="踉蹌保護冷卻" value={e.staggerImmune} unit="秒" icon={Timer} color="#38bdf8" />
            <div className="col-span-2 lg:col-span-1 [&>div]:h-full">
              <StatTile label="失衡上限（單人）" value={e.stanceMax || '沒有失衡'} text={!e.stanceMax} unit="" icon={Gauge} color={STANCE_COLOR} />
            </div>
            <dl className="col-span-2 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-zinc-800 bg-zinc-800/70 sm:grid-cols-4 lg:col-span-1">
              {IMPACT_LEVELS.map((lv) => {
                const result = e.staggerResist === undefined ? undefined : STAGGER_RESULT_META[staggerResult(lv, e.staggerResist)];
                return (
                  <div key={lv} title={IMPACT_META[lv].example} className="flex flex-col justify-center bg-zinc-950 px-3 py-2.5 text-center">
                    <dt className="text-xs whitespace-nowrap text-zinc-400">
                      <span className="mr-1 font-mono font-bold">{lv}</span>
                      {IMPACT_META[lv].label}
                    </dt>
                    <dd className={cn('mt-0.5 text-sm font-semibold', !result && 'text-zinc-600')} style={result && { color: result.color }} title={result?.desc}>
                      {result?.label ?? '—'}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        </section>

        <section>
          <SectionTitle icon={Target} note="1 是正常，越高越容易被牠盯上">
            對各職業的仇恨倍率
          </SectionTitle>
          <div className="grid grid-cols-4 gap-2 sm:gap-3 lg:grid-cols-8">
            {CLASS_OPTIONS.map((c) => {
              const v = threatOf(e, c);
              const meta = CLASS_META[c];
              const plain = v === 1 || v === 0;
              return (
                <div
                  key={c}
                  className="flex flex-col items-center rounded-xl border bg-zinc-950/60 px-1 py-3"
                  style={{ borderColor: plain ? 'rgb(255 255 255 / 0.07)' : `${meta.color}66` }}
                >
                  <ClassIcon cls={c} className={cn('size-9', plain && 'opacity-45')} />
                  <span className={cn('mt-1.5 text-xs', plain ? 'text-zinc-500' : 'text-zinc-300')}>{meta.zh}</span>
                  <span className={cn('font-mono text-lg font-bold tabular-nums', plain && 'text-zinc-500')} style={plain ? undefined : { color: meta.color }}>
                    ×{v}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section>
          <SectionTitle icon={Crosshair}>弱點</SectionTitle>
          <p className={cn('rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 text-pretty text-sm whitespace-pre-line', e.weakPoint ? 'text-zinc-200' : 'text-zinc-600')}>
            {e.weakPoint || '—'}
          </p>
        </section>

        <section>
          <SectionTitle icon={ScrollText}>機制</SectionTitle>
          {e.mechanics.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 p-4 text-xs text-zinc-500">還沒有任何機制。</p>
          ) : (
            <div className="space-y-3">
              {e.mechanics.map((m) => (
                <div key={m.id} className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-semibold text-zinc-100">{m.name || '未命名機制'}</h4>
                    <CounterBadges counters={m.counters} />
                  </div>
                  <p className={cn('mt-2 text-pretty text-sm whitespace-pre-line', m.description ? 'text-zinc-300' : 'text-zinc-600')}>
                    {m.description || '—'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </DetailModal>
  );
}

/** 三種應對方式固定都列出來，不適用的變暗 */
function CounterBadges({ counters }: { counters: EnemyMechanic['counters'] }) {
  return (
    <span className="flex gap-1.5">
      {ENEMY_COUNTERS.map((c) => {
        const on = counters.includes(c);
        return (
          <span
            key={c}
            className={cn(
              'rounded border px-2 py-0.5 text-xs font-medium',
              on ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : 'border-zinc-800 text-zinc-600'
            )}
          >
            {on ? '可' : '不可'}
            {c}
          </span>
        );
      })}
    </span>
  );
}

function OptionField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value?: string;
  options: { value: string; label: string }[];
  onChange: (v: string | undefined) => void;
}) {
  return (
    <Field label={label}>
      <select className={inputClass} value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)}>
        <option value="">沒有</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

function EnemyEditor({
  draft,
  isNew,
  error,
  pendingUploads,
  onQueueUpload,
  onChange,
  onCancel,
  onSave,
}: {
  draft: EnemyDef;
  isNew: boolean;
  error?: string;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
  onChange: (e: EnemyDef) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  const set = (patch: Partial<EnemyDef>) => onChange({ ...draft, ...patch });
  const setThreat = (c: (typeof CLASS_OPTIONS)[number], raw: string) => {
    const threat = { ...draft.threat };
    const v = Number(raw);
    if (raw === '' || !Number.isFinite(v)) delete threat[c];
    else threat[c] = Math.max(0, v);
    set({ threat });
  };
  const setMechanic = (id: string, patch: Partial<EnemyMechanic>) =>
    set({ mechanics: draft.mechanics.map((m) => (m.id === id ? { ...m, ...patch } : m)) });

  const setMove = (id: string, patch: Partial<EnemyMove>) => set({ moves: draft.moves?.map((m) => (m.id === id ? { ...m, ...patch } : m)) });

  // 沒有手動改過抗衝擊等級時，換層級會一起帶入預設值
  const setTier = (tier: EnemyTier) => {
    const auto = draft.staggerResist === undefined || draft.staggerResist === ENEMY_TIER_RESIST[draft.tier];
    set({ tier, ...(auto && { staggerResist: ENEMY_TIER_RESIST[tier] }) });
  };

  const applyPreset = ({ label: _label, ...values }: (typeof ENEMY_PRESETS)[number]) =>
    set({ ...values, stanceMax: values.stanceMax, weakPointMultiplier: draft.weakPointMultiplier || '1.5' });

  const stats: { key: 'hp' | 'damage' | 'moveSpeed' | 'weakPointMultiplier'; label: string; placeholder: string }[] = [
    { key: 'hp', label: '生命', placeholder: '例如 120' },
    { key: 'damage', label: '傷害', placeholder: '例如 15' },
    { key: 'moveSpeed', label: '移動速度（m/s）', placeholder: '例如 4.5' },
    { key: 'weakPointMultiplier', label: '弱點倍率', placeholder: '例如 1.5' },
  ];

  return (
    <Modal
      open
      onClose={onCancel}
      maxWidth="max-w-4xl"
      title={isNew ? '新增敵人' : `編輯敵人｜${draft.name || draft.id}`}
      subtitle="數值以難度 II 為基準。空白代表尚無資料。"
      footer={<EditorFooter isNew={isNew} error={error} onCancel={onCancel} onSave={onSave} />}
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_8rem_10rem]">
          <Field label="敵人名稱">
            <input className={inputClass} value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="例如：盾衛" />
          </Field>
          <Field label="ID">
            <input className={cn(inputClass, 'font-mono')} value={draft.id} disabled={!isNew} onChange={(e) => set({ id: e.target.value.trim() })} />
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

        <div className="space-y-1.5">
          <span className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-zinc-300">帶入檔位</span>
            <span className="text-[0.6875rem] text-zinc-500">會換掉層級、生命、傷害、抗衝擊和失衡。以第一張地圖、單人計算</span>
          </span>
          <div className="flex flex-wrap gap-2">
            {ENEMY_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPreset(p)}
                className="grow rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-sm whitespace-nowrap text-zinc-300 hover:border-sky-500/60 hover:text-sky-200"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-medium text-zinc-300">層級</span>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {ENEMY_TIERS.map((t) => {
              const meta = ENEMY_TIER_META[t];
              const on = draft.tier === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={on}
                  title={meta.desc}
                  onClick={() => setTier(t)}
                  style={on ? { color: meta.color, backgroundColor: `${meta.color}22`, borderColor: `${meta.color}aa` } : undefined}
                  className={cn(
                    'rounded-lg border px-2.5 py-1.5 text-sm transition-colors',
                    on ? 'font-semibold' : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                  )}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-zinc-300">攻擊距離</span>
            <div className="grid grid-cols-2 gap-2">
              {ENEMY_RANGES.map((v) => {
                const meta = ENEMY_RANGE_META[v];
                const Icon = RANGE_ICON[v];
                const on = draft.range === v;
                return (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={on}
                    onClick={() => set({ range: v })}
                    style={on ? { color: meta.color, backgroundColor: `${meta.color}22`, borderColor: `${meta.color}aa` } : undefined}
                    className={cn(
                      'inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-sm transition-colors',
                      on ? 'font-semibold' : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                    )}
                  >
                    <Icon className="size-4" />
                    {meta.label}
                  </button>
                );
              })}
            </div>
          </div>
          <Field label="最早出現難度">
            <select className={inputClass} value={draft.firstDifficulty} onChange={(e) => set({ firstDifficulty: Number(e.target.value) })}>
              {DIFFICULTY_LABELS.map((d, i) => (
                <option key={d} value={i + 1}>
                  {d}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <OptionField
            label="職責"
            value={draft.role}
            options={ENEMY_ROLES.map((r) => ({ value: r, label: `${ENEMY_ROLE_META[r].label}：${ENEMY_ROLE_META[r].desc}` }))}
            onChange={(v) => set({ role: v as EnemyRole | undefined })}
          />
          <OptionField
            label="族群"
            value={draft.family}
            options={ENEMY_FAMILIES.map((f) => ({ value: f, label: ENEMY_FAMILY_META[f].label }))}
            onChange={(v) => set({ family: v as EnemyFamily | undefined })}
          />
          <OptionField
            label={`怕的屬性（×${ELEMENT_WEAK}）`}
            value={draft.weakTo}
            options={ENEMY_ELEMENTS.filter((x) => x !== draft.resistTo).map((x) => ({ value: x, label: ENEMY_ELEMENT_META[x].label }))}
            onChange={(v) => set({ weakTo: v as EnemyElement | undefined })}
          />
          <OptionField
            label={`抗的屬性（×${ELEMENT_RESIST}）`}
            value={draft.resistTo}
            options={ENEMY_ELEMENTS.filter((x) => x !== draft.weakTo).map((x) => ({ value: x, label: ENEMY_ELEMENT_META[x].label }))}
            onChange={(v) => set({ resistTo: v as EnemyElement | undefined })}
          />
        </div>

        <Field label="一句話說明" hint="牠逼玩家改變什麼行為">
          <input
            className={inputClass}
            value={draft.summary}
            onChange={(e) => set({ summary: e.target.value })}
            placeholder="例如：舉盾擋住正面，逼隊伍繞背或破防"
          />
        </Field>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((s) => (
            <Field key={s.key} label={s.label}>
              <input className={inputClass} value={draft[s.key]} placeholder={s.placeholder} onChange={(e) => set({ [s.key]: e.target.value })} />
            </Field>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[3fr_1fr]">
          <LevelPicker
            label="抗衝擊等級"
            hint="衝擊等級比它高才會踉蹌"
            metas={STAGGER_RESIST_META}
            value={draft.staggerResist}
            onChange={(staggerResist) => set({ staggerResist })}
          />
          <Field label="踉蹌保護冷卻（秒）" className="flex flex-col">
            <input className={cn(inputClass, 'flex-1')} value={draft.staggerImmune || ''} placeholder="例如 3" onChange={(e) => set({ staggerImmune: e.target.value })} />
          </Field>
        </div>

        <Field label="失衡上限（單人）" hint="滿了會跪倒 5 秒，雜兵留空">
          <input className={inputClass} value={draft.stanceMax || ''} placeholder="例如 80" onChange={(e) => set({ stanceMax: e.target.value || undefined })} />
        </Field>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-300">每一招的衝擊力</span>
            <button
              type="button"
              onClick={() => set({ moves: [...(draft.moves ?? []), emptyEnemyMove()] })}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 px-2.5 py-1 text-xs text-zinc-200 hover:border-sky-500/60 hover:text-sky-200"
            >
              <Plus className="size-3.5" />
              新增招式
            </button>
          </div>
          {draft.moves?.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center gap-2">
              <input
                className={cn(inputClass, 'min-w-40 flex-1')}
                value={m.name}
                aria-label="招式名稱"
                placeholder="招式名稱"
                onChange={(e) => setMove(m.id, { name: e.target.value })}
              />
              <input
                className={cn(inputClass, 'w-24 font-mono')}
                value={m.impact}
                aria-label="衝擊力"
                placeholder="衝擊力"
                onChange={(e) => setMove(m.id, { impact: e.target.value })}
              />
              <label className="flex items-center gap-1.5 text-xs text-zinc-300">
                <input type="checkbox" checked={Boolean(m.unblockable)} onChange={(e) => setMove(m.id, { unblockable: e.target.checked || undefined })} />
                擋不住
              </label>
              <button
                type="button"
                aria-label="刪除招式"
                onClick={() => set({ moves: draft.moves?.filter((x) => x.id !== m.id) })}
                className="rounded-md p-1.5 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300"
              >
                <X className="size-4" />
              </button>
            </div>
          ))}
        </div>

        <Field label="弱點" hint="部位、怎麼打得到、打中會怎樣">
          <textarea rows={2} className={inputClass} value={draft.weakPoint} onChange={(e) => set({ weakPoint: e.target.value })} />
        </Field>

        <div className="space-y-1.5">
          <span className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-zinc-300">對各職業的仇恨倍率</span>
            <span className="text-[0.6875rem] text-zinc-500">空白等於 1</span>
          </span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {CLASS_OPTIONS.map((c) => (
              <label key={c} className="flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-950 py-1 pr-1 pl-2.5 focus-within:border-sky-500">
                <ClassIcon cls={c} className="size-5" />
                <span className="flex-1 text-sm whitespace-nowrap text-zinc-300">{CLASS_META[c].zh}</span>
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={draft.threat[c] ?? ''}
                  placeholder="1"
                  aria-label={`${CLASS_META[c].zh}仇恨倍率`}
                  onChange={(e) => setThreat(c, e.target.value)}
                  className="w-16 rounded-md bg-zinc-900 px-2 py-1 text-right font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-300">機制（招式、階段、特殊行為）</span>
            <button
              type="button"
              onClick={() => set({ mechanics: [...draft.mechanics, emptyEnemyMechanic()] })}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 px-2.5 py-1 text-xs text-zinc-200 hover:border-sky-500/60 hover:text-sky-200"
            >
              <Plus className="size-3.5" />
              新增機制
            </button>
          </div>
          {draft.mechanics.map((m) => (
            <div key={m.id} className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/50 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  className={cn(inputClass, 'min-w-40 flex-1')}
                  value={m.name}
                  aria-label="機制名稱"
                  placeholder="機制名稱"
                  onChange={(e) => setMechanic(m.id, { name: e.target.value })}
                />
                {ENEMY_COUNTERS.map((c) => {
                  const on = m.counters.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setMechanic(m.id, { counters: ENEMY_COUNTERS.filter((x) => (x === c ? !on : m.counters.includes(x))) })}
                      className={cn(
                        'rounded-lg border px-2.5 py-1.5 text-xs transition-colors',
                        on ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300' : 'border-zinc-700 text-zinc-500 hover:text-zinc-300'
                      )}
                    >
                      可{c}
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-label="刪除機制"
                  onClick={() => set({ mechanics: draft.mechanics.filter((x) => x.id !== m.id) })}
                  className="rounded-md p-1.5 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300"
                >
                  <X className="size-4" />
                </button>
              </div>
              <textarea
                rows={2}
                className={inputClass}
                value={m.description}
                aria-label="機制說明"
                placeholder="前搖提示、效果、玩家怎麼應對"
                onChange={(e) => setMechanic(m.id, { description: e.target.value })}
              />
            </div>
          ))}
        </div>

        <Field label="備註">
          <input className={inputClass} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} />
        </Field>

        <ImageListField
          label="敵人圖片"
          images={draft.images}
          slug={draft.id || 'enemy'}
          pendingUploads={pendingUploads}
          onQueueUpload={onQueueUpload}
          onChange={(images) => set({ images })}
        />
      </div>
    </Modal>
  );
}
