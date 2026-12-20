import type { DesignDatabase } from '../types/schema';
import { buildAllTextFiles } from './aiExport';

export interface GitHubConfig {
  owner: string;
  repo: string;
  branch: string;
  token: string;
  publicPrefix: string; // default "public"
}

export interface PendingBinaryUpload {
  path: string; // relative to public/, e.g. "images/characters/M001-1234.webp"
  base64: string; // raw base64 without data: prefix
  previewUrl: string; // object/data URL for immediate UI display
}

const GH_STORAGE_KEY = 'nra_designhub_gh_config_v1';

export function loadGitHubConfig(): GitHubConfig {
  try {
    const raw = localStorage.getItem(GH_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        owner: parsed.owner || inferOwnerFromUrl(),
        repo: parsed.repo || inferRepoFromUrl(),
        branch: parsed.branch || 'main',
        token: parsed.token || '',
        publicPrefix: parsed.publicPrefix ?? 'public',
      };
    }
  } catch {
    // ignore storage parse error
  }
  return {
    owner: inferOwnerFromUrl(),
    repo: inferRepoFromUrl(),
    branch: 'main',
    token: '',
    publicPrefix: 'public',
  };
}

export function saveGitHubConfig(cfg: GitHubConfig): void {
  localStorage.setItem(GH_STORAGE_KEY, JSON.stringify(cfg));
}

export function clearGitHubToken(): void {
  const cfg = loadGitHubConfig();
  cfg.token = '';
  saveGitHubConfig(cfg);
}

function inferOwnerFromUrl(): string {
  const host = window.location.hostname;
  if (host.endsWith('.github.io')) {
    return host.replace('.github.io', '');
  }
  return 'XiaoMo-1119';
}

function inferRepoFromUrl(): string {
  const host = window.location.hostname;
  if (host.endsWith('.github.io')) {
    const seg = window.location.pathname.split('/').filter(Boolean)[0];
    if (seg) return seg;
  }
  return 'NoneReturnAlone-Wiki';
}

export async function checkLocalApiAvailable(): Promise<boolean> {
  try {
    const res = await fetch('/api/local/status', { cache: 'no-store' });
    if (!res.ok) return false;
    const data = await res.json();
    return Boolean(data?.available);
  } catch {
    return false;
  }
}

export async function fetchDatabase(ghConfig?: GitHubConfig): Promise<DesignDatabase> {
  // If user has connected GitHub editor mode on GitHub Pages, fetch latest directly from GitHub API
  // so edits appear immediately without waiting for GitHub Pages CDN rebuild!
  if (ghConfig?.token && ghConfig.owner && ghConfig.repo) {
    try {
      const prefix = ghConfig.publicPrefix ? `${ghConfig.publicPrefix.replace(/\/+$/, '')}/` : '';
      // 以「真正最新」的 commit 讀取，避免剛存完重新整理時讀到舊資料
      const headSha = await resolveHeadSha(ghConfig).catch(() => ghConfig.branch || 'main');
      const url = `https://api.github.com/repos/${encodeURIComponent(ghConfig.owner)}/${encodeURIComponent(ghConfig.repo)}/contents/${prefix}data/database.json?ref=${encodeURIComponent(headSha)}`;
      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${ghConfig.token}`,
          Accept: 'application/vnd.github.raw+json',
        },
        cache: 'no-store',
      });
      if (res.ok) {
        return (await res.json()) as DesignDatabase;
      }
    } catch {
      // Fallback to static file
    }
  }

  const res = await fetch(`./data/database.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`無法載入資料庫（HTTP ${res.status}）`);
  }
  return (await res.json()) as DesignDatabase;
}

export async function verifyGitHubConnection(
  cfg: GitHubConfig
): Promise<{ ok: boolean; canPush: boolean; message: string; login?: string }> {
  if (!cfg.owner || !cfg.repo || !cfg.token) {
    return { ok: false, canPush: false, message: '請填寫 Owner、Repo 與 Token。' };
  }
  try {
    const [userRes, repoRes] = await Promise.all([
      fetch('https://api.github.com/user', {
        headers: { Authorization: `Bearer ${cfg.token}`, Accept: 'application/vnd.github+json' },
      }),
      fetch(`https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`, {
        headers: { Authorization: `Bearer ${cfg.token}`, Accept: 'application/vnd.github+json' },
      }),
    ]);

    if (!repoRes.ok) {
      const err = await repoRes.json().catch(() => ({}));
      return {
        ok: false,
        canPush: false,
        message: `無法存取儲存庫（HTTP ${repoRes.status}）：${err.message || '請確認 Repo 名稱與 Token 權限'}`,
      };
    }

    const repoData = await repoRes.json();
    const userData = userRes.ok ? await userRes.json() : {};
    const canPush = Boolean(repoData.permissions?.push);

    if (!canPush) {
      return {
        ok: false,
        canPush: false,
        login: userData.login,
        message: '此 Token 只有讀取權限，缺少 Contents: Read and write 寫入權限。',
      };
    }

    return {
      ok: true,
      canPush: true,
      login: userData.login,
      message: `已連線至 ${repoData.full_name}（分支：${cfg.branch || repoData.default_branch}）`,
    };
  } catch (err) {
    return {
      ok: false,
      canPush: false,
      message: err instanceof Error ? err.message : '網路連線失敗',
    };
  }
}

