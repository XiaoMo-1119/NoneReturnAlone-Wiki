import React, { useMemo, useRef, useState } from 'react';
import {
  Hourglass,
  MoveHorizontal,
  MoveRight,
  Target,
  Timer,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Lightbulb,
  Pencil,
  Plus,
  Quote,
  Shield,
  Sparkles,
  Star,
  Swords,
  Trash2,
  Trees,
  Upload,
  User,
  Zap,
} from 'lucide-react';
import { cn } from '../lib/cn';
import { renderCharacterMarkdown } from '../lib/aiExport';
import { prepareImageUpload, type PendingBinaryUpload } from '../lib/storage';
import {
  DESIGN_STATUS_OPTIONS,
  formatGenderBilingual,
  formatGenderZh,
  getWeaponImages,
  MAX_WEAPON_IMAGES,
  withWeaponImages,
  GENDER_OPTIONS,
  getCharacterRoles,
  getEffectiveVisualSlots,
  IMAGE_CATEGORY_OPTIONS,
  KEYBIND_OPTIONS,
  normalizeGender,
  SKILL_TYPE_OPTIONS,
  VISUAL_SLOT_DEFS,
  withUpdatedRoles,
  type ChangelogEntry,
  type CharacterImage,
  type CharacterProfile,
  type CharacterRecord,
  type CharacterStats,
  type DesignStatus,
  type DraftRecord,
  type FactionRecord,
  type GenderType,
  type ImageCategory,
  type SkillRecord,
  type SkillType,
  type TalentRecord,
  type UpgradeRecord,
  type VisualSlotKey,
  type WeaponRecord,
} from '../types/schema';
import {
  ConfirmDialog,
  Field,
  ImageDropzone,
  inputClass,
  KeybindBadge,
  Modal,
  resolveAssetUrl,
  RoleMultiSelect,
  StatusBadge,
} from './ui';
import { Silhouette } from './HomePage';
import { FactionGlyph } from './FactionGlyph';

const SECTION_LINKS = [
  { id: 'sec-gallery', label: '圖庫' },
  { id: 'sec-profile', label: '人物設定' },
  { id: 'sec-stats', label: '基礎數值' },
  { id: 'sec-weapons', label: '武器設計' },
  { id: 'sec-skills', label: '基礎技能' },
  { id: 'sec-talents', label: '局外天賦' },
  { id: 'sec-upgrades', label: '局內強化' },
  { id: 'sec-drafts', label: '靈感草稿' },
];

interface LightboxItem {
  path: string;
  label: string;
  category: string;
  note?: string;
}

