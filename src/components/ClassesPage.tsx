import { useState } from 'react';
import { BookOpen, Crosshair, Heart, Image as ImageIcon, Pencil, RefreshCw, ShieldHalf, Sparkles, Swords, Wind, X, Zap, type LucideIcon } from 'lucide-react';
import { cn } from '../lib/cn';
import {
  CLASS_META,
  CLASS_OPTIONS,
  createClassTreeTemplate,
  emptyClassRecord,
  emptyClassStats,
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
  const classWeapons = weapons.filter((w) => w.classes.includes(current));
  const [draft, setDraft] = useState<ClassRecord | null>(null);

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
              onClick={() => setDraft({ ...rec, stats: { ...rec.stats } })}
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

        {/* 專屬資源 */}
        <div className="relative border-t border-white/5 px-6 py-6 sm:px-10">
          <h2 className="mb-3 flex items-baseline gap-3 font-display text-[0.6875rem] font-semibold tracking-[0.3em] text-zinc-400 uppercase">
            專屬資源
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
                <img src={resourceIconSrc} alt={st.uniqueResource || '專屬資源圖示'} className="size-full object-contain p-1.5" />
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

        <div className="relative grid gap-4 border-t border-white/5 px-6 py-6 sm:px-10 md:grid-cols-2">
          {[
            { icon: BookOpen, title: '被動', hint: '職業被動能力' },
            { icon: Sparkles, title: '技能庫（Q / E）', hint: '職業小技能池（隨等級解鎖，出發前自由選 2 招）；M5 大招（3 選 1）於下方天賦樹三線選配' },
          ].map((s) => (
            <div key={s.title} className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
                <s.icon className="size-4" style={{ color: meta.color }} />
                {s.title}
              </div>
              <p className="mt-2 text-xs text-zinc-500">{s.hint}</p>
              <p className="mt-3 text-xs text-zinc-600">尚未填寫</p>
            </div>
          ))}
        </div>

        {/* 職業專屬天賦樹（精簡版《暗潮》三路交叉樹） */}
        <div className="relative border-t border-white/5 px-6 py-6 sm:px-10">
          <TalentGraphCanvas
            key={current}
            tree={rec.talentTree}
            layout="classTree"
            accentColor={meta.color}
            title={`${meta.zh}・職業天賦樹`}
            subtitle="試點模式：左鍵點亮節點、右鍵／再點退回，自動驗證前置連線、點數上限與光環／大招／基石 3 選 1 互斥（切換大招自動退回舊大招專屬改造）。"
            isEditorMode={isEditorMode}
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
            <Field label="專屬資源圖示">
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
              <Field label="專屬資源名稱">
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
    </div>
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