export async function saveToLocalDisk(
  db: DesignDatabase,
  pendingUploads: PendingBinaryUpload[]
): Promise<{ ok: boolean; writtenCount: number }> {
  const stampedDb: DesignDatabase = {
    ...db,
    meta: { ...db.meta, updatedAt: new Date().toISOString() },
  };
  const textFiles = buildAllTextFiles(stampedDb);
  const res = await fetch('/api/local/save-bundle', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      textFiles,
      binaryFiles: pendingUploads.map((u) => ({ path: u.path, base64: u.base64 })),
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `本機存檔失敗（HTTP ${res.status}）`);
  }
  const data = await res.json();
  return { ok: true, writtenCount: data.written?.length ?? textFiles.length };
}

// ---------------------------------------------------------------------------
// 連續存檔支援
// 瀏覽器會把 GitHub API 的回應快取約 60 秒，GitHub 端也偶有短暫延遲，
// 導致剛推送完再存時讀到舊的分支版本而被拒絕。以下機制確保可以一直改、一直存：
//  1. 所有讀取都加上 cache: 'no-store'
//  2. 記住本機最後一次推送的 commit，遠端若還沒同步就直接接在它後面
//  3. 推送被拒時自動以最新版本重建 commit 並重試
//  4. 同一時間只執行一個存檔，連續按下會依序排隊
// ---------------------------------------------------------------------------

const LAST_PUSH_KEY = 'nra-last-push';

function lastPushStorageKey(cfg: GitHubConfig) {
  return `${LAST_PUSH_KEY}:${cfg.owner}/${cfg.repo}@${cfg.branch || 'main'}`;
}

function readLastPushedSha(cfg: GitHubConfig): string | null {
  try {
    const raw = localStorage.getItem(lastPushStorageKey(cfg));
    if (!raw) return null;
    const { sha, at } = JSON.parse(raw) as { sha: string; at: number };
    // 一小時後就不再信任本機紀錄，完全以遠端為準
    return Date.now() - at < 60 * 60 * 1000 ? sha : null;
  } catch {
    return null;
  }
}

function writeLastPushedSha(cfg: GitHubConfig, sha: string) {
  try {
    localStorage.setItem(lastPushStorageKey(cfg), JSON.stringify({ sha, at: Date.now() }));
  } catch {
    // ignore
  }
}

function ghHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };
}

function ghApiBase(cfg: GitHubConfig) {
  return `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`;
}

/**
 * 取得分支目前真正的最新 commit。
 * 若本機剛推送過、而 GitHub 讀到的仍是它的祖先（尚未同步），就以本機推送的為準；
 * 若遠端有別人的新提交（分岔或領先），則以遠端為準。
 */
async function resolveHeadSha(cfg: GitHubConfig): Promise<string> {
  const headers = ghHeaders(cfg.token);
  const apiBase = ghApiBase(cfg);
  const branch = cfg.branch || 'main';
  const refRes = await fetch(`${apiBase}/git/ref/heads/${encodeURIComponent(branch)}?t=${Date.now()}`, {
    headers,
    cache: 'no-store',
  });
  if (!refRes.ok) {
    throw new Error(`讀取分支 ${branch} 失敗（HTTP ${refRes.status}）`);
  }
  const remoteSha: string = (await refRes.json()).object.sha;
  const local = readLastPushedSha(cfg);
  if (!local || local === remoteSha) return remoteSha;

  try {
    const cmpRes = await fetch(`${apiBase}/compare/${remoteSha}...${local}?t=${Date.now()}`, {
      headers,
      cache: 'no-store',
    });
    if (cmpRes.ok) {
      const cmp = await cmpRes.json();
      // local 在 remote 之後 → 遠端只是還沒同步
      if (cmp.status === 'ahead') return local;
    }
  } catch {
    // fall through
  }
  return remoteSha;
}

let saveQueue: Promise<unknown> = Promise.resolve();

/**
 * Atomic multi-file commit via GitHub Git Data API (Blobs -> Tree -> Commit -> Update Ref).
 * Commits database.json, llms.txt, llms-full.txt, characters/*.md, factions/*.md, and all newly uploaded images in ONE commit!
 * 多次呼叫會依序排隊執行。
 */
export function saveToGitHub(
  cfg: GitHubConfig,
  db: DesignDatabase,
  pendingUploads: PendingBinaryUpload[],
  commitMessage = 'chore(design-hub): update game design data and AI docs'
): Promise<{ commitSha: string; commitUrl: string }> {
  const run = saveQueue.then(
    () => saveToGitHubNow(cfg, db, pendingUploads, commitMessage),
    () => saveToGitHubNow(cfg, db, pendingUploads, commitMessage)
  );
  saveQueue = run.catch(() => undefined);
  return run;
}

