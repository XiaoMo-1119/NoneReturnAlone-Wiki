import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  GripVertical,
  Image as ImageIcon,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Swords,
  Trash2,
  User,
} from 'lucide-react';
import { cn } from '../lib/cn';
import { prepareImageUpload, type PendingBinaryUpload } from '../lib/storage';
import {
  DESIGN_STATUS_OPTIONS,
  GENDER_OPTIONS,
  getCharacterRoles,
  getEffectiveVisualSlots,
  normalizeGender,
  ROLE_OPTIONS,
  withUpdatedRoles,
  type CharacterRecord,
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
  RoleBadge,
  RoleMultiSelect,
  PageHeader,
  StatusBadge,
} from './ui';
import { Silhouette } from './HomePage';
import { FactionGlyph } from './FactionGlyph';

const ROLE_FILTER_ACTIVE: Record<string, string> = {
  Tank: 'bg-blue-500/20 font-semibold text-blue-200 ring-1 ring-blue-500/50',
  DPS: 'bg-rose-500/20 font-semibold text-rose-200 ring-1 ring-rose-500/50',
  Sup: 'bg-emerald-500/20 font-semibold text-emerald-200 ring-1 ring-emerald-500/50',
  CC: 'bg-violet-500/20 font-semibold text-violet-200 ring-1 ring-violet-500/50',
};

