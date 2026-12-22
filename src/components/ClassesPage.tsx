import React, { useState } from 'react';
import { BookOpen, Crosshair, Heart, Image as ImageIcon, Pencil, Plus, RefreshCw, ShieldHalf, Sparkles, Swords, Trash2, Wind, X, Zap, type LucideIcon } from 'lucide-react';
import { cn } from '../lib/cn';
import {
  CLASS_META,
  CLASS_OPTIONS,
  createClassTreeTemplate,
  emptyClassPassive,
  emptyClassRecord,
  emptyClassSkill,
  emptyClassStats,
  type ClassPassive,
  type ClassSkill,
  type ClassStats,
  type ClassRecord,
  type ClassType,
  type WeaponDef,
} from '../types/schema';
import { prepareImageUpload, type PendingBinaryUpload } from '../lib/storage';
import { WeaponCard } from './WeaponsPage';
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
  pendingUploads,
  onOpenWeapons,
  onQueueUpload,
}: {
  selected?: string;
  onSelect: (cls: ClassKey) => void;
  classes: ClassRecord[];
  isEditorMode: boolean;
  onUpdateClass: (rec: ClassRecord) => void;
  weapons: WeaponDef[];
  pendingUploads: Map<string, PendingBinaryUpload>;
  onOpenWeapons: () => void;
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
  const skills: ClassSkill[] = rec.skills || [];
  const classWeapons = weapons.filter((w) => w.classes.includes(current));
  const [draft, setDraft] = useState<ClassRecord | null>(null);
  const [skillDraft, setSkillDraft] = useState<{ skill: ClassSkill; isNew: boolean } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const saveSkill = (skill: ClassSkill, isNew: boolean) => {
    const next = isNew ? [...skills, skill] : skills.map((k) => (k.id === skill.id ? skill : k));
    onUpdateClass({ ...rec, skills: next });
  };
  const deleteSkill = (id: string) => {
    onUpdateClass({ ...rec, skills: skills.filter((k) => k.id !== id) });
    setPendingDelete(null);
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

        <div className="relative flex flex-col items-center gap-6 px-6 py-8 sm:flex-row sm:items-center sm:px-10 sm:py-10">
          <ClassIcon cls={current} className="size-28 drop-shadow-[0_8px_24px_rgba(0,0,0,0.6)] sm:size-36" />
          <div className="text-center sm:text-left">
            <p className="font-display text-xs tracking-[0.35em] text-zinc-400 uppercase">{meta.en}</p>
            <h1 className="mt-1 font-serif text-4xl font-bold tracking-wide sm:text-5xl" style={{ color: meta.color }}>
              {meta.zh}
            </h1>
            <p
              className={cn(
                'mt-3 max-w-xl text-pretty text-sm leading-relaxed whitespace-pre-line',
                rec.summary ? 'text-zinc-300' : 'text-zinc-500'
              )}
            >
              {rec.summary || '職業定位與玩法簡介尚未填寫。'}
            </p>
          </div>
          {isEditorMode && (
            <button
              type="button"
              onClick={() => setDraft({ ...rec, stats: { ...rec.stats }, passive: { ...passive } })}
              className="inline-flex items-center gap-1.5 self-center rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-500/60 sm:absolute sm:top-6 sm:right-6"
            >
              <Pencil className="size-3.5" />
              編輯職業
            </button>
          )}
        </div>

        {/* 基礎數值 */}
        <div className="relative border-t border-white/5 px-6 py-6 sm:px-10">
          <h2 className="mb-3 font-display text-[0.6875rem] font-semibold tracking-[0.3em] text-zinc-400 uppercase">
            基礎數值
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            <StatTile icon={Heart} color="#f87171" label="基礎生命值" value={st.hp} unit="HP" />
            <StatTile icon={Zap} color="#facc15" label="基礎耐力" value={st.stamina} unit="STA" />
            <StatTile icon={RefreshCw} color="#a3e635" label="耐力恢復" value={st.staminaRegen} unit="/s" />
            <StatTile icon={Wind} color="#38bdf8" label="衝刺移速（m/s）" value={st.sprintSpeed} unit="m/s" />
            <StatTile icon={Crosshair} color="#fb923c" label="爆擊機率" value={st.critChance} unit="%" />
            <StatTile icon={ShieldHalf} color="#a78bfa" label="基礎減傷" value={st.damageReduction} unit="%" />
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
              <div className="text-[0.6875rem] text-zinc-500">回復方式或速度</div>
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

        {/* 技能庫：放在天賦樹上方，先看基礎技能，再看天賦怎麼強化 */}
        <div className="relative border-t border-white/5 px-6 py-6 sm:px-10">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="flex items-baseline gap-3 font-display text-[0.6875rem] font-semibold tracking-[0.3em] text-zinc-400 uppercase">
              技能庫
              <span className="font-mono text-xs tracking-normal text-zinc-500 tabular-nums">{skills.length}</span>
            </h2>
            {isEditorMode && (
              <button
                type="button"
                onClick={() => setSkillDraft({ skill: emptyClassSkill(), isNew: true })}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-500/60"
              >
                <Plus className="size-3.5" />
                新增技能
              </button>
            )}
          </div>
          {skills.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 p-4 text-xs text-zinc-500">
              {isEditorMode ? '還沒有技能，按右上角「新增技能」開始。' : '技能尚未公開。'}
            </p>
          ) : (
            <div className="space-y-5">
              {skills.map((k) => (
                <div key={k.id}>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <span
                      className={cn('text-base font-bold', k.name ? '' : 'text-zinc-600')}
                      style={k.name ? { color: meta.color } : undefined}
                    >
                      {k.name || '尚未命名'}
                    </span>
                    {isEditorMode && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          title="編輯技能"
                          onClick={() => setSkillDraft({ skill: { ...k }, isNew: false })}
                          className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        {pendingDelete === k.id ? (
                          <button
                            type="button"
                            onClick={() => deleteSkill(k.id)}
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
                        <StatTile label="技能消耗" value={k.cost} unit="" color={meta.color} />
                        <StatTile label="冷卻時間" value={k.cooldown} unit="秒" color={meta.color} />
                      </>
                    }
                    description={k.description}
                    descriptionLabel="效果"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 職業專屬天賦樹（三路交叉樹） */}
        <div className="relative border-t border-white/5 px-6 py-6 sm:px-10">
          <TalentGraphCanvas
            key={current}
            tree={rec.talentTree}
            layout="classTree"
            accentColor={meta.color}
            title={`${meta.zh}天賦樹`}
            crestIcon={`./images/classes/${current}.png`}
            isEditorMode={isEditorMode}
            pendingUploads={pendingUploads}
            onQueueUpload={onQueueUpload}
            onCreateTemplate={() => createClassTreeTemplate(current)}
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
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {classWeapons.map((w) => (
                <WeaponCard key={w.id} weapon={w} pendingUploads={pendingUploads} />
              ))}
            </div>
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
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {(
                [
                  ['hp', '基礎生命值'],
                  ['stamina', '基礎耐力'],
                  ['staminaRegen', '耐力恢復（每秒）'],
                  ['sprintSpeed', '衝刺移速（m/s）'],
                  ['critChance', '爆擊機率（%）'],
                  ['damageReduction', '基礎減傷（%）'],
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
            <Field label="回復方式或速度">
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
          title={`${skillDraft.isNew ? '新增技能' : '編輯技能'}｜${meta.zh}`}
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
                  saveSkill(skillDraft.skill, skillDraft.isNew);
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
                <Field label="技能消耗">
                  <input
                    className={cn(inputClass, 'font-mono')}
                    value={skillDraft.skill.cost}
                    onChange={(e) => setSkillDraft({ ...skillDraft, skill: { ...skillDraft.skill, cost: e.target.value } })}
                    placeholder="例如：30"
                  />
                </Field>
                <Field label="冷卻時間（秒）">
                  <input
                    className={cn(inputClass, 'font-mono')}
                    value={skillDraft.skill.cooldown || ''}
                    onChange={(e) => setSkillDraft({ ...skillDraft, skill: { ...skillDraft.skill, cooldown: e.target.value } })}
                    placeholder="例如：12"
                  />
                </Field>
              </div>
            </div>
            <Field label="效果">
              <textarea
                rows={4}
                className={inputClass}
                value={skillDraft.skill.description}
                onChange={(e) => setSkillDraft({ ...skillDraft, skill: { ...skillDraft.skill, description: e.target.value } })}
              />
            </Field>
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
  description,
  descriptionLabel,
}: {
  iconSrc: string;
  iconAlt: string;
  middle?: React.ReactNode;
  description: string;
  descriptionLabel: string;
}) {
  return (
    <div
      className={cn(
        'grid gap-3',
        middle ? 'grid-cols-[5.5rem_1fr_1fr] sm:grid-cols-[6.5rem_7rem_7rem_1fr]' : 'grid-cols-[5.5rem_1fr] sm:grid-cols-[6.5rem_1fr]'
      )}
    >
      <div
        className={cn(
          'flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-zinc-800/80 bg-zinc-950/70',
          middle && 'row-span-2 sm:row-span-1'
        )}
      >
        {iconSrc ? (
          <img src={iconSrc} alt={iconAlt} className="size-full object-contain p-1.5" />
        ) : (
          <ImageIcon className="size-7 text-zinc-700" />
        )}
      </div>
      {middle}
      <div className={cn('rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5', middle && 'col-span-2 sm:col-span-1')}>
        <div className="text-[0.6875rem] text-zinc-500">{descriptionLabel}</div>
        <p className={cn('mt-1.5 text-pretty text-sm whitespace-pre-line', description ? 'text-zinc-100' : 'text-zinc-600')}>
          {description || '—'}
        </p>
      </div>
    </div>
  );
}

/** 圖示上傳欄位（預覽 + 移除 + 拖曳上傳） */
function IconField({
  label,
  value,
  pendingUploads,
  onClear,
  onFile,
}: {
  label: string;
  value: string;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onClear: () => void;
  onFile: (file: File) => void | Promise<void>;
}) {
  return (
    <Field label={label}>
      <div className="flex items-center gap-3">
        <div className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/70">
          {value ? (
            <>
              <img src={resolveAssetUrl(value, pendingUploads)} alt="" className="size-full object-contain p-1.5" />
              <button
                type="button"
                title="移除圖示"
                onClick={onClear}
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
          <ImageDropzone compact label="拖曳或點擊上傳圖檔" onFile={onFile} />
        </div>
      </div>
    </Field>
  );
}

function StatTile({
  label,
  value,
  unit,
  text = false,
  icon: Icon,
  color,
}: {
  label: string;
  value?: string;
  unit: string;
  text?: boolean;
  icon?: LucideIcon;
  color?: string;
}) {
  // 數字用該欄圖示的顏色；0 顯示為黯淡灰色
  const num = value ? Number(value.replace(/[%\s]/g, '')) : NaN;
  const valueColor = value && color && num !== 0 ? color : undefined;
  return (
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5">
      <div className="flex items-center gap-1.5 text-[0.6875rem] text-zinc-400">
        {Icon && (
          <span
            className="flex size-6 shrink-0 items-center justify-center rounded-md"
            style={{ color, backgroundColor: `${color}1f` }}
          >
            <Icon className="size-3.5" />
          </span>
        )}
        {label}
      </div>
      <div className="mt-1 flex items-baseline gap-1.5 tabular-nums">
        <span
          className={cn(
            'font-bold',
            text ? 'text-lg' : 'font-display font-mono text-2xl',
            !value ? 'text-zinc-600' : num === 0 ? 'text-zinc-500' : 'text-zinc-50'
          )}
          style={valueColor ? { color: valueColor } : undefined}
        >
          {value || '—'}
        </span>
        {value && unit && <span className="font-mono text-[0.6875rem] text-zinc-500">{unit}</span>}
      </div>
    </div>
  );
}
