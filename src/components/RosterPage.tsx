import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  GalleryHorizontalEnd,
  GripVertical,
  Image as ImageIcon,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Swords,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { cn } from '../lib/cn';
import { prepareImageUpload, type PendingBinaryUpload } from '../lib/storage';
import {
  DESIGN_STATUS_OPTIONS,
  GENDER_OPTIONS,
  CLASS_META,
  CLASS_OPTIONS,
  cleanTiers,
  getEffectiveVisualSlots,
  normalizeGender,
  type CharacterRecord,
  type ClassType,
  type DesignStatus,
  type FactionRecord,
  type GenderType,
} from '../types/schema';
import {
  ConfirmDialog,
  Field,
  ImageDropzone,
  inputClass,
  Modal,
  resolveAssetUrl,
  PageHeader,
  StatusBadge,
} from './ui';
import { Silhouette } from './HomePage';
import { FactionGlyph } from './FactionGlyph';
import { BondRow, type Bond } from './Bonds';
import { StarFields } from './HeroStars';
import { ClassBadge, ClassIcon, ClassPicker } from './ClassIcon';
import { StatusFilter } from './StatusFilter';
import { firstVacancy, heroId } from '../lib/heroIds';

function createEmptyCharacter(factionId: string, characters: CharacterRecord[]): CharacterRecord {
  const classType = firstVacancy(factionId, characters);
  return {
    id: heroId(factionId, classType),
    name: '',
    englishName: '',
    title: '',
    factionId,
    classTitle: '',
    classType,
    status: '靈感提案',
    defaultWeapon: '',
    gameplaySummary: '',
    gender: 'Female',
    sortOrder: characters.length,
    coverImage: '',
    visualSlots: { portrait: '', front: '', left: '', right: '', back: '' },
    gallery: [],
    profile: {
      race: '',
      age: '',
      height: '',
      hairAndEyes: '',
      outfitAndColors: '',
      personality: '',
      backgroundAndRelations: '',
      quote: '',
      sourceAndTodo: '',
    },
    stats: {
      hp: '',
      initialShield: '',
      stamina: '',
      moveSpeedMult: '',
      dodgeCost: '',
      threatMult: '',
      uniqueResource: '',
      resourceMax: '',
      resourceRule: '',
      notes: '',
    },
    weapons: [],
    skills: [],
    talents: [],
    upgrades: [],
    drafts: [],
  };
}

