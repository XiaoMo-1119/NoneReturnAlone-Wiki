import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bot,
  CheckCircle2,
  Compass,
  ExternalLink,
  Flag,
  Gem,
  Home,
  Lock,
  Search,
  RotateCcw,
  Shield,
  Skull,
  Swords,
  Save,
  Unlock,
  Users,
} from 'lucide-react';
import { cn } from './lib/cn';
import {
  checkLocalApiAvailable,
  fetchDatabase,
  loadGitHubConfig,
  saveToGitHub,
  saveToLocalDisk,
  type GitHubConfig,
  type PendingBinaryUpload,
} from './lib/storage';
import type { CharacterRecord, ClassRecord, DesignDatabase, FactionRecord, GuidelineEntry } from './types/schema';
import { AuthSettingsModal } from './components/AuthSettingsModal';
import { RosterPage } from './components/RosterPage';
import { CharacterDetailPage } from './components/CharacterDetailPage';
import { DetailModal } from './components/DetailModal';
import { FactionsPage } from './components/FactionsPage';
import { FactionDetailPage } from './components/FactionDetailPage';
import { FactionTabs } from './components/FactionTabs';
import { AiHubPage } from './components/AiHubPage';
import { HomePage } from './components/HomePage';
import { CommandPalette } from './components/CommandPalette';
import { BrandMark } from './components/ui';
import { ConflictModal } from './components/ConflictModal';
import { buildBonds } from './components/Bonds';
import { ClassesPage } from './components/ClassesPage';
import { GameplayPage } from './components/GameplayPage';
import { EnemiesPage } from './components/EnemiesPage';
import { FatedWeaponsPage } from './components/FatedWeaponsPage';
import { WeaponsPage } from './components/WeaponsPage';
import { heroId, moveHero, resolveFactionId, resolveHeroId } from './lib/heroIds';
import { StarMapPage } from './components/StarMapPage';
import { mergeDatabases, type ConflictChoice, type MergeConflict } from './lib/merge';

type RouteState =
  | { view: 'home' }
  | { view: 'roster'; faction?: string }
  | { view: 'character'; id: string }
  | { view: 'factions' }
  | { view: 'factionsManage' }
  | { view: 'faction'; id: string }
  | { view: 'classes'; cls?: string }
  | { view: 'weapons' }
  | { view: 'fated' }
  | { view: 'enemies' }
  | { view: 'gameplay' }
  | { view: 'starmap' }
  | { view: 'ai' };

type PageRoute = Exclude<RouteState, { view: 'character' }>;

function parseHash(): RouteState {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (!hash || hash === '') return { view: 'home' };
  const parts = hash.split('/');
  if ((parts[0] === 'hero' || parts[0] === 'character') && parts[1]) {
    return { view: 'character', id: resolveHeroId(decodeURIComponent(parts[1])) };
  }
  if (parts[0] === 'heroes' || parts[0] === 'roster') return parts[1] ? { view: 'roster', faction: resolveFactionId(decodeURIComponent(parts[1])) } : { view: 'roster' };
  if (parts[0] === 'factions') return parts[1] === 'manage' ? { view: 'factionsManage' } : { view: 'factions' };
  if (parts[0] === 'weapons') return { view: 'weapons' };
  if (parts[0] === 'fated-weapons') return { view: 'fated' };
  if (parts[0] === 'enemies') return { view: 'enemies' };
  if (parts[0] === 'gameplay') return { view: 'gameplay' };
  if (parts[0] === 'starmap') return { view: 'starmap' };
  if (parts[0] === 'classes') return parts[1] ? { view: 'classes', cls: decodeURIComponent(parts[1]) } : { view: 'classes' };
  if (parts[0] === 'ai') return { view: 'ai' };
  if (parts[0] === 'faction' && parts[1]) {
    return { view: 'faction', id: resolveFactionId(decodeURIComponent(parts[1])) };
  }
  return { view: 'home' };
}

