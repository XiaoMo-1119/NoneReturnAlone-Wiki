import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Compass,
  ExternalLink,
  Flag,
  History,
  Lock,
  RotateCcw,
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
import type { ChangelogEntry, CharacterRecord, DesignDatabase, FactionRecord, GuidelineEntry } from './types/schema';
import { AuthSettingsModal } from './components/AuthSettingsModal';
import { RosterPage } from './components/RosterPage';
import { CharacterDetailPage } from './components/CharacterDetailPage';
import { FactionsPage } from './components/FactionsPage';
import { ChangelogPage } from './components/ChangelogPage';
import { AiHubPage } from './components/AiHubPage';

type RouteState =
  | { view: 'roster'; faction?: string }
  | { view: 'character'; id: string }
  | { view: 'factions' }
  | { view: 'changelog' }
  | { view: 'ai' };

function parseHash(): RouteState {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (!hash || hash === '') return { view: 'roster' };
  const parts = hash.split('/');
  if (parts[0] === 'character' && parts[1]) {
    return { view: 'character', id: decodeURIComponent(parts[1]) };
  }
  if (parts[0] === 'factions') return { view: 'factions' };
  if (parts[0] === 'changelog') return { view: 'changelog' };
  if (parts[0] === 'ai') return { view: 'ai' };
  if (parts[0] === 'faction' && parts[1]) {
    return { view: 'roster', faction: decodeURIComponent(parts[1]) };
  }
  return { view: 'roster' };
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

  const [pendingUploads, setPendingUploads] = useState<Map<string, PendingBinaryUpload>>(new Map());
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    text: string;
    linkUrl?: string;
    linkLabel?: string;
  } | null>(null);

  const navigate = useCallback((nextHash: string) => {
    window.location.hash = nextHash;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    const onHashChange = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Boot: detect local dev API and load database.json
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [localOk, loadedDb] = await Promise.all([
          checkLocalApiAvailable(),
          fetchDatabase(loadGitHubConfig()),
        ]);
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
        const res = await saveToGitHub(ghConfig, db, uploadsList);
        setSavedSnapshot(JSON.stringify(db));
        setPendingUploads(new Map());
        setToast({
          type: 'success',
          text: '已推送單一 Commit 至 GitHub，GitHub Pages 將在約 30–60 秒內自動更新！',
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
      prev ? { ...prev, characters: [...prev.characters, { ...char, sortOrder: prev.characters.length }] } : prev
    );
  };

  const updateCharacter = (updated: CharacterRecord) => {
    setDb((prev) =>
      prev
        ? {
            ...prev,
            characters: prev.characters.map((c) => (c.id === updated.id ? updated : c)),
          }
        : prev
    );
  };

  const deleteCharacter = (id: string) => {
    setDb((prev) =>
      prev
        ? {
            ...prev,
            characters: prev.characters
              .filter((c) => c.id !== id)
              .map((c, idx) => ({ ...c, sortOrder: idx })),
          }
        : prev
    );
  };

  const reorderCharacters = (orderedIds: string[]) => {
    setDb((prev) => {
      if (!prev) return prev;
      const map = new Map(prev.characters.map((c) => [c.id, c]));
      const nextChars = orderedIds
        .map((id, idx) => {
          const item = map.get(id);
          return item ? { ...item, sortOrder: idx } : null;
        })
        .filter(Boolean) as CharacterRecord[];
      return { ...prev, characters: nextChars };
    });
  };

  const updateFactions = (nextFactions: FactionRecord[]) => {
    setDb((prev) => (prev ? { ...prev, factions: nextFactions } : prev));
  };

  const addChangelog = (entry: ChangelogEntry) => {
    setDb((prev) => (prev ? { ...prev, changelogs: [entry, ...prev.changelogs] } : prev));
  };

  const updateChangelogs = (nextLogs: ChangelogEntry[]) => {
    setDb((prev) => (prev ? { ...prev, changelogs: nextLogs } : prev));
  };

  const updatePolicy = (policy: string) => {
    setDb((prev) => (prev ? { ...prev, meta: { ...prev.meta, aiReadingPolicy: policy } } : prev));
  };

  const updateGuidelines = (guidelines: GuidelineEntry[]) => {
    setDb((prev) => (prev ? { ...prev, guidelines } : prev));
  };

  const activeCharacter =
    route.view === 'character' && db
      ? db.characters.find((c) => c.id === route.id) || null
      : null;

  const canEdit = localAvailable || Boolean(ghConfig.token);

  return (
    <div className="min-h-dvh bg-zinc-950 text-zinc-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/90 bg-zinc-950/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => navigate('#/')}
              className="flex items-center gap-2.5 text-left"
            >
              <div className="flex size-8 items-center justify-center rounded-lg border border-sky-500/40 bg-sky-500/15 text-sky-300">
                <Compass className="size-4" />
              </div>
              <div className="hidden sm:block">
                <div className="text-sm font-bold leading-tight text-zinc-100">
                  {db?.meta.projectName || 'NoneReturnAlone'}
                </div>
                <div className="text-[11px] leading-tight text-zinc-500">角色與系統設計手冊</div>
              </div>
            </button>

            <nav aria-label="主導覽" className="flex items-center gap-1">
              <NavTab
                active={route.view === 'roster' || route.view === 'character'}
                icon={<Users className="size-3.5" />}
                label="角色總覽"
                onClick={() => navigate('#/')}
              />
              <NavTab
                active={route.view === 'factions'}
                icon={<Flag className="size-3.5" />}
                label="勢力設定"
                onClick={() => navigate('#/factions')}
              />
              <NavTab
                active={route.view === 'changelog'}
                icon={<History className="size-3.5" />}
                label="修改紀錄"
                onClick={() => navigate('#/changelog')}
              />
              <NavTab
                active={route.view === 'ai'}
                icon={<Bot className="size-3.5" />}
                label="AI 讀取與規範"
                onClick={() => navigate('#/ai')}
              />
            </nav>
          </div>

          {/* Right side: Read-Only / Editor Toggle */}
          <div className="flex items-center gap-2">
            {canEdit && (
              <button
                type="button"
                onClick={() => setIsEditorMode((v) => !v)}
                className={cn(
                  'hidden items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors sm:inline-flex',
                  isEditorMode
                    ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                )}
                title="快速切換「編輯模式」與「公開訪客預覽模式」"
              >
                {isEditorMode ? <Unlock className="size-3.5" /> : <Lock className="size-3.5" />}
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:border-zinc-700 hover:text-zinc-100"
            >
              <Lock className="size-3.5" />
              <span className="hidden md:inline">{canEdit ? '儲存設定' : '編輯者登入'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Sticky Unsaved Changes Bar (Editor Mode Only) */}
      {isEditorMode && hasUnsavedChanges && (
        <div className="sticky top-14 z-20 border-b border-sky-500/30 bg-sky-950/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6">
            <div className="flex items-center gap-2 text-xs text-sky-100">
              <span className="size-2 rounded-full bg-sky-400" />
              <span>
                有尚未發布的修改
                {pendingUploads.size > 0 ? `（含 ${pendingUploads.size} 張待上傳圖檔）` : ''}
                。儲存時會同步自動更新 <code className="text-sky-300">llms.txt</code> 與所有角色 AI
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
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6">
          <div
            className={cn(
              'flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs',
              toast.type === 'success'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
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
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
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
        ) : route.view === 'roster' ? (
          <RosterPage
            characters={db.characters}
            factions={db.factions}
            isEditorMode={isEditorMode}
            initialFactionFilter={route.faction || 'ALL'}
            pendingUploads={pendingUploads}
            onSelectCharacter={(id) => navigate(`#/character/${encodeURIComponent(id)}`)}
            onAddCharacter={addCharacter}
            onUpdateCharacter={updateCharacter}
            onDeleteCharacter={deleteCharacter}
            onReorderCharacters={reorderCharacters}
            onQueueUpload={queueUpload}
          />
        ) : route.view === 'character' ? (
          activeCharacter ? (
            <CharacterDetailPage
              character={activeCharacter}
              allCharacters={db.characters}
              factions={db.factions}
              changelogs={db.changelogs}
              isEditorMode={isEditorMode}
              pendingUploads={pendingUploads}
              onBack={() => navigate('#/')}
              onSelectCharacter={(id) => navigate(`#/character/${encodeURIComponent(id)}`)}
              onUpdateCharacter={updateCharacter}
              onAddChangelog={addChangelog}
              onQueueUpload={queueUpload}
            />
          ) : (
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-8 text-center">
              <p className="text-sm text-zinc-300">找不到角色 ID「{route.id}」。</p>
              <button
                type="button"
                onClick={() => navigate('#/')}
                className="mt-4 rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-zinc-950"
              >
                返回角色總覽
              </button>
            </div>
          )
        ) : route.view === 'factions' ? (
          <FactionsPage
            factions={db.factions}
            characters={db.characters}
            isEditorMode={isEditorMode}
            pendingUploads={pendingUploads}
            onJumpToFactionRoster={(factionId) =>
              navigate(`#/faction/${encodeURIComponent(factionId)}`)
            }
            onUpdateFactions={updateFactions}
            onQueueUpload={queueUpload}
          />
        ) : route.view === 'changelog' ? (
          <ChangelogPage
            changelogs={db.changelogs}
            isEditorMode={isEditorMode}
            onUpdateChangelogs={updateChangelogs}
          />
        ) : (
          <AiHubPage
            db={db}
            isEditorMode={isEditorMode}
            onUpdatePolicy={updatePolicy}
            onUpdateGuidelines={updateGuidelines}
          />
        )}
      </main>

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
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
        active
          ? 'bg-zinc-800 text-zinc-100'
          : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
      )}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
