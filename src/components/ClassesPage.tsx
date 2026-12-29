import React, { useMemo, useState } from 'react';
import { BookOpen, Crosshair, Droplet, Gauge, Hammer, Image as ImageIcon, Pencil, Plus, RefreshCw, Sparkles, Sword, Swords, Timer, Trash2, Wind, X, type LucideIcon } from 'lucide-react';
import { cn } from '../lib/cn';
import {
  ATTACK_COLOR,
  CLASS_META,
  CLASS_OPTIONS,
  DAMAGE_TYPE_META,
  createClassTreeTemplate,
  emptyClassPassive,
  emptyClassRecord,
  emptyClassSkill,
  emptyClassStats,
  emptySkillFollowUp,
  FOLLOW_UP_CLASSES,
  IMPACT_META,
  LANE_LABELS,
  LANE_SKILL_SLOTS,
  placeSkillsInTree,
  resolveSkillNodes,
  sortByLane,
  splitFollowUp,
  type ClassPassive,
  type ClassSkill,
  type ClassSkillList,
  type SkillFollowUp,
  type ClassStats,
  type ClassRecord,
  type ClassType,
  type DamageType,
  type FactionRecord,
  type ImpactLevel,
  type WeaponDef,
} from '../types/schema';
import { IconField } from './DetailParts';
import { prepareImageUpload, type PendingBinaryUpload } from '../lib/storage';
import { LevelPicker } from './ImpactLevel';
import { LanePicker, LaneTag, TagList, TagPicker } from './SkillTags';
import { DamageField } from './PercentInput';
import { ClassRadar, RatingFields } from './ClassRadar';
import { GrowthFields, GrowthTable, RunLevels } from './ClassGrowth';
import { DownedRules } from './DownedRules';
import { DamageTypePicker, DamageTypeTag } from './DamageType';
import { StatTile } from './StatTile';
import { WeaponGrid } from './WeaponsPage';
import { ClassIcon } from './ClassIcon';
import { TalentGraphCanvas } from './TalentGraphCanvas';
import { Field, ImageDropzone, inputClass, Modal, resolveAssetUrl } from './ui';

type ClassKey = Exclude<ClassType, ''>;