function suggestNextId(factionId: string, characters: CharacterRecord[]): string {
  const prefix = (factionId || 'M').toUpperCase();
  let maxNum = 0;
  for (const c of characters) {
    const m = c.id.match(new RegExp(`^${prefix}(\\d+)$`, 'i'));
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
}

function createEmptyCharacter(factionId: string, characters: CharacterRecord[]): CharacterRecord {
  return {
    id: suggestNextId(factionId, characters),
    name: '',
    englishName: '',
    title: '',
    factionId,
    classTitle: '',
    roles: ['DPS'],
    primaryRole: 'DPS',
    secondaryRole: '',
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
  isEditorMode: boolean;
  initialFactionFilter: string;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onSelectCharacter: (id: string) => void;
  onAddCharacter: (char: CharacterRecord) => void;
  onUpdateCharacter: (char: CharacterRecord) => void;
  onDeleteCharacter: (id: string) => void;
  onReorderCharacters: (orderedIds: string[]) => void;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
}) {
  const [search, setSearch] = useState('');
  const [factionFilter, setFactionFilter] = useState<string>(initialFactionFilter || 'ALL');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [hideReservedEmpty, setHideReservedEmpty] = useState(false);

  const [reorderMode, setReorderMode] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const [editingChar, setEditingChar] = useState<CharacterRecord | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [idError, setIdError] = useState('');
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
    roleFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    hideReservedEmpty;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedAll.filter((c) => {
      if (hideReservedEmpty && !c.name && !c.classTitle && c.weapons.length === 0) return false;
      if (factionFilter !== 'ALL' && c.factionId !== factionFilter) return false;
      if (roleFilter !== 'ALL' && !getCharacterRoles(c).includes(roleFilter as Exclude<typeof ROLE_OPTIONS[number], ''>)) {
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
  }, [sortedAll, factionFilter, roleFilter, statusFilter, search, hideReservedEmpty, factionMap]);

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
    const defaultFaction = factionFilter !== 'ALL' ? factionFilter : sortedFactions[0]?.id || 'M';
    setEditingChar(createEmptyCharacter(defaultFaction, characters));
    setIsCreating(true);
    setIdError('');
  };

  const openQuickEditModal = (c: CharacterRecord, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingChar({ ...c });
    setIsCreating(false);
    setIdError('');
  };

  const handleModalSave = () => {
    if (!editingChar) return;
    const trimmedId = editingChar.id.trim();
    if (!trimmedId) {
      setIdError('請填寫永久角色 ID（例如 M007）');
      return;
    }
    if (isCreating && characters.some((c) => c.id.toLowerCase() === trimmedId.toLowerCase())) {
      setIdError(`角色 ID「${trimmedId}」已存在，請使用唯一編號。`);
      return;
    }
    const payload = { ...editingChar, id: trimmedId };
    if (isCreating) {
      onAddCharacter(payload);
      setEditingChar(null);
      onSelectCharacter(payload.id);
    } else {
      onUpdateCharacter(payload);
      setEditingChar(null);
    }
  };

  const handleCoverUploadInModal = async (file: File) => {
    if (!editingChar) return;
    const up = await prepareImageUpload(file, 'characters', `${editingChar.id || 'char'}-portrait`);
    onQueueUpload(up);
    const nextSlots = { ...getEffectiveVisualSlots(editingChar), portrait: up.path };
    setEditingChar({ ...editingChar, coverImage: up.path, visualSlots: nextSlots });
  };

  return (
    <div className="space-y-6">
      {/* Header + Editor Toolbar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader
          eyebrow="Character Roster"
          title="角色名冊"
          description="點擊任一角色卡片，即可在單一頁面檢視完整立繪圖庫、人物設定、基礎數值、武器、技能、天賦與草稿。"
        />

        {isEditorMode && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!reorderMode && isFiltered) {
                  setSearch('');
                  setFactionFilter('ALL');
                  setRoleFilter('ALL');
                  setStatusFilter('ALL');
                  setHideReservedEmpty(false);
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
              新增角色
            </button>
          </div>
        )}
      </div>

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

      {/* Filter Bar */}
      {!reorderMode && (
        <div className="panel space-y-3 rounded-2xl p-3 sm:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFactionFilter('ALL')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                factionFilter === 'ALL'
                  ? 'border-sky-500 bg-sky-500 font-semibold text-zinc-950'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
              )}
            >
              全部勢力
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
                    'inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                    active
                      ? 'font-semibold text-zinc-50'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  )}
                >
                  <FactionGlyph factionId={f.id} color={f.accentColor || '#22d3ee'} className="size-4" />
                  <span>{f.name}</span>
                  <span className="font-mono text-[0.6875rem] tabular-nums opacity-70">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜尋 ID、角色名、英文名、職階、武器或玩法關鍵字..."
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-2 pr-3 pl-9 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
                {(['ALL', ...ROLE_OPTIONS] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleFilter(r)}
                    className={cn(
                      'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                      roleFilter === r
                        ? ROLE_FILTER_ACTIVE[r] || 'bg-sky-500 font-semibold text-zinc-950'
                        : 'text-zinc-400 hover:text-zinc-200'
                    )}
                  >
                    {r === 'ALL' ? '全定位' : r}
                  </button>
                ))}
              </div>

              <select
                aria-label="篩選設計進度"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-sky-500 focus:outline-none"
              >
                <option value="ALL">全部進度</option>
                {DESIGN_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-400 hover:text-zinc-200">
                <input
                  type="checkbox"
                  checked={hideReservedEmpty}
                  onChange={(e) => setHideReservedEmpty(e.target.checked)}
                  className="rounded border-zinc-700 bg-zinc-900 text-sky-500"
                />
                隱藏空白預留
              </label>
            </div>
          </div>
        </div>
      )}

      {!reorderMode && (
        <div className="flex items-center gap-3 text-xs text-zinc-500">
          <span className="font-display tracking-[0.2em] text-zinc-400 uppercase">Showing</span>
          <span className="font-mono text-zinc-300 tabular-nums">
            {filtered.length} / {characters.length}
          </span>
          <span className="h-px flex-1 bg-gradient-to-r from-zinc-800 to-transparent" />
        </div>
      )}

      {/* Character Grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-900/30 px-6 py-16 text-center">
          <User className="mb-3 size-8 text-zinc-600" />
          <p className="text-sm font-medium text-zinc-300">找不到符合條件的角色</p>
          <p className="mt-1 text-xs text-zinc-500">試試清除篩選條件，或在編輯模式下新增角色。</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setFactionFilter('ALL');
              setRoleFilter('ALL');
              setStatusFilter('ALL');
              setHideReservedEmpty(false);
            }}
            className="mt-4 rounded-lg border border-zinc-700 bg-zinc-800 px-3.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
          >
            重設所有篩選
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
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
                  if (!reorderMode) onSelectCharacter(char.id);
                }}
                style={{ '--accent': accent, animationDelay: `${Math.min(idx, 12) * 35}ms` } as React.CSSProperties}
                className={cn(
                  'group relative isolate flex animate-fade-in flex-col overflow-hidden rounded-2xl border bg-zinc-900 transition-[translate,border-color,box-shadow] duration-300 [backface-visibility:hidden] [transform:translateZ(0)]',
                  reorderMode
                    ? 'cursor-grab border-zinc-700 active:cursor-grabbing'
                    : 'cursor-pointer border-zinc-800/90 hover:-translate-y-1 hover:border-[color-mix(in_oklab,var(--accent)_60%,transparent)] hover:shadow-[0_18px_40px_-20px_var(--accent)]',
                  dragOverId === char.id && 'border-sky-400 ring-1 ring-sky-400'
                )}
              >
                {/* Cover / Portrait Area */}
                <div className="relative -mb-px aspect-[4/5] w-full overflow-hidden bg-zinc-900">
                  {coverSrc ? (
                    <div className="absolute inset-x-0 top-0 bottom-1 overflow-hidden">
                      <img
                        src={coverSrc}
                        alt={char.name || char.id}
                        loading="lazy"
                        className="size-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.05]"
                      />
                    </div>
                  ) : (
                    <Silhouette accent={accent} flag={flagSrc} />
                  )}

                  <div className="pointer-events-none absolute inset-x-0 -bottom-px h-3/5 bg-gradient-to-t from-zinc-900 from-[3px] via-zinc-900/60 to-transparent" />
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-70"
                    style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }}
                  />

                  {/* Name block over the art */}
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <h3 className="truncate font-serif text-xl font-bold text-zinc-50 drop-shadow">
                        {char.name || '（未命名角色）'}
                      </h3>
                      {char.englishName && (
                        <span className="block truncate font-display text-[0.6875rem] tracking-[0.18em] text-zinc-400 uppercase">
                          {char.englishName}
                        </span>
                      )}
                    </div>
                    {faction &&
                      (flagSrc ? (
                        <img
                          src={flagSrc}
                          alt={faction.name}
                          title={faction.name}
                          className="h-14 shrink-0 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.7)] transition-transform duration-300 group-hover:-translate-y-0.5"
                        />
                      ) : (
                        <span
                          title={faction.name}
                          className="mb-1 size-3 shrink-0 rounded-full"
                          style={{ backgroundColor: accent }}
                        />
                      ))}
                  </div>

                  {/* Top-left ID + Faction */}
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                    <span className="rounded-md bg-zinc-950/80 px-2 py-0.5 font-mono text-[0.6875rem] font-semibold text-zinc-200 ring-1 ring-white/10 backdrop-blur">
                      {char.id}
                    </span>
                  </div>

                  {/* Top-right Status or Reorder Controls */}
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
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
                      <StatusBadge status={char.status} className="bg-zinc-950/80 backdrop-blur" />
                    )}
                  </div>
                </div>

                {/* Card Body */}
                <div className="flex flex-1 flex-col px-4 pt-1 pb-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs text-zinc-300">
                      {char.classTitle || '未定職階'}
                      {char.defaultWeapon ? <span className="text-zinc-500"> · {char.defaultWeapon}</span> : ''}
                    </p>
                    <div className="flex shrink-0 flex-wrap justify-end gap-1">
                      {getCharacterRoles(char).map((r, i) => (
                        <RoleBadge key={r} role={r} subtle={i > 0} />
                      ))}
                    </div>
                  </div>

                  <p className="mt-2.5 line-clamp-2 hidden flex-1 sm:block text-pretty text-xs leading-relaxed text-zinc-400">
                    {char.gameplaySummary || '尚無玩法簡介，點進角色頁查看或補充詳細設定。'}
                  </p>

                  {/* Footer metrics + Editor quick actions */}
                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/5 pt-3 sm:mt-3">
                    <div className="flex items-center gap-3 font-mono text-[0.6875rem] text-zinc-500 tabular-nums">
                      <span title="武器數量" className="inline-flex items-center gap-1">
                        <Swords className="size-3" />
                        {char.weapons.length}
                      </span>
                      <span title="技能數量" className="inline-flex items-center gap-1">
                        <Sparkles className="size-3" />
                        {char.skills.length}
                      </span>
                      <span title="圖庫張數" className="inline-flex items-center gap-1">
                        <ImageIcon className="size-3" />
                        {(() => {
                          const slots = getEffectiveVisualSlots(char);
                          const slotPaths = new Set(Object.values(slots).filter(Boolean));
                          const extras = char.gallery.filter((g) => !slotPaths.has(g.path)).length;
                          return slotPaths.size + extras;
                        })()}
                      </span>
                    </div>

                    {isEditorMode && !reorderMode ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => openQuickEditModal(char, e)}
                          aria-label={`快速編輯 ${char.name || char.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-800/80 px-2 py-1 text-[0.6875rem] font-medium text-zinc-200 hover:border-sky-500/60 hover:text-sky-200"
                        >
                          <Pencil className="size-3" />
                          編輯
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
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="-translate-x-1 text-[0.6875rem] font-medium text-sky-300 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100">
                        查看檔案 →
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Quick-Edit Character Modal */}
      <Modal
        open={Boolean(editingChar)}
        onClose={() => setEditingChar(null)}
        title={isCreating ? '新增角色' : `快速編輯｜${editingChar?.id} ${editingChar?.name || ''}`}
        subtitle={
          isCreating
            ? '建立角色基本資訊後，將自動進入該角色的完整單頁設計中心。'
            : '這裡可快速修改總覽卡片與封面圖；武器、技能、天賦請點進角色詳情頁編輯。'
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
              onClick={handleModalSave}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
            >
              {isCreating ? '建立並開啟角色頁' : '套用修改'}
            </button>
          </>
        }
      >
        {editingChar && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="永久角色 ID *" hint="例如 M007">
                <input
                  className={cn(inputClass, 'font-mono')}
                  value={editingChar.id}
                  disabled={!isCreating}
                  onChange={(e) => {
                    setIdError('');
                    setEditingChar({ ...editingChar, id: e.target.value.toUpperCase() });
                  }}
                />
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
                      id: isCreating ? suggestNextId(nextFaction, characters) : editingChar.id,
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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="角色名">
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
              <Field label="稱號">
                <input
                  className={inputClass}
                  value={editingChar.title}
                  onChange={(e) => setEditingChar({ ...editingChar, title: e.target.value })}
                  placeholder="例如：永冬之盾"
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="職階">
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

            <Field label="角色定位（可多選）" hint="點擊 + 新增多個定位">
              <div className="flex min-h-[2.375rem] items-center rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5">
                <RoleMultiSelect
                  size="md"
                  editable
                  roles={getCharacterRoles(editingChar)}
                  onChange={(next) => setEditingChar(withUpdatedRoles(editingChar, next))}
                />
              </div>
            </Field>

            <Field label="預設武器">
              <input
                className={inputClass}
                value={editingChar.defaultWeapon}
                onChange={(e) => setEditingChar({ ...editingChar, defaultWeapon: e.target.value })}
                placeholder="例如：劍盾"
              />
            </Field>

            <Field label="玩法簡介">
              <textarea
                rows={3}
                className={inputClass}
                value={editingChar.gameplaySummary}
                onChange={(e) =>
                  setEditingChar({ ...editingChar, gameplaySummary: e.target.value })
                }
                placeholder="一句話概括角色核心定位與戰鬥體驗..."
              />
            </Field>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-zinc-300">角色封面立繪</span>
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
                    label="拖曳或點擊上傳角色封面立繪"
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
        title={`確定要刪除角色 ${deletingChar?.id} ${deletingChar?.name || ''}？`}
        description="這會從目前編輯草稿中移除該角色及其武器、技能、天賦與草稿資料（按「儲存並發布」後才會正式寫入儲存庫）。"
        onCancel={() => setDeletingChar(null)}
        onConfirm={() => {
          if (deletingChar) onDeleteCharacter(deletingChar.id);
          setDeletingChar(null);
        }}
      />
    </div>
  );
}