export function RosterPage({
  characters,
  factions,
  bonds,
  isEditorMode,
  initialFactionFilter,
  pendingUploads,
  onSelectCharacter,
  onAddCharacter,
  onUpdateCharacter,
  onDeleteCharacter,
  onReorderCharacters,
  onQueueUpload,
}: {
  characters: CharacterRecord[];
  factions: FactionRecord[];
  bonds: Bond[];
  isEditorMode: boolean;
  initialFactionFilter: string;
  pendingUploads: Map<string, PendingBinaryUpload>;
  /** visibleIds：目前篩選後的順序，讓彈窗的上一位／下一位跟著走 */
  onSelectCharacter: (id: string, visibleIds?: string[]) => void;
  onAddCharacter: (char: CharacterRecord) => void;
  onUpdateCharacter: (char: CharacterRecord) => boolean;
  onDeleteCharacter: (id: string) => void;
  onReorderCharacters: (orderedIds: string[]) => void;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
}) {
  const [view, setView] = useState<'cards' | 'bonds'>('cards');
  const [search, setSearch] = useState('');
  const [factionFilter, setFactionFilter] = useState<string>(initialFactionFilter || 'ALL');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const statusCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of characters) m.set(c.status, (m.get(c.status) || 0) + 1);
    return m;
  }, [characters]);

  const [reorderMode, setReorderMode] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const [editingChar, setEditingChar] = useState<CharacterRecord | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const targetId = editingChar ? heroId(editingChar.factionId, editingChar.classType) : '';
  const idError = !editingChar ? ''
    : !targetId ? (firstVacancy(editingChar.factionId, characters) ? '請選擇職業。' : '這個勢力的八個職業都已有人選。')
    : characters.some(c => c.id === targetId && (isCreating || c.id !== editingChar.id))
      ? targetId + ' 已有英雄，每個勢力的同一職業限一人。' : '';
  const [deletingChar, setDeletingChar] = useState<CharacterRecord | null>(null);

  React.useEffect(() => {
    if (initialFactionFilter) {
      setFactionFilter(initialFactionFilter);
    }
  }, [initialFactionFilter]);

  const factionMap = useMemo(() => new Map(factions.map((f) => [f.id, f])), [factions]);
  const sortedFactions = useMemo(
    () => [...factions].sort((a, b) => a.sortOrder - b.sortOrder),
    [factions]
  );

  const sortedAll = useMemo(
    () => [...characters].sort((a, b) => a.sortOrder - b.sortOrder),
    [characters]
  );

  const isFiltered =
    search.trim() !== '' ||
    factionFilter !== 'ALL' ||
    classFilter !== 'ALL' ||
    statusFilter !== 'ALL';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedAll.filter((c) => {
      if (factionFilter !== 'ALL' && c.factionId !== factionFilter) return false;
      if (classFilter !== 'ALL' && (c.classType || '') !== classFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (q) {
        const hay = [
          c.id,
          c.name,
          c.englishName,
          c.title,
          c.classTitle,
          c.defaultWeapon,
          c.gameplaySummary,
          factionMap.get(c.factionId)?.name,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sortedAll, factionFilter, classFilter, statusFilter, search, factionMap]);

  const filteredBonds = bonds.filter((b) => b.key === (b.kind === 'faction' ? factionFilter : classFilter));
  const bondRow = (b: Bond) => (
    <BondRow
      key={b.key}
      bond={b}
      isEditorMode={isEditorMode}
      pendingUploads={pendingUploads}
      onSelectHero={(id) => onSelectCharacter(id, b.members.map((h) => h.id))}
    />
  );

  const moveByOffset = (charId: string, delta: number) => {
    const ids = sortedAll.map((c) => c.id);
    const idx = ids.indexOf(charId);
    const nextIdx = idx + delta;
    if (idx < 0 || nextIdx < 0 || nextIdx >= ids.length) return;
    const copy = [...ids];
    const [removed] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, removed);
    onReorderCharacters(copy);
  };

  const handleDropOnCard = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const ids = sortedAll.map((c) => c.id);
    const fromIdx = ids.indexOf(draggedId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const copy = [...ids];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    onReorderCharacters(copy);
    setDraggedId(null);
    setDragOverId(null);
  };

  const sortByFactionAndId = () => {
    const factionOrder = new Map(sortedFactions.map((f, i) => [f.id, i]));
    const ordered = [...sortedAll]
      .sort((a, b) => {
        const fa = factionOrder.get(a.factionId) ?? 99;
        const fb = factionOrder.get(b.factionId) ?? 99;
        if (fa !== fb) return fa - fb;
        return a.id.localeCompare(b.id, undefined, { numeric: true });
      })
      .map((c) => c.id);
    onReorderCharacters(ordered);
  };

  const openCreateModal = () => {
    const defaultFaction = factionFilter !== 'ALL' ? factionFilter : sortedFactions[0]?.id || 'MO';
    setEditingChar(createEmptyCharacter(defaultFaction, characters));
    setIsCreating(true);
  };

  const openQuickEditModal = (c: CharacterRecord, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingChar({ ...c });
    setIsCreating(false);
  };

  const handleModalSave = () => {
    if (!editingChar || idError) return;
    if (isCreating) {
      const payload = { ...editingChar, id: targetId, starEffects: cleanTiers(editingChar.starEffects) };
      onAddCharacter(payload);
      setEditingChar(null);
      onSelectCharacter(payload.id);
    } else {
      if (!onUpdateCharacter({ ...editingChar, starEffects: cleanTiers(editingChar.starEffects) })) return;
      setEditingChar(null);
    }
  };

  const handleCoverUploadInModal = async (file: File) => {
    if (!editingChar) return;
    const up = await prepareImageUpload(file, 'heroes', `${targetId || 'char'}-portrait`);
    onQueueUpload(up);
    const nextSlots = { ...getEffectiveVisualSlots(editingChar), portrait: up.path };
    setEditingChar({ ...editingChar, coverImage: up.path, visualSlots: nextSlots });
  };

  return (
    <div className="space-y-6">
      {/* Header + Editor Toolbar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader
          eyebrow="Hero Roster"
          title="英雄名冊"
          description="局內的英雄就是手牌：每張卡自帶效果，重複拿到會升星，還能湊勢力與職業羈絆。"
        />

        {isEditorMode && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!reorderMode && isFiltered) {
                  setSearch('');
                  setFactionFilter('ALL');
                  setClassFilter('ALL');
                  setStatusFilter('ALL');
                }
                setReorderMode((v) => !v);
              }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors',
                reorderMode
                  ? 'border-sky-500 bg-sky-500/15 text-sky-200'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-600 hover:bg-zinc-800'
              )}
            >
              <ArrowUpDown className="size-3.5" />
              {reorderMode ? '完成排序' : '調整排序'}
            </button>

            {reorderMode && (
              <button
                type="button"
                onClick={sortByFactionAndId}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
              >
                依勢力＋ID 自動重排
              </button>
            )}

            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-sky-400"
            >
              <Plus className="size-4" />
              新增英雄
            </button>
          </div>
        )}
      </div>

      {/* 手牌／羈絆切換 */}
      {!reorderMode && (
        <div role="tablist" aria-label="名冊內容" className="panel grid grid-cols-2 gap-1 rounded-2xl p-1.5">
          {(
            [
              { id: 'cards', label: '英雄手牌', count: characters.length, icon: <GalleryHorizontalEnd className="size-4" /> },
              { id: 'bonds', label: '羈絆', count: bonds.length, icon: <Users className="size-4" /> },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={view === t.id}
              onClick={() => setView(t.id)}
              className={cn(
                'inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-colors',
                view === t.id ? 'bg-sky-500 text-zinc-950' : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
              )}
            >
              {t.icon}
              {t.label}
              <span className="font-mono text-xs tabular-nums opacity-70">{t.count}</span>
            </button>
          ))}
        </div>
      )}

      {/* Reorder mode hint */}
      {isEditorMode && reorderMode && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-200">
          <span>
            排序模式已開啟：可直接<strong>拖曳卡片</strong>互換順序，或點擊卡片上的 <strong>↑ / ↓</strong> 微調顯示順序。調整後別忘了按上方「儲存並發布」。
          </span>
          <button
            type="button"
            onClick={() => setReorderMode(false)}
            className="shrink-0 rounded border border-sky-400/40 px-2.5 py-1 font-medium hover:bg-sky-500/20"
          >
            退出排序
          </button>
        </div>
      )}

      {view === 'bonds' && !reorderMode ? (
        <div className="space-y-8">
          {(['faction', 'class'] as const).map((kind) => (
            <section key={kind} className="space-y-3">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="font-serif text-lg font-bold text-zinc-50">{kind === 'faction' ? '勢力羈絆' : '職業羈絆'}</h2>
                <p className="text-xs text-zinc-500">
                  {kind === 'faction' ? '同勢力的英雄湊滿 2、4、6、8 位時觸發' : '同職業的英雄湊滿 2、3、4、5 位時觸發'}
                </p>
              </div>
              {bonds.filter((b) => b.kind === kind).map(bondRow)}
            </section>
          ))}
        </div>
      ) : (
        <>
      {/* Filter Bar */}
      {!reorderMode && (
        <div className="panel relative z-20 space-y-3 rounded-2xl p-3 sm:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFactionFilter('ALL')}
              className={cn(
                'inline-flex flex-[1_1_7rem] items-center justify-center gap-2 self-stretch rounded-lg border px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                factionFilter === 'ALL'
                  ? 'border-sky-500 bg-sky-500 font-semibold text-zinc-950'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
              )}
            >
              全勢力
              <span className="font-mono text-[0.6875rem] tabular-nums opacity-75">{characters.length}</span>
            </button>
            {sortedFactions.map((f) => {
              const count = characters.filter((c) => c.factionId === f.id).length;
              const active = factionFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFactionFilter(f.id)}
                  style={
                    active
                      ? {
                          borderColor: `${f.accentColor || '#22d3ee'}`,
                          backgroundColor: `${f.accentColor || '#22d3ee'}26`,
                        }
                      : undefined
                  }
                  className={cn(
                    'inline-flex flex-[1_1_10rem] items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                    active
                      ? 'font-semibold text-zinc-50'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  )}
                >
                  <FactionGlyph factionId={f.id} color={f.accentColor || '#22d3ee'} className="size-7" />
                  <span>{f.name}</span>
                  <span className="font-mono text-[0.6875rem] tabular-nums opacity-70">{count}</span>
                </button>
              );
            })}

          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex w-full flex-wrap rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
              {(['ALL', ...CLASS_OPTIONS] as const).map((r) => {
                const meta = r === 'ALL' ? undefined : CLASS_META[r];
                const active = classFilter === r;
                return (
                  <button
                    key={r}
                    type="button"
                    title={meta ? `${meta.zh} ${meta.en}` : '全部職業'}
                    onClick={() => setClassFilter(r)}
                    className={cn(
                      'inline-flex flex-[1_1_5.5rem] items-center justify-center gap-1.5 rounded-md px-2 sm:flex-[1_1_7rem] sm:px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                      active
                        ? meta
                          ? 'font-semibold'
                          : 'bg-sky-500 font-semibold text-zinc-950'
                        : 'text-zinc-400 hover:text-zinc-200'
                    )}
                    style={
                      active && meta
                        ? { color: meta.color, backgroundColor: `${meta.color}22`, boxShadow: `inset 0 0 0 1px ${meta.color}80` }
                        : undefined
                    }
                  >
                    {meta && (
                      <span style={{ color: meta.color }} className={cn(!active && 'opacity-70')}>
                        <ClassIcon cls={r} className="size-7" />
                      </span>
                    )}
                    {meta ? meta.zh : '全職業'}
                  </button>
                );
              })}
            </div>

          </div>

        </div>
      )}

      {!reorderMode && (
        <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500">
          <span className="font-display tracking-[0.2em] text-zinc-400 uppercase">Showing</span>
          <span className="font-mono text-zinc-300 tabular-nums">
            {filtered.length} / {characters.length}
          </span>
          <span className="h-px min-w-4 flex-1 bg-gradient-to-r from-zinc-800 to-transparent" />
          <div className="relative order-last w-full sm:order-none sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜尋英雄、ID、稱號..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-2 pr-3 pl-9 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <StatusFilter
            value={statusFilter}
            onChange={setStatusFilter}
            counts={statusCounts}
            total={characters.length}
            className="relative z-20 shrink-0"
          />
        </div>
      )}

      {/* 篩到單一勢力或職業時，先看這組手牌的羈絆 */}
      {!reorderMode && filteredBonds.length > 0 && <div className="space-y-3">{filteredBonds.map(bondRow)}</div>}

      {/* Character Grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-900/30 px-6 py-16 text-center">
          <User className="mb-3 size-8 text-zinc-600" />
          <p className="text-sm font-medium text-zinc-300">找不到符合條件的英雄</p>
          <p className="mt-1 text-xs text-zinc-500">試試清除篩選條件，或在編輯模式下新增英雄。</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setFactionFilter('ALL');
              setClassFilter('ALL');
              setStatusFilter('ALL');
            }}
            className="mt-4 rounded-lg border border-zinc-700 bg-zinc-800 px-3.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
          >
            重設所有篩選
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
          {filtered.map((char, idx) => {
            const faction = factionMap.get(char.factionId);
            const coverSrc = resolveAssetUrl(char.coverImage, pendingUploads);
            const accent = faction?.accentColor || '#e4b444';
            const flagSrc = faction ? resolveAssetUrl(faction.flagImage, pendingUploads) : '';

            return (
              <div
                key={char.id}
                draggable={isEditorMode && reorderMode}
                onDragStart={() => setDraggedId(char.id)}
                onDragOver={(e) => {
                  if (isEditorMode && reorderMode) {
                    e.preventDefault();
                    setDragOverId(char.id);
                  }
                }}
                onDragLeave={() => setDragOverId(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropOnCard(char.id);
                }}
                onClick={() => {
                  if (!reorderMode) onSelectCharacter(char.id, filtered.map((c) => c.id));
                }}
                style={{ '--accent': accent, animationDelay: `${Math.min(idx, 12) * 35}ms` } as React.CSSProperties}
                className={cn(
                  'group relative isolate flex animate-fade-in flex-col overflow-hidden rounded-xl border bg-zinc-900 transition-[translate,border-color,box-shadow] duration-300 [backface-visibility:hidden] [transform:translateZ(0)]',
                  reorderMode
                    ? 'cursor-grab border-zinc-700 active:cursor-grabbing'
                    : 'cursor-pointer border-zinc-800/90 hover:-translate-y-1 hover:border-[color-mix(in_oklab,var(--accent)_60%,transparent)] hover:shadow-[0_18px_40px_-20px_var(--accent)]',
                  dragOverId === char.id && 'border-sky-400 ring-1 ring-sky-400'
                )}
              >
                {/* Cover / Portrait Area */}
                <div className="relative -mb-px aspect-[4/5] w-full overflow-hidden bg-zinc-950">
                  {coverSrc ? (
                    <>
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 opacity-85 transition-opacity duration-500 group-hover:opacity-100"
                        style={{
                          background: `radial-gradient(ellipse 90% 72% at 50% 28%, color-mix(in oklab, ${accent} 34%, transparent), color-mix(in oklab, ${accent} 12%, transparent) 56%, transparent 84%), linear-gradient(180deg, color-mix(in oklab, ${accent} 14%, rgb(9 9 11)) 0%, rgb(15 15 19) 68%, rgb(24 24 27) 100%)`,
                        }}
                      />
                      <div className="relative z-0 size-full overflow-hidden pb-1">
                        <img
                          src={coverSrc}
                          alt={char.name || char.id}
                          loading="lazy"
                          className="size-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.05]"
                        />
                      </div>
                    </>
                  ) : (
                    <Silhouette accent={accent} flag={flagSrc} />
                  )}

                  <div className="pointer-events-none absolute inset-x-0 -bottom-px h-3/5 bg-gradient-to-t from-zinc-900 from-[3px] via-zinc-900/60 to-transparent" />
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-70"
                    style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }}
                  />

                  {/* Name block over the art */}
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-1.5 p-2.5">
                    <div className="min-w-0">
                      <h3 className="truncate font-serif text-base font-bold text-zinc-50 drop-shadow">
                        {char.name || '（未命名英雄）'}
                      </h3>
                      {char.englishName && (
                        <span className="block truncate font-display text-[0.5625rem] tracking-[0.14em] text-zinc-400 uppercase">
                          {char.englishName}
                        </span>
                      )}
                    </div>
                    {faction && (
                      <span title={faction.name} className="mb-0.5 shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.7)] transition-transform duration-300 group-hover:-translate-y-0.5">
                        <FactionGlyph factionId={faction.id} color={accent} className="size-7" />
                      </span>
                    )}
                  </div>

                  {/* Top-left ID + Faction */}
                  <div className="absolute top-2 left-2 flex items-center gap-1.5">
                    <span className="rounded bg-zinc-950/80 px-1.5 py-px font-mono text-[0.625rem] font-semibold text-zinc-200 ring-1 ring-white/10 backdrop-blur">
                      {char.id}
                    </span>
                  </div>

                  {/* Top-right Status or Reorder Controls */}
                  <div className="absolute top-2 right-2 flex items-center gap-1">
                    {isEditorMode && reorderMode ? (
                      <div className="flex items-center gap-1 rounded-lg bg-zinc-950/90 p-1 ring-1 ring-zinc-700">
                        <GripVertical className="size-3.5 text-zinc-400" />
                        <button
                          type="button"
                          aria-label="往前移動"
                          disabled={idx === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            moveByOffset(char.id, -1);
                          }}
                          className="rounded p-1 text-zinc-300 hover:bg-zinc-800 disabled:opacity-30"
                        >
                          <ArrowUp className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="往後移動"
                          disabled={idx === filtered.length - 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            moveByOffset(char.id, 1);
                          }}
                          className="rounded p-1 text-zinc-300 hover:bg-zinc-800 disabled:opacity-30"
                        >
                          <ArrowDown className="size-3.5" />
                        </button>
                      </div>
                    ) : (
                      <StatusBadge status={char.status} className="gap-0.5 px-1 py-px text-[0.625rem] bg-zinc-950/80 backdrop-blur [&_svg]:size-3" />
                    )}
                  </div>
                </div>

                {/* Card Body */}
                <div className="relative z-10 -mt-1 flex flex-1 flex-col gap-1.5 bg-zinc-900 px-2.5 pt-2 pb-2.5">
                  <p className={cn('truncate text-xs font-semibold tracking-wide', char.classTitle ? 'text-zinc-100' : 'text-zinc-500')}>
                    {char.classTitle || '未定稱號'}
                  </p>
                  <p
                    className={cn('line-clamp-2 min-h-[2lh] text-[0.6875rem] leading-normal', char.starEffects?.s1 ? 'text-zinc-300' : 'text-zinc-600')}
                    title={char.starEffects?.s1}
                  >
                    {char.starEffects?.s1 || '效果尚未設計'}
                  </p>
                  <div className="mt-auto flex items-center justify-between gap-1">
                    <ClassBadge cls={char.classType} className="gap-0.5 px-1 text-[0.625rem] [&_img]:size-4" />
                    {isEditorMode && !reorderMode && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => openQuickEditModal(char, e)}
                          aria-label={`快速編輯 ${char.name || char.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800/80 p-1 text-[0.6875rem] font-medium text-zinc-200 hover:border-sky-500/60 hover:text-sky-200"
                        >
                          <Pencil className="size-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeletingChar(char);
                          }}
                          aria-label={`刪除 ${char.name || char.id}`}
                          className="rounded-md border border-zinc-800 p-1 text-zinc-500 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

        </>
      )}

      {/* Add / Quick-Edit Character Modal */}
      <Modal
        open={Boolean(editingChar)}
        onClose={() => setEditingChar(null)}
        title={isCreating ? '新增英雄' : `快速編輯｜${editingChar?.id} ${editingChar?.name || ''}`}
        subtitle={
          isCreating
            ? '建立英雄基本資訊後，將自動進入該英雄的完整單頁設計中心。'
            : '這裡可快速修改卡片、星級效果與封面圖；人物設定與故事請點開英雄編輯。'
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditingChar(null)}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm font-medium text-zinc-200 hover:bg-zinc-700"
            >
              取消
            </button>
            <button
              type="button"
              disabled={Boolean(idError)}
              onClick={handleModalSave}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isCreating ? '建立並開啟英雄頁' : '套用修改'}
            </button>
          </>
        }
      >
        {editingChar && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="英雄 ID" hint="依勢力與職業自動編號">
                <input className={cn(inputClass, 'font-mono')} value={targetId} readOnly />
                {idError && <p className="mt-1 text-xs text-rose-400">{idError}</p>}
              </Field>

              <Field label="所屬勢力">
                <select
                  className={inputClass}
                  value={editingChar.factionId}
                  onChange={(e) => {
                    const nextFaction = e.target.value;
                    setEditingChar({
                      ...editingChar,
                      factionId: nextFaction,
                      classType: isCreating ? firstVacancy(nextFaction, characters) : editingChar.classType,
                    });
                  }}
                >
                  {sortedFactions.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.id}｜{f.name}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="設計進度">
                <select
                  className={inputClass}
                  value={editingChar.status}
                  onChange={(e) =>
                    setEditingChar({ ...editingChar, status: e.target.value as DesignStatus })
                  }
                >
                  {DESIGN_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="英雄名">
                <input
                  className={inputClass}
                  value={editingChar.name}
                  onChange={(e) => setEditingChar({ ...editingChar, name: e.target.value })}
                  placeholder="例如：雅典娜"
                />
              </Field>
              <Field label="英文名">
                <input
                  className={inputClass}
                  value={editingChar.englishName}
                  onChange={(e) => setEditingChar({ ...editingChar, englishName: e.target.value })}
                  placeholder="例如：Athena"
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="稱號">
                <input
                  className={inputClass}
                  value={editingChar.classTitle}
                  onChange={(e) => setEditingChar({ ...editingChar, classTitle: e.target.value })}
                  placeholder="聖騎士"
                />
              </Field>
              <Field label="性別">
                <select
                  className={inputClass}
                  value={normalizeGender(editingChar.gender)}
                  onChange={(e) =>
                    setEditingChar({ ...editingChar, gender: e.target.value as GenderType })
                  }
                >
                  <option value="">未指定</option>
                  {GENDER_OPTIONS.map((g) => (
                    <option key={g.value} value={g.value}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="職業" hint="每個英雄只有一個職業">
              <div className="flex min-h-[2.375rem] items-center rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5">
                <ClassPicker
                  size="md"
                  editable
                  value={editingChar.classType}
                  onChange={(next: ClassType) => setEditingChar({ ...editingChar, classType: next })}
                />
              </div>
            </Field>

            <StarFields value={editingChar.starEffects} onChange={(starEffects) => setEditingChar({ ...editingChar, starEffects })} />

            <div className="space-y-2">
              <span className="block text-xs font-medium text-zinc-300">英雄封面立繪</span>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                {editingChar.coverImage && (
                  <img
                    src={resolveAssetUrl(editingChar.coverImage, pendingUploads)}
                    alt="封面預覽"
                    className="size-24 shrink-0 rounded-lg border border-zinc-700 object-cover object-top"
                  />
                )}
                <div className="flex-1">
                  <ImageDropzone
                    compact
                    label="拖曳或點擊上傳英雄封面立繪"
                    onFile={handleCoverUploadInModal}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingChar)}
        title={`確定要刪除英雄 ${deletingChar?.id} ${deletingChar?.name || ''}？`}
        description="這會從目前編輯草稿中移除該英雄的所有資料（按「儲存並發布」後才會正式寫入儲存庫）。"
        onCancel={() => setDeletingChar(null)}
        onConfirm={() => {
          if (deletingChar) onDeleteCharacter(deletingChar.id);
          setDeletingChar(null);
        }}
      />
    </div>
  );
}