const METRIC_STYLE: Record<string, { chip: string; icon: React.ComponentType<{ className?: string }> }> = {
  冷卻: { chip: 'border-cyan-400/30 bg-cyan-400/10 text-cyan-300', icon: Hourglass },
  持續: { chip: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300', icon: Timer },
  半徑: { chip: 'border-violet-400/30 bg-violet-400/10 text-violet-300', icon: Target },
  位移: { chip: 'border-orange-400/30 bg-orange-400/10 text-orange-300', icon: MoveRight },
  寬度: { chip: 'border-rose-400/30 bg-rose-400/10 text-rose-300', icon: MoveHorizontal },
};

export function CharacterDetailPage({
  character,
  allCharacters,
  factions,
  changelogs,
  showAiTools = false,
  isEditorMode,
  pendingUploads,
  onBack,
  onSelectCharacter,
  onUpdateCharacter,
  onQueueUpload,
}: {
  character: CharacterRecord;
  allCharacters: CharacterRecord[];
  factions: FactionRecord[];
  changelogs: ChangelogEntry[];
  showAiTools?: boolean;
  isEditorMode: boolean;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onBack: () => void;
  onSelectCharacter: (id: string) => void;
  onUpdateCharacter: (char: CharacterRecord) => void;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
}) {
  const faction = factions.find((f) => f.id === character.factionId);
  const accent = faction?.accentColor || '#e4b444';

  const sortedAll = useMemo(
    () => [...allCharacters].sort((a, b) => a.sortOrder - b.sortOrder),
    [allCharacters]
  );
  const currentIndex = sortedAll.findIndex((c) => c.id === character.id);
  const prevChar = currentIndex > 0 ? sortedAll[currentIndex - 1] : null;
  const nextChar = currentIndex < sortedAll.length - 1 ? sortedAll[currentIndex + 1] : null;

  const visualSlots = useMemo(() => getEffectiveVisualSlots(character), [character]);
  const slotPathSet = useMemo(
    () => new Set(Object.values(visualSlots).filter(Boolean)),
    [visualSlots]
  );
  const extraGallery = useMemo(
    () => character.gallery.filter((img) => !slotPathSet.has(img.path)),
    [character.gallery, slotPathSet]
  );
  const totalImageCount = slotPathSet.size + extraGallery.length;

  const lightboxItems = useMemo<LightboxItem[]>(() => {
    const list: LightboxItem[] = [];
    for (const def of VISUAL_SLOT_DEFS) {
      const p = visualSlots[def.key];
      if (p) {
        list.push({
          path: p,
          label: `${character.name || character.id} ${def.label}`,
          category: def.label,
        });
      }
    }
    for (const img of extraGallery) {
      list.push({
        path: img.path,
        label: img.label,
        category: img.category,
        note: img.note,
      });
    }
    for (const w of character.weapons) {
      const imgs = getWeaponImages(w);
      imgs.forEach((path, i) => {
        list.push({
          path,
          label: imgs.length > 1 ? `${w.name || w.id}（${i + 1}/${imgs.length}）` : `${w.name || w.id}`,
          category: '武器圖片',
          note: w.combatStyle || undefined,
        });
      });
    }
    return list;
  }, [visualSlots, extraGallery, character.weapons, character.name, character.id]);

  const openLightboxByPath = (targetPath: string) => {
    const idx = lightboxItems.findIndex((item) => item.path === targetPath);
    if (idx >= 0) setLightboxIdx(idx);
  };

  const [copiedAi, setCopiedAi] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<VisualSlotKey | null>(null);

  // Modals state
  const [editHeroOpen, setEditHeroOpen] = useState(false);
  const [heroDraft, setHeroDraft] = useState<CharacterRecord>(character);

  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [profileDraft, setProfileDraft] = useState<CharacterProfile>(character.profile);

  const [editStatsOpen, setEditStatsOpen] = useState(false);
  const [statsDraft, setStatsDraft] = useState<CharacterStats>(character.stats);

  const [weaponModal, setWeaponModal] = useState<{ index: number | null; draft: WeaponRecord } | null>(null);
  const [skillModal, setSkillModal] = useState<{ index: number | null; draft: SkillRecord } | null>(null);
  const [talentModal, setTalentModal] = useState<{ index: number | null; draft: TalentRecord } | null>(null);
  const [upgradeModal, setUpgradeModal] = useState<{ index: number | null; draft: UpgradeRecord } | null>(null);
  const [draftModal, setDraftModal] = useState<{ index: number | null; draft: DraftRecord } | null>(null);
  const [imageModal, setImageModal] = useState<{
    index: number | null;
    draft: CharacterImage;
    setAsCover: boolean;
  } | null>(null);

  const [confirmDelete, setConfirmDelete] = useState<{
    title: string;
    description: string;
    onConfirm: () => void;
  } | null>(null);

  const handleCopyAiMarkdown = async () => {
    const md = renderCharacterMarkdown(character, faction, changelogs);
    await navigator.clipboard.writeText(md);
    setCopiedAi(true);
    setTimeout(() => setCopiedAi(false), 1800);
  };

  const handleSlotUpload = async (slotKey: VisualSlotKey, file: File) => {
    const up = await prepareImageUpload(file, 'characters', `${character.id}-${slotKey}`);
    onQueueUpload(up);
    const nextSlots = { ...visualSlots, [slotKey]: up.path };
    const shouldUpdateCover = slotKey === 'portrait' || !character.coverImage;
    onUpdateCharacter({
      ...character,
      visualSlots: nextSlots,
      coverImage: shouldUpdateCover ? up.path : character.coverImage,
    });
  };

  const handleSlotClear = (slotKey: VisualSlotKey) => {
    const removedPath = visualSlots[slotKey];
    const nextSlots = { ...visualSlots, [slotKey]: '' };
    let nextCover = character.coverImage;
    if (nextCover === removedPath) {
      nextCover =
        nextSlots.portrait ||
        nextSlots.front ||
        nextSlots.left ||
        nextSlots.right ||
        nextSlots.back ||
        extraGallery[0]?.path ||
        '';
    }
    onUpdateCharacter({
      ...character,
      visualSlots: nextSlots,
      coverImage: nextCover,
    });
  };

  /** 新增武器圖片；指定 replaceAt 時改為替換該張 */
  const handleWeaponImageUpload = async (weaponIdx: number, file: File, replaceAt?: number) => {
    const weapon = character.weapons[weaponIdx];
    if (!weapon) return;
    const current = getWeaponImages(weapon);
    if (replaceAt === undefined && current.length >= MAX_WEAPON_IMAGES) return;
    const up = await prepareImageUpload(file, 'items', `${character.id}-${weapon.id || 'weapon'}`);
    onQueueUpload(up);
    const nextImages =
      replaceAt === undefined
        ? [...current, up.path]
        : current.map((p, i) => (i === replaceAt ? up.path : p));
    const nextWeapons = character.weapons.map((w, i) =>
      i === weaponIdx ? withWeaponImages(w, nextImages) : w
    );
    onUpdateCharacter({ ...character, weapons: nextWeapons });
  };

  const handleWeaponImageRemove = (weaponIdx: number, imageIdx: number) => {
    const nextWeapons = character.weapons.map((w, i) =>
      i === weaponIdx ? withWeaponImages(w, getWeaponImages(w).filter((_, j) => j !== imageIdx)) : w
    );
    onUpdateCharacter({ ...character, weapons: nextWeapons });
  };

  // Scroll-spy: highlight the section currently under the sticky bars
  const [activeSection, setActiveSection] = useState<string>(SECTION_LINKS[0].id);
  React.useEffect(() => {
    const onScroll = () => {
      let current = SECTION_LINKS[0].id;
      for (const s of SECTION_LINKS) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= 140) current = s.id;
      }
      setActiveSection(current);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToSection = (id: string) => {
    setActiveSection(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Group talents by branch
  const groupedTalents = useMemo(() => {
    const map = new Map<string, Array<{ talent: TalentRecord; idx: number }>>();
    character.talents.forEach((t, idx) => {
      const key = t.branch?.trim() || '通用／未分流派';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push({ talent: t, idx });
    });
    return Array.from(map.entries());
  }, [character.talents]);

  const coverSrc = resolveAssetUrl(character.coverImage || visualSlots.portrait, pendingUploads);
  const roles = getCharacterRoles(character);
  const genderZh = formatGenderZh(character.gender);
  const genderBilingual = formatGenderBilingual(character.gender);

  const reorderArray = <T,>(arr: T[], idx: number, delta: number): T[] => {
    const next = idx + delta;
    if (next < 0 || next >= arr.length) return arr;
    const copy = [...arr];
    const [item] = copy.splice(idx, 1);
    copy.splice(next, 0, item);
    return copy;
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Top Sticky Sub-Nav */}
      <div className="sticky top-12 z-20 -mx-4 border-b border-white/5 bg-zinc-950/80 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-zinc-100"
            >
              <ArrowLeft className="size-3.5" />
              角色名冊
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={!prevChar}
                onClick={() => prevChar && onSelectCharacter(prevChar.id)}
                title={prevChar ? `上一位：${prevChar.id} ${prevChar.name}` : undefined}
                aria-label={prevChar ? `上一位角色：${prevChar.name || prevChar.id}` : '沒有上一位角色'}
                className="inline-flex max-w-36 items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-sky-500/60 hover:text-sky-100 disabled:pointer-events-none disabled:opacity-30"
              >
                <ChevronLeft className="size-3.5 shrink-0" />
                <span className="truncate">{prevChar ? prevChar.name || prevChar.id : '—'}</span>
              </button>
              <button
                type="button"
                disabled={!nextChar}
                onClick={() => nextChar && onSelectCharacter(nextChar.id)}
                title={nextChar ? `下一位：${nextChar.id} ${nextChar.name}` : undefined}
                aria-label={nextChar ? `下一位角色：${nextChar.name || nextChar.id}` : '沒有下一位角色'}
                className="inline-flex max-w-36 items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-sky-500/60 hover:text-sky-100 disabled:pointer-events-none disabled:opacity-30"
              >
                <span className="truncate">{nextChar ? nextChar.name || nextChar.id : '—'}</span>
                <ChevronRight className="size-3.5 shrink-0" />
              </button>
            </div>
          </div>

          {/* Quick section jump pills */}
          <nav aria-label="角色段落導覽" className="hidden flex-wrap items-center gap-1 xl:flex">
            {SECTION_LINKS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => scrollToSection(s.id)}
                aria-current={activeSection === s.id ? 'true' : undefined}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                  activeSection === s.id
                    ? 'bg-sky-500 font-semibold text-zinc-950 shadow-[0_0_14px_-4px_rgb(34_211_238/0.9)]'
                    : 'text-zinc-400 hover:bg-sky-500/15 hover:text-sky-100'
                )}
              >
                {s.label}
              </button>
            ))}
          </nav>

          {/* AI Export shortcuts (editors only) */}
          {showAiTools && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyAiMarkdown}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-500/60 hover:text-sky-200"
            >
              {copiedAi ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
              {copiedAi ? '已複製給 AI' : '複製 AI Markdown'}
            </button>
            <a
              href={`./ai/${character.id}.md`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 font-mono text-xs text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
              title="開啟純文字 Markdown 端點（可直接貼給 AI 讀取）"
            >
              <Bot className="size-3.5 text-sky-400" />
              {character.id}.md
              <ExternalLink className="size-3" />
            </a>
          </div>
          )}
        </div>
      </div>

      {/* HERO CARD */}
      <section className="relative isolate overflow-hidden rounded-3xl border border-white/5 bg-zinc-900/70 shadow-2xl shadow-black/40">
        {/* Cinematic backdrop: blurred art + faction glow */}
        <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
          {coverSrc && (
            <img
              src={coverSrc}
              alt=""
              className="absolute inset-0 size-full scale-125 object-cover object-top opacity-[0.16] blur-2xl"
            />
          )}
          <div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(70% 90% at 0% 0%, ${accent}30, transparent 60%), radial-gradient(60% 80% at 100% 100%, rgb(34 211 238 / 0.06), transparent 60%)`,
            }}
          />
          {faction?.flagImage && (
            <img
              src={resolveAssetUrl(faction.flagImage, pendingUploads)}
              alt=""
              className="absolute -right-10 -bottom-16 h-80 rotate-12 object-contain opacity-[0.06]"
            />
          )}
        </div>
        <div
          className="h-px w-full"
          style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }}
        />
        <div className="grid grid-cols-1 gap-6 p-5 sm:p-7 md:grid-cols-[260px_1fr] lg:gap-8">
          {/* Cover Portrait */}
          <div className="space-y-2.5">
            <div
              onClick={() => {
                const targetPath = character.coverImage || visualSlots.portrait;
                if (targetPath) openLightboxByPath(targetPath);
              }}
              className={cn(
                'group/cover relative aspect-[3/4] w-full overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 shadow-xl shadow-black/50',
                coverSrc && 'cursor-zoom-in'
              )}
            >
              {coverSrc ? (
                <img
                  src={coverSrc}
                  alt={character.name || character.id}
                  className="size-full object-cover object-top transition-transform duration-700 group-hover/cover:scale-[1.04]"
                />
              ) : (
                <div className="relative size-full">
                  <Silhouette
                    accent={accent}
                    flag={faction ? resolveAssetUrl(faction.flagImage, pendingUploads) : ''}
                  />
                  <span className="absolute inset-x-0 bottom-4 text-center text-xs text-zinc-500">
                    尚未上傳角色立繪
                  </span>
                </div>
              )}
            </div>

            {isEditorMode && (
              <ImageDropzone
                compact
                label={coverSrc ? '更換封面立繪' : '上傳封面立繪'}
                onFile={(file) => handleSlotUpload('portrait', file)}
              />
            )}
          </div>

          {/* Core Identity & Gameplay Summary */}
          <div className="flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-zinc-950 px-2.5 py-0.5 font-mono text-sm font-bold text-zinc-100 ring-1 ring-zinc-700">
                      {character.id}
                    </span>
                    {faction && (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-0.5 text-xs font-medium text-zinc-200">
                        <FactionGlyph factionId={faction.id} color={accent} className="size-4" />
                        {faction.name}
                      </span>
                    )}
                    <RoleMultiSelect
                      roles={roles}
                      editable={isEditorMode}
                      onChange={(next) => onUpdateCharacter(withUpdatedRoles(character, next))}
                    />
                    <StatusBadge status={character.status} />
                    {genderZh && (
                      <span
                        title={genderBilingual}
                        className="rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-xs font-medium text-zinc-300"
                      >
                        {genderZh}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-baseline gap-3 pt-1">
                    <h1 className="font-serif text-balance text-4xl font-bold text-zinc-50 sm:text-5xl">
                      {character.name || '（未命名角色）'}
                    </h1>
                    {character.englishName && (
                      <span className="font-display text-lg tracking-[0.2em] text-sky-400 uppercase">
                        {character.englishName}
                      </span>
                    )}
                    {character.title && (
                      <span className="rounded-full border border-zinc-700 bg-zinc-800/70 px-3 py-0.5 text-xs font-medium text-zinc-200">
                        「{character.title}」
                      </span>
                    )}
                  </div>
                </div>

                {isEditorMode && (
                  <button
                    type="button"
                    onClick={() => {
                      setHeroDraft({ ...character });
                      setEditHeroOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-500/60 hover:text-sky-200"
                  >
                    <Pencil className="size-3.5" />
                    編輯基本資料
                  </button>
                )}
              </div>

              {/* Meta Key-Value Row */}
              <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/5 bg-white/5 sm:grid-cols-4 [&>div]:bg-zinc-950/70 [&>div]:p-3.5">
                <div>
                  <div className="text-[0.6875rem] text-zinc-500">職階</div>
                  <div className="mt-0.5 text-sm font-semibold text-zinc-100">
                    {character.classTitle || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[0.6875rem] text-zinc-500">預設武器</div>
                  <div className="mt-0.5 text-sm font-semibold text-zinc-100">
                    {character.defaultWeapon || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[0.6875rem] text-zinc-500">專屬資源</div>
                  <div className="mt-0.5 text-sm font-semibold text-zinc-100">
                    {character.stats.uniqueResource || '—'}
                    {character.stats.resourceMax ? ` (上限 ${character.stats.resourceMax})` : ''}
                  </div>
                </div>
                <div>
                  <div className="text-[0.6875rem] text-zinc-500">種族 / 身高</div>
                  <div className="mt-0.5 text-sm font-semibold text-zinc-100 tabular-nums">
                    {character.profile.race || '—'}
                    {character.profile.height ? ` · ${character.profile.height} cm` : ''}
                  </div>
                </div>
              </div>

              {/* Gameplay Summary */}
              <div>
                <h2 className="text-xs font-semibold uppercase text-zinc-500">玩法定位與核心體驗</h2>
                <p className="mt-1.5 text-pretty text-sm leading-relaxed text-zinc-200">
                  {character.gameplaySummary || '尚未填寫玩法簡介。'}
                </p>
              </div>

              {/* Quote Callout if present */}
              {character.profile.quote && (
                <figure className="relative rounded-xl border-l-2 border-sky-400/70 bg-gradient-to-r from-sky-400/10 to-transparent px-5 py-3.5">
                  <Quote className="absolute top-3 right-4 size-8 text-sky-400/15" />
                  <blockquote className="text-pretty font-serif text-base text-zinc-100">
                    {character.profile.quote}
                  </blockquote>
                  {character.name && (
                    <figcaption className="mt-1 text-[0.6875rem] text-zinc-500">— {character.name}</figcaption>
                  )}
                </figure>
              )}
            </div>

            {/* Quick Counts Summary */}
            <div className="flex flex-wrap items-center gap-2 border-t border-white/5 pt-3 text-xs text-zinc-400 tabular-nums [&>span]:bg-zinc-950/60">
              <span className="rounded-md bg-zinc-950 px-2.5 py-1 ring-1 ring-zinc-800">
                武器 <strong className="text-zinc-100">{character.weapons.length}</strong>
              </span>
              <span className="rounded-md bg-zinc-950 px-2.5 py-1 ring-1 ring-zinc-800">
                技能 <strong className="text-zinc-100">{character.skills.length}</strong>
              </span>
              <span className="rounded-md bg-zinc-950 px-2.5 py-1 ring-1 ring-zinc-800">
                局外天賦 <strong className="text-zinc-100">{character.talents.length}</strong>
              </span>
              <span className="rounded-md bg-zinc-950 px-2.5 py-1 ring-1 ring-zinc-800">
                局內強化 <strong className="text-zinc-100">{character.upgrades.length}</strong>
              </span>
              <span className="rounded-md bg-zinc-950 px-2.5 py-1 ring-1 ring-zinc-800">
                圖庫 <strong className="text-zinc-100">{totalImageCount}</strong>
              </span>
              <span className="rounded-md bg-zinc-950 px-2.5 py-1 ring-1 ring-zinc-800">
                靈感草稿 <strong className="text-zinc-100">{character.drafts.length}</strong>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 1: FIXED 5-SLOT VISUAL GALLERY + OPTIONAL EXTRA REFERENCES */}
      <SectionBlock
        id="sec-gallery"
        icon={<ImageIcon className="size-4 text-sky-400" />}
        title="視覺圖庫與參考設定圖"
        count={totalImageCount}
        action={
          isEditorMode && (
            <button
              type="button"
              onClick={() =>
                setImageModal({
                  index: null,
                  draft: {
                    id: `img-${Date.now().toString(36)}`,
                    path: '',
                    label: '',
                    category: '概念草圖',
                    note: '',
                  },
                  setAsCover: false,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-500/60"
            >
              <Plus className="size-3.5" />
              上傳其他參考圖
            </button>
          )
        }
      >
        {/* 5 Fixed Slots: 立繪 / 前視圖 / 左視圖 / 右視圖 / 後視圖 */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {VISUAL_SLOT_DEFS.map((def) => {
            const slotPath = visualSlots[def.key];
            const src = resolveAssetUrl(slotPath, pendingUploads);
            const isCover = Boolean(slotPath && character.coverImage === slotPath);

            return (
              <FixedSlotCard
                key={def.key}
                label={def.label}
                enLabel={def.enLabel}
                src={src}
                isCover={isCover}
                isEditorMode={isEditorMode}
                isDragOver={dragOverSlot === def.key}
                onDragOver={(e) => {
                  if (!isEditorMode) return;
                  e.preventDefault();
                  setDragOverSlot(def.key);
                }}
                onDragLeave={() => setDragOverSlot(null)}
                onDrop={(e) => {
                  if (!isEditorMode) return;
                  e.preventDefault();
                  setDragOverSlot(null);
                  const file = e.dataTransfer.files?.[0];
                  if (file && file.type.startsWith('image/')) {
                    handleSlotUpload(def.key, file);
                  }
                }}
                onClickImage={() => {
                  if (slotPath) openLightboxByPath(slotPath);
                }}
                onUploadFile={(file) => handleSlotUpload(def.key, file)}
                onSetCover={() => {
                  if (slotPath) onUpdateCharacter({ ...character, coverImage: slotPath });
                }}
                onDelete={() =>
                  setConfirmDelete({
                    title: `清除「${def.label}」圖片？`,
                    description: `將移除${character.name || character.id}的${def.label}欄位圖片。`,
                    onConfirm: () => {
                      handleSlotClear(def.key);
                      setConfirmDelete(null);
                    },
                  })
                }
              />
            );
          })}
        </div>

        {/* Extra Reference Gallery (only shown in viewer mode if items exist) */}
        {(extraGallery.length > 0 || isEditorMode) && (
          <div className="mt-5 border-t border-zinc-800/80 pt-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-semibold text-zinc-300">其他參考圖</h3>
                <span className="rounded-full bg-zinc-800 px-1.5 py-0.5 font-mono text-[0.625rem] text-zinc-400 tabular-nums">
                  {extraGallery.length}
                </span>
              </div>
              <span className="text-[0.6875rem] text-zinc-500">臉部設定、配色表、概念草圖等額外圖檔</span>
            </div>

            {extraGallery.length === 0 ? (
              <div className="rounded-lg border border-dashed border-zinc-800/80 bg-zinc-950/30 px-4 py-4 text-center text-xs text-zinc-500">
                尚無其他參考圖，如需補充可點擊右上角「上傳其他參考圖」。
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {extraGallery.map((img) => {
                  const fullIdx = character.gallery.findIndex((g) => g.id === img.id);
                  const src = resolveAssetUrl(img.path, pendingUploads);
                  const isCover = character.coverImage === img.path;
                  return (
                    <div
                      key={img.id}
                      className="group overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950"
                    >
                      <div
                        onClick={() => openLightboxByPath(img.path)}
                        className="relative aspect-square cursor-zoom-in overflow-hidden bg-zinc-900"
                      >
                        <img
                          src={src}
                          alt={img.label}
                          loading="lazy"
                          className="size-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                        <span className="absolute top-2 left-2 rounded bg-zinc-950/85 px-1.5 py-0.5 text-[0.625rem] font-medium text-zinc-200 ring-1 ring-zinc-700">
                          {img.category}
                        </span>
                        {isCover && (
                          <span className="absolute top-2 right-2 inline-flex items-center gap-0.5 rounded bg-sky-500/90 px-1.5 py-0.5 text-[0.625rem] font-bold text-zinc-950">
                            <Star className="size-2.5 fill-current" />
                            封面
                          </span>
                        )}
                      </div>
                      <div className="space-y-1 p-2.5">
                        <div className="truncate text-xs font-medium text-zinc-200">
                          {img.label || '未命名圖片'}
                        </div>
                        {img.note && (
                          <p className="line-clamp-1 text-[0.6875rem] text-zinc-500">{img.note}</p>
                        )}
                        {isEditorMode && (
                          <div className="flex items-center justify-between gap-1 pt-1">
                            {!isCover ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateCharacter({ ...character, coverImage: img.path })
                                }
                                className="text-[0.6875rem] font-medium text-sky-400 hover:underline"
                              >
                                設為封面
                              </button>
                            ) : (
                              <span className="text-[0.6875rem] text-zinc-500">目前封面</span>
                            )}
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                aria-label="編輯圖片資訊"
                                onClick={() =>
                                  setImageModal({
                                    index: fullIdx,
                                    draft: { ...img },
                                    setAsCover: isCover,
                                  })
                                }
                                className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                              >
                                <Pencil className="size-3" />
                              </button>
                              <button
                                type="button"
                                aria-label="刪除圖片"
                                onClick={() =>
                                  setConfirmDelete({
                                    title: `移除圖片「${img.label || img.path}」？`,
                                    description: '會將此圖片從角色圖庫中移除。',
                                    onConfirm: () => {
                                      const nextGallery = character.gallery.filter(
                                        (g) => g.id !== img.id
                                      );
                                      onUpdateCharacter({
                                        ...character,
                                        gallery: nextGallery,
                                        coverImage:
                                          character.coverImage === img.path
                                            ? visualSlots.portrait || nextGallery[0]?.path || ''
                                            : character.coverImage,
                                      });
                                      setConfirmDelete(null);
                                    },
                                  })
                                }
                                className="rounded p-1 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300"
                              >
                                <Trash2 className="size-3" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </SectionBlock>

      {/* SECTION 2: PROFILE & LORE */}
      <SectionBlock
        id="sec-profile"
        icon={<User className="size-4 text-sky-400" />}
        title="人物設定與外觀背景"
        action={
          isEditorMode && (
            <button
              type="button"
              onClick={() => {
                setProfileDraft({ ...character.profile });
                setEditProfileOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-500/60"
            >
              <Pencil className="size-3.5" />
              編輯人物設定
            </button>
          )
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <InfoTile label="種族" value={character.profile.race} />
          <InfoTile label="年齡 (age)" value={character.profile.age} mono />
          <InfoTile
            label="身高 (cm)"
            value={character.profile.height ? `${character.profile.height} cm` : ''}
            mono
          />
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          <InfoTile label="髮型與瞳色" value={character.profile.hairAndEyes} multiline />
          <InfoTile label="服裝與配色" value={character.profile.outfitAndColors} multiline />
          <InfoTile label="性格" value={character.profile.personality} multiline />
          <InfoTile label="背景與人際關係" value={character.profile.backgroundAndRelations} multiline />
        </div>
        {character.profile.sourceAndTodo && (
          <div className="mt-3 rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-3.5 py-2.5 text-xs text-zinc-400">
            <span className="font-semibold text-zinc-300">來源與待確認事項：</span>
            {character.profile.sourceAndTodo}
          </div>
        )}
      </SectionBlock>

      {/* SECTION 3: BASE STATS */}
      <SectionBlock
        id="sec-stats"
        icon={<Shield className="size-4 text-sky-400" />}
        title="基礎數值與專屬資源"
        action={
          isEditorMode && (
            <button
              type="button"
              onClick={() => {
                setStatsDraft({ ...character.stats });
                setEditStatsOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-500/60"
            >
              <Pencil className="size-3.5" />
              編輯數值
            </button>
          )
        }
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <StatTile label="基礎生命值" value={character.stats.hp} unit="HP" />
          <StatTile label="初始護盾" value={character.stats.initialShield} unit="SHD" />
          <StatTile label="耐力上限" value={character.stats.stamina} unit="STA" />
          <StatTile label="移速倍率" value={character.stats.moveSpeedMult} unit="×" />
          <StatTile label="閃避消耗" value={character.stats.dodgeCost} unit="STA" />
          <StatTile label="仇恨倍率" value={character.stats.threatMult} unit="×" />
        </div>

        {(character.stats.uniqueResource || character.stats.resourceRule || character.stats.notes) && (
          <div className="mt-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-zinc-400">專屬資源</span>
              <span className="rounded bg-sky-500/15 px-2 py-0.5 text-xs font-semibold text-sky-200">
                {character.stats.uniqueResource || '尚未命名'}
              </span>
              {character.stats.resourceMax && (
                <span className="font-mono text-xs text-zinc-300 tabular-nums">
                  上限 {character.stats.resourceMax}
                </span>
              )}
            </div>
            {character.stats.resourceRule && (
              <p className="mt-2 text-pretty text-sm text-zinc-200">{character.stats.resourceRule}</p>
            )}
            {character.stats.notes && (
              <p className="mt-1.5 text-xs text-zinc-400">備註：{character.stats.notes}</p>
            )}
          </div>
        )}
      </SectionBlock>

      {/* SECTION 4: WEAPONS (WITH INLINE IMAGE SUPPORT) */}
      <SectionBlock
        id="sec-weapons"
        icon={<Swords className="size-4 text-sky-400" />}
        title="專屬武器設計"
        count={character.weapons.length}
        action={
          isEditorMode && (
            <button
              type="button"
              onClick={() =>
                setWeaponModal({
                  index: null,
                  draft: {
                    id: `${character.id}-W${String(character.weapons.length + 1).padStart(2, '0')}`,
                    name: '',
                    status: '靈感提案',
                    combatStyle: '',
                    lmbCombo: '',
                    chargeAttack: '',
                    rmbAction: '',
                    rAction: '',
                    guardAttack: '',
                    enhancedMove: '',
                    enhancedEffect: '',
                    notes: '',
                    image: '',
                  },
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-sky-400"
            >
              <Plus className="size-3.5" />
              新增武器
            </button>
          )
        }
      >
        {character.weapons.length === 0 ? (
          <EmptyState text="尚未建立專屬武器資料。" />
        ) : (
          <div className="space-y-3">
            {character.weapons.map((w, idx) => {
              const weaponImgPaths = getWeaponImages(w);
              const weaponImgSrcs = weaponImgPaths.map((p) => resolveAssetUrl(p, pendingUploads));
              const showMediaColumn = weaponImgPaths.length > 0 || isEditorMode;

              return (
                <div
                  key={w.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-zinc-900 px-2 py-0.5 font-mono text-xs font-semibold text-zinc-300 ring-1 ring-zinc-700">
                        {w.id}
                      </span>
                      <h3 className="text-base font-bold text-zinc-100">{w.name || '未命名武器'}</h3>
                      {w.combatStyle && (
                        <span className="rounded-md bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
                          {w.combatStyle}
                        </span>
                      )}
                      <StatusBadge status={w.status} />
                    </div>

                    {isEditorMode && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="上移武器"
                          disabled={idx === 0}
                          onClick={() =>
                            onUpdateCharacter({
                              ...character,
                              weapons: reorderArray(character.weapons, idx, -1),
                            })
                          }
                          className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 disabled:opacity-30"
                        >
                          <ArrowUp className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="下移武器"
                          disabled={idx === character.weapons.length - 1}
                          onClick={() =>
                            onUpdateCharacter({
                              ...character,
                              weapons: reorderArray(character.weapons, idx, 1),
                            })
                          }
                          className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 disabled:opacity-30"
                        >
                          <ArrowDown className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="編輯武器"
                          onClick={() => setWeaponModal({ index: idx, draft: { ...w } })}
                          className="rounded p-1.5 text-zinc-300 hover:bg-zinc-800"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="刪除武器"
                          onClick={() =>
                            setConfirmDelete({
                              title: `刪除武器「${w.name || w.id}」？`,
                              description: '將從此角色的武器清單中移除。',
                              onConfirm: () => {
                                onUpdateCharacter({
                                  ...character,
                                  weapons: character.weapons.filter((_, i) => i !== idx),
                                });
                                setConfirmDelete(null);
                              },
                            })
                          }
                          className="rounded p-1.5 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div
                    className={cn(
                      'mt-3 grid grid-cols-1 gap-4',
                      showMediaColumn && 'md:grid-cols-[200px_1fr]'
                    )}
                  >
                    {showMediaColumn && (
                      <WeaponImageSlot
                        srcs={weaponImgSrcs}
                        weaponLabel={w.name || w.id}
                        isEditorMode={isEditorMode}
                        onPreview={(i) => {
                          if (weaponImgPaths[i]) openLightboxByPath(weaponImgPaths[i]);
                        }}
                        onAddFile={(file) => handleWeaponImageUpload(idx, file)}
                        onReplaceFile={(i, file) => handleWeaponImageUpload(idx, file, i)}
                        onRemove={(i) => handleWeaponImageRemove(idx, i)}
                      />
                    )}

                    <div className="flex flex-col justify-between gap-2.5">
                      {(w.lmbCombo ||
                        w.chargeAttack ||
                        w.rmbAction ||
                        w.rAction ||
                        w.guardAttack ||
                        w.enhancedMove) ? (
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                          {w.lmbCombo && <MiniSpec label="左鍵連段 (LMB)" value={w.lmbCombo} />}
                          {w.chargeAttack && <MiniSpec label="蓄力攻擊" value={w.chargeAttack} />}
                          {w.rmbAction && <MiniSpec label="右鍵操作 (RMB)" value={w.rmbAction} />}
                          {w.rAction && <MiniSpec label="R 武器操作" value={w.rAction} />}
                          {w.guardAttack && <MiniSpec label="防禦時攻擊" value={w.guardAttack} />}
                          {(w.enhancedMove || w.enhancedEffect) && (
                            <MiniSpec
                              label={`強化招式：${w.enhancedMove || '—'}`}
                              value={w.enhancedEffect || '—'}
                              highlight
                            />
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-zinc-500">尚未填寫武器招式細節。</p>
                      )}

                      {w.notes && <p className="text-xs text-zinc-400">備註：{w.notes}</p>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionBlock>

      {/* SECTION 5: SKILLS */}
      <SectionBlock
        id="sec-skills"
        icon={<Sparkles className="size-4 text-sky-400" />}
        title="基礎技能設計"
        count={character.skills.length}
        action={
          isEditorMode && (
            <button
              type="button"
              onClick={() =>
                setSkillModal({
                  index: null,
                  draft: {
                    id: `${character.id}-S${String(character.skills.length + 1).padStart(2, '0')}`,
                    name: '',
                    type: '主動',
                    keybind: 'Q',
                    coreEffect: '',
                    cooldownSec: '',
                    durationSec: '',
                    radiusM: '',
                    dashM: '',
                    widthM: '',
                    specialRules: '',
                    status: '靈感提案',
                    sourceVersion: 'V1.2',
                  },
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-sky-400"
            >
              <Plus className="size-3.5" />
              新增技能
            </button>
          )
        }
      >
        {character.skills.length === 0 ? (
          <EmptyState text="尚未建立基礎技能資料。" />
        ) : (
          <div className="space-y-3">
            {character.skills.map((sk, idx) => {
              const metrics = [
                sk.cooldownSec && { k: '冷卻', v: `${sk.cooldownSec}s` },
                sk.durationSec && { k: '持續', v: `${sk.durationSec}s` },
                sk.radiusM && { k: '半徑', v: `${sk.radiusM}m` },
                sk.dashM && { k: '位移', v: `${sk.dashM}m` },
                sk.widthM && { k: '寬度', v: `${sk.widthM}m` },
              ].filter(Boolean) as Array<{ k: string; v: string }>;

              return (
                <div
                  key={sk.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <KeybindBadge keybind={sk.keybind} type={sk.type} />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-zinc-100">
                            {sk.name || '未命名技能'}
                          </h3>
                          <span className="font-mono text-xs text-zinc-500">{sk.id}</span>
                          {sk.type && (
                            <span className="rounded bg-zinc-800 px-2 py-0.5 text-[0.6875rem] font-medium text-zinc-300">
                              {sk.type}
                            </span>
                          )}
                          <StatusBadge status={sk.status} />
                          {sk.sourceVersion && (
                            <span className="font-mono text-[0.6875rem] text-zinc-500">
                              {sk.sourceVersion}
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 text-pretty text-sm leading-relaxed text-zinc-200">
                          {sk.coreEffect || '尚未填寫核心效果。'}
                        </p>
                      </div>
                    </div>

                    {isEditorMode && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="上移技能"
                          disabled={idx === 0}
                          onClick={() =>
                            onUpdateCharacter({
                              ...character,
                              skills: reorderArray(character.skills, idx, -1),
                            })
                          }
                          className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 disabled:opacity-30"
                        >
                          <ArrowUp className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="下移技能"
                          disabled={idx === character.skills.length - 1}
                          onClick={() =>
                            onUpdateCharacter({
                              ...character,
                              skills: reorderArray(character.skills, idx, 1),
                            })
                          }
                          className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 disabled:opacity-30"
                        >
                          <ArrowDown className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="編輯技能"
                          onClick={() => setSkillModal({ index: idx, draft: { ...sk } })}
                          className="rounded p-1.5 text-zinc-300 hover:bg-zinc-800"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="刪除技能"
                          onClick={() =>
                            setConfirmDelete({
                              title: `刪除技能「${sk.name || sk.id}」？`,
                              description: '將從此角色的技能清單中移除。',
                              onConfirm: () => {
                                onUpdateCharacter({
                                  ...character,
                                  skills: character.skills.filter((_, i) => i !== idx),
                                });
                                setConfirmDelete(null);
                              },
                            })
                          }
                          className="rounded p-1.5 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {metrics.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {metrics.map((m) => {
                        const meta = METRIC_STYLE[m.k];
                        const Icon = meta?.icon;
                        return (
                          <span
                            key={m.k}
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs tabular-nums',
                              meta?.chip || 'border-zinc-800 bg-zinc-900 text-zinc-300'
                            )}
                          >
                            {Icon && <Icon className="size-3.5" />}
                            <span className="font-medium">{m.k}</span>
                            <span className="font-mono font-bold text-zinc-50">{m.v}</span>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {sk.specialRules && (
                    <div className="mt-3 rounded-lg border border-zinc-800/80 bg-zinc-900/60 px-3 py-2 text-xs leading-relaxed text-zinc-400">
                      <span className="font-semibold text-zinc-300">特殊判定與限制：</span>
                      {sk.specialRules}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </SectionBlock>

      {/* SECTION 6: OUT-OF-RUN TALENTS */}
      <SectionBlock
        id="sec-talents"
        icon={<Trees className="size-4 text-sky-400" />}
        title="局外天賦"
        count={character.talents.length}
        action={
          isEditorMode && (
            <button
              type="button"
              onClick={() =>
                setTalentModal({
                  index: null,
                  draft: {
                    id: `${character.id}-T${String(character.talents.length + 1).padStart(2, '0')}`,
                    branch: '',
                    name: '',
                    effectAndCondition: '',
                    prerequisiteId: '',
                    maxLevel: '',
                    status: '靈感提案',
                    source: '',
                  },
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-sky-400"
            >
              <Plus className="size-3.5" />
              新增天賦
            </button>
          )
        }
      >
        {character.talents.length === 0 ? (
          <EmptyState text="尚未設計局外天賦節點。" />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {groupedTalents.map(([branch, items]) => (
              <div
                key={branch}
                className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-950/60 p-4"
              >
                <div className="mb-3 flex items-center justify-between border-b border-zinc-800 pb-2">
                  <h3 className="text-sm font-bold text-zinc-100">{branch}</h3>
                  <span className="font-mono text-xs text-zinc-500 tabular-nums">
                    {items.length} 節點
                  </span>
                </div>
                <div className="space-y-2.5">
                  {items.map(({ talent: t, idx }) => (
                    <div
                      key={t.id}
                      className="rounded-lg border border-zinc-800/90 bg-zinc-900/70 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[0.6875rem] font-semibold text-sky-400">
                            {t.id}
                          </span>
                          {t.name && (
                            <span className="text-sm font-semibold text-zinc-100">{t.name}</span>
                          )}
                          <StatusBadge status={t.status} />
                        </div>
                        {isEditorMode && (
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              aria-label="編輯天賦"
                              onClick={() => setTalentModal({ index: idx, draft: { ...t } })}
                              className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                            >
                              <Pencil className="size-3" />
                            </button>
                            <button
                              type="button"
                              aria-label="刪除天賦"
                              onClick={() =>
                                setConfirmDelete({
                                  title: `刪除天賦「${t.name || t.id}」？`,
                                  description: '將從此角色的局外天賦清單中移除。',
                                  onConfirm: () => {
                                    onUpdateCharacter({
                                      ...character,
                                      talents: character.talents.filter((_, i) => i !== idx),
                                    });
                                    setConfirmDelete(null);
                                  },
                                })
                              }
                              className="rounded p-1 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300"
                            >
                              <Trash2 className="size-3" />
                            </button>
                          </div>
                        )}
                      </div>
                      <p className="mt-1.5 text-pretty text-xs leading-relaxed text-zinc-300">
                        {t.effectAndCondition || '尚未填寫效果。'}
                      </p>
                      {(t.prerequisiteId || t.maxLevel || t.source) && (
                        <div className="mt-2 flex flex-wrap gap-2 text-[0.6875rem] text-zinc-500">
                          {t.prerequisiteId && <span>前置：{t.prerequisiteId}</span>}
                          {t.maxLevel && <span>上限：Lv.{t.maxLevel}</span>}
                          {t.source && <span>來源：{t.source}</span>}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionBlock>

      {/* SECTION 7: IN-RUN UPGRADES */}
      <SectionBlock
        id="sec-upgrades"
        icon={<Zap className="size-4 text-sky-400" />}
        title="局內強化（Roguelike 詞條／變體）"
        count={character.upgrades.length}
        action={
          isEditorMode && (
            <button
              type="button"
              onClick={() =>
                setUpgradeModal({
                  index: null,
                  draft: {
                    id: `${character.id}-Ug${String(character.upgrades.length + 1).padStart(2, '0')}`,
                    linkedId: '',
                    name: '',
                    triggerCondition: '',
                    effect: '',
                    rarity: '',
                    maxStack: '',
                    mutuallyExclusive: '',
                    status: '靈感提案',
                    notes: '',
                  },
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-sky-400"
            >
              <Plus className="size-3.5" />
              新增強化
            </button>
          )
        }
      >
        {character.upgrades.length === 0 ? (
          <EmptyState text="尚未建立局內強化項目。" />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {character.upgrades.map((u, idx) => (
              <div
                key={u.id}
                className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-sky-400">{u.id}</span>
                    <span className="text-sm font-bold text-zinc-100">
                      {u.name || '（預留強化項目）'}
                    </span>
                    {u.linkedId && (
                      <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[0.6875rem] text-zinc-300">
                        關聯 {u.linkedId}
                      </span>
                    )}
                    <StatusBadge status={u.status} />
                  </div>
                  {isEditorMode && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="編輯強化"
                        onClick={() => setUpgradeModal({ index: idx, draft: { ...u } })}
                        className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="刪除強化"
                        onClick={() =>
                          setConfirmDelete({
                            title: `刪除局內強化「${u.name || u.id}」？`,
                            description: '將從此角色的局內強化清單中移除。',
                            onConfirm: () => {
                              onUpdateCharacter({
                                ...character,
                                upgrades: character.upgrades.filter((_, i) => i !== idx),
                              });
                              setConfirmDelete(null);
                            },
                          })
                        }
                        className="rounded p-1 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                {(u.triggerCondition || u.effect) && (
                  <p className="mt-2 text-pretty text-xs leading-relaxed text-zinc-300">
                    {u.triggerCondition && <strong className="text-zinc-200">{u.triggerCondition} → </strong>}
                    {u.effect}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-3 text-[0.6875rem] text-zinc-500">
                  {u.rarity && <span>稀有度：{u.rarity}</span>}
                  {u.maxStack && <span>疊加上限：{u.maxStack}</span>}
                  {u.mutuallyExclusive && <span>互斥：{u.mutuallyExclusive}</span>}
                  {u.notes && <span>備註：{u.notes}</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionBlock>

      {/* SECTION 8: DRAFTS */}
      <SectionBlock
        id="sec-drafts"
        icon={<Lightbulb className="size-4 text-amber-400" />}
        title="靈感草稿（候選想法，非定案規格）"
        count={character.drafts.length}
        action={
          isEditorMode && (
            <button
              type="button"
              onClick={() =>
                setDraftModal({
                  index: null,
                  draft: {
                    id: `${character.id}-DR${Date.now().toString(36)}`,
                    source: '討論提案',
                    category: '玩法',
                    content: '',
                    status: '靈感提案',
                    pendingQuestions: '',
                  },
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-amber-500/60"
            >
              <Plus className="size-3.5" />
              記錄靈感
            </button>
          )
        }
      >
        {character.drafts.length === 0 ? (
          <EmptyState text="此角色目前沒有靈感草稿。" />
        ) : (
          <div className="space-y-2">
            {character.drafts.map((d, idx) => (
              <div
                key={d.id}
                className="flex items-start justify-between gap-3 rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-3.5 py-2.5"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {d.category && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[0.6875rem] font-medium text-amber-200">
                        {d.category}
                      </span>
                    )}
                    {d.source && (
                      <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[0.6875rem] text-zinc-400">
                        {d.source}
                      </span>
                    )}
                    <StatusBadge status={d.status} />
                  </div>
                  <p className="text-pretty text-sm text-zinc-200">{d.content}</p>
                  {d.pendingQuestions && (
                    <p className="text-xs text-zinc-500">待確認：{d.pendingQuestions}</p>
                  )}
                </div>
                {isEditorMode && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      aria-label="編輯靈感"
                      onClick={() => setDraftModal({ index: idx, draft: { ...d } })}
                      className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="刪除靈感"
                      onClick={() =>
                        setConfirmDelete({
                          title: '刪除此筆靈感草稿？',
                          description: d.content,
                          onConfirm: () => {
                            onUpdateCharacter({
                              ...character,
                              drafts: character.drafts.filter((_, i) => i !== idx),
                            });
                            setConfirmDelete(null);
                          },
                        })
                      }
                      className="rounded p-1 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </SectionBlock>

      {/* ================= UNIFIED LIGHTBOX ================= */}
      {lightboxIdx !== null && lightboxItems[lightboxIdx] && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightboxIdx(null)}
        >
          <div
            className="relative flex max-h-[92dvh] max-w-5xl flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={resolveAssetUrl(lightboxItems[lightboxIdx].path, pendingUploads)}
              alt={lightboxItems[lightboxIdx].label}
              className="max-h-[80dvh] rounded-xl border border-zinc-800 object-contain"
            />
            <div className="mt-3 flex w-full items-center justify-between gap-4 rounded-lg bg-zinc-900/90 px-4 py-2 text-xs text-zinc-200">
              <div>
                <span className="mr-2 rounded bg-zinc-800 px-1.5 py-0.5 text-[0.6875rem]">
                  {lightboxItems[lightboxIdx].category}
                </span>
                <span className="font-semibold">{lightboxItems[lightboxIdx].label}</span>
                {lightboxItems[lightboxIdx].note && (
                  <span className="ml-2 text-zinc-400">· {lightboxItems[lightboxIdx].note}</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={lightboxIdx === 0}
                  onClick={() => setLightboxIdx((i) => (i !== null && i > 0 ? i - 1 : i))}
                  className="rounded border border-zinc-700 px-2 py-1 hover:bg-zinc-800 disabled:opacity-30"
                >
                  上一張
                </button>
                <span className="font-mono text-zinc-400 tabular-nums">
                  {lightboxIdx + 1} / {lightboxItems.length}
                </span>
                <button
                  type="button"
                  disabled={lightboxIdx === lightboxItems.length - 1}
                  onClick={() =>
                    setLightboxIdx((i) =>
                      i !== null && i < lightboxItems.length - 1 ? i + 1 : i
                    )
                  }
                  className="rounded border border-zinc-700 px-2 py-1 hover:bg-zinc-800 disabled:opacity-30"
                >
                  下一張
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxIdx(null)}
                  className="rounded bg-zinc-800 px-2.5 py-1 hover:bg-zinc-700"
                >
                  關閉
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= EDIT MODALS ================= */}

      {/* Hero Basic Info Modal */}
      <Modal
        open={editHeroOpen}
        onClose={() => setEditHeroOpen(false)}
        title={`編輯基本資料｜${character.id}`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditHeroOpen(false)}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm text-zinc-200"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                onUpdateCharacter(heroDraft);
                setEditHeroOpen(false);
              }}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
            >
              套用修改
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="角色名">
              <input
                className={inputClass}
                value={heroDraft.name}
                onChange={(e) => setHeroDraft({ ...heroDraft, name: e.target.value })}
              />
            </Field>
            <Field label="英文名">
              <input
                className={inputClass}
                value={heroDraft.englishName}
                onChange={(e) => setHeroDraft({ ...heroDraft, englishName: e.target.value })}
              />
            </Field>
            <Field label="稱號">
              <input
                className={inputClass}
                value={heroDraft.title}
                onChange={(e) => setHeroDraft({ ...heroDraft, title: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="勢力">
              <select
                className={inputClass}
                value={heroDraft.factionId}
                onChange={(e) => setHeroDraft({ ...heroDraft, factionId: e.target.value })}
              >
                {factions.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.id}｜{f.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="職階">
              <input
                className={inputClass}
                value={heroDraft.classTitle}
                onChange={(e) => setHeroDraft({ ...heroDraft, classTitle: e.target.value })}
              />
            </Field>
          </div>
          <Field label="角色定位（可多選）" hint="點擊 + 新增多個定位">
            <div className="flex min-h-[2.375rem] items-center rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5">
              <RoleMultiSelect
                size="md"
                editable
                roles={getCharacterRoles(heroDraft)}
                onChange={(next) => setHeroDraft(withUpdatedRoles(heroDraft, next))}
              />
            </div>
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="設計進度">
              <select
                className={inputClass}
                value={heroDraft.status}
                onChange={(e) =>
                  setHeroDraft({ ...heroDraft, status: e.target.value as DesignStatus })
                }
              >
                {DESIGN_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="性別">
              <select
                className={inputClass}
                value={normalizeGender(heroDraft.gender)}
                onChange={(e) =>
                  setHeroDraft({ ...heroDraft, gender: e.target.value as GenderType })
                }
              >
                <option value="">未定</option>
                {GENDER_OPTIONS.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="預設武器">
              <input
                className={inputClass}
                value={heroDraft.defaultWeapon}
                onChange={(e) => setHeroDraft({ ...heroDraft, defaultWeapon: e.target.value })}
              />
            </Field>
          </div>
          <Field label="玩法簡介">
            <textarea
              rows={3}
              className={inputClass}
              value={heroDraft.gameplaySummary}
              onChange={(e) => setHeroDraft({ ...heroDraft, gameplaySummary: e.target.value })}
            />
          </Field>
        </div>
      </Modal>

      {/* Extra Reference Image Upload / Edit Modal */}
      <Modal
        open={Boolean(imageModal)}
        onClose={() => setImageModal(null)}
        title={imageModal?.index === null ? '上傳其他參考圖' : '編輯參考圖資訊'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setImageModal(null)}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm text-zinc-200"
            >
              取消
            </button>
            <button
              type="button"
              disabled={!imageModal?.draft.path}
              onClick={() => {
                if (!imageModal) return;
                const nextGallery = [...character.gallery];
                if (imageModal.index === null) {
                  nextGallery.push(imageModal.draft);
                } else {
                  nextGallery[imageModal.index] = imageModal.draft;
                }
                onUpdateCharacter({
                  ...character,
                  gallery: nextGallery,
                  coverImage: imageModal.setAsCover
                    ? imageModal.draft.path
                    : character.coverImage,
                });
                setImageModal(null);
              }}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400 disabled:opacity-40"
            >
              確認加入圖庫
            </button>
          </>
        }
      >
        {imageModal && (
          <div className="space-y-4">
            <ImageDropzone
              label={imageModal.draft.path ? '拖曳或點擊更換圖片' : '拖曳或點擊選擇圖片檔'}
              onFile={async (file) => {
                const up = await prepareImageUpload(file, 'characters', `${character.id}-ref`);
                onQueueUpload(up);
                setImageModal({
                  ...imageModal,
                  draft: {
                    ...imageModal.draft,
                    path: up.path,
                    label: imageModal.draft.label || file.name.replace(/\.[^.]+$/, ''),
                  },
                });
              }}
            />
            {imageModal.draft.path && (
              <div className="flex justify-center rounded-lg border border-zinc-800 bg-zinc-950 p-2">
                <img
                  src={resolveAssetUrl(imageModal.draft.path, pendingUploads)}
                  alt="預覽"
                  className="max-h-56 rounded object-contain"
                />
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="圖片標題">
                <input
                  className={inputClass}
                  value={imageModal.draft.label}
                  onChange={(e) =>
                    setImageModal({
                      ...imageModal,
                      draft: { ...imageModal.draft, label: e.target.value },
                    })
                  }
                  placeholder="例如：雅典娜 配色表"
                />
              </Field>
              <Field label="分類標籤">
                <select
                  className={inputClass}
                  value={imageModal.draft.category}
                  onChange={(e) =>
                    setImageModal({
                      ...imageModal,
                      draft: { ...imageModal.draft, category: e.target.value as ImageCategory },
                    })
                  }
                >
                  {IMAGE_CATEGORY_OPTIONS.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="備註說明">
              <input
                className={inputClass}
                value={imageModal.draft.note}
                onChange={(e) =>
                  setImageModal({
                    ...imageModal,
                    draft: { ...imageModal.draft, note: e.target.value },
                  })
                }
                placeholder="例如：3D 建模參考基準圖"
              />
            </Field>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={imageModal.setAsCover}
                onChange={(e) => setImageModal({ ...imageModal, setAsCover: e.target.checked })}
                className="rounded border-zinc-700 bg-zinc-900 text-sky-500"
              />
              同時將這張圖設為角色總覽封面立繪
            </label>
          </div>
        )}
      </Modal>

      {/* Profile Modal */}
      <Modal
        open={editProfileOpen}
        onClose={() => setEditProfileOpen(false)}
        title={`編輯人物設定｜${character.name || character.id}`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditProfileOpen(false)}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm text-zinc-200"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                onUpdateCharacter({ ...character, profile: profileDraft });
                setEditProfileOpen(false);
              }}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
            >
              套用修改
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="種族">
              <input
                className={inputClass}
                value={profileDraft.race}
                onChange={(e) => setProfileDraft({ ...profileDraft, race: e.target.value })}
              />
            </Field>
            <Field label="年齡 (age)">
              <input
                className={inputClass}
                value={profileDraft.age}
                onChange={(e) => setProfileDraft({ ...profileDraft, age: e.target.value })}
              />
            </Field>
            <Field label="身高 (cm)">
              <input
                className={inputClass}
                value={profileDraft.height}
                onChange={(e) => setProfileDraft({ ...profileDraft, height: e.target.value })}
              />
            </Field>
          </div>
          <Field label="髮型與瞳色">
            <textarea
              rows={2}
              className={inputClass}
              value={profileDraft.hairAndEyes}
              onChange={(e) => setProfileDraft({ ...profileDraft, hairAndEyes: e.target.value })}
            />
          </Field>
          <Field label="服裝與配色">
            <textarea
              rows={2}
              className={inputClass}
              value={profileDraft.outfitAndColors}
              onChange={(e) =>
                setProfileDraft({ ...profileDraft, outfitAndColors: e.target.value })
              }
            />
          </Field>
          <Field label="性格">
            <textarea
              rows={2}
              className={inputClass}
              value={profileDraft.personality}
              onChange={(e) => setProfileDraft({ ...profileDraft, personality: e.target.value })}
            />
          </Field>
          <Field label="背景與人際關係">
            <textarea
              rows={3}
              className={inputClass}
              value={profileDraft.backgroundAndRelations}
              onChange={(e) =>
                setProfileDraft({ ...profileDraft, backgroundAndRelations: e.target.value })
              }
            />
          </Field>
          <Field label="代表台詞">
            <input
              className={inputClass}
              value={profileDraft.quote}
              onChange={(e) => setProfileDraft({ ...profileDraft, quote: e.target.value })}
            />
          </Field>
          <Field label="來源與待確認事項">
            <textarea
              rows={2}
              className={inputClass}
              value={profileDraft.sourceAndTodo}
              onChange={(e) => setProfileDraft({ ...profileDraft, sourceAndTodo: e.target.value })}
            />
          </Field>
        </div>
      </Modal>

      {/* Stats Modal */}
      <Modal
        open={editStatsOpen}
        onClose={() => setEditStatsOpen(false)}
        title={`編輯基礎數值｜${character.name || character.id}`}
        subtitle="空白代表尚無資料，0 代表確定為零，倍率以 1 為基準。"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditStatsOpen(false)}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm text-zinc-200"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                onUpdateCharacter({ ...character, stats: statsDraft });
                setEditStatsOpen(false);
              }}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
            >
              套用修改
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Field label="基礎生命值">
              <input
                className={cn(inputClass, 'font-mono')}
                value={statsDraft.hp}
                onChange={(e) => setStatsDraft({ ...statsDraft, hp: e.target.value })}
              />
            </Field>
            <Field label="初始護盾">
              <input
                className={cn(inputClass, 'font-mono')}
                value={statsDraft.initialShield}
                onChange={(e) => setStatsDraft({ ...statsDraft, initialShield: e.target.value })}
              />
            </Field>
            <Field label="耐力上限">
              <input
                className={cn(inputClass, 'font-mono')}
                value={statsDraft.stamina}
                onChange={(e) => setStatsDraft({ ...statsDraft, stamina: e.target.value })}
              />
            </Field>
            <Field label="移速倍率">
              <input
                className={cn(inputClass, 'font-mono')}
                value={statsDraft.moveSpeedMult}
                onChange={(e) => setStatsDraft({ ...statsDraft, moveSpeedMult: e.target.value })}
              />
            </Field>
            <Field label="閃避消耗">
              <input
                className={cn(inputClass, 'font-mono')}
                value={statsDraft.dodgeCost}
                onChange={(e) => setStatsDraft({ ...statsDraft, dodgeCost: e.target.value })}
              />
            </Field>
            <Field label="仇恨倍率">
              <input
                className={cn(inputClass, 'font-mono')}
                value={statsDraft.threatMult}
                onChange={(e) => setStatsDraft({ ...statsDraft, threatMult: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="專屬資源名稱">
              <input
                className={inputClass}
                value={statsDraft.uniqueResource}
                onChange={(e) => setStatsDraft({ ...statsDraft, uniqueResource: e.target.value })}
                placeholder="例如：聖能、戰意"
              />
            </Field>
            <Field label="資源上限">
              <input
                className={cn(inputClass, 'font-mono')}
                value={statsDraft.resourceMax}
                onChange={(e) => setStatsDraft({ ...statsDraft, resourceMax: e.target.value })}
              />
            </Field>
          </div>
          <Field label="資源取得與消耗規則">
            <textarea
              rows={2}
              className={inputClass}
              value={statsDraft.resourceRule}
              onChange={(e) => setStatsDraft({ ...statsDraft, resourceRule: e.target.value })}
            />
          </Field>
          <Field label="來源與備註">
            <input
              className={inputClass}
              value={statsDraft.notes}
              onChange={(e) => setStatsDraft({ ...statsDraft, notes: e.target.value })}
            />
          </Field>
        </div>
      </Modal>

      {/* Weapon Modal (with image upload) */}
      <Modal
        open={Boolean(weaponModal)}
        onClose={() => setWeaponModal(null)}
        title={weaponModal?.index === null ? '新增專屬武器' : `編輯武器｜${weaponModal?.draft.id}`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setWeaponModal(null)}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm text-zinc-200"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                if (!weaponModal) return;
                const next = [...character.weapons];
                if (weaponModal.index === null) next.push(weaponModal.draft);
                else next[weaponModal.index] = weaponModal.draft;
                onUpdateCharacter({ ...character, weapons: next });
                setWeaponModal(null);
              }}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
            >
              儲存武器
            </button>
          </>
        }
      >
        {weaponModal && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="武器 ID">
                <input
                  className={cn(inputClass, 'font-mono')}
                  value={weaponModal.draft.id}
                  onChange={(e) =>
                    setWeaponModal({
                      ...weaponModal,
                      draft: { ...weaponModal.draft, id: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="武器名稱">
                <input
                  className={inputClass}
                  value={weaponModal.draft.name}
                  onChange={(e) =>
                    setWeaponModal({
                      ...weaponModal,
                      draft: { ...weaponModal.draft, name: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="設計狀態">
                <select
                  className={inputClass}
                  value={weaponModal.draft.status}
                  onChange={(e) =>
                    setWeaponModal({
                      ...weaponModal,
                      draft: { ...weaponModal.draft, status: e.target.value as DesignStatus },
                    })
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

            {/* Weapon Image Upload */}
            {(() => {
              const draftImages = getWeaponImages(weaponModal.draft);
              const setDraftImages = (imgs: string[]) =>
                setWeaponModal({ ...weaponModal, draft: withWeaponImages(weaponModal.draft, imgs) });
              return (
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-zinc-300">
                    武器圖片
                    <span className="ml-1.5 text-zinc-500">
                      {draftImages.length}/{MAX_WEAPON_IMAGES}
                    </span>
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {draftImages.map((path, i) => (
                      <div
                        key={path}
                        className="relative overflow-hidden rounded-lg border border-zinc-700 bg-zinc-950"
                      >
                        <img
                          src={resolveAssetUrl(path, pendingUploads)}
                          alt={`武器圖片 ${i + 1}`}
                          className="aspect-[4/3] w-full object-contain p-1"
                        />
                        <button
                          type="button"
                          onClick={() => setDraftImages(draftImages.filter((_, k) => k !== i))}
                          className="absolute top-1 right-1 rounded bg-zinc-950/90 px-1.5 py-0.5 text-[0.625rem] text-rose-300 ring-1 ring-rose-500/40 hover:bg-rose-500/20"
                        >
                          移除
                        </button>
                      </div>
                    ))}
                    {draftImages.length < MAX_WEAPON_IMAGES && (
                      <ImageDropzone
                        compact
                        label={draftImages.length ? '再加一張' : '拖曳或點擊上傳'}
                        onFile={async (file) => {
                          const up = await prepareImageUpload(
                            file,
                            'items',
                            `${character.id}-${weaponModal.draft.id || 'weapon'}`
                          );
                          onQueueUpload(up);
                          setWeaponModal((cur) =>
                            cur
                              ? {
                                  ...cur,
                                  draft: withWeaponImages(cur.draft, [...getWeaponImages(cur.draft), up.path]),
                                }
                              : cur
                          );
                        }}
                      />
                    )}
                  </div>
                </div>
              );
            })()}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="戰鬥風格">
                <input
                  className={inputClass}
                  value={weaponModal.draft.combatStyle}
                  onChange={(e) =>
                    setWeaponModal({
                      ...weaponModal,
                      draft: { ...weaponModal.draft, combatStyle: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="左鍵連段">
                <input
                  className={inputClass}
                  value={weaponModal.draft.lmbCombo}
                  onChange={(e) =>
                    setWeaponModal({
                      ...weaponModal,
                      draft: { ...weaponModal.draft, lmbCombo: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="蓄力攻擊">
                <input
                  className={inputClass}
                  value={weaponModal.draft.chargeAttack}
                  onChange={(e) =>
                    setWeaponModal({
                      ...weaponModal,
                      draft: { ...weaponModal.draft, chargeAttack: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="右鍵操作">
                <input
                  className={inputClass}
                  value={weaponModal.draft.rmbAction}
                  onChange={(e) =>
                    setWeaponModal({
                      ...weaponModal,
                      draft: { ...weaponModal.draft, rmbAction: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="R 武器操作">
                <input
                  className={inputClass}
                  value={weaponModal.draft.rAction}
                  onChange={(e) =>
                    setWeaponModal({
                      ...weaponModal,
                      draft: { ...weaponModal.draft, rAction: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="防禦時攻擊">
                <input
                  className={inputClass}
                  value={weaponModal.draft.guardAttack}
                  onChange={(e) =>
                    setWeaponModal({
                      ...weaponModal,
                      draft: { ...weaponModal.draft, guardAttack: e.target.value },
                    })
                  }
                />
              </Field>
            </div>
            <Field label="強化招式名稱">
              <input
                className={inputClass}
                value={weaponModal.draft.enhancedMove}
                onChange={(e) =>
                  setWeaponModal({
                    ...weaponModal,
                    draft: { ...weaponModal.draft, enhancedMove: e.target.value },
                  })
                }
              />
            </Field>
            <Field label="強化效果">
              <textarea
                rows={2}
                className={inputClass}
                value={weaponModal.draft.enhancedEffect}
                onChange={(e) =>
                  setWeaponModal({
                    ...weaponModal,
                    draft: { ...weaponModal.draft, enhancedEffect: e.target.value },
                  })
                }
              />
            </Field>
            <Field label="來源與備註">
              <input
                className={inputClass}
                value={weaponModal.draft.notes}
                onChange={(e) =>
                  setWeaponModal({
                    ...weaponModal,
                    draft: { ...weaponModal.draft, notes: e.target.value },
                  })
                }
              />
            </Field>
          </div>
        )}
      </Modal>

      {/* Skill Modal */}
      <Modal
        open={Boolean(skillModal)}
        onClose={() => setSkillModal(null)}
        title={skillModal?.index === null ? '新增基礎技能' : `編輯技能｜${skillModal?.draft.id}`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setSkillModal(null)}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm text-zinc-200"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                if (!skillModal) return;
                const next = [...character.skills];
                if (skillModal.index === null) next.push(skillModal.draft);
                else next[skillModal.index] = skillModal.draft;
                onUpdateCharacter({ ...character, skills: next });
                setSkillModal(null);
              }}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
            >
              儲存技能
            </button>
          </>
        }
      >
        {skillModal && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Field label="技能 ID">
                <input
                  className={cn(inputClass, 'font-mono')}
                  value={skillModal.draft.id}
                  onChange={(e) =>
                    setSkillModal({
                      ...skillModal,
                      draft: { ...skillModal.draft, id: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="技能名稱">
                <input
                  className={inputClass}
                  value={skillModal.draft.name}
                  onChange={(e) =>
                    setSkillModal({
                      ...skillModal,
                      draft: { ...skillModal.draft, name: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="類型">
                <select
                  className={inputClass}
                  value={skillModal.draft.type}
                  onChange={(e) =>
                    setSkillModal({
                      ...skillModal,
                      draft: { ...skillModal.draft, type: e.target.value as SkillType },
                    })
                  }
                >
                  <option value="">未定</option>
                  {SKILL_TYPE_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="預設鍵">
                <select
                  className={cn(inputClass, 'font-mono')}
                  value={(skillModal.draft.keybind || '').trim().toUpperCase()}
                  onChange={(e) =>
                    setSkillModal({
                      ...skillModal,
                      draft: { ...skillModal.draft, keybind: e.target.value },
                    })
                  }
                >
                  {KEYBIND_OPTIONS.map((k) => (
                    <option key={k.value || 'none'} value={k.value}>
                      {k.label}
                    </option>
                  ))}
                  {(() => {
                    const cur = (skillModal.draft.keybind || '').trim().toUpperCase();
                    return cur && !KEYBIND_OPTIONS.some((k) => k.value === cur) ? (
                      <option value={cur}>{cur}</option>
                    ) : null;
                  })()}
                </select>
              </Field>
            </div>
            <Field label="核心效果">
              <textarea
                rows={3}
                className={inputClass}
                value={skillModal.draft.coreEffect}
                onChange={(e) =>
                  setSkillModal({
                    ...skillModal,
                    draft: { ...skillModal.draft, coreEffect: e.target.value },
                  })
                }
              />
            </Field>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <Field label="冷卻(秒)">
                <input
                  className={cn(inputClass, 'font-mono')}
                  value={skillModal.draft.cooldownSec}
                  onChange={(e) =>
                    setSkillModal({
                      ...skillModal,
                      draft: { ...skillModal.draft, cooldownSec: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="持續(秒)">
                <input
                  className={cn(inputClass, 'font-mono')}
                  value={skillModal.draft.durationSec}
                  onChange={(e) =>
                    setSkillModal({
                      ...skillModal,
                      draft: { ...skillModal.draft, durationSec: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="半徑(m)">
                <input
                  className={cn(inputClass, 'font-mono')}
                  value={skillModal.draft.radiusM}
                  onChange={(e) =>
                    setSkillModal({
                      ...skillModal,
                      draft: { ...skillModal.draft, radiusM: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="位移(m)">
                <input
                  className={cn(inputClass, 'font-mono')}
                  value={skillModal.draft.dashM}
                  onChange={(e) =>
                    setSkillModal({
                      ...skillModal,
                      draft: { ...skillModal.draft, dashM: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="寬度(m)">
                <input
                  className={cn(inputClass, 'font-mono')}
                  value={skillModal.draft.widthM}
                  onChange={(e) =>
                    setSkillModal({
                      ...skillModal,
                      draft: { ...skillModal.draft, widthM: e.target.value },
                    })
                  }
                />
              </Field>
            </div>
            <Field label="特殊判定與限制">
              <textarea
                rows={2}
                className={inputClass}
                value={skillModal.draft.specialRules}
                onChange={(e) =>
                  setSkillModal({
                    ...skillModal,
                    draft: { ...skillModal.draft, specialRules: e.target.value },
                  })
                }
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="設計狀態">
                <select
                  className={inputClass}
                  value={skillModal.draft.status}
                  onChange={(e) =>
                    setSkillModal({
                      ...skillModal,
                      draft: { ...skillModal.draft, status: e.target.value as DesignStatus },
                    })
                  }
                >
                  {DESIGN_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="來源版本">
                <input
                  className={cn(inputClass, 'font-mono')}
                  value={skillModal.draft.sourceVersion}
                  onChange={(e) =>
                    setSkillModal({
                      ...skillModal,
                      draft: { ...skillModal.draft, sourceVersion: e.target.value },
                    })
                  }
                />
              </Field>
            </div>
          </div>
        )}
      </Modal>

      {/* Talent Modal */}
      <Modal
        open={Boolean(talentModal)}
        onClose={() => setTalentModal(null)}
        title={talentModal?.index === null ? '新增局外天賦' : `編輯天賦｜${talentModal?.draft.id}`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setTalentModal(null)}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm text-zinc-200"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                if (!talentModal) return;
                const next = [...character.talents];
                if (talentModal.index === null) next.push(talentModal.draft);
                else next[talentModal.index] = talentModal.draft;
                onUpdateCharacter({ ...character, talents: next });
                setTalentModal(null);
              }}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
            >
              儲存天賦
            </button>
          </>
        }
      >
        {talentModal && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="天賦 ID">
                <input
                  className={cn(inputClass, 'font-mono')}
                  value={talentModal.draft.id}
                  onChange={(e) =>
                    setTalentModal({
                      ...talentModal,
                      draft: { ...talentModal.draft, id: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="流派／分支">
                <input
                  className={inputClass}
                  value={talentModal.draft.branch}
                  onChange={(e) =>
                    setTalentModal({
                      ...talentModal,
                      draft: { ...talentModal.draft, branch: e.target.value },
                    })
                  }
                  placeholder="例如：壁壘、裁決、聖佑"
                />
              </Field>
              <Field label="天賦名稱">
                <input
                  className={inputClass}
                  value={talentModal.draft.name}
                  onChange={(e) =>
                    setTalentModal({
                      ...talentModal,
                      draft: { ...talentModal.draft, name: e.target.value },
                    })
                  }
                />
              </Field>
            </div>
            <Field label="效果與條件">
              <textarea
                rows={3}
                className={inputClass}
                value={talentModal.draft.effectAndCondition}
                onChange={(e) =>
                  setTalentModal({
                    ...talentModal,
                    draft: { ...talentModal.draft, effectAndCondition: e.target.value },
                  })
                }
              />
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="前置 ID">
                <input
                  className={cn(inputClass, 'font-mono')}
                  value={talentModal.draft.prerequisiteId}
                  onChange={(e) =>
                    setTalentModal({
                      ...talentModal,
                      draft: { ...talentModal.draft, prerequisiteId: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="最高等級">
                <input
                  className={cn(inputClass, 'font-mono')}
                  value={talentModal.draft.maxLevel}
                  onChange={(e) =>
                    setTalentModal({
                      ...talentModal,
                      draft: { ...talentModal.draft, maxLevel: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="設計狀態">
                <select
                  className={inputClass}
                  value={talentModal.draft.status}
                  onChange={(e) =>
                    setTalentModal({
                      ...talentModal,
                      draft: { ...talentModal.draft, status: e.target.value as DesignStatus },
                    })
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
            <Field label="來源／備註">
              <input
                className={inputClass}
                value={talentModal.draft.source}
                onChange={(e) =>
                  setTalentModal({
                    ...talentModal,
                    draft: { ...talentModal.draft, source: e.target.value },
                  })
                }
              />
            </Field>
          </div>
        )}
      </Modal>

      {/* Upgrade Modal */}
      <Modal
        open={Boolean(upgradeModal)}
        onClose={() => setUpgradeModal(null)}
        title={upgradeModal?.index === null ? '新增局內強化' : `編輯強化｜${upgradeModal?.draft.id}`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setUpgradeModal(null)}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm text-zinc-200"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                if (!upgradeModal) return;
                const next = [...character.upgrades];
                if (upgradeModal.index === null) next.push(upgradeModal.draft);
                else next[upgradeModal.index] = upgradeModal.draft;
                onUpdateCharacter({ ...character, upgrades: next });
                setUpgradeModal(null);
              }}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
            >
              儲存強化
            </button>
          </>
        }
      >
        {upgradeModal && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="強化 ID">
                <input
                  className={cn(inputClass, 'font-mono')}
                  value={upgradeModal.draft.id}
                  onChange={(e) =>
                    setUpgradeModal({
                      ...upgradeModal,
                      draft: { ...upgradeModal.draft, id: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="關聯技能或武器 ID">
                <input
                  className={cn(inputClass, 'font-mono')}
                  value={upgradeModal.draft.linkedId}
                  onChange={(e) =>
                    setUpgradeModal({
                      ...upgradeModal,
                      draft: { ...upgradeModal.draft, linkedId: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="強化名稱">
                <input
                  className={inputClass}
                  value={upgradeModal.draft.name}
                  onChange={(e) =>
                    setUpgradeModal({
                      ...upgradeModal,
                      draft: { ...upgradeModal.draft, name: e.target.value },
                    })
                  }
                />
              </Field>
            </div>
            <Field label="觸發條件">
              <input
                className={inputClass}
                value={upgradeModal.draft.triggerCondition}
                onChange={(e) =>
                  setUpgradeModal({
                    ...upgradeModal,
                    draft: { ...upgradeModal.draft, triggerCondition: e.target.value },
                  })
                }
              />
            </Field>
            <Field label="強化效果">
              <textarea
                rows={3}
                className={inputClass}
                value={upgradeModal.draft.effect}
                onChange={(e) =>
                  setUpgradeModal({
                    ...upgradeModal,
                    draft: { ...upgradeModal.draft, effect: e.target.value },
                  })
                }
              />
            </Field>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Field label="稀有度">
                <input
                  className={inputClass}
                  value={upgradeModal.draft.rarity}
                  onChange={(e) =>
                    setUpgradeModal({
                      ...upgradeModal,
                      draft: { ...upgradeModal.draft, rarity: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="疊加上限">
                <input
                  className={cn(inputClass, 'font-mono')}
                  value={upgradeModal.draft.maxStack}
                  onChange={(e) =>
                    setUpgradeModal({
                      ...upgradeModal,
                      draft: { ...upgradeModal.draft, maxStack: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="互斥項目">
                <input
                  className={inputClass}
                  value={upgradeModal.draft.mutuallyExclusive}
                  onChange={(e) =>
                    setUpgradeModal({
                      ...upgradeModal,
                      draft: { ...upgradeModal.draft, mutuallyExclusive: e.target.value },
                    })
                  }
                />
              </Field>
              <Field label="狀態">
                <select
                  className={inputClass}
                  value={upgradeModal.draft.status}
                  onChange={(e) =>
                    setUpgradeModal({
                      ...upgradeModal,
                      draft: { ...upgradeModal.draft, status: e.target.value as DesignStatus },
                    })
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
            <Field label="備註">
              <input
                className={inputClass}
                value={upgradeModal.draft.notes}
                onChange={(e) =>
                  setUpgradeModal({
                    ...upgradeModal,
                    draft: { ...upgradeModal.draft, notes: e.target.value },
                  })
                }
              />
            </Field>
          </div>
        )}
      </Modal>

      {/* Draft Modal */}
      <Modal
        open={Boolean(draftModal)}
        onClose={() => setDraftModal(null)}
        title={draftModal?.index === null ? '新增靈感草稿' : '編輯靈感草稿'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setDraftModal(null)}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm text-zinc-200"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                if (!draftModal) return;
                const next = [...character.drafts];
                if (draftModal.index === null) next.push(draftModal.draft);
                else next[draftModal.index] = draftModal.draft;
                onUpdateCharacter({ ...character, drafts: next });
                setDraftModal(null);
              }}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
            >
              儲存草稿
            </button>
          </>
        }
      >
        {draftModal && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="來源">
                <input
                  className={inputClass}
                  value={draftModal.draft.source}
                  onChange={(e) =>
                    setDraftModal({
                      ...draftModal,
                      draft: { ...draftModal.draft, source: e.target.value },
                    })
                  }
                  placeholder="討論提案 / 原始草稿"
                />
              </Field>
              <Field label="分類">
                <input
                  className={inputClass}
                  value={draftModal.draft.category}
                  onChange={(e) =>
                    setDraftModal({
                      ...draftModal,
                      draft: { ...draftModal.draft, category: e.target.value },
                    })
                  }
                  placeholder="玩法 / 武器 / 故事 / 稱號 / 天賦"
                />
              </Field>
              <Field label="設計狀態">
                <select
                  className={inputClass}
                  value={draftModal.draft.status}
                  onChange={(e) =>
                    setDraftModal({
                      ...draftModal,
                      draft: { ...draftModal.draft, status: e.target.value as DesignStatus },
                    })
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
            <Field label="想法原文或摘要">
              <textarea
                rows={3}
                className={inputClass}
                value={draftModal.draft.content}
                onChange={(e) =>
                  setDraftModal({
                    ...draftModal,
                    draft: { ...draftModal.draft, content: e.target.value },
                  })
                }
              />
            </Field>
            <Field label="待確認事項">
              <input
                className={inputClass}
                value={draftModal.draft.pendingQuestions}
                onChange={(e) =>
                  setDraftModal({
                    ...draftModal,
                    draft: { ...draftModal.draft, pendingQuestions: e.target.value },
                  })
                }
              />
            </Field>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={confirmDelete?.title || ''}
        description={confirmDelete?.description || ''}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete?.onConfirm()}
      />
    </div>
  );
}

function FixedSlotCard({
  label,
  enLabel,
  src,
  isCover,
  isEditorMode,
  isDragOver,
  onDragOver,
  onDragLeave,
  onDrop,
  onClickImage,
  onUploadFile,
  onSetCover,
  onDelete,
}: {
  label: string;
  enLabel: string;
  src: string;
  isCover: boolean;
  isEditorMode: boolean;
  isDragOver: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
  onClickImage: () => void;
  onUploadFile: (file: File) => void;
  onSetCover: () => void;
  onDelete: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={cn(
        'flex flex-col overflow-hidden rounded-xl border bg-zinc-950 transition-colors',
        isDragOver ? 'border-sky-400 ring-1 ring-sky-400' : 'border-zinc-800'
      )}
    >
      {/* Slot Header */}
      <div className="flex items-center justify-between gap-2 border-b border-zinc-800/80 bg-zinc-900/70 px-2.5 py-2">
        <div className="min-w-0">
          <div className="truncate text-xs font-bold text-zinc-100">{label}</div>
          <div className="truncate font-mono text-[0.625rem] text-zinc-500">{enLabel}</div>
        </div>
        {isCover && (
          <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-sky-500/90 px-1.5 py-0.5 text-[0.625rem] font-bold text-zinc-950">
            <Star className="size-2.5 fill-current" />
            封面
          </span>
        )}
      </div>

      {/* Image or Empty Placeholder / Dropzone */}
      {src ? (
        <>
          <div
            onClick={onClickImage}
            className="group relative aspect-[3/4] cursor-zoom-in overflow-hidden bg-zinc-900"
          >
            <img
              src={src}
              alt={label}
              loading="lazy"
              className="size-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.03]"
            />
          </div>
          {isEditorMode && (
            <div className="flex items-center justify-between gap-1 border-t border-zinc-800/80 bg-zinc-900/50 px-2 py-1.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-[0.6875rem] font-medium text-zinc-300 hover:text-sky-300"
                >
                  更換
                </button>
                {!isCover && (
                  <button
                    type="button"
                    onClick={onSetCover}
                    className="text-[0.6875rem] font-medium text-sky-400 hover:underline"
                  >
                    設為封面
                  </button>
                )}
              </div>
              <button
                type="button"
                aria-label={`移除${label}`}
                onClick={onDelete}
                className="rounded p-1 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-300"
              >
                <Trash2 className="size-3" />
              </button>
            </div>
          )}
        </>
      ) : isEditorMode ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-1.5 border border-dashed border-transparent p-3 text-center text-zinc-400 transition-colors hover:bg-zinc-900/60 hover:text-sky-200"
        >
          <Upload className="size-5 text-zinc-500" />
          <span className="text-xs font-medium">上傳{label}</span>
          <span className="text-[0.625rem] text-zinc-600">點擊或拖曳圖片</span>
        </div>
      ) : (
        <div className="flex aspect-[3/4] flex-col items-center justify-center gap-1.5 p-3 text-center text-zinc-600">
          <ImageIcon className="size-5 opacity-40" />
          <span className="text-xs">尚無{label}</span>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && file.type.startsWith('image/')) {
            onUploadFile(file);
          }
          e.target.value = '';
        }}
      />
    </div>
  );
}

function WeaponImageSlot({
  srcs,
  weaponLabel,
  isEditorMode,
  onPreview,
  onAddFile,
  onReplaceFile,
  onRemove,
}: {
  srcs: string[];
  weaponLabel: string;
  isEditorMode: boolean;
  onPreview: (index: number) => void;
  onAddFile: (file: File) => void;
  onReplaceFile: (index: number, file: File) => void;
  onRemove: (index: number) => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const modeRef = useRef<'add' | 'replace'>('add');
  const [dragging, setDragging] = useState(false);
  const [active, setActive] = useState(0);
  const current = Math.min(active, Math.max(srcs.length - 1, 0));
  const canAdd = srcs.length < MAX_WEAPON_IMAGES;
  const showThumbs = srcs.length > 1 || (isEditorMode && srcs.length > 0);

  const pick = (mode: 'add' | 'replace') => {
    modeRef.current = mode;
    fileRef.current?.click();
  };
  const handleFile = (file: File, mode: 'add' | 'replace') => {
    if (mode === 'add' && canAdd) {
      onAddFile(file);
      setActive(srcs.length);
    } else if (srcs.length) {
      onReplaceFile(current, file);
    } else {
      onAddFile(file);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        if (!isEditorMode) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        if (!isEditorMode) return;
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file && file.type.startsWith('image/')) handleFile(file, canAdd ? 'add' : 'replace');
      }}
      className={cn(
        'flex flex-col overflow-hidden rounded-lg border bg-zinc-900/50 transition-colors',
        dragging ? 'border-sky-400 ring-1 ring-sky-400' : 'border-zinc-800'
      )}
    >
      {srcs.length > 0 ? (
        <div
          onClick={() => onPreview(current)}
          className="flex aspect-[4/3] cursor-zoom-in items-center justify-center bg-zinc-950 p-1.5"
        >
          <img
            src={srcs[current]}
            alt={weaponLabel}
            loading="lazy"
            className="max-h-full max-w-full object-contain"
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => pick('add')}
          className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1.5 border border-dashed border-zinc-700/80 bg-zinc-950/60 p-3 text-center text-zinc-400 transition-colors hover:border-sky-500/60 hover:text-sky-200"
        >
          <Upload className="size-4 text-zinc-500" />
          <span className="text-[0.6875rem] font-medium">拖曳或點擊插入武器圖片</span>
          <span className="text-[0.625rem] text-zinc-500">最多 {MAX_WEAPON_IMAGES} 張</span>
        </button>
      )}

      {showThumbs && (
        <div className="grid grid-cols-3 gap-1.5 border-t border-zinc-800 bg-zinc-950/70 p-1.5">
          {srcs.map((src, i) => (
            <button
              key={src + i}
              type="button"
              aria-label={`檢視第 ${i + 1} 張`}
              onClick={() => setActive(i)}
              className={cn(
                'flex aspect-[4/3] items-center justify-center overflow-hidden rounded-md bg-zinc-950 ring-1 transition',
                i === current ? 'ring-sky-400' : 'opacity-60 ring-zinc-800 hover:opacity-100'
              )}
            >
              <img src={src} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
            </button>
          ))}
          {isEditorMode && canAdd && (
            <button
              type="button"
              aria-label="新增武器圖片"
              onClick={() => pick('add')}
              className="flex aspect-[4/3] items-center justify-center rounded-md border border-dashed border-zinc-700 text-zinc-500 transition-colors hover:border-sky-500/60 hover:text-sky-300"
            >
              <Plus className="size-4" />
            </button>
          )}
        </div>
      )}

      {isEditorMode && srcs.length > 0 && (
        <div className="flex items-center justify-between border-t border-zinc-800 bg-zinc-950/70 px-2.5 py-1.5">
          <button
            type="button"
            onClick={() => pick('replace')}
            className="text-[0.6875rem] font-medium text-sky-400 hover:underline"
          >
            更換這張
          </button>
          <button
            type="button"
            onClick={() => {
              onRemove(current);
              setActive(Math.max(current - 1, 0));
            }}
            className="text-[0.6875rem] text-zinc-500 hover:text-rose-300"
          >
            移除這張
          </button>
        </div>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && file.type.startsWith('image/')) handleFile(file, modeRef.current);
          e.target.value = '';
        }}
      />
    </div>
  );
}

function SectionBlock({
  id,
  icon,
  title,
  count,
  action,
  children,
}: {
  id: string;
  icon: React.ReactNode;
  title: string;
  count?: number;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="panel scroll-mt-28 rounded-2xl p-5 sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-4">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg border border-sky-400/20 bg-sky-400/10">
            {icon}
          </span>
          <h2 className="font-serif text-lg font-bold text-zinc-50">{title}</h2>
          {typeof count === 'number' && (
            <span className="rounded-full bg-zinc-800 px-2 py-0.5 font-mono text-xs text-zinc-400 tabular-nums">
              {count}
            </span>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function EmptyState({
  text,
  actionLabel,
  onAction,
}: {
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 px-4 py-8 text-center">
      <p className="text-xs text-zinc-500">{text}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-3 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-500/60"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

function InfoTile({
  label,
  value,
  multiline = false,
  mono = false,
}: {
  label: string;
  value?: string;
  multiline?: boolean;
  mono?: boolean;
}) {
  return (
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3.5">
      <div className="text-[0.6875rem] font-medium text-zinc-500">{label}</div>
      <div
        className={cn(
          'mt-1 text-sm text-zinc-200',
          multiline ? 'whitespace-pre-wrap text-pretty leading-relaxed' : 'truncate font-medium',
          mono && 'font-mono tabular-nums',
          !value && 'text-zinc-600'
        )}
      >
        {value || '—'}
      </div>
    </div>
  );
}

function StatTile({ label, value, unit }: { label: string; value?: string; unit: string }) {
  return (
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5">
      <div className="text-[0.6875rem] text-zinc-500">{label}</div>
      <div className="mt-1 flex items-baseline gap-1 font-mono tabular-nums">
        <span className={cn('font-display text-2xl font-bold', value ? 'text-zinc-50' : 'text-zinc-600')}>
          {value || '—'}
        </span>
        {value && <span className="text-[0.6875rem] text-zinc-500">{unit}</span>}
      </div>
    </div>
  );
}

function MiniSpec({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-lg border p-2.5',
        highlight
          ? 'border-sky-500/30 bg-sky-500/10'
          : 'border-zinc-800/80 bg-zinc-900/60'
      )}
    >
      <div className={cn('text-[0.6875rem] font-medium', highlight ? 'text-sky-300' : 'text-zinc-500')}>
        {label}
      </div>
      <div className="mt-0.5 text-pretty text-xs leading-relaxed text-zinc-200">{value}</div>
    </div>
  );
}
