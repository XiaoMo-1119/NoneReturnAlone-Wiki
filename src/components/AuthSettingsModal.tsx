import React, { useState } from 'react';
import { CheckCircle2, ExternalLink, HardDrive, KeyRound, Lock, ShieldCheck, AlertCircle } from 'lucide-react';
import {
  clearGitHubToken,
  saveGitHubConfig,
  verifyGitHubConnection,
  type GitHubConfig,
} from '../lib/storage';
import { Field, inputClass, Modal } from './ui';

export function AuthSettingsModal({
  open,
  onClose,
  localAvailable,
  isEditorMode,
  ghConfig,
  onUpdateConfig,
  onToggleEditorMode,
}: {
  open: boolean;
  onClose: () => void;
  localAvailable: boolean;
  isEditorMode: boolean;
  ghConfig: GitHubConfig;
  onUpdateConfig: (cfg: GitHubConfig) => void;
  onToggleEditorMode: (enabled: boolean) => void;
}) {
  const [draft, setDraft] = useState<GitHubConfig>(ghConfig);
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  React.useEffect(() => {
    if (open) {
      setDraft(ghConfig);
      setStatusMsg(null);
    }
  }, [open, ghConfig]);

  const handleTestAndSave = async () => {
    setTesting(true);
    setStatusMsg(null);
    const result = await verifyGitHubConnection(draft);
    setTesting(false);
    setStatusMsg({ ok: result.ok, text: result.message });
    if (result.ok) {
      saveGitHubConfig(draft);
      onUpdateConfig(draft);
      onToggleEditorMode(true);
    }
  };

  const handleLogout = () => {
    clearGitHubToken();
    const next = { ...draft, token: '' };
    setDraft(next);
    onUpdateConfig(next);
    onToggleEditorMode(false);
    setStatusMsg({ ok: true, text: '已清除本機瀏覽器中的 Token 並切換回純瀏覽模式。' });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="編輯者模式與儲存設定"
      subtitle="公開訪客預設僅能瀏覽。只有你本人透過本機環境或 GitHub Token 驗證後才能新增、編輯與上傳圖片。"
      maxWidth="max-w-xl"
    >
      <div className="space-y-5">
        {/* Local Mode Banner */}
        <div className="rounded-lg border border-zinc-800 bg-zinc-950/80 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-lg bg-zinc-800 p-2 text-sky-400">
                <HardDrive className="size-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-zinc-100">本機開發模式（直寫硬碟）</h3>
                  <span
                    className={
                      localAvailable
                        ? 'rounded bg-emerald-500/15 px-1.5 py-0.5 text-[0.6875rem] font-medium text-emerald-300'
                        : 'rounded bg-zinc-800 px-1.5 py-0.5 text-[0.6875rem] text-zinc-400'
                    }
                  >
                    {localAvailable ? '已偵測到本機伺服器' : '未啟動本機伺服器'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-zinc-400">
                  {localAvailable
                    ? '目前正在本機 Vite 伺服器運行，開啟編輯模式後按「儲存」會直接覆寫 public/data 與圖片檔，不需要 GitHub Token。'
                    : '目前為靜態網頁（例如 GitHub Pages），若要線上直接儲存變更請使用下方 GitHub Token。'}
                </p>
              </div>
            </div>
            {localAvailable && (
              <button
                type="button"
                onClick={() => {
                  onToggleEditorMode(!isEditorMode);
                  onClose();
                }}
                className={
                  isEditorMode
                    ? 'shrink-0 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700'
                    : 'shrink-0 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-sky-400'
                }
              >
                {isEditorMode ? '切回訪客瀏覽' : '開啟本機編輯'}
              </button>
            )}
          </div>
        </div>

        {/* GitHub Online Mode */}
        <div className="space-y-4 rounded-lg border border-zinc-800 bg-zinc-950/80 p-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded-lg bg-zinc-800 p-2 text-sky-400">
              <KeyRound className="size-4" />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-zinc-100">GitHub Pages 線上直編（GitHub API）</h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                Token 僅儲存在你目前瀏覽器的 <code className="text-zinc-300">localStorage</code>，絕不會寫入程式碼。
                存檔時會自動將 <code className="text-zinc-300">database.json</code>、圖片、
                <code className="text-zinc-300">llms.txt</code> 與角色 Markdown 合併成單一 Commit 推送至 GitHub。
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="GitHub 帳號 (Owner)">
              <input
                className={inputClass}
                value={draft.owner}
                onChange={(e) => setDraft({ ...draft, owner: e.target.value.trim() })}
                placeholder="XiaoMo-1119"
              />
            </Field>
            <Field label="儲存庫名稱 (Repo)">
              <input
                className={inputClass}
                value={draft.repo}
                onChange={(e) => setDraft({ ...draft, repo: e.target.value.trim() })}
                placeholder="NoneReturnAlone-Wiki"
              />
            </Field>
            <Field label="分支 (Branch)">
              <input
                className={inputClass}
                value={draft.branch}
                onChange={(e) => setDraft({ ...draft, branch: e.target.value.trim() })}
                placeholder="main"
              />
            </Field>
          </div>

          <Field
            label="GitHub Fine-grained Personal Access Token"
            hint="只需勾選該 Repo 的 Contents: Read and write"
          >
            <input
              type="password"
              className={inputClass}
              value={draft.token}
              onChange={(e) => setDraft({ ...draft, token: e.target.value.trim() })}
              placeholder="github_pat_..."
              autoComplete="off"
            />
          </Field>

          <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
            <a
              href="https://github.com/settings/personal-access-tokens/new"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 hover:underline"
            >
              前往 GitHub 建立專用 Fine-grained Token
              <ExternalLink className="size-3" />
            </a>
            <span className="inline-flex items-center gap-1 text-zinc-500">
              <ShieldCheck className="size-3.5" />
              僅此瀏覽器可見
            </span>
          </div>

          {statusMsg && (
            <div
              className={
                statusMsg.ok
                  ? 'flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200'
                  : 'flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200'
              }
            >
              {statusMsg.ok ? (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" />
              ) : (
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-400" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {ghConfig.token ? (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
              >
                <Lock className="size-3.5" />
                登出並清除 Token
              </button>
            ) : (
              <span />
            )}

            <button
              type="button"
              disabled={testing || !draft.token}
              onClick={handleTestAndSave}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {testing ? '驗證連線中...' : '驗證並啟用線上編輯模式'}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
