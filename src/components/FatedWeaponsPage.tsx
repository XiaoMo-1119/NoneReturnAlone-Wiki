import { useMemo, useState, type ReactNode } from 'react';
import { ChevronRight, Pencil, Search } from 'lucide-react';
import { cn } from '../lib/cn';
import { prepareImageUpload, type PendingBinaryUpload } from '../lib/storage';
import { CLASS_META, SKILL_TAGS, type CharacterRecord, type FactionRecord, type SkillTag } from '../types/schema';
import { ClassBadge, ClassIcon } from './ClassIcon';
import { DetailModal } from './DetailModal';
import { DetailHeader, EditorFooter, IconField } from './DetailParts';
import { FactionGlyph } from './FactionGlyph';
import { HeroFilters } from './HeroFilters';
import { TagButton, TagList, TagPicker } from './SkillTags';
import { Field, inputClass, Modal, PageHeader, resolveAssetUrl } from './ui';
import { SmoothImage } from './SmoothImage';

const weaponName = (h: CharacterRecord) => h.defaultWeapon || '未命名武器';

/** 命定武器：每位英雄的武器各是一張局內高稀有卡，版面和英雄名冊一致 */
export function FatedWeaponsPage({
  characters,
  factions,
  banner,
  isEditorMode,
  pendingUploads,
  onOpenHero,
  onUpdateCharacter,
  onQueueUpload,
}: {
  characters: CharacterRecord[];
  factions: FactionRecord[];
  /** 彈窗底部的未儲存提示 */
  banner?: ReactNode;
  isEditorMode: boolean;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onOpenHero: (id: string) => void;
  onUpdateCharacter: (c: CharacterRecord) => boolean;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
}) {
  const [factionFilter, setFactionFilter] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [tagFilter, setTagFilter] = useState<SkillTag | null>(null);
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<CharacterRecord | null>(null);

  const sortedFactions = useMemo(() => [...factions].sort((a, b) => a.sortOrder - b.sortOrder), [factions]);
  const factionMap = useMemo(() => new Map(factions.map((f) => [f.id, f])), [factions]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...characters]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .filter(
        (h) =>
          (factionFilter === 'ALL' || h.factionId === factionFilter) &&
          (classFilter === 'ALL' || h.classType === classFilter) &&
          (!tagFilter || Boolean(h.fatedWeapon?.tags?.includes(tagFilter))) &&
          (!q || [h.defaultWeapon, h.name, h.englishName, h.fatedWeapon?.effect].join(' ').toLowerCase().includes(q))
      );
  }, [characters, factionFilter, classFilter, tagFilter, search]);

  const index = filtered.findIndex((h) => h.id === openId);
  const current = filtered[index];
  const prev = filtered[index - 1];
  const next = index >= 0 ? filtered[index + 1] : undefined;

  const save = () => {
    if (!draft) return;
    const effect = draft.fatedWeapon?.effect?.trim();
    const image = draft.fatedWeapon?.image;
    const tags = draft.fatedWeapon?.tags;
    const saved = onUpdateCharacter({
      ...draft,
      defaultWeapon: draft.defaultWeapon.trim(),
      fatedWeapon: effect || image || tags ? { ...(effect && { effect }), ...(tags && { tags }), ...(image && { image }) } : undefined,
    });
    if (saved) setDraft(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Fated Weapons" title="命定武器" description="局內的稀有祝福，會改變你的打法。每一種都對應一位英雄，帶有自己的勢力與職業。" />

      <HeroFilters
        characters={characters}
        factions={sortedFactions}
        factionFilter={factionFilter}
        classFilter={classFilter}
        onFaction={setFactionFilter}
        onClass={setClassFilter}
      />

      <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500">
        <span className="font-display tracking-[0.2em] text-zinc-400 uppercase">Showing</span>
        <span className="font-mono text-zinc-300 tabular-nums">
          {filtered.length} / {characters.length}
        </span>
        <span className="h-px min-w-4 flex-1 bg-gradient-to-r from-zinc-800 to-transparent" />
        <div role="group" aria-label="標籤篩選" className="flex flex-wrap gap-1.5">
          {SKILL_TAGS.map((t) => (
            <TagButton key={t} tag={t} active={tagFilter === t} onClick={() => setTagFilter(tagFilter === t ? null : t)} />
          ))}
        </div>
        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋武器、英雄、效果..."
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-2 pr-3 pl-9 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-sky-500 focus:outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/30 px-6 py-16 text-center text-sm text-zinc-400">
          找不到符合條件的命定武器
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
          {filtered.map((h, idx) => (
            <FatedCard
              key={h.id}
              hero={h}
              faction={factionMap.get(h.factionId)}
              order={idx}
              pendingUploads={pendingUploads}
              onOpen={() => setOpenId(h.id)}
              onEdit={isEditorMode ? () => setDraft({ ...h }) : undefined}
            />
          ))}
        </div>
      )}

      {current && (
        <FatedDetail
          hero={current}
          faction={factionMap.get(current.factionId)}
          banner={banner}
          pendingUploads={pendingUploads}
          onEdit={isEditorMode ? () => setDraft({ ...current }) : undefined}
          onOpenHero={() => {
            setOpenId(null);
            onOpenHero(current.id);
          }}
          onPrev={prev && (() => setOpenId(prev.id))}
          onNext={next && (() => setOpenId(next.id))}
          onClose={() => setOpenId(null)}
        />
      )}

      {draft && (
        <Modal
          open
          onClose={() => setDraft(null)}
          title={`編輯命定武器｜${draft.name || draft.id}`}
          footer={<EditorFooter isNew={false} onCancel={() => setDraft(null)} onSave={save} />}
        >
          <div className="space-y-4">
            <Field label="武器名稱" hint="和英雄視窗的「武器」是同一個欄位">
              <input className={inputClass} value={draft.defaultWeapon} onChange={(e) => setDraft({ ...draft, defaultWeapon: e.target.value })} />
            </Field>
            <Field label="效果">
              <textarea
                rows={4}
                className={inputClass}
                value={draft.fatedWeapon?.effect || ''}
                onChange={(e) => setDraft({ ...draft, fatedWeapon: { ...draft.fatedWeapon, effect: e.target.value } })}
              />
            </Field>
            <TagPicker
              value={draft.fatedWeapon?.tags}
              onChange={(tags) => setDraft({ ...draft, fatedWeapon: { ...draft.fatedWeapon, tags } })}
            />
            <IconField
              label="武器圖片"
              value={draft.fatedWeapon?.image || ''}
              pendingUploads={pendingUploads}
              onClear={() => setDraft({ ...draft, fatedWeapon: { ...draft.fatedWeapon, image: undefined } })}
              onFile={async (file) => {
                const up = await prepareImageUpload(file, 'items', `${draft.id}-fated`);
                onQueueUpload(up);
                setDraft((d) => d && { ...d, fatedWeapon: { ...d.fatedWeapon, image: up.path } });
              }}
            />
          </div>
        </Modal>
      )}
    </div>
  );
}