/** 職業總覽：頂部 8 個職業大分頁，可隨時切換 */
export function ClassesPage({
  selected,
  onSelect,
  classes,
  isEditorMode,
  onUpdateClass,
  weapons,
  factions,
  banner,
  pendingUploads,
  onOpenWeapons,
  onUpdateWeapon,
  onQueueUpload,
}: {
  selected?: string;
  onSelect: (cls: ClassKey) => void;
  classes: ClassRecord[];
  isEditorMode: boolean;
  onUpdateClass: (rec: ClassRecord) => void;
  weapons: WeaponDef[];
  factions: FactionRecord[];
  /** 武器彈窗底部的未儲存提示 */
  banner?: React.ReactNode;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onOpenWeapons: () => void;
  onUpdateWeapon: (w: WeaponDef) => void;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
}) {
  const current: ClassKey = CLASS_OPTIONS.includes(selected as ClassKey) ? (selected as ClassKey) : CLASS_OPTIONS[0];
  const meta = CLASS_META[current];
  const found = classes.find((c) => c.id === current);
  // 舊資料可能缺欄位，補上預設值
  const rec: ClassRecord = found
    ? { ...found, stats: { ...emptyClassStats(), ...(found.stats as Partial<ClassStats>) } }
    : emptyClassRecord(current);
  const st = rec.stats;
  const resourceIconSrc = resolveAssetUrl(st.resourceIcon, pendingUploads);
  const passive: ClassPassive = { ...emptyClassPassive(), ...(rec.passive || {}) };
  const hasFollowUps = FOLLOW_UP_CLASSES.includes(current);
  const skills: ClassSkill[] = hasFollowUps ? (rec.skills || []).map(splitFollowUp) : rec.skills || [];
  const classWeapons = weapons.filter((w) => w.classes.includes(current));
  const [draft, setDraft] = useState<ClassRecord | null>(null);
  const [skillDraft, setSkillDraft] = useState<{ skill: ClassSkill; isNew: boolean; list: ClassSkillList } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const draftFollowUp = skillDraft?.skill.followUp ?? emptySkillFollowUp();
  const setFollowUp = (patch: Partial<SkillFollowUp>) =>
    setSkillDraft((d) => (d ? { ...d, skill: { ...d.skill, followUp: { ...(d.skill.followUp ?? emptySkillFollowUp()), ...patch } } } : d));

  const ultimates = rec.ultimates || [];
  /** 沒有傷害也沒有衝擊等級的機制，只顯示說明 */
  const hasCounterTiles = !!(rec.counter?.damage || rec.counter?.impact);
  /** 目前編輯的這一招有沒有派生：終極技能沒有派生 */
  const draftHasFollowUp = hasFollowUps && skillDraft?.list === 'skills';
  /** 同一線超過天賦樹放得下的數量時提醒 */
  const draftLane = skillDraft?.skill.lane;
  const laneCapacity = draftLane && skillDraft ? LANE_SKILL_SLOTS[draftLane][skillDraft.list] : 0;
  const laneOthers = (skillDraft?.list === 'skills' ? skills : ultimates).filter((k) => k.lane === draftLane && k.id !== skillDraft?.skill.id);
  const laneNote =
    draftLane && laneOthers.length >= laneCapacity
      ? `${LANE_LABELS[draftLane]}已經有 ${laneOthers.map((k) => k.name || '未命名').join('、')}，範本這一線只放得下 ${laneCapacity} 招，多的不會出現在天賦樹。`
      : undefined;
  const talentTree = useMemo(() => resolveSkillNodes(rec.talentTree, rec), [rec.talentTree, rec.skills, rec.ultimates]);

  const saveSkill = (list: ClassSkillList, input: ClassSkill, isNew: boolean) => {
    // 派生沒寫名稱、圖示、效果就不存，畫面上也不會多出空的一行
    const f = input.followUp;
    const skill = f && !f.name && !f.icon && !f.description.trim() ? { ...input, followUp: undefined } : input;
    const current = list === 'skills' ? skills : ultimates;
    const next = isNew ? [...current, skill] : current.map((k) => (k.id === skill.id ? skill : k));
    // 新增一招或改了路線，就依路線重新放進天賦樹
    const moved = isNew || current.find((k) => k.id === skill.id)?.lane !== skill.lane;
    onUpdateClass({
      ...rec,
      [list]: next,
      ...(moved && rec.talentTree ? { talentTree: placeSkillsInTree(rec.talentTree, list, next) } : {}),
    });
  };
  const deleteSkill = (list: ClassSkillList, id: string) => {
    const next = (list === 'skills' ? skills : ultimates).filter((k) => k.id !== id);
    onUpdateClass({
      ...rec,
      [list]: next,
      ...(rec.talentTree ? { talentTree: placeSkillsInTree(rec.talentTree, list, next) } : {}),
    });
    setPendingDelete(null);
  };

  const renderSkillSection = (list: ClassSkillList, all: ClassSkill[]) => {
    const title = list === 'skills' ? '職業技能' : '終極技能';
    // 收起來的招式只有編輯模式看得到，排在最後
    const active = all.filter((k) => !k.archived);
    const ordered = rec.fixedKit ? active : sortByLane(active);
    const items = isEditorMode ? [...ordered, ...all.filter((k) => k.archived)] : ordered;
    return (
      <div className="relative border-t border-white/5 px-6 py-6 sm:px-10">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="flex items-baseline gap-3 font-display text-[0.6875rem] font-semibold tracking-[0.3em] text-zinc-400 uppercase">
            {title}
            <span className="font-mono text-xs tracking-normal text-zinc-500 tabular-nums">{active.length}</span>
            <span className="hidden font-sans text-xs font-normal tracking-normal text-zinc-500 normal-case sm:inline">
              {rec.fixedKit ? '固定招式，不用點天賦' : '在天賦樹點亮後啟用'}
            </span>
          </h2>
          {isEditorMode && (
            <button
              type="button"
              onClick={() => setSkillDraft({ skill: emptyClassSkill(), isNew: true, list })}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-500/60"
            >
              <Plus className="size-3.5" />
              新增{title}
            </button>
          )}
        </div>
        {items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 p-4 text-xs text-zinc-500">
            {isEditorMode ? `還沒有${title}，按右上角「新增${title}」開始。` : `${title}尚未公開。`}
          </p>
        ) : (
          <div className="space-y-5">
            {items.map((k) => (
              <div key={k.id} className={cn(k.archived && 'opacity-50')}>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    {!rec.fixedKit && <LaneTag lane={k.lane} color={meta.color} />}
                    {k.archived && <span className="rounded border border-zinc-700 px-1.5 py-px text-[0.6875rem] text-zinc-400">先收起來</span>}
                    <span
                      className={cn('text-base font-bold', k.name ? '' : 'text-zinc-600')}
                      style={k.name ? { color: meta.color } : undefined}
                    >
                      {k.name || '尚未命名'}
                    </span>
                    <DamageTypeTag type={k.damageType} />
                    <TagList tags={k.tags} className="px-1.5 py-px text-[0.6875rem]" />
                  </div>
                  {isEditorMode && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        title="編輯技能"
                        onClick={() => setSkillDraft({ skill: { ...k }, isNew: false, list })}
                        className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      {pendingDelete === k.id ? (
                        <button
                          type="button"
                          onClick={() => deleteSkill(list, k.id)}
                          onBlur={() => setPendingDelete(null)}
                          autoFocus
                          className="rounded-md bg-rose-500/15 px-2 py-1 text-xs font-semibold text-rose-300 hover:bg-rose-500/25"
                        >
                          確定刪除？
                        </button>
                      ) : (
                        <button
                          type="button"
                          title="刪除技能"
                          onClick={() => setPendingDelete(k.id)}
                          className="rounded-md p-1.5 text-zinc-400 hover:bg-rose-500/10 hover:text-rose-300"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <AbilityRow
                  iconSrc={resolveAssetUrl(k.icon, pendingUploads)}
                  iconAlt={k.name || '技能圖示'}
                  middle={
                    <>
                      {list === 'skills' && <StatTile compact icon={Droplet} label="技能消耗" value={k.cost} unit="" color={meta.color} />}
                      {list === 'skills' ? (
                        <StatTile compact icon={Timer} label="冷卻時間" value={k.cooldown} unit="秒" color="#fafafa" />
                      ) : (
                        <StatTile compact icon={Gauge} label="所需充能" value={k.charge} unit="點" color={meta.color} />
                      )}
                      <DamageTile damage={k.damage} type={k.damageType} />
                      <ImpactTile impact={k.impact} />
                    </>
                  }
                  tiles={list === 'skills' ? 4 : 3}
                  description={k.description}
                  descriptionLabel={k.followUp ? '第一次按下' : '效果'}
                  stretchIcon={Boolean(k.followUp)}
                />
                {k.followUp && (
                  <FollowUpRow
                    followUp={k.followUp}
                    damageType={k.damageType}
                    resourceName={st.uniqueResource}
                    color={meta.color}
                    iconSrc={resolveAssetUrl(k.followUp.icon, pendingUploads)}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* 8 個職業分頁 */}
      <div
        role="tablist"
        aria-label="職業"
        className="panel grid grid-cols-4 gap-1 rounded-2xl p-1.5 lg:grid-cols-8"
      >
        {CLASS_OPTIONS.map((cls) => {
          const m = CLASS_META[cls];
          const active = cls === current;
          return (
            <button
              key={cls}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelect(cls)}
              style={
                active
                  ? {
                      color: m.color,
                      backgroundColor: `${m.color}1f`,
                      boxShadow: `inset 0 0 0 1px ${m.color}99, 0 10px 30px -14px ${m.color}`,
                    }
                  : undefined
              }
              className={cn(
                'group flex flex-col items-center gap-1.5 rounded-xl px-2 py-3 transition-all duration-200',
                active ? 'font-semibold' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-100'
              )}
            >
              <ClassIcon
                cls={cls}
                className={cn(
                  'size-10 transition-all duration-200 sm:size-12',
                  active ? 'scale-105' : 'opacity-60 grayscale-[35%] group-hover:opacity-100 group-hover:grayscale-0'
                )}
              />
              <span className="text-sm sm:text-base">{m.zh}</span>
            </button>
          );
        })}
      </div>

      {/* 選中職業 */}
      <section
        key={current}
        role="tabpanel"
        style={{ ['--accent' as string]: meta.color }}
        className="panel relative animate-fade-in overflow-hidden rounded-2xl"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -top-32 -left-24 size-96 rounded-full opacity-20 blur-3xl"
          style={{ backgroundColor: meta.color }}
        />
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 h-px"
          style={{ background: `linear-gradient(90deg, transparent, ${meta.color}, transparent)` }}
        />

        <div className="relative flex flex-col items-center gap-6 px-6 py-8 sm:flex-row sm:flex-wrap sm:px-10 sm:py-9 md:flex-nowrap">
          <ClassIcon cls={current} className="size-28 shrink-0 drop-shadow-[0_8px_24px_rgba(0,0,0,0.6)] sm:size-36" />
          <div className="min-w-0 text-center sm:flex-1 sm:basis-80 sm:text-left md:basis-0">
            <p className="font-display text-xs tracking-[0.35em] text-zinc-400 uppercase">{meta.en}</p>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 sm:justify-start">
              <h1 className="font-serif text-4xl font-bold tracking-wide sm:text-5xl" style={{ color: meta.color }}>
                {meta.zh}
              </h1>
              {isEditorMode && (
                <button
                  type="button"
                  onClick={() => setDraft({ ...rec, stats: { ...rec.stats }, passive: { ...passive } })}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-500/60"
                >
                  <Pencil className="size-3.5" />
                  編輯職業
                </button>
              )}
            </div>
            <p
              className={cn(
                'mt-3 max-w-xl text-pretty text-sm leading-relaxed whitespace-pre-line',
                rec.summary ? 'text-zinc-300' : 'text-zinc-500'
              )}
            >
              {rec.summary || '職業定位與玩法簡介尚未填寫。'}
            </p>
          </div>
          <ClassRadar ratings={rec.ratings} color={meta.color} className="w-full max-w-72 shrink-0 sm:mx-auto md:mx-0 md:w-64 lg:w-80 lg:max-w-none" />
        </div>

        {/* 成長屬性 */}
        <div className="relative border-t border-white/5 px-6 py-6 sm:px-10">
          <h2 className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-display text-[0.6875rem] font-semibold tracking-[0.3em] text-zinc-400 uppercase">
            成長屬性
            <span className="font-sans text-xs font-normal tracking-normal text-zinc-500 normal-case">隨遠征等級成長；攻擊用這個職業的預設武器計算</span>
          </h2>
          <GrowthTable growth={rec.growth} />
          <RunLevels />
        </div>

        {/* 倒地與復活 */}
        <div className="relative border-t border-white/5 px-6 py-6 sm:px-10">
          <h2 className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-display text-[0.6875rem] font-semibold tracking-[0.3em] text-zinc-400 uppercase">
            倒地與復活
            <span className="font-sans text-xs font-normal tracking-normal text-zinc-500 normal-case">八個職業共用，數值待測試</span>
          </h2>
          <DownedRules cls={rec.id} />
        </div>

        {/* 基礎數值 */}
        <div className="relative border-t border-white/5 px-6 py-6 sm:px-10">
          <h2 className="mb-3 font-display text-[0.6875rem] font-semibold tracking-[0.3em] text-zinc-400 uppercase">
            基礎數值
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatTile icon={RefreshCw} color="#a3e635" label="耐力恢復" value={st.staminaRegen} unit="/s" />
            <StatTile icon={Wind} color="#38bdf8" label="衝刺移速（m/s）" value={st.sprintSpeed} unit="m/s" />
            <StatTile icon={Crosshair} color="#fb923c" label="爆擊機率" value={st.critChance} unit="%" />
          </div>
          {st.notes && <p className="mt-3 text-xs text-zinc-400">備註：{st.notes}</p>}
        </div>

        {/* 職業核心（資料欄位沿用 uniqueResource / resource*） */}
        <div className="relative border-t border-white/5 px-6 py-6 sm:px-10">
          <h2 className="mb-3 flex items-baseline gap-3 font-display text-[0.6875rem] font-semibold tracking-[0.3em] text-zinc-400 uppercase">
            職業核心
            <span
              className={cn('font-sans text-base font-bold tracking-normal normal-case', st.uniqueResource ? '' : 'text-zinc-600')}
              style={st.uniqueResource ? { color: meta.color } : undefined}
            >
              {st.uniqueResource || '尚未命名'}
            </span>
          </h2>
          <div className="grid grid-cols-[5.5rem_1fr] gap-3 sm:grid-cols-[6.5rem_12rem_1fr]">
            <div className="row-span-2 flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-zinc-800/80 bg-zinc-950/70 sm:row-span-1">
              {resourceIconSrc ? (
                <img src={resourceIconSrc} alt={st.uniqueResource || '職業核心圖示'} className="size-full object-contain p-1.5" />
              ) : (
                <ImageIcon className="size-7 text-zinc-700" />
              )}
            </div>
            <StatTile label="基礎上限" value={st.resourceMax} unit="" color={meta.color} />
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5">
              <div className="text-[0.6875rem] text-zinc-500">獲取／回復規則</div>
              <p className={cn('mt-1.5 text-pretty text-sm whitespace-pre-line', st.resourceRule ? 'text-zinc-100' : 'text-zinc-600')}>
                {st.resourceRule || '—'}
              </p>
            </div>
          </div>
        </div>

        {/* 被動 */}
        <div className="relative border-t border-white/5 px-6 py-6 sm:px-10">
          <SectionHeading label="被動" name={passive.name} color={meta.color} />
          <AbilityRow
            iconSrc={resolveAssetUrl(passive.icon, pendingUploads)}
            iconAlt={passive.name || '被動圖示'}
            description={passive.description}
            descriptionLabel="效果"
          />
        </div>

        {/* 格擋反擊：擋下攻擊後的專屬招式 */}
        {rec.counter && (
          <div className="relative border-t border-white/5 px-6 py-6 sm:px-10">
            <div className="flex flex-wrap items-baseline gap-x-2.5">
              <SectionHeading label={rec.counter.label || '格擋反擊'} name={rec.counter.name} color={meta.color} />
              <DamageTypeTag type={rec.counter.damageType} />
            </div>
            <AbilityRow
              iconSrc={resolveAssetUrl(rec.counter.icon, pendingUploads)}
              iconAlt={rec.counter.name || '格擋反擊圖示'}
              middle={
                hasCounterTiles && (
                  <>
                    <DamageTile damage={rec.counter.damage} type={rec.counter.damageType} />
                    <ImpactTile impact={rec.counter.impact} />
                  </>
                )
              }
              tiles={2}
              description={rec.counter.description}
              descriptionLabel="效果"
            />
          </div>
        )}

        {/* 職業技能與終極技能：放在天賦樹上方，先看每一招，再看天賦怎麼點 */}
        {renderSkillSection('skills', skills)}
        {renderSkillSection('ultimates', ultimates)}

        {/* 職業專屬天賦樹（三路交叉樹） */}
        <div className="relative border-t border-white/5 px-6 py-6 sm:px-10">
          <TalentGraphCanvas
            key={current}
            tree={talentTree}
            layout="classTree"
            accentColor={meta.color}
            title={`${meta.zh}天賦樹`}
            crestIcon={`./images/classes/${current}.png`}
            isEditorMode={isEditorMode}
            pendingUploads={pendingUploads}
            onQueueUpload={onQueueUpload}
            onCreateTemplate={() => createClassTreeTemplate(current, rec)}
            skillSource={{ skills, ultimates }}
            onChange={(nextTree) => onUpdateClass({ ...rec, talentTree: nextTree })}
          />
        </div>

        {/* 可用武器：武器頁標記了此職業的武器 */}
        <div className="relative border-t border-white/5 px-6 py-6 sm:px-10">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
              <Swords className="size-4" style={{ color: meta.color }} />
              可用武器
              <span className="font-mono text-xs text-zinc-500 tabular-nums">{classWeapons.length}</span>
            </h2>
            <button
              type="button"
              onClick={onOpenWeapons}
              className="text-xs text-zinc-400 underline-offset-4 hover:text-sky-300 hover:underline"
            >
              前往武器頁
            </button>
          </div>
          {classWeapons.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 p-4 text-xs text-zinc-500">
              還沒有武器標記這個職業。到武器頁編輯武器，勾選「{meta.zh}」就會出現在這裡。
            </p>
          ) : (
            <WeaponGrid
              key={current}
              weapons={classWeapons}
              factions={factions}
              banner={banner}
              isEditorMode={isEditorMode}
              pendingUploads={pendingUploads}
              onQueueUpload={onQueueUpload}
              onUpdateWeapon={onUpdateWeapon}
            />
          )}
        </div>
      </section>

      {draft && (
        <Modal
          open
          onClose={() => setDraft(null)}
          title={`編輯職業｜${CLASS_META[draft.id].zh}`}
          subtitle="空白代表尚無資料，0 代表確定為零。"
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
                  onUpdateClass(draft);
                  setDraft(null);
                }}
                className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
              >
                套用修改
              </button>
            </>
          }
        >
          <div className="space-y-3">
            <Field label="定位與玩法簡介">
              <textarea
                rows={3}
                className={inputClass}
                value={draft.summary}
                onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
              />
            </Field>
            <RatingFields value={draft.ratings} onChange={(ratings) => setDraft({ ...draft, ratings })} />
            <GrowthFields value={draft.growth} onChange={(growth) => setDraft({ ...draft, growth })} />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {(
                [
                  ['hp', '營地裡的生命'],
                  ['stamina', '營地裡的耐力'],
                  ['staminaRegen', '耐力恢復（每秒）'],
                  ['sprintSpeed', '衝刺移速（m/s）'],
                  ['critChance', '爆擊機率（%）'],
                ] as [keyof ClassStats, string][]
              ).map(([k, label]) => (
                <Field key={k} label={label}>
                  <input
                    className={cn(inputClass, 'font-mono')}
                    value={draft.stats[k]}
                    onChange={(e) => setDraft({ ...draft, stats: { ...draft.stats, [k]: e.target.value } })}
                  />
                </Field>
              ))}
            </div>
            <Field label="職業核心圖示">
              <div className="flex items-center gap-3">
                <div className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/70">
                  {draft.stats.resourceIcon ? (
                    <>
                      <img src={resolveAssetUrl(draft.stats.resourceIcon, pendingUploads)} alt="" className="size-full object-contain p-1.5" />
                      <button
                        type="button"
                        title="移除圖示"
                        onClick={() => setDraft({ ...draft, stats: { ...draft.stats, resourceIcon: '' } })}
                        className="absolute top-1 right-1 rounded-md bg-black/70 p-0.5 text-zinc-300 hover:text-white"
                      >
                        <X className="size-3.5" />
                      </button>
                    </>
                  ) : (
                    <ImageIcon className="size-6 text-zinc-700" />
                  )}
                </div>
                <div className="flex-1">
                  <ImageDropzone
                    compact
                    label="拖曳或點擊上傳技能圖檔"
                    onFile={async (file) => {
                      const up = await prepareImageUpload(file, 'items', `${draft.id}-resource`);
                      onQueueUpload(up);
                      setDraft((d) => (d ? { ...d, stats: { ...d.stats, resourceIcon: up.path } } : d));
                    }}
                  />
                </div>
              </div>
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="職業核心名稱">
                <input
                  className={inputClass}
                  value={draft.stats.uniqueResource}
                  onChange={(e) => setDraft({ ...draft, stats: { ...draft.stats, uniqueResource: e.target.value } })}
                  placeholder="例如：聖能、戰意"
                />
              </Field>
              <Field label="基礎上限">
                <input
                  className={cn(inputClass, 'font-mono')}
                  value={draft.stats.resourceMax}
                  onChange={(e) => setDraft({ ...draft, stats: { ...draft.stats, resourceMax: e.target.value } })}
                />
              </Field>
            </div>
            <Field label="獲取／回復規則">
              <textarea
                rows={2}
                className={inputClass}
                value={draft.stats.resourceRule}
                onChange={(e) => setDraft({ ...draft, stats: { ...draft.stats, resourceRule: e.target.value } })}
              />
            </Field>
            <div className="border-t border-zinc-800 pt-3 text-sm font-semibold text-zinc-200">被動</div>
            <IconField
              label="被動圖示"
              value={draft.passive?.icon || ''}
              pendingUploads={pendingUploads}
              onClear={() => setDraft({ ...draft, passive: { ...emptyClassPassive(), ...draft.passive, icon: '' } })}
              onFile={async (file) => {
                const up = await prepareImageUpload(file, 'items', `${draft.id}-passive`);
                onQueueUpload(up);
                setDraft((d) => (d ? { ...d, passive: { ...emptyClassPassive(), ...d.passive, icon: up.path } } : d));
              }}
            />
            <Field label="被動名稱">
              <input
                className={inputClass}
                value={draft.passive?.name || ''}
                onChange={(e) => setDraft({ ...draft, passive: { ...emptyClassPassive(), ...draft.passive, name: e.target.value } })}
              />
            </Field>
            <Field label="被動效果">
              <textarea
                rows={3}
                className={inputClass}
                value={draft.passive?.description || ''}
                onChange={(e) =>
                  setDraft({ ...draft, passive: { ...emptyClassPassive(), ...draft.passive, description: e.target.value } })
                }
              />
            </Field>
            {draft.counter && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_8rem]">
                <Field label="格擋反擊名稱">
                  <input
                    className={inputClass}
                    value={draft.counter.name}
                    onChange={(e) => setDraft({ ...draft, counter: { ...draft.counter!, name: e.target.value } })}
                  />
                </Field>
                <Field label="傷害（%）">
                  <input
                    className={cn(inputClass, 'font-mono')}
                    value={draft.counter.damage || ''}
                    onChange={(e) => setDraft({ ...draft, counter: { ...draft.counter!, damage: e.target.value } })}
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="格擋反擊效果">
                    <textarea
                      rows={3}
                      className={inputClass}
                      value={draft.counter.description}
                      onChange={(e) => setDraft({ ...draft, counter: { ...draft.counter!, description: e.target.value } })}
                    />
                  </Field>
                </div>
              </div>
            )}
            <Field label="備註">
              <input
                className={inputClass}
                value={draft.stats.notes}
                onChange={(e) => setDraft({ ...draft, stats: { ...draft.stats, notes: e.target.value } })}
              />
            </Field>
          </div>
        </Modal>
      )}

      {skillDraft && (
        <Modal
          open
          onClose={() => setSkillDraft(null)}
          title={`${skillDraft.isNew ? '新增' : '編輯'}${skillDraft.list === 'skills' ? '職業技能' : '終極技能'}｜${meta.zh}`}
          footer={
            <>
              <button
                type="button"
                onClick={() => setSkillDraft(null)}
                className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm text-zinc-200"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  saveSkill(skillDraft.list, skillDraft.skill, skillDraft.isNew);
                  setSkillDraft(null);
                }}
                className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
              >
                {skillDraft.isNew ? '新增' : '套用修改'}
              </button>
            </>
          }
        >
          <div className="space-y-3">
            <IconField
              label="技能圖示"
              value={skillDraft.skill.icon}
              pendingUploads={pendingUploads}
              onClear={() => setSkillDraft({ ...skillDraft, skill: { ...skillDraft.skill, icon: '' } })}
              onFile={async (file) => {
                const up = await prepareImageUpload(file, 'items', `${current}-${skillDraft.skill.id}`);
                onQueueUpload(up);
                setSkillDraft((d) => (d ? { ...d, skill: { ...d.skill, icon: up.path } } : d));
              }}
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="技能名稱">
                <input
                  className={inputClass}
                  value={skillDraft.skill.name}
                  onChange={(e) => setSkillDraft({ ...skillDraft, skill: { ...skillDraft.skill, name: e.target.value } })}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                {skillDraft.list === 'skills' && (
                  <Field label="技能消耗">
                    <input
                      className={cn(inputClass, 'font-mono')}
                      value={skillDraft.skill.cost}
                      onChange={(e) => setSkillDraft({ ...skillDraft, skill: { ...skillDraft.skill, cost: e.target.value } })}
                      placeholder="例如：30"
                    />
                  </Field>
                )}
                <Field label={skillDraft.list === 'skills' ? '冷卻時間（秒）' : '所需充能（點）'}>
                  <input
                    className={cn(inputClass, 'font-mono')}
                    value={(skillDraft.list === 'skills' ? skillDraft.skill.cooldown : skillDraft.skill.charge) || ''}
                    onChange={(e) =>
                      setSkillDraft({
                        ...skillDraft,
                        skill: { ...skillDraft.skill, [skillDraft.list === 'skills' ? 'cooldown' : 'charge']: e.target.value },
                      })
                    }
                    placeholder={skillDraft.list === 'skills' ? '例如：12' : '例如：100'}
                  />
                </Field>
              </div>
            </div>
            <DamageField
              value={skillDraft.skill.damage}
              onChange={(damage) => setSkillDraft({ ...skillDraft, skill: { ...skillDraft.skill, damage } })}
            />
            <DamageTypePicker
              value={skillDraft.skill.damageType}
              onChange={(damageType) => setSkillDraft({ ...skillDraft, skill: { ...skillDraft.skill, damageType } })}
            />
            <LevelPicker
              label="衝擊等級"
              hint="能不能把敵人打到踉蹌"
              metas={IMPACT_META}
              value={skillDraft.skill.impact}
              onChange={(impact) => setSkillDraft({ ...skillDraft, skill: { ...skillDraft.skill, impact } })}
            />
            <LanePicker
              value={skillDraft.skill.lane}
              color={meta.color}
              onChange={(lane) => setSkillDraft({ ...skillDraft, skill: { ...skillDraft.skill, lane } })}
              note={laneNote}
            />
            <label className="flex items-center gap-2 text-sm text-zinc-300">
              <input
                type="checkbox"
                checked={Boolean(skillDraft.skill.archived)}
                onChange={(e) => setSkillDraft({ ...skillDraft, skill: { ...skillDraft.skill, archived: e.target.checked || undefined } })}
              />
              先收起來（遊戲裡暫時不能用，訪客看不到）
            </label>
            <TagPicker value={skillDraft.skill.tags} onChange={(tags) => setSkillDraft({ ...skillDraft, skill: { ...skillDraft.skill, tags } })} />
            <Field label={draftHasFollowUp ? '效果（第一次按下）' : '效果'}>
              <textarea
                rows={draftHasFollowUp ? 3 : 4}
                className={inputClass}
                value={skillDraft.skill.description}
                onChange={(e) => setSkillDraft({ ...skillDraft, skill: { ...skillDraft.skill, description: e.target.value } })}
              />
            </Field>
            {draftHasFollowUp && (
              <fieldset className="space-y-3 rounded-xl border border-dashed p-3.5" style={{ borderColor: `${meta.color}66` }}>
                <legend className="px-1.5 text-sm font-semibold" style={{ color: meta.color }}>
                  派生（再按一次）
                </legend>
                <IconField
                  label="派生圖示"
                  value={draftFollowUp.icon}
                  pendingUploads={pendingUploads}
                  onClear={() => setFollowUp({ icon: '' })}
                  onFile={async (file) => {
                    const up = await prepareImageUpload(file, 'items', `${current}-${skillDraft.skill.id}-followup`);
                    onQueueUpload(up);
                    setFollowUp({ icon: up.path });
                  }}
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="派生名稱">
                    <input className={inputClass} value={draftFollowUp.name} onChange={(e) => setFollowUp({ name: e.target.value })} />
                  </Field>
                  <Field label={`消耗${st.uniqueResource || '職業核心'}（層）`}>
                    <input
                      className={cn(inputClass, 'font-mono')}
                      value={draftFollowUp.cost}
                      onChange={(e) => setFollowUp({ cost: e.target.value })}
                      placeholder="例如：1"
                    />
                  </Field>
                </div>
                <DamageField value={draftFollowUp.damage} onChange={(damage) => setFollowUp({ damage })} />
                <LevelPicker
                  label="衝擊等級"
                  hint="能不能把敵人打到踉蹌"
                  metas={IMPACT_META}
                  value={draftFollowUp.impact}
                  onChange={(impact) => setFollowUp({ impact })}
                />
                <Field label="效果（再按一次）">
                  <textarea
                    rows={3}
                    className={inputClass}
                    value={draftFollowUp.description}
                    onChange={(e) => setFollowUp({ description: e.target.value })}
                  />
                </Field>
              </fieldset>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

/** 區塊標題：小標 + 彩色名稱 */
function SectionHeading({ label, name, color }: { label: string; name: string; color: string }) {
  return (
    <h2 className="mb-3 flex items-baseline gap-3 font-display text-[0.6875rem] font-semibold tracking-[0.3em] text-zinc-400 uppercase">
      {label}
      <span
        className={cn('font-sans text-base font-bold tracking-normal normal-case', name ? '' : 'text-zinc-600')}
        style={name ? { color } : undefined}
      >
        {name || '尚未命名'}
      </span>
    </h2>
  );
}

/** 與職業核心同款的一列：方形圖示、（可選）中間數值、效果說明 */
function AbilityRow({
  iconSrc,
  iconAlt,
  middle,
  tiles = 4,
  description,
  descriptionLabel,
  stretchIcon = false,
}: {
  iconSrc: string;
  iconAlt: string;
  middle?: React.ReactNode;
  /** 中間有幾格數值 */
  tiles?: 2 | 3 | 4;
  description: string;
  descriptionLabel: string;
  /** 圖示格撐滿整列高度，讓下方的派生虛線能直接接上 */
  stretchIcon?: boolean;
}) {
  return (
    <div
      className={cn(
        'grid gap-3',
        // 手機：第一排圖示＋效果，下面數值四格排 2×2、三格排一排
        middle && 'max-sm:grid-cols-6',
        middle && tiles === 4 && 'max-sm:[&>*]:col-span-3 sm:grid-cols-[6.5rem_1fr_1fr_1.35fr_1fr] lg:grid-cols-[6.5rem_7rem_7rem_8.5rem_7.5rem_1fr]',
        middle && tiles === 3 && 'max-sm:[&>*]:col-span-2 sm:grid-cols-[6.5rem_1fr_1.35fr_1fr] lg:grid-cols-[6.5rem_7rem_8.5rem_7.5rem_1fr]',
        middle && tiles === 2 && 'max-sm:[&>*]:col-span-3 sm:grid-cols-[6.5rem_1fr_1fr] lg:grid-cols-[6.5rem_8.5rem_7.5rem_1fr]',
        !middle && 'grid-cols-[5.5rem_1fr] sm:grid-cols-[6.5rem_1fr]'
      )}
    >
      <div
        className={cn(
          'flex items-center justify-center overflow-hidden rounded-xl border border-zinc-800/80 bg-zinc-950/70',
          stretchIcon ? 'min-h-[6.5rem]' : 'aspect-square',
          middle && 'max-sm:-order-2 max-sm:!col-span-2 sm:row-span-2 lg:row-span-1',
          middle && !stretchIcon && 'self-start'
        )}
      >
        {iconSrc ? (
          <img src={iconSrc} alt={iconAlt} className="size-full object-contain p-1.5" />
        ) : (
          <ImageIcon className="size-7 text-zinc-700" />
        )}
      </div>
      {middle}
      <div className={cn('rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5', middle && 'max-sm:-order-1 max-sm:!col-span-4 lg:col-span-1', middle && (tiles === 4 ? 'sm:col-span-4' : tiles === 3 ? 'sm:col-span-3' : 'sm:col-span-2'))}>
        <div className={cn('text-[0.6875rem] text-zinc-500', middle && 'flex min-h-6 items-center')}>{descriptionLabel}</div>
        <p className={cn('mt-1.5 text-pretty text-sm whitespace-pre-line', description ? 'text-zinc-100' : 'text-zinc-600')}>
          {description || '—'}
        </p>
      </div>
    </div>
  );
}

/** 傷害：一律是攻擊的百分比，沒有傷害的招式顯示為黯淡的「—」 */
function DamageTile({ damage, type }: { damage: string | undefined; type?: DamageType }) {
  const meta = type && DAMAGE_TYPE_META[type];
  return <StatTile compact icon={Sword} label="傷害" value={damage} unit={`% ${meta?.attack ?? '攻擊力'}`} color={meta?.color ?? ATTACK_COLOR} />;
}

/** 衝擊等級：圖示、數字和名稱都用該等級的顏色 */
function ImpactTile({ impact }: { impact: ImpactLevel | undefined }) {
  const { label, color } = IMPACT_META[impact ?? 0];
  return <StatTile compact icon={Hammer} label="衝擊等級" value={impact?.toString()} unit={impact === undefined ? '' : label} color={color} unitColor={color} />;
}

/** 派生：由技能圖示下方拉一條向下再向右的虛線，接到自己的圖示；欄位和上一列對齊，少了冷卻時間 */
function FollowUpRow({
  followUp: f,
  damageType,
  resourceName,
  color,
  iconSrc,
}: {
  followUp: SkillFollowUp;
  /** 派生和第一段吃同一種攻擊 */
  damageType?: DamageType;
  resourceName: string;
  color: string;
  iconSrc: string;
}) {
  return (
    <div className="mt-3 pl-8 sm:pl-[7.25rem]">
      <div className="mb-2 flex h-6 items-center gap-2">
        <span className="rounded border px-1.5 py-px text-[0.6875rem] font-medium" style={{ color, borderColor: `${color}55`, backgroundColor: `${color}14` }}>
          派生
        </span>
        {f.name && (
          <span className="text-base font-bold" style={{ color }}>
            {f.name}
          </span>
        )}
      </div>
      <div className="relative grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_1.35fr_1fr] lg:grid-cols-[7rem_7rem_8.5rem_7.5rem_1fr]">
        {/* 2.75rem ＝ 上方間距 0.75 ＋ 名稱列 1.5 ＋ 名稱下距 0.5 */}
        <span
          aria-hidden="true"
          className="absolute -top-[2.75rem] bottom-1/2 -left-5 w-5 rounded-bl-xl border-b-2 border-l-2 border-dashed max-lg:bottom-auto max-lg:h-[6rem] sm:-left-16 sm:w-16"
          style={{ borderColor: `${color}8c` }}
        />
        <div className="flex min-h-[6.5rem] items-center justify-center overflow-hidden rounded-xl border border-zinc-800/80 bg-zinc-950/70">
          {iconSrc ? (
            <img src={iconSrc} alt={f.name || '派生圖示'} className="size-full max-h-32 object-contain p-1.5" />
          ) : (
            <ImageIcon className="size-7 text-zinc-700" />
          )}
        </div>
        <StatTile compact icon={Droplet} label="派生消耗" value={f.cost} unit={resourceName} color={color} />
        <DamageTile damage={f.damage} type={damageType} />
        <ImpactTile impact={f.impact} />
        <div className="col-span-2 rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5 sm:col-span-4 lg:col-span-1">
          <div className="flex min-h-6 items-center text-[0.6875rem] text-zinc-500">再按一次</div>
          <p className={cn('mt-1.5 text-pretty text-sm whitespace-pre-line', f.description ? 'text-zinc-100' : 'text-zinc-600')}>
            {f.description || '—'}
          </p>
        </div>
      </div>
    </div>
  );
}