async function saveToGitHubNow(
  cfg: GitHubConfig,
  db: DesignDatabase,
  pendingUploads: PendingBinaryUpload[],
  commitMessage: string
): Promise<{ commitSha: string; commitUrl: string }> {
  const headers = ghHeaders(cfg.token);
  const apiBase = ghApiBase(cfg);
  const branch = cfg.branch || 'main';
  const prefix = cfg.publicPrefix ? `${cfg.publicPrefix.replace(/^\/+|\/+$/g, '')}/` : '';

  const stampedDb: DesignDatabase = {
    ...db,
    meta: { ...db.meta, updatedAt: new Date().toISOString() },
  };

  // 1. Create blobs for all text files + binary image uploads (只需上傳一次，重試時沿用)
  const textFiles = buildAllTextFiles(stampedDb);
  const treeItems: Array<{ path: string; mode: '100644'; type: 'blob'; sha: string }> = [];

  const createBlob = async (content: string, encoding: 'utf-8' | 'base64'): Promise<string> => {
    const r = await fetch(`${apiBase}/git/blobs`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ content, encoding }),
    });
    if (!r.ok) {
      const err = await r.json().catch(() => ({}));
      throw new Error(`上傳檔案 Blob 失敗：${err.message || r.status}`);
    }
    const d = await r.json();
    return d.sha;
  };

  // Batch blobs with modest concurrency (5 at a time) to avoid GitHub secondary rate limits
  const tasks: Array<() => Promise<void>> = [];
  for (const tf of textFiles) {
    tasks.push(async () => {
      const sha = await createBlob(tf.content, 'utf-8');
      treeItems.push({ path: `${prefix}${tf.path}`, mode: '100644', type: 'blob', sha });
    });
  }
  for (const bin of pendingUploads) {
    tasks.push(async () => {
      const sha = await createBlob(bin.base64, 'base64');
      treeItems.push({ path: `${prefix}${bin.path}`, mode: '100644', type: 'blob', sha });
    });
  }
  const CONCURRENCY = 5;
  for (let i = 0; i < tasks.length; i += CONCURRENCY) {
    await Promise.all(tasks.slice(i, i + CONCURRENCY).map((fn) => fn()));
  }

  // 2–5. 以最新版本為基礎建立 tree / commit 並更新分支；被拒時自動重試
  const MAX_ATTEMPTS = 8;
  let lastError = '';
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const parentSha = await resolveHeadSha(cfg);

    const commitRes = await fetch(`${apiBase}/git/commits/${parentSha}`, { headers, cache: 'no-store' });
    if (!commitRes.ok) {
      throw new Error(`讀取最新 commit 失敗（HTTP ${commitRes.status}）`);
    }
    const baseTreeSha: string = (await commitRes.json()).tree.sha;

    const treeRes = await fetch(`${apiBase}/git/trees`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ base_tree: baseTreeSha, tree: treeItems }),
    });
    if (!treeRes.ok) {
      const err = await treeRes.json().catch(() => ({}));
      throw new Error(`建立 Git Tree 失敗：${err.message || treeRes.status}`);
    }
    const treeData = await treeRes.json();

    const newCommitRes = await fetch(`${apiBase}/git/commits`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ message: commitMessage, tree: treeData.sha, parents: [parentSha] }),
    });
    if (!newCommitRes.ok) {
      const err = await newCommitRes.json().catch(() => ({}));
      throw new Error(`建立 Commit 失敗：${err.message || newCommitRes.status}`);
    }
    const newCommitData = await newCommitRes.json();

    const patchRes = await fetch(`${apiBase}/git/refs/heads/${encodeURIComponent(branch)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ sha: newCommitData.sha, force: false }),
    });
    if (patchRes.ok) {
      writeLastPushedSha(cfg, newCommitData.sha);
      return {
        commitSha: newCommitData.sha,
        commitUrl: `https://github.com/${cfg.owner}/${cfg.repo}/commit/${newCommitData.sha}`,
      };
    }

    const err = await patchRes.json().catch(() => ({}));
    lastError = err.message || String(patchRes.status);
    // 401/403/404 等權限問題重試也沒用
    if (patchRes.status !== 422 && patchRes.status !== 409) break;
    await new Promise((r) => setTimeout(r, 800 * attempt));
  }

  throw new Error(`推送更新至分支失敗，已自動重試 ${MAX_ATTEMPTS} 次：${lastError}`);
}

export async function prepareImageUpload(
  file: File,
  folder: 'characters' | 'factions' | 'items',
  slugPrefix: string
): Promise<PendingBinaryUpload> {
  const safeSlug = slugPrefix.replace(/[^a-zA-Z0-9_-]/g, '_');
  const stamp = Date.now().toString(36);
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const relPath = `images/${folder}/${safeSlug}-${stamp}.${ext}`;

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('讀取圖片失敗'));
    reader.readAsDataURL(file);
  });

  const base64 = dataUrl.split(',')[1] || '';
  return {
    path: relPath,
    base64,
    previewUrl: dataUrl,
  };
}