/** 武器圖；還沒上傳時用職業圖示頂著 */
function FatedArt({ hero: h, accent, pendingUploads, iconClass, iconBox, imageClass }: { hero: CharacterRecord; accent: string; pendingUploads: Map<string, PendingBinaryUpload>; iconClass: string; iconBox?: string; imageClass?: string }) {
  const src = resolveAssetUrl(h.fatedWeapon?.image, pendingUploads);
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-85 transition-opacity duration-500 group-hover:opacity-100"
        style={{
          background: `radial-gradient(ellipse 90% 72% at 50% 42%, color-mix(in oklab, ${accent} 34%, transparent), color-mix(in oklab, ${accent} 12%, transparent) 56%, transparent 84%), linear-gradient(180deg, color-mix(in oklab, ${accent} 14%, rgb(9 9 11)) 0%, rgb(15 15 19) 68%, rgb(24 24 27) 100%)`,
        }}
      />
      <div className={cn('relative flex size-full items-center justify-center', src ? imageClass : iconBox)}>
        {src ? (
          <SmoothImage
            trim
            src={src}
            alt={weaponName(h)}
            className="size-full object-contain p-2 transition-transform duration-700 group-hover:scale-[1.05]"
          />
        ) : (
          h.classType && (
            <span className="opacity-45 transition-opacity duration-500 group-hover:opacity-70" style={{ color: CLASS_META[h.classType].color }}>
              <ClassIcon cls={h.classType} className={iconClass} />
            </span>
          )
        )}
      </div>
    </>
  );
}