/** 只換網址、不多留瀏覽紀錄；環境不允許時略過 */
function replaceHash(hash: string) {
  try {
    window.history.replaceState(null, '', hash);
  } catch {
    // 網址沒換成不影響畫面
  }
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(parseHash);
  const [db, setDb] = useState<DesignDatabase | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [localAvailable, setLocalAvailable] = useState(false);
  const [ghConfig, setGhConfig] = useState<GitHubConfig>(loadGitHubConfig);
  const [isEditorMode, setIsEditorMode] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const [pendingUploads, setPendingUploads] = useState<Map<string, PendingBinaryUpload>>(new Map());
  const [saving, setSaving] = useState(false);
  const [conflictPrompt, setConflictPrompt] = useState<{
    conflicts: MergeConflict[];
    resolve: (choices: Record<string, ConflictChoice> | null) => void;
  } | null>(null);
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    text: string;
    linkUrl?: string;
    linkLabel?: string;
  } | null>(null);

  // 英雄以彈窗開在目前頁面上方：記住底下是哪一頁（直接開英雄連結時，底下放名冊）
  const pageRouteRef = useRef<PageRoute>({ view: 'roster' });
  const pageHashRef = useRef('#/heroes');
  if (route.view !== 'character') {
    pageRouteRef.current = route;
    // 剛關掉彈窗、網址還沒退回來時，別把英雄網址當成底下那一頁
    if (parseHash().view !== 'character') pageHashRef.current = window.location.hash || '#/';
  }
  const pageRoute = pageRouteRef.current;
  /** 彈窗是從站內打開的（關閉時可用上一頁，不多留一筆瀏覽紀錄） */
  const heroPushed = useRef(false);
  /** 名冊目前篩選後的英雄順序，供彈窗切換上一位／下一位 */
  const [heroOrder, setHeroOrder] = useState<string[]>([]);

  const closeTimer = useRef(0);

  const openHero = useCallback((id: string, order?: string[]) => {
    const hash = `#/hero/${encodeURIComponent(id)}`;
    if (order) setHeroOrder(order);
    if (parseHash().view === 'character') {
      // 彈窗內切換英雄：取代同一筆紀錄，按一次上一頁就能回到原本的頁面
      window.clearTimeout(closeTimer.current);
      replaceHash(hash);
      setRoute({ view: 'character', id });
    } else {
      heroPushed.current = true;
      window.location.hash = hash;
    }
  }, []);

  const closeHero = useCallback(() => {
    // 先關畫面再整理網址：有些環境（例如嵌在別的網頁裡）不允許程式退回上一頁
    setRoute(pageRouteRef.current);
    const restore = () => {
      if (parseHash().view === 'character') replaceHash(pageHashRef.current);
      heroPushed.current = false;
    };
    if (!heroPushed.current) return restore();
    window.history.back();
    closeTimer.current = window.setTimeout(restore, 300);
  }, []);

  const navigate = useCallback((nextHash: string) => {
    const hero = nextHash.match(/^#\/hero\/(.+)$/);
    if (hero) {
      openHero(decodeURIComponent(hero[1]), []);
      return;
    }
    window.location.hash = nextHash;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [openHero]);

  // 成功訊息 8 秒後自動收起；錯誤訊息保留到手動關閉
  useEffect(() => {
    if (toast?.type !== 'success') return;
    const t = window.setTimeout(() => setToast(null), 8000);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Ctrl/Cmd + K 或 "/" 開啟快速搜尋
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === '/' && !typing) {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHash();
      if (next.view !== 'character') heroPushed.current = false;
      setRoute(next);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Boot: detect local dev API and load database.json
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const localOk = await checkLocalApiAvailable();
        const loadedDb = await fetchDatabase(localOk ? undefined : loadGitHubConfig());
        if (!active) return;
        setLocalAvailable(localOk);
        // Automatically enable editor mode only if running locally or if user already verified a GitHub token in this browser
        const cfg = loadGitHubConfig();
        if (localOk || Boolean(cfg.token)) {
          setIsEditorMode(true);
        }
        setDb(loadedDb);
        setSavedSnapshot(JSON.stringify(loadedDb));
      } catch (err) {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : '載入資料失敗');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const hasUnsavedChanges = useMemo(() => {
    if (!db) return false;
    return JSON.stringify(db) !== savedSnapshot || pendingUploads.size > 0;
  }, [db, savedSnapshot, pendingUploads]);

  // Warn before closing tab if unsaved changes exist
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedChanges]);

  const queueUpload = useCallback((upload: PendingBinaryUpload) => {
    setPendingUploads((prev) => {
      const next = new Map(prev);
      next.set(upload.path, upload);
      return next;
    });
  }, []);

  const handleSaveAndPublish = async () => {
    if (!db) return;
    setSaving(true);
    setToast(null);
    try {
      const uploadsList = Array.from(pendingUploads.values());
      if (localAvailable) {
        const res = await saveToLocalDisk(db, uploadsList);
        setSavedSnapshot(JSON.stringify(db));
        setPendingUploads(new Map());
        setToast({
          type: 'success',
          text: `已寫入本機硬碟（共更新 ${res.writtenCount} 個檔案，包含 database.json、llms.txt、AI Markdown 與圖檔）。`,
        });
      } else if (ghConfig.token) {
        const base = JSON.parse(savedSnapshot) as DesignDatabase;
        const mineAtSave = db;
        const resolveConflicts = (conflicts: MergeConflict[]) =>
          new Promise<Record<string, ConflictChoice> | null>((resolve) =>
            setConflictPrompt({
              conflicts,
              resolve: (choices) => {
                setConflictPrompt(null);
                resolve(choices);
              },
            })
          );
        const res = await saveToGitHub(ghConfig, base, db, uploadsList, resolveConflicts);
        setSavedSnapshot(JSON.stringify(res.saved));
        // 換成合併後的版本；存檔期間又改的內容疊加在上面保留
        setDb((prev) =>
          !prev || prev === mineAtSave ? res.saved : mergeDatabases(mineAtSave, prev, res.saved).merged
        );
        // 只移除這次已上傳的圖檔，存檔期間新加入的圖會保留到下次存檔
        setPendingUploads((prev) => {
          const next = new Map(prev);
          for (const u of uploadsList) next.delete(u.path);
          return next;
        });
        setToast({
          type: 'success',
          text: res.mergedRemote
            ? '已推送至 GitHub，並同時合併了其他人剛存的修改。公開網站約 30–60 秒後更新。'
            : '已推送至 GitHub，可以繼續編輯與存檔。公開網站約 30–60 秒後更新。',
          linkUrl: res.commitUrl,
          linkLabel: `查看 Commit (${res.commitSha.slice(0, 7)})`,
        });
      } else {
        setAuthModalOpen(true);
      }
    } catch (err) {
      setToast({
        type: 'error',
        text: err instanceof Error ? err.message : '儲存失敗',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDiscardChanges = () => {
    if (!savedSnapshot) return;
    setDb(JSON.parse(savedSnapshot));
    setPendingUploads(new Map());
    setToast({ type: 'success', text: '已放棄尚未儲存的修改並還原。' });
  };

  // Mutators
  const addCharacter = (char: CharacterRecord) => {
    setDb((prev) =>
      prev ? { ...prev, heroes: [...prev.heroes, { ...char, sortOrder: prev.heroes.length }] } : prev
    );
  };

  const updateCharacter = (updated: CharacterRecord) => {
    const id = heroId(updated.factionId, updated.classType);
    if (!id || (id !== updated.id && db?.heroes.some(c => c.id === id))) {
      setToast({ type: 'error', text: id ? id + ' 已有英雄，每個勢力的同一職業限一人。' : '請選擇勢力與職業。' });
      return false;
    }
    const next = moveHero(updated, id);
    setDb(prev => prev ? {
      ...prev,
      heroes: prev.heroes.map(c => c.id === updated.id ? next : c),
    } : prev);
    if (id !== updated.id && route.view === 'character') {
      setHeroOrder(prev => prev.map(x => x === updated.id ? id : x));
      openHero(id);
    }
    return true;
  };

  const deleteCharacter = (id: string) => {
    setDb((prev) =>
      prev
        ? {
            ...prev,
            heroes: prev.heroes
              .filter((c) => c.id !== id)
              .map((c, idx) => ({ ...c, sortOrder: idx })),
          }
        : prev
    );
  };

  const reorderCharacters = (orderedIds: string[]) => {
    setDb((prev) => {
      if (!prev) return prev;
      const map = new Map(prev.heroes.map((c) => [c.id, c]));
      const nextChars = orderedIds
        .map((id, idx) => {
          const item = map.get(id);
          return item ? { ...item, sortOrder: idx } : null;
        })
        .filter(Boolean) as CharacterRecord[];
      return { ...prev, heroes: nextChars };
    });
  };

  const updateFactions = (nextFactions: FactionRecord[]) => {
    setDb((prev) => (prev ? { ...prev, factions: nextFactions } : prev));
  };

  const updateClass = (rec: ClassRecord) => {
    setDb((prev) => {
      if (!prev) return prev;
      const list = prev.classes || [];
      const exists = list.some((c) => c.id === rec.id);
      return { ...prev, classes: exists ? list.map((c) => (c.id === rec.id ? rec : c)) : [...list, rec] };
    });
  };

  const updatePolicy = (policy: string) => {
    setDb((prev) => (prev ? { ...prev, meta: { ...prev.meta, aiReadingPolicy: policy } } : prev));
  };

  const updateGuidelines = (guidelines: GuidelineEntry[]) => {
    setDb((prev) => (prev ? { ...prev, guidelines } : prev));
  };

  const activeCharacter =
    route.view === 'character' && db
      ? db.heroes.find((c) => c.id === route.id) ?? null
      : null;

  const heroSequence = useMemo(() => {
    if (!db) return [];
    const byId = new Map(db.heroes.map((c) => [c.id, c]));
    const listed = heroOrder.map((id) => byId.get(id)).filter((c): c is CharacterRecord => Boolean(c));
    // 不是從名冊點開（或已不在篩選結果內）時，用全部英雄的順序
    return route.view === 'character' && listed.some((c) => c.id === route.id)
      ? listed
      : [...db.heroes].sort((a, b) => a.sortOrder - b.sortOrder);
  }, [db, heroOrder, route]);
  const heroIndex = activeCharacter ? heroSequence.findIndex((c) => c.id === activeCharacter.id) : -1;
  const prevHero = heroIndex > 0 ? heroSequence[heroIndex - 1] : null;
  const nextHero = heroIndex >= 0 ? heroSequence[heroIndex + 1] ?? null : null;

  const bonds = db
    ? buildBonds(
        db.factions,
        db.classes || [],
        db.heroes,
        (f) => updateFactions(db.factions.map((x) => (x.id === f.id ? f : x))),
        updateClass
      )
    : [];

  const canEdit = localAvailable || Boolean(ghConfig.token);

  const unsavedBar = (
    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6">
      <div className="flex items-center gap-2 text-xs text-sky-100">
        <span className="size-2 rounded-full bg-sky-400" />
        <span>
          有尚未發布的修改
          {pendingUploads.size > 0 ? `（含 ${pendingUploads.size} 張待上傳圖檔）` : ''}
          。儲存時會同步自動更新 <code className="text-sky-300">llms.txt</code> 與所有英雄 AI
          文件。
        </span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={handleDiscardChanges}
          className="inline-flex items-center gap-1 rounded-lg border border-sky-400/30 px-2.5 py-1 text-xs font-medium text-sky-200 hover:bg-sky-900/60"
        >
          <RotateCcw className="size-3.5" />
          放棄變更
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveAndPublish}
          className="inline-flex items-center gap-1.5 rounded-lg bg-sky-400 px-3.5 py-1.5 text-xs font-bold text-zinc-950 hover:bg-sky-300 disabled:opacity-50"
        >
          <Save className="size-3.5" />
          {saving
            ? '儲存與同步中...'
            : localAvailable
              ? '寫入本機檔案'
              : '儲存並推送至 GitHub'}
        </button>
      </div>
    </div>
  );
  /** 詳細彈窗蓋住頁面時，把同一條提示放到彈窗底部 */
  const modalBanner =
    isEditorMode && hasUnsavedChanges ? <div className="border-t border-sky-500/30 bg-sky-950/90">{unsavedBar}</div> : undefined;

  return (
    <div className="flex min-h-dvh flex-col text-zinc-100">
      <div className="codex-backdrop" aria-hidden="true" />

      {/* Top Navbar */}
      <header
        className={cn(
          'sticky top-0 z-30 border-b transition-colors duration-300',
          scrolled || pageRoute.view !== 'home'
            ? 'border-white/5 bg-zinc-950/80 backdrop-blur-md'
            : 'border-transparent bg-transparent'
        )}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3 lg:gap-6">
            <button
              type="button"
              onClick={() => navigate('#/')}
              className="group flex shrink-0 items-center"
              aria-label="回到首頁"
            >
              <BrandMark className="size-11 drop-shadow-[0_0_10px_rgba(34,211,238,0.35)] transition-transform duration-300 group-hover:scale-110" />
            </button>

            <nav aria-label="主導覽" className="hidden items-center md:flex lg:gap-0.5">
              <NavTab
                active={pageRoute.view === 'home'}
                icon={<Home className="size-5" />}
                label="首頁"
                onClick={() => navigate('#/')}
              />
              <NavTab
                active={pageRoute.view === 'gameplay'}
                icon={<BookOpen className="size-5" />}
                label="玩法"
                onClick={() => navigate('#/gameplay')}
              />
              <NavTab
                active={pageRoute.view === 'classes'}
                icon={<Shield className="size-5" />}
                label="職業"
                onClick={() => navigate('#/classes')}
              />
              <NavTab
                active={pageRoute.view === 'weapons'}
                icon={<Swords className="size-5" />}
                label="武器"
                onClick={() => navigate('#/weapons')}
              />
              <NavTab
                active={pageRoute.view === 'starmap'}
                icon={<Compass className="size-5" />}
                label="星盤"
                onClick={() => navigate('#/starmap')}
              />
              <NavTab
                active={pageRoute.view === 'factions' || pageRoute.view === 'faction' || pageRoute.view === 'factionsManage'}
                icon={<Flag className="size-5" />}
                label="勢力背景"
                onClick={() => navigate('#/factions')}
              />
              <NavTab
                active={pageRoute.view === 'roster'}
                icon={<Users className="size-5" />}
                label="英雄名冊"
                onClick={() => navigate('#/heroes')}
              />
              <NavTab
                active={pageRoute.view === 'fated'}
                icon={<Gem className="size-5" />}
                label="命定武器"
                onClick={() => navigate('#/fated-weapons')}
              />
              <NavTab
                active={pageRoute.view === 'enemies'}
                icon={<Skull className="size-5" />}
                label="敵人"
                onClick={() => navigate('#/enemies')}
              />
              {canEdit && (
                <NavTab
                  active={pageRoute.view === 'ai'}
                  icon={<Bot className="size-5" />}
                  label="AI"
                  onClick={() => navigate('#/ai')}
                />
              )}
            </nav>
          </div>

          {/* Right side: Search + Read-Only / Editor Toggle */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-sm text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-200"
              aria-label="快速搜尋"
            >
              <Search className="size-[1.05rem]" />
              <kbd className={cn('hidden rounded border border-zinc-700 bg-zinc-950 px-1.5 font-mono text-[0.625rem] whitespace-nowrap text-zinc-500', !canEdit && 'min-[2200px]:inline')}>
                Ctrl K
              </kbd>
            </button>

            {canEdit && (
              <button
                type="button"
                onClick={() => setIsEditorMode((v) => !v)}
                className={cn(
                  'hidden items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors sm:inline-flex',
                  isEditorMode
                    ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                )}
                title="快速切換「編輯模式」與「公開訪客預覽模式」"
              >
                {isEditorMode ? <Unlock className="size-[1.05rem]" /> : <Lock className="size-[1.05rem]" />}
                {isEditorMode
                  ? localAvailable
                    ? '本機編輯中'
                    : '線上編輯中'
                  : '訪客預覽中'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-sm font-medium text-zinc-400 hover:border-zinc-700 hover:text-zinc-100"
              aria-label={canEdit ? '儲存設定' : '編輯者登入'}
              title={canEdit ? '儲存設定' : '編輯者登入'}
            >
              <Lock className="size-[1.05rem]" />
              {!canEdit && <span className="whitespace-nowrap">編輯者登入</span>}
            </button>
          </div>
        </div>
      </header>

      {/* Sticky Unsaved Changes Bar (Editor Mode Only) */}
      {isEditorMode && hasUnsavedChanges && (
        <div className="sticky top-16 z-20 border-b border-sky-500/30 bg-sky-950/90 backdrop-blur">
          {unsavedBar}
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4 sm:bottom-6"
        >
          <div
            className={cn(
              'pointer-events-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border px-4 py-3 text-sm shadow-[0_18px_50px_-12px_rgba(0,0,0,0.9)] backdrop-blur-md',
              toast.type === 'success'
                ? 'border-emerald-500/40 bg-[#0c1f1a]/95 text-emerald-100'
                : 'border-rose-500/40 bg-[#24110f]/95 text-rose-100'
            )}
          >
            <div className="flex items-center gap-2">
              {toast.type === 'success' ? (
                <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />
              ) : (
                <AlertCircle className="size-4 shrink-0 text-rose-400" />
              )}
              <span>{toast.text}</span>
              {toast.linkUrl && (
                <a
                  href={toast.linkUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono underline hover:text-white"
                >
                  {toast.linkLabel}
                  <ExternalLink className="size-3" />
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-xs opacity-70 hover:opacity-100"
            >
              關閉
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main key={pageRoute.view === 'faction' ? 'factions' : pageRoute.view === 'roster' ? `r-${pageRoute.faction || ''}` : pageRoute.view} className="mx-auto w-full max-w-7xl flex-1 animate-fade-in px-4 py-6 pb-24 sm:px-6 md:pb-10">
        {loading ? (
          <div className="space-y-4 py-12">
            <div className="h-8 w-48 animate-pulse rounded-lg bg-zinc-900" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-64 animate-pulse rounded-xl bg-zinc-900/70" />
              ))}
            </div>
          </div>
        ) : loadError || !db ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-200">
            載入設計手冊資料失敗：{loadError}
          </div>
        ) : pageRoute.view === 'home' ? (
          <HomePage db={db} pendingUploads={pendingUploads} onNavigate={navigate} showAi={canEdit} />
        ) : pageRoute.view === 'roster' ? (
          <RosterPage
            characters={db.heroes}
            factions={db.factions}
            bonds={bonds}
            isEditorMode={isEditorMode}
            initialFactionFilter={pageRoute.faction || 'ALL'}
            pendingUploads={pendingUploads}
            onSelectCharacter={openHero}
            onAddCharacter={addCharacter}
            onUpdateCharacter={updateCharacter}
            onDeleteCharacter={deleteCharacter}
            onReorderCharacters={reorderCharacters}
            onQueueUpload={queueUpload}
          />
        ) : pageRoute.view === 'classes' ? (
          <ClassesPage
            classes={db.classes || []}
            weapons={db.weapons || []}
            factions={db.factions}
            banner={modalBanner}
            onUpdateWeapon={(w) =>
              setDb((prev) => (prev ? { ...prev, weapons: (prev.weapons || []).map((x) => (x.id === w.id ? w : x)) } : prev))
            }
            pendingUploads={pendingUploads}
            onOpenWeapons={() => navigate('#/weapons')}
            onQueueUpload={queueUpload}
            isEditorMode={isEditorMode}
            onUpdateClass={updateClass}
            selected={pageRoute.cls}
            onSelect={(c) => {
              window.history.replaceState(null, '', `#/classes/${c}`);
              setRoute({ view: 'classes', cls: c });
            }}
          />
        ) : pageRoute.view === 'weapons' ? (
          <WeaponsPage
            weapons={db.weapons || []}
            factions={db.factions}
            banner={modalBanner}
            isEditorMode={isEditorMode}
            pendingUploads={pendingUploads}
            onQueueUpload={queueUpload}
            onUpdateWeapons={(next) => setDb((prev) => (prev ? { ...prev, weapons: next } : prev))}
          />
        ) : pageRoute.view === 'fated' ? (
          <FatedWeaponsPage
            characters={db.heroes}
            factions={db.factions}
            banner={modalBanner}
            isEditorMode={isEditorMode}
            pendingUploads={pendingUploads}
            onOpenHero={(id) => openHero(id, [])}
            onUpdateCharacter={updateCharacter}
            onQueueUpload={queueUpload}
          />
        ) : pageRoute.view === 'gameplay' ? (
          <GameplayPage weapons={db.weapons || []} />
        ) : pageRoute.view === 'enemies' ? (
          <EnemiesPage
            enemies={db.enemies || []}
            weapons={db.weapons || []}
            banner={modalBanner}
            isEditorMode={isEditorMode}
            pendingUploads={pendingUploads}
            onQueueUpload={queueUpload}
            onUpdateEnemies={(next) => setDb((prev) => (prev ? { ...prev, enemies: next } : prev))}
          />
        ) : pageRoute.view === 'starmap' ? (
          <StarMapPage
            starMap={db.factionStarMap}
            factions={db.factions}
            isEditorMode={isEditorMode}
            pendingUploads={pendingUploads}
            onQueueUpload={queueUpload}
            onUpdateStarMap={(next) => setDb((prev) => (prev ? { ...prev, factionStarMap: next } : prev))}
          />
        ) : pageRoute.view === 'factionsManage' ? (
          <FactionsPage
            factions={db.factions}
            characters={db.heroes}
            isEditorMode={isEditorMode}
            pendingUploads={pendingUploads}
            onJumpToFactionRoster={(factionId) =>
              navigate(`#/heroes/${encodeURIComponent(factionId)}`)
            }
            onOpenFaction={(factionId) => navigate(`#/faction/${encodeURIComponent(factionId)}`)}
            onUpdateFactions={updateFactions}
            onQueueUpload={queueUpload}
          />
        ) : pageRoute.view === 'faction' || pageRoute.view === 'factions' ? (
          (() => {
            const sortedFactions = [...db.factions].sort((a, b) => a.sortOrder - b.sortOrder);
            const f = pageRoute.view === 'faction' ? db.factions.find((x) => x.id === pageRoute.id) : sortedFactions[0];
            return f ? (
              <div className="space-y-6">
              <FactionTabs
                factions={sortedFactions}
                current={f.id}
                isEditorMode={isEditorMode}
                onManage={() => navigate('#/factions/manage')}
                onSelect={(id) => {
                  window.history.replaceState(null, '', `#/faction/${encodeURIComponent(id)}`);
                  setRoute({ view: 'faction', id });
                }}
              />
              <FactionDetailPage
                key={f.id}
                embedded
                faction={f}
                factions={db.factions}
                characters={db.heroes}
                isEditorMode={isEditorMode}
                pendingUploads={pendingUploads}
                onUpdateFaction={(next) =>
                  updateFactions(db.factions.map((x) => (x.id === f.id ? next : x)))
                }
                onQueueUpload={queueUpload}
                onNavigate={navigate}
              />
              </div>
            ) : (
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-8 text-center">
                <p className="text-sm text-zinc-300">找不到勢力「{pageRoute.view === 'faction' ? pageRoute.id : ''}」。</p>
                <button
                  type="button"
                  onClick={() => navigate('#/factions')}
                  className="mt-4 rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-zinc-950"
                >
                  返回勢力背景
                </button>
              </div>
            );
          })()
        ) : !canEdit ? (
          <div className="mx-auto max-w-md py-16 text-center">
            <Lock className="mx-auto size-8 text-sky-400" />
            <h1 className="mt-4 font-serif text-2xl font-bold text-zinc-50">此頁僅限編輯者</h1>
            <p className="mt-2 text-sm text-zinc-400">AI 讀取與規範頁只對登入的編輯者開放。</p>
            <div className="mt-6 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-sky-400"
              >
                編輯者登入
              </button>
              <button
                type="button"
                onClick={() => navigate('#/')}
                className="rounded-lg border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
              >
                回到首頁
              </button>
            </div>
          </div>
        ) : (
          <AiHubPage
            db={db}
            isEditorMode={isEditorMode}
            onUpdatePolicy={updatePolicy}
            onUpdateGuidelines={updateGuidelines}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-white/5 bg-zinc-950/60 pb-20 md:pb-0">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-zinc-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-3">
            <BrandMark className="size-7 opacity-80" />
            <div>
              <div className="font-display text-sm font-bold tracking-[0.15em] text-zinc-300">
                {db?.meta.projectName || 'NoneReturnAlone'}
              </div>
              <div>
                設計手冊 {db?.meta.version}
                {db?.meta.updatedAt && (
                  <> · 最後更新 {new Date(db.meta.updatedAt).toLocaleDateString('zh-TW')}</>
                )}
              </div>
            </div>
          </div>
          <nav aria-label="頁尾連結" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            {canEdit && (
              <>
                <a href="./llms.txt" target="_blank" rel="noreferrer" className="font-mono hover:text-sky-300">
                  llms.txt
                </a>
                <a href="./llms-full.txt" target="_blank" rel="noreferrer" className="font-mono hover:text-sky-300">
                  llms-full.txt
                </a>
                <a href="./data/database.json" target="_blank" rel="noreferrer" className="font-mono hover:text-sky-300">
                  database.json
                </a>
              </>
            )}
            <button type="button" onClick={() => setPaletteOpen(true)} className="hover:text-sky-300">
              快速搜尋 <kbd className="font-mono">/</kbd>
            </button>
          </nav>
        </div>
      </footer>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="行動版導覽"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/5 bg-zinc-950/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <div className={cn('grid', canEdit ? 'grid-cols-10' : 'grid-cols-9')}>
          {(
            [
              { key: 'home', hash: '#/', label: '首頁', icon: Home, active: pageRoute.view === 'home' },
              { key: 'gameplay', hash: '#/gameplay', label: '玩法', icon: BookOpen, active: pageRoute.view === 'gameplay' },
              { key: 'classes', hash: '#/classes', label: '職業', icon: Shield, active: pageRoute.view === 'classes' },
              { key: 'weapons', hash: '#/weapons', label: '武器', icon: Swords, active: pageRoute.view === 'weapons' },
              { key: 'starmap', hash: '#/starmap', label: '星盤', icon: Compass, active: pageRoute.view === 'starmap' },
              { key: 'factions', hash: '#/factions', label: '勢力', icon: Flag, active: pageRoute.view === 'factions' || pageRoute.view === 'faction' || pageRoute.view === 'factionsManage' },
              {
                key: 'roster',
                hash: '#/heroes',
                label: '英雄',
                icon: Users,
                active: pageRoute.view === 'roster',
              },
              { key: 'fated', hash: '#/fated-weapons', label: '命定', icon: Gem, active: pageRoute.view === 'fated' },
              { key: 'enemies', hash: '#/enemies', label: '敵人', icon: Skull, active: pageRoute.view === 'enemies' },
              { key: 'ai', hash: '#/ai', label: 'AI', icon: Bot, active: pageRoute.view === 'ai' },
            ] as const
          )
            .filter((item) => item.key !== 'ai' || canEdit)
            .map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => navigate(item.hash)}
              className={cn(
                'relative flex flex-col items-center gap-0.5 py-2.5 text-[0.625rem] font-medium transition-colors',
                item.active ? 'text-sky-300' : 'text-zinc-500'
              )}
            >
              {item.active && (
                <span className="absolute top-0 h-0.5 w-8 rounded-full bg-sky-400 shadow-[0_0_10px_rgba(34,211,238,0.8)]" />
              )}
              <item.icon className="size-5" />
              {item.label}
            </button>
          ))}
        </div>
      </nav>

      {db && route.view === 'character' && (
        <DetailModal
          noun="位英雄"
          label={activeCharacter ? `英雄：${activeCharacter.name || activeCharacter.id}` : '找不到英雄'}
          contentKey={route.id}
          onClose={closeHero}
          onPrev={prevHero ? () => openHero(prevHero.id) : undefined}
          onNext={nextHero ? () => openHero(nextHero.id) : undefined}
          banner={modalBanner}
        >
          {activeCharacter ? (
            <CharacterDetailPage
              key={activeCharacter.id}
              character={activeCharacter}
              factions={db.factions}
              bonds={bonds}
              changelogs={db.changelogs}
              showAiTools={canEdit}
              isEditorMode={isEditorMode}
              pendingUploads={pendingUploads}
              prevChar={prevHero}
              nextChar={nextHero}
              onClose={closeHero}
              onSelectCharacter={openHero}
              onUpdateCharacter={updateCharacter}
              onQueueUpload={queueUpload}
            />
          ) : (
            <div className="p-8 text-center">
              <p className="text-sm text-zinc-300">找不到英雄 ID「{route.id}」。</p>
              <button
                type="button"
                onClick={closeHero}
                className="mt-4 rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-zinc-950"
              >
                返回英雄名冊
              </button>
            </div>
          )}
        </DetailModal>
      )}

      {conflictPrompt && (
        <ConflictModal conflicts={conflictPrompt.conflicts} onDone={conflictPrompt.resolve} />
      )}

      {db && (
        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          db={db}
          pendingUploads={pendingUploads}
          onNavigate={navigate}
          showAi={canEdit}
        />
      )}

      <AuthSettingsModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        localAvailable={localAvailable}
        isEditorMode={isEditorMode}
        ghConfig={ghConfig}
        onUpdateConfig={setGhConfig}
        onToggleEditorMode={setIsEditorMode}
      />
    </div>
  );
}

function NavTab({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'relative inline-flex h-16 items-center gap-1.5 px-1 whitespace-nowrap text-sm font-medium transition-colors lg:px-1.5 lg:text-base xl:px-2',
        active ? 'text-sky-100' : 'text-zinc-400 hover:text-zinc-100'
      )}
    >
      <span className="hidden xl:inline-flex">{icon}</span>
      <span>{label}</span>
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-0 transition-opacity duration-300',
          active ? 'opacity-100' : 'opacity-0'
        )}
      >
        <span className="absolute inset-x-1 -top-1.5 h-3 rounded-full bg-sky-400/50 blur-md" />
        <span className="absolute inset-x-2 top-0 h-px bg-gradient-to-r from-transparent via-sky-300 to-transparent" />
      </span>
    </button>
  );
}
