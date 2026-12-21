import { useMemo, useState, type ReactNode } from 'react';
import { Pencil, Plus, Swords, Trash2, X } from 'lucide-react';
import { cn } from '../lib/cn';
import { prepareImageUpload, type PendingBinaryUpload } from '../lib/storage';
import {
  CLASS_META,
  CLASS_OPTIONS,
  DESIGN_STATUS_OPTIONS,
  emptyWeaponDef,
  type ClassType,
  type DesignStatus,
  type WeaponDef,
} from '../types/schema';
import { ClassBadge, ClassIcon } from './ClassIcon';
import { ConfirmDialog, Field, ImageDropzone, inputClass, Modal, PageHeader, resolveAssetUrl, StatusBadge } from './ui';

type ClassKey = Exclude<ClassType, ''>;

/** 武器層的四個操作（依設計文件的按鍵配置） */
export const WEAPON_INPUTS: {
  key: keyof Pick<WeaponDef, 'primaryTap' | 'primaryHold' | 'secondaryAction' | 'weaponMechanism' | 'weaponSkill'>;
  label: string;
  keys: string[];
  hint: string;
}[] = [
  { key: 'primaryTap', label: '主攻擊・連段', keys: ['LMB'], hint: '輕點（Tap）的連段' },
  { key: 'primaryHold', label: '主攻擊・蓄力', keys: ['LMB 長按'], hint: '按住（Hold）的蓄力攻擊' },
  { key: 'secondaryAction', label: '特殊動作', keys: ['RMB'], hint: '依武器為格擋、招架、瞄準、引導等' },
  { key: 'weaponMechanism', label: '武器機制', keys: ['R'], hint: '換彈、切屏障、納刀、排熱、切箭矢或元素藥劑；無對應操作可留空' },
  { key: 'weaponSkill', label: '武器技能', keys: ['Mouse 4', 'C'], hint: '綁定此武器的勢力武學核心技，不可附帶跨職能效果' },
];

