import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  History,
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
  User,
  Zap,
} from 'lucide-react';
import { cn } from '../lib/cn';
import { renderCharacterMarkdown } from '../lib/aiExport';
import { prepareImageUpload, type PendingBinaryUpload } from '../lib/storage';
import {
  DESIGN_STATUS_OPTIONS,
  GENDER_OPTIONS,
  IMAGE_CATEGORY_OPTIONS,
  ROLE_OPTIONS,
  SKILL_TYPE_OPTIONS,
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
  type RoleType,
  type SkillRecord,
  type SkillType,
  type TalentRecord,
  type UpgradeRecord,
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
  RoleBadge,
  StatusBadge,
} from './ui';

const SECTION_LINKS = [
  { id: 'sec-gallery', label: '圖庫' },
  { id: 'sec-profile', label: '人物設定' },
  { id: 'sec-stats', label: '基礎數值' },
  { id: 'sec-weapons', label: '武器設計' },
  { id: 'sec-skills', label: '基礎技能' },
  { id: 'sec-talents', label: '局外天賦' },
  { id: 'sec-upgrades', label: '局內強化' },
  { id: 'sec-drafts', label: '靈感草稿' },
  { id: 'sec-logs', label: '修改紀錄' },
];

export function CharacterDetailPage({
  character,
  allCharacters,
  factions,
  changelogs,
  isEditorMode,
  pendingUploads,
  onBack,
  onSelectCharacter,
  onUpdateCharacter,
  onAddChangelog,
  onQueueUpload,
}: {
  character: CharacterRecord;
  allCharacters: CharacterRecord[];
  factions: FactionRecord[];
  changelogs: ChangelogEntry[];
  isEditorMode: boolean;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onBack: () => void;
  onSelectCharacter: (id: string) => void;
  onUpdateCharacter: (char: CharacterRecord) => void;
  onAddChangelog: (entry: ChangelogEntry) => void;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
}) {
  const faction = factions.find((f) => f.id === character.factionId);
  const accent = faction?.accentColor || '#38bdf8';

  const sortedAll = useMemo(
    () => [...allCharacters].sort((a, b) => a.sortOrder - b.sortOrder),
    [allCharacters]
  );
  const currentIndex = sortedAll.findIndex((c) => c.id === character.id);
  const prevChar = currentIndex > 0 ? sortedAll[currentIndex - 1] : null;
  const nextChar = currentIndex < sortedAll.length - 1 ? sortedAll[currentIndex + 1] : null;

  const relatedLogs = useMemo(
    () =>
      changelogs.filter(
        (l) => l.target === character.id || (character.name && l.target.includes(character.name))
      ),
    [changelogs, character.id, character.name]
  );

  const [copiedAi, setCopiedAi] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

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
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logDraft, setLogDraft] = useState<ChangelogEntry>({
    id: '',
    version: '',
    target: character.id,
    item: '',
    before: '',
    after: '',
    reason: '',
    status: '初稿完成',
    date: new Date().toISOString().slice(0, 10).replace(/-/g, '/'),
  });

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

  const handleQuickCoverUpload = async (file: File) => {
    const up = await prepareImageUpload(file, 'characters', `${character.id}-cover`);
    onQueueUpload(up);
    const newImg: CharacterImage = {
      id: `img-${Date.now().toString(36)}`,
      path: up.path,
      label: `${character.name || character.id} 封面立繪`,
      category: '立繪',
      note: '',
    };
    onUpdateCharacter({
      ...character,
      coverImage: up.path,
      gallery: [newImg, ...character.gallery],
    });
  };

  const scrollToSection = (id: string) => {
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

  const coverSrc = resolveAssetUrl(character.coverImage, pendingUploads);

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
      <div className="sticky top-14 z-20 -mx-4 border-b border-zinc-800/90 bg-zinc-950/95 px-4 py-2.5 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-zinc-100"
            >
              <ArrowLeft className="size-3.5" />
              角色總覽
            </button>
            <div className="hidden items-center gap-1 sm:flex">
              <button
                type="button"
                disabled={!prevChar}
                onClick={() => prevChar && onSelectCharacter(prevChar.id)}
                title={prevChar ? `上一位：${prevChar.id} ${prevChar.name}` : undefined}
                aria-label="上一位角色"
                className="rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 hover:text-zinc-100 disabled:opacity-30"
              >
                <ChevronLeft className="size-3.5" />
              </button>
              <button
                type="button"
                disabled={!nextChar}
                onClick={() => nextChar && onSelectCharacter(nextChar.id)}
                title={nextChar ? `下一位：${nextChar.id} ${nextChar.name}` : undefined}
                aria-label="下一位角色"
                className="rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 hover:text-zinc-100 disabled:opacity-30"
              >
                <ChevronRight className="size-3.5" />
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
                className="rounded-md px-2 py-1 text-xs font-medium text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
              >
                {s.label}
              </button>
            ))}
          </nav>

          {/* AI Export shortcuts */}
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
        </div>
      </div>

      {/* HERO CARD */}
      <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/70">
        <div className="h-1.5 w-full" style={{ backgroundColor: accent }} />
        <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-[240px_1fr]">
          {/* Cover Portrait */}
          <div className="space-y-2.5">
            <div
              onClick={() => {
                if (coverSrc) {
                  const idx = character.gallery.findIndex((g) => g.path === character.coverImage);
                  setLightboxIdx(idx >= 0 ? idx : 0);
                }
              }}
              className={cn(
                'relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950',
                coverSrc && 'cursor-zoom-in'
              )}
            >
              {coverSrc ? (
                <img
                  src={coverSrc}
                  alt={character.name || character.id}
                  className="size-full object-cover object-top"
                />
              ) : (
                <div className="flex size-full flex-col items-center justify-center gap-2 p-4 text-center">
                  <span className="font-mono text-4xl font-bold opacity-35" style={{ color: accent }}>
                    {character.id}
                  </span>
                  <span className="text-xs text-zinc-500">尚未上傳角色立繪</span>
                </div>
              )}
            </div>

            {isEditorMode && (
              <ImageDropzone
                compact
                label={coverSrc ? '更換封面立繪' : '上傳封面立繪'}
                onFile={handleQuickCoverUpload}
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
                        <span className="size-2 rounded-full" style={{ backgroundColor: accent }} />
                        {faction.name}
                      </span>
                    )}
                    <RoleBadge role={character.primaryRole} />
                    <RoleBadge role={character.secondaryRole} subtle />
                    <StatusBadge status={character.status} />
                    {character.gender && (
                      <span className="rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5 font-mono text-xs text-zinc-400">
                        {character.gender}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-baseline gap-3 pt-1">
                    <h1 className="text-balance text-3xl font-bold text-zinc-100">
                      {character.name || '（未命名角色）'}
                    </h1>
                    {character.englishName && (
                      <span className="font-mono text-lg text-zinc-400">{character.englishName}</span>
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
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-800/90 bg-zinc-950/60 p-3.5 sm:grid-cols-4">
                <div>
                  <div className="text-[11px] text-zinc-500">職階</div>
                  <div className="mt-0.5 text-sm font-semibold text-zinc-100">
                    {character.classTitle || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-zinc-500">預設武器</div>
                  <div className="mt-0.5 text-sm font-semibold text-zinc-100">
                    {character.defaultWeapon || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-zinc-500">專屬資源</div>
                  <div className="mt-0.5 text-sm font-semibold text-zinc-100">
                    {character.stats.uniqueResource || '—'}
                    {character.stats.resourceMax ? ` (上限 ${character.stats.resourceMax})` : ''}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-zinc-500">種族 / 身高</div>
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
                <div className="flex items-start gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950/80 px-4 py-3">
                  <Quote className="mt-0.5 size-4 shrink-0 text-sky-400" />
                  <p className="text-pretty text-sm italic text-zinc-200">{character.profile.quote}</p>
                </div>
              )}
            </div>

            {/* Quick Counts Summary */}
            <div className="flex flex-wrap items-center gap-2 border-t border-zinc-800/80 pt-3 text-xs text-zinc-400 tabular-nums">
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
                圖庫 <strong className="text-zinc-100">{character.gallery.length}</strong>
              </span>
              <span className="rounded-md bg-zinc-950 px-2.5 py-1 ring-1 ring-zinc-800">
                靈感草稿 <strong className="text-zinc-100">{character.drafts.length}</strong>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 1: VISUAL GALLERY */}
      <SectionBlock
        id="sec-gallery"
        icon={<ImageIcon className="size-4 text-sky-400" />}
        title="視覺圖庫與參考設定圖"
        count={character.gallery.length}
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
                    category: '立繪',
                    note: '',
                  },
                  setAsCover: !character.coverImage,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-sky-400"
            >
              <Plus className="size-3.5" />
              上傳圖檔
            </button>
          )
        }
      >
        {character.gallery.length === 0 ? (
          <EmptyState
            text="此角色尚未上傳任何設定圖、立繪或三視圖。"
            actionLabel={isEditorMode ? '立即上傳第一張圖' : undefined}
            onAction={() =>
              setImageModal({
                index: null,
                draft: {
                  id: `img-${Date.now().toString(36)}`,
                  path: '',
                  label: '',
                  category: '立繪',
                  note: '',
                },
                setAsCover: true,
              })
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {character.gallery.map((img, idx) => {
              const src = resolveAssetUrl(img.path, pendingUploads);
              const isCover = character.coverImage === img.path;
              return (
                <div
                  key={img.id}
                  className="group overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950"
                >
                  <div
                    onClick={() => setLightboxIdx(idx)}
                    className="relative aspect-square cursor-zoom-in overflow-hidden bg-zinc-900"
                  >
                    <img
                      src={src}
                      alt={img.label}
                      loading="lazy"
                      className="size-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                    <span className="absolute top-2 left-2 rounded bg-zinc-950/85 px-1.5 py-0.5 text-[10px] font-medium text-zinc-200 ring-1 ring-zinc-700">
                      {img.category}
                    </span>
                    {isCover && (
                      <span className="absolute top-2 right-2 inline-flex items-center gap-0.5 rounded bg-sky-500/90 px-1.5 py-0.5 text-[10px] font-bold text-zinc-950">
                        <Star className="size-2.5 fill-current" />
                        封面
                      </span>
                    )}
                  </div>
                  <div className="space-y-1 p-2.5">
                    <div className="truncate text-xs font-medium text-zinc-200">
                      {img.label || '未命名圖片'}
                    </div>
                    {img.note && <p className="line-clamp-1 text-[11px] text-zinc-500">{img.note}</p>}
                    {isEditorMode && (
                      <div className="flex items-center justify-between gap-1 pt-1">
                        {!isCover ? (
                          <button
                            type="button"
                            onClick={() => onUpdateCharacter({ ...character, coverImage: img.path })}
                            className="text-[11px] font-medium text-sky-400 hover:underline"
                          >
                            設為封面
                          </button>
                        ) : (
                          <span className="text-[11px] text-zinc-500">目前封面</span>
                        )}
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label="編輯圖片資訊"
                            onClick={() =>
                              setImageModal({ index: idx, draft: { ...img }, setAsCover: isCover })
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
                                  const nextGallery = character.gallery.filter((_, i) => i !== idx);
                                  onUpdateCharacter({
                                    ...character,
                                    gallery: nextGallery,
                                    coverImage:
                                      character.coverImage === img.path
                                        ? nextGallery[0]?.path || ''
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

      {/* SECTION 4: WEAPONS */}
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
            {character.weapons.map((w, idx) => (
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

                {(w.lmbCombo ||
                  w.chargeAttack ||
                  w.rmbAction ||
                  w.rAction ||
                  w.guardAttack ||
                  w.enhancedMove) && (
                  <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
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
                )}

                {w.notes && <p className="mt-2.5 text-xs text-zinc-400">備註：{w.notes}</p>}
              </div>
            ))}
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
                            <span className="rounded bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                              {sk.type}
                            </span>
                          )}
                          <StatusBadge status={sk.status} />
                          {sk.sourceVersion && (
                            <span className="font-mono text-[11px] text-zinc-500">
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
                      {metrics.map((m) => (
                        <span
                          key={m.k}
                          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs tabular-nums"
                        >
                          <span className="text-zinc-500">{m.k}</span>
                          <span className="font-mono font-semibold text-zinc-100">{m.v}</span>
                        </span>
                      ))}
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
                          <span className="font-mono text-[11px] font-semibold text-sky-400">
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
                        <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-zinc-500">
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
                      <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300">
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
                <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-zinc-500">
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
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium text-amber-200">
                        {d.category}
                      </span>
                    )}
                    {d.source && (
                      <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[11px] text-zinc-400">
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

      {/* SECTION 9: RELATED CHANGELOGS */}
      <SectionBlock
        id="sec-logs"
        icon={<History className="size-4 text-sky-400" />}
        title="此角色相關修改紀錄"
        count={relatedLogs.length}
        action={
          isEditorMode && (
            <button
              type="button"
              onClick={() => {
                setLogDraft({
                  id: `log-${Date.now().toString(36)}`,
                  version: 'V1.2',
                  target: character.id,
                  item: '',
                  before: '',
                  after: '',
                  reason: '',
                  status: '初稿完成',
                  date: new Date().toISOString().slice(0, 10).replace(/-/g, '/'),
                });
                setLogModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-sky-500/60"
            >
              <Plus className="size-3.5" />
              新增修改紀錄
            </button>
          )
        }
      >
        {relatedLogs.length === 0 ? (
          <EmptyState text="尚無標記到此角色的修改紀錄。" />
        ) : (
          <div className="space-y-2">
            {relatedLogs.map((l) => (
              <div
                key={l.id}
                className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-3.5 py-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  {l.version && (
                    <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono font-semibold text-zinc-200">
                      {l.version}
                    </span>
                  )}
                  <span className="font-semibold text-zinc-100">{l.item}</span>
                  <StatusBadge status={l.status} />
                  {l.date && <span className="font-mono text-zinc-500">{l.date}</span>}
                </div>
                <p className="mt-1 text-zinc-300">
                  {l.before ? `${l.before} → ` : ''}
                  {l.after}
                </p>
                {l.reason && <p className="mt-0.5 text-zinc-500">理由：{l.reason}</p>}
              </div>
            ))}
          </div>
        )}
      </SectionBlock>

      {/* ================= LIGHTBOX ================= */}
      {lightboxIdx !== null && character.gallery[lightboxIdx] && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightboxIdx(null)}
        >
          <div
            className="relative flex max-h-[92dvh] max-w-5xl flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={resolveAssetUrl(character.gallery[lightboxIdx].path, pendingUploads)}
              alt={character.gallery[lightboxIdx].label}
              className="max-h-[80dvh] rounded-xl border border-zinc-800 object-contain"
            />
            <div className="mt-3 flex w-full items-center justify-between gap-4 rounded-lg bg-zinc-900/90 px-4 py-2 text-xs text-zinc-200">
              <div>
                <span className="mr-2 rounded bg-zinc-800 px-1.5 py-0.5 text-[11px]">
                  {character.gallery[lightboxIdx].category}
                </span>
                <span className="font-semibold">{character.gallery[lightboxIdx].label}</span>
                {character.gallery[lightboxIdx].note && (
                  <span className="ml-2 text-zinc-400">· {character.gallery[lightboxIdx].note}</span>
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
                  {lightboxIdx + 1} / {character.gallery.length}
                </span>
                <button
                  type="button"
                  disabled={lightboxIdx === character.gallery.length - 1}
                  onClick={() =>
                    setLightboxIdx((i) =>
                      i !== null && i < character.gallery.length - 1 ? i + 1 : i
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
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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
            <Field label="主定位">
              <select
                className={inputClass}
                value={heroDraft.primaryRole}
                onChange={(e) =>
                  setHeroDraft({ ...heroDraft, primaryRole: e.target.value as RoleType })
                }
              >
                <option value="">無</option>
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="副定位">
              <select
                className={inputClass}
                value={heroDraft.secondaryRole}
                onChange={(e) =>
                  setHeroDraft({ ...heroDraft, secondaryRole: e.target.value as RoleType })
                }
              >
                <option value="">無</option>
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </Field>
          </div>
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
                value={heroDraft.gender}
                onChange={(e) =>
                  setHeroDraft({ ...heroDraft, gender: e.target.value as GenderType })
                }
              >
                <option value="">未定</option>
                {GENDER_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g}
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

      {/* Gallery Image Upload / Edit Modal */}
      <Modal
        open={Boolean(imageModal)}
        onClose={() => setImageModal(null)}
        title={imageModal?.index === null ? '上傳角色圖片' : '編輯圖片資訊'}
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
                const up = await prepareImageUpload(file, 'characters', `${character.id}-img`);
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
                  placeholder="例如：雅典娜 三視圖 V2"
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

      {/* Weapon Modal */}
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
              <Field label="預設鍵" hint="Q/E/M4/M5/R/RMB">
                <input
                  className={cn(inputClass, 'font-mono')}
                  value={skillModal.draft.keybind}
                  onChange={(e) =>
                    setSkillModal({
                      ...skillModal,
                      draft: { ...skillModal.draft, keybind: e.target.value },
                    })
                  }
                />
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

      {/* Add Changelog Modal */}
      <Modal
        open={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        title={`新增修改紀錄｜${character.id} ${character.name}`}
        footer={
          <>
            <button
              type="button"
              onClick={() => setLogModalOpen(false)}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-sm text-zinc-200"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                onAddChangelog(logDraft);
                setLogModalOpen(false);
              }}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
            >
              加入修改紀錄
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="版本">
              <input
                className={cn(inputClass, 'font-mono')}
                value={logDraft.version}
                onChange={(e) => setLogDraft({ ...logDraft, version: e.target.value })}
              />
            </Field>
            <Field label="狀態">
              <select
                className={inputClass}
                value={logDraft.status}
                onChange={(e) =>
                  setLogDraft({ ...logDraft, status: e.target.value as DesignStatus })
                }
              >
                {DESIGN_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="日期">
              <input
                className={cn(inputClass, 'font-mono')}
                value={logDraft.date}
                onChange={(e) => setLogDraft({ ...logDraft, date: e.target.value })}
              />
            </Field>
          </div>
          <Field label="修改項目">
            <input
              className={inputClass}
              value={logDraft.item}
              onChange={(e) => setLogDraft({ ...logDraft, item: e.target.value })}
              placeholder="例如：E 技能冷卻與嘲諷時間調整"
            />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="修改前">
              <textarea
                rows={2}
                className={inputClass}
                value={logDraft.before}
                onChange={(e) => setLogDraft({ ...logDraft, before: e.target.value })}
              />
            </Field>
            <Field label="修改後">
              <textarea
                rows={2}
                className={inputClass}
                value={logDraft.after}
                onChange={(e) => setLogDraft({ ...logDraft, after: e.target.value })}
              />
            </Field>
          </div>
          <Field label="設計理由">
            <textarea
              rows={2}
              className={inputClass}
              value={logDraft.reason}
              onChange={(e) => setLogDraft({ ...logDraft, reason: e.target.value })}
            />
          </Field>
        </div>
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
      className="scroll-mt-28 rounded-2xl border border-zinc-800/90 bg-zinc-900/50 p-5"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {icon}
          <h2 className="text-base font-bold text-zinc-100">{title}</h2>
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
      <div className="text-[11px] font-medium text-zinc-500">{label}</div>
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
      <div className="text-[11px] text-zinc-500">{label}</div>
      <div className="mt-1 flex items-baseline gap-1 font-mono tabular-nums">
        <span className={cn('text-xl font-bold', value ? 'text-zinc-100' : 'text-zinc-600')}>
          {value || '—'}
        </span>
        {value && <span className="text-[11px] text-zinc-500">{unit}</span>}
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
      <div className={cn('text-[11px] font-medium', highlight ? 'text-sky-300' : 'text-zinc-500')}>
        {label}
      </div>
      <div className="mt-0.5 text-pretty text-xs leading-relaxed text-zinc-200">{value}</div>
    </div>
  );
}
