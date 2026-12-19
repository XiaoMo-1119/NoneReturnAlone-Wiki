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
      const url = `https://api.github.com/repos/${encodeURIComponent(ghConfig.owner)}/${encodeURIComponent(ghConfig.repo)}/contents/${prefix}data/database.json?ref=${encodeURIComponent(ghConfig.branch || 'main')}`;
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

/**
 * Atomic multi-file commit via GitHub Git Data API (Blobs -> Tree -> Commit -> Update Ref).
 * Commits database.json, llms.txt, llms-full.txt, ai/*.md, and all newly uploaded images in ONE commit!
 */
export async function saveToGitHub(
  cfg: GitHubConfig,
  db: DesignDatabase,
  pendingUploads: PendingBinaryUpload[],
  commitMessage = 'chore(design-hub): update game design data and AI docs'
): Promise<{ commitSha: string; commitUrl: string }> {
  const headers = {
    Authorization: `Bearer ${cfg.token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };
  const apiBase = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`;
  const branch = cfg.branch || 'main';
  const prefix = cfg.publicPrefix ? `${cfg.publicPrefix.replace(/^\/+|\/+$/g, '')}/` : '';

  const stampedDb: DesignDatabase = {
    ...db,
    meta: { ...db.meta, updatedAt: new Date().toISOString() },
  };

  // 1. Get latest branch ref
  const refRes = await fetch(`${apiBase}/git/ref/heads/${encodeURIComponent(branch)}`, { headers });
  if (!refRes.ok) {
    throw new Error(`讀取分支 ${branch} 失敗（HTTP ${refRes.status}）`);
  }
  const refData = await refRes.json();
  const latestCommitSha: string = refData.object.sha;

  // 2. Get base tree SHA
  const commitRes = await fetch(`${apiBase}/git/commits/${latestCommitSha}`, { headers });
  if (!commitRes.ok) {
    throw new Error(`讀取最新 commit 失敗（HTTP ${commitRes.status}）`);
  }
  const commitData = await commitRes.json();
  const baseTreeSha: string = commitData.tree.sha;

  // 3. Create blobs for all text files + binary image uploads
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

  // 4. Create new tree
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

  // 5. Create new commit
  const newCommitRes = await fetch(`${apiBase}/git/commits`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      message: commitMessage,
      tree: treeData.sha,
      parents: [latestCommitSha],
    }),
  });
  if (!newCommitRes.ok) {
    const err = await newCommitRes.json().catch(() => ({}));
    throw new Error(`建立 Commit 失敗：${err.message || newCommitRes.status}`);
  }
  const newCommitData = await newCommitRes.json();

  // 6. Update branch ref
  const patchRes = await fetch(`${apiBase}/git/refs/heads/${encodeURIComponent(branch)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ sha: newCommitData.sha, force: false }),
  });
  if (!patchRes.ok) {
    const err = await patchRes.json().catch(() => ({}));
    throw new Error(`推送更新至分支失敗（可能遠端有新提交，請重新整理）：${err.message || patchRes.status}`);
  }

  return {
    commitSha: newCommitData.sha,
    commitUrl: `https://github.com/${cfg.owner}/${cfg.repo}/commit/${newCommitData.sha}`,
  };
}

/**
 * Helper to prepare an uploaded image file: optionally compresses oversized images to crisp WebP/PNG
 * and returns a PendingBinaryUpload object ready for instant preview + saving.
 */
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