function FatedCard({
  hero: h,
  faction,
  order,
  pendingUploads,
  onOpen,
  onEdit,
}: {
  hero: CharacterRecord;
  faction: FactionRecord | undefined;
  order: number;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onOpen: () => void;
  onEdit?: () => void;
}) {
  const accent = faction?.accentColor || '#e4b444';
  const effect = h.fatedWeapon?.effect;
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`開啟命定武器 ${weaponName(h)}`}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onOpen();
        }
      }}
      style={{ '--accent': accent, animationDelay: `${Math.min(order, 12) * 35}ms` } as React.CSSProperties}
      className="group relative isolate flex animate-fade-in cursor-pointer flex-col overflow-hidden rounded-xl border border-zinc-800/90 bg-zinc-900 transition-[translate,border-color,box-shadow] duration-300 [backface-visibility:hidden] [transform:translateZ(0)] hover:-translate-y-1 hover:border-[color-mix(in_oklab,var(--accent)_60%,transparent)] hover:shadow-[0_18px_40px_-20px_var(--accent)] focus-visible:outline-2 focus-visible:outline-sky-400"
    >
      <div className="relative -mb-px aspect-[4/5] w-full overflow-hidden bg-zinc-950">
        <FatedArt hero={h} accent={accent} pendingUploads={pendingUploads} iconClass="size-20" iconBox="pb-[22%]" imageClass="pt-3.5 pb-[13%]" />
        <div className="pointer-events-none absolute -inset-x-px -bottom-px h-3/5 bg-gradient-to-t from-zinc-900 from-[3px] via-zinc-900/60 to-transparent" />
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-70"
          style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }}
        />
        <span className="absolute top-2 left-2 rounded bg-zinc-950/80 px-1.5 py-px font-mono text-[0.625rem] font-semibold text-zinc-200 ring-1 ring-white/10 backdrop-blur">
          {h.id}
        </span>
        {faction && (
          <span title={faction.name} className="absolute top-1.5 right-1.5 drop-shadow-[0_4px_10px_rgba(0,0,0,0.7)]">
            <FactionGlyph factionId={faction.id} color={accent} className="size-7" />
          </span>
        )}
        <div className="absolute inset-x-0 bottom-0 p-2.5">
          <h3 className="line-clamp-2 font-serif text-[0.9375rem] leading-snug font-bold text-balance text-zinc-50 drop-shadow">{weaponName(h)}</h3>
        </div>
      </div>
      <div className="relative z-10 -mt-1 flex flex-1 flex-col gap-1.5 bg-zinc-900 px-2.5 pt-2 pb-2.5">
        <p className={cn('truncate text-xs font-semibold tracking-wide', h.name ? 'text-zinc-100' : 'text-zinc-500')}>{h.name || '未命名英雄'}</p>
        <p title={effect} className={cn('line-clamp-2 min-h-[2lh] text-[0.6875rem] leading-normal', effect ? 'text-zinc-300' : 'text-zinc-600')}>
          {effect || '效果尚未設計'}
        </p>
        <div className="flex min-h-[1.125rem] flex-wrap gap-1">
          <TagList tags={h.fatedWeapon?.tags} className="px-1 text-[0.5625rem] leading-4" />
        </div>
        <div className="mt-auto flex items-center justify-between gap-1">
          <ClassBadge cls={h.classType} className="gap-0.5 px-1 text-[0.625rem] [&_img]:size-4" />
          {onEdit && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              aria-label={`編輯命定武器 ${weaponName(h)}`}
              className="inline-flex items-center rounded-md border border-zinc-700 bg-zinc-800/80 p-1 text-zinc-200 hover:border-sky-500/60 hover:text-sky-200"
            >
              <Pencil className="size-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function FatedDetail({
  hero: h,
  faction,
  banner,
  pendingUploads,
  onEdit,
  onOpenHero,
  onPrev,
  onNext,
  onClose,
}: {
  hero: CharacterRecord;
  faction: FactionRecord | undefined;
  banner?: ReactNode;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onEdit?: () => void;
  onOpenHero: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onClose: () => void;
}) {
  const accent = faction?.accentColor || '#22d3ee';
  const effect = h.fatedWeapon?.effect;
  const portrait = resolveAssetUrl(h.coverImage, pendingUploads);
  return (
    <DetailModal
      label={`命定武器：${weaponName(h)}`}
      noun="把命定武器"
      width="max-w-4xl sm:h-auto sm:max-h-full"
      contentKey={h.id}
      onClose={onClose}
      onPrev={onPrev}
      onNext={onNext}
      banner={banner}
    >
      <DetailHeader name={weaponName(h)} id={h.id} noun="把命定武器" onEdit={onEdit} onPrev={onPrev} onNext={onNext} onClose={onClose} />
      <div className="grid grid-cols-1 gap-6 py-6 sm:grid-cols-[15rem_1fr]">
        <div className="group relative aspect-[4/5] overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 max-sm:mx-auto max-sm:w-56">
          <FatedArt hero={h} accent={accent} pendingUploads={pendingUploads} iconClass="size-32" />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {faction && (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-0.5 text-xs font-medium text-zinc-200">
                <FactionGlyph factionId={faction.id} color={accent} className="size-4" />
                {faction.name}
              </span>
            )}
            <ClassBadge cls={h.classType} size="md" />
          </div>
          <div className="flex-1 rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-4">
            <div className="text-xs text-zinc-500">效果</div>
            <p className={cn('mt-2 text-pretty text-base leading-relaxed whitespace-pre-line', effect ? 'text-zinc-100' : 'text-zinc-600')}>
              {effect || '效果尚未設計'}
            </p>
            {Boolean(h.fatedWeapon?.tags?.length) && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                <TagList tags={h.fatedWeapon?.tags} className="px-2 py-0.5 text-xs" />
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onOpenHero}
            className="group/hero flex items-center gap-3 rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-2.5 text-left transition-colors hover:border-zinc-600"
          >
            <span className="size-12 shrink-0 overflow-hidden rounded-lg border border-white/10" style={{ backgroundColor: `${accent}1f` }}>
              {portrait && <SmoothImage src={portrait} alt="" className="size-full object-cover object-top" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-zinc-100">{h.name || h.id}</span>
              <span className="block truncate text-xs text-zinc-500">{h.classTitle || '未定稱號'}</span>
            </span>
            <ChevronRight className="size-4 text-zinc-600 transition-colors group-hover/hero:text-zinc-200" />
          </button>
        </div>
      </div>
    </DetailModal>
  );
}