export function WeaponsPage({
  weapons,
  isEditorMode,
  pendingUploads,
  onUpdateWeapons,
  onQueueUpload,
}: {
  weapons: WeaponDef[];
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

  const nextId = () => {
    let n = weapons.length + 1;
    const ids = new Set(weapons.map((w) => w.id));
    while (ids.has(`W${String(n).padStart(3, '0')}`)) n++;
    return `W${String(n).padStart(3, '0')}`;
  };

  const save = (w: WeaponDef) => {
    const exists = weapons.some((x) => x.id === w.id);
    onUpdateWeapons(exists ? weapons.map((x) => (x.id === w.id ? w : x)) : [...weapons, w]);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Weapons"
        title="武器"
        description="每把武器定義武器層的四個操作，並標記哪些職業可以使用。"
        actions={
          isEditorMode && (
            <button
              type="button"
              onClick={() => setDraft({ isNew: true, weapon: emptyWeaponDef(nextId()) })}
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
                'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors',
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
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((w) => (
            <WeaponCard
              key={w.id}
              weapon={w}
              pendingUploads={pendingUploads}
              actions={
                isEditorMode && (
                  <>
                    <button
                      type="button"
                      aria-label="編輯武器"
                      onClick={() => setDraft({ isNew: false, weapon: structuredClone(w) })}
                      className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                    >
                      <Pencil className="size-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="刪除武器"
                      onClick={() => setConfirmDelete(w)}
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
      )}

      {draft && (
        <WeaponEditor
          draft={draft.weapon}
          isNew={draft.isNew}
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

/** 一把武器的卡片（預覽）：武器頁與職業頁共用，點擊開啟完整內容彈窗 */
export function WeaponCard({
  weapon: w,
  pendingUploads,
  actions,
}: {
  weapon: WeaponDef;
  pendingUploads: Map<string, PendingBinaryUpload>;
  actions?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const img = resolveAssetUrl(w.images[0], pendingUploads);
  return (
    <>
      <article
        id={`weapon-${w.id}`}
        role="button"
        tabIndex={0}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className="panel flex cursor-pointer gap-4 rounded-2xl p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-500/40 hover:shadow-[0_16px_36px_-20px_rgba(34,211,238,0.6)] focus-visible:outline-2 focus-visible:outline-sky-400"
      >
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/70">
          {img ? (
            <img src={img} alt={w.name} className="size-full object-contain" />
          ) : (
            <Swords className="size-7 text-zinc-700" />
          )}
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
        </div>
      </article>

      {open && <WeaponDetailModal weapon={w} pendingUploads={pendingUploads} onClose={() => setOpen(false)} />}
    </>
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

/** 武器完整內容彈窗 */
function WeaponDetailModal({
  weapon: w,
  pendingUploads,
  onClose,
}: {
  weapon: WeaponDef;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onClose: () => void;
}) {
  const images = w.images.map((p) => resolveAssetUrl(p, pendingUploads)).filter(Boolean);
  const [active, setActive] = useState(0);
  return (
    <Modal open onClose={onClose} maxWidth="max-w-3xl" title={w.name || '未命名武器'}>
      <div className="space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row">
          <div className="flex shrink-0 flex-col gap-2">
            <div className="flex size-44 items-center justify-center overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/70">
              {images[active] ? (
                <img src={images[active]} alt={w.name} className="size-full object-contain" />
              ) : (
                <Swords className="size-10 text-zinc-700" />
              )}
            </div>
            {images.length > 1 && (
              <div className="flex gap-2">
                {images.map((src, i) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setActive(i)}
                    className={cn(
                      'size-12 overflow-hidden rounded-lg border bg-zinc-950',
                      i === active ? 'border-sky-500' : 'border-zinc-800 opacity-70 hover:opacity-100'
                    )}
                  >
                    <img src={src} alt="" className="size-full object-contain" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={w.status} />
              <span className="font-mono text-xs text-zinc-500">{w.id}</span>
            </div>
            {w.summary && <p className="mt-3 text-pretty text-sm text-zinc-200">{w.summary}</p>}
            <WeaponClassBadges classes={w.classes} />
          </div>
        </div>

        <dl className="divide-y divide-white/5 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950/40">
          {WEAPON_INPUTS.map((row) => {
            const val = w[row.key];
            return (
              <div key={row.key} className="grid grid-cols-[7.5rem_1fr] gap-3 px-4 py-3 sm:grid-cols-[9.5rem_1fr]">
                <dt className="flex flex-col gap-1">
                  <span className="text-sm font-semibold text-zinc-200">{row.label}</span>
                  <span className="flex flex-wrap gap-1">
                    {row.keys.map((k) => (
                      <kbd
                        key={k}
                        className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-px font-mono text-[0.625rem] text-zinc-400"
                      >
                        {k}
                      </kbd>
                    ))}
                  </span>
                </dt>
                <dd className={cn('text-pretty text-sm whitespace-pre-line', val ? 'text-zinc-100' : 'text-zinc-600')}>
                  {val || '—'}
                </dd>
              </div>
            );
          })}
        </dl>

        {w.notes && (
          <p className="text-sm text-zinc-400">
            <span className="font-semibold text-zinc-500">備註　</span>
            {w.notes}
          </p>
        )}
      </div>
    </Modal>
  );
}

function WeaponEditor({
  draft,
  isNew,
  pendingUploads,
  onQueueUpload,
  onChange,
  onCancel,
  onSave,
}: {
  draft: WeaponDef;
  isNew: boolean;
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
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm text-zinc-200"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onSave}
            className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
          >
            {isNew ? '新增' : '套用修改'}
          </button>
        </>
      }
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

        {WEAPON_INPUTS.map((row) => (
          <Field key={row.key} label={`${row.label}（${row.keys.join(' / ')}）`} hint={row.hint}>
            <textarea
              rows={2}
              className={inputClass}
              value={draft[row.key]}
              onChange={(e) => onChange({ ...draft, [row.key]: e.target.value })}
            />
          </Field>
        ))}

        <Field label="備註">
          <input className={inputClass} value={draft.notes} onChange={(e) => onChange({ ...draft, notes: e.target.value })} />
        </Field>

        <div className="space-y-2">
          <span className="text-xs font-medium text-zinc-300">武器圖片（最多 3 張，第一張當封面）</span>
          {draft.images.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {draft.images.map((p, i) => (
                <div key={p} className="relative size-20 overflow-hidden rounded-lg border border-zinc-700 bg-zinc-950">
                  <img src={resolveAssetUrl(p, pendingUploads)} alt="" className="size-full object-contain" />
                  <button
                    type="button"
                    aria-label="移除圖片"
                    onClick={() => onChange({ ...draft, images: draft.images.filter((_, j) => j !== i) })}
                    className="absolute top-1 right-1 rounded bg-zinc-950/80 p-0.5 text-zinc-300 hover:text-rose-300"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
          {draft.images.length < 3 && (
            <ImageDropzone
              compact
              label="上傳武器圖片"
              onFile={async (file) => {
                const up = await prepareImageUpload(file, 'items', `${draft.id || 'weapon'}`);
                onQueueUpload(up);
                onChange({ ...draft, images: [...draft.images, up.path] });
              }}
            />
          )}
        </div>
      </div>
    </Modal>
  );
}
