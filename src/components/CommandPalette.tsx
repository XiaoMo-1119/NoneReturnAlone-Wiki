import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BookOpen, Bot, Compass, CornerDownLeft, Flag, Gem, Home, Search, Shield, Skull, Swords, Users } from 'lucide-react';
import { cn } from '../lib/cn';
import type { PendingBinaryUpload } from '../lib/storage';
import { CLASS_META, type DesignDatabase } from '../types/schema';
import { resolveAssetUrl } from './ui';
import { SmoothImage } from './SmoothImage';

type Item = {
  key: string;
  group: string;
  title: string;
  subtitle: string;
  hash: string;
  accent?: string;
  image?: string;
  icon?: ReactNode;
  haystack: string;
};

/** Ctrl/Cmd+K 快速搜尋：英雄、勢力與頁面 */
export function CommandPalette({
  open,
  onClose,
  db,
  pendingUploads,
  onNavigate,
  showAi = false,
}: {
  showAi?: boolean;
  open: boolean;
  onClose: () => void;
  db: DesignDatabase;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onNavigate: (hash: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const allItems = useMemo<Item[]>(() => {
    const factionMap = new Map(db.factions.map((f) => [f.id, f]));
    const pages: Item[] = [
      { key: 'p-home', group: '頁面', title: '首頁', subtitle: '手冊總覽', hash: '#/', icon: <Home className="size-4" />, haystack: '首頁 home' },
      { key: 'p-gameplay', group: '頁面', title: '遊戲玩法', subtitle: '倒地與復活、寶箱與鍛造、屬性效果、遠征等級', hash: '#/gameplay', icon: <BookOpen className="size-4" />, haystack: '遊戲玩法 寶箱 商人 鍛造 附魔 背包 屬性 異常 燃燒 冰霜 凍結 中毒 規則 倒地 復活 叫醒 營火 遠征等級 經驗 升級 地圖 gameplay' },
      { key: 'p-classes', group: '頁面', title: '職業', subtitle: '8 個職業與天賦樹', hash: '#/classes', icon: <Shield className="size-4" />, haystack: '職業 天賦樹 classes' },
      { key: 'p-weapons', group: '頁面', title: '武器', subtitle: `${db.weapons?.length ?? 0} 把武器`, hash: '#/weapons', icon: <Swords className="size-4" />, haystack: '武器 變體 weapons' },
      { key: 'p-starmap', group: '頁面', title: '星盤', subtitle: '全職業通用的勢力星盤', hash: '#/starmap', icon: <Compass className="size-4" />, haystack: '星盤 勢力 starmap' },
      { key: 'p-roster', group: '頁面', title: '英雄名冊', subtitle: `${db.heroes.length} 位英雄`, hash: '#/heroes', icon: <Users className="size-4" />, haystack: '英雄 名冊 roster' },
      { key: 'p-factions', group: '頁面', title: '勢力背景', subtitle: `${db.factions.length} 個勢力`, hash: '#/factions', icon: <Flag className="size-4" />, haystack: '勢力 factions' },
      { key: 'p-fated', group: '頁面', title: '命定武器', subtitle: `${db.heroes.length} 把命定武器`, hash: '#/fated-weapons', icon: <Gem className="size-4" />, haystack: '命定武器 fated weapons' },
      { key: 'p-enemies', group: '頁面', title: '敵人', subtitle: `${db.enemies?.length ?? 0} 種敵人`, hash: '#/enemies', icon: <Skull className="size-4" />, haystack: '敵人 首領 怪物 enemies' },
      { key: 'p-ai', group: '頁面', title: 'AI 讀取與規範', subtitle: 'llms.txt、Markdown 與 JSON', hash: '#/ai', icon: <Bot className="size-4" />, haystack: 'ai llms 規範 json markdown' },
    ];
    const chars: Item[] = [...db.heroes]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => {
        const f = factionMap.get(c.factionId);
        return {
          key: `c-${c.id}`,
          group: '英雄',
          title: c.name || '（未命名英雄）',
          subtitle: [c.id, f?.name, c.classTitle, c.classType ? CLASS_META[c.classType].zh : ''].filter(Boolean).join(' · '),
          hash: `#/hero/${encodeURIComponent(c.id)}`,
          accent: f?.accentColor,
          image: c.coverImage ? resolveAssetUrl(c.coverImage, pendingUploads) : undefined,
          haystack: [c.id, c.name, c.englishName, c.title, c.classTitle, c.defaultWeapon, f?.name, ...(c.classType ? [CLASS_META[c.classType].zh, CLASS_META[c.classType].en] : [])]
            .join(' ')
            .toLowerCase(),
        };
      });
    const factions: Item[] = [...db.factions]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((f) => ({
        key: `f-${f.id}`,
        group: '勢力',
        title: f.name,
        subtitle: [f.englishName, f.symbol, f.style].filter(Boolean).join(' · '),
        hash: `#/faction/${encodeURIComponent(f.id)}`,
        accent: f.accentColor,
        image: f.flagImage ? resolveAssetUrl(f.flagImage, pendingUploads) : undefined,
        haystack: [f.id, f.name, f.englishName, f.symbol, f.style, f.region].join(' ').toLowerCase(),
      }));
    return [...chars, ...factions, ...pages.filter((p) => showAi || p.key !== 'p-ai')];
  }, [db, pendingUploads, showAi]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.filter((i) => i.group !== '英雄' || !i.title.startsWith('（')).slice(0, 40);
    return allItems.filter((i) => i.haystack.includes(q) || i.title.toLowerCase().includes(q)).slice(0, 40);
  }, [allItems, query]);

  useEffect(() => setActive(0), [query]);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  if (!open) return null;

  const go = (item?: Item) => {
    if (!item) return;
    onNavigate(item.hash);
    onClose();
  };

  let lastGroup = '';

  return (
    <div
      data-top-layer
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 p-4 pt-[12vh] backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="快速搜尋"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl animate-fade-up overflow-hidden rounded-2xl border border-zinc-700/70 bg-zinc-900/95 shadow-2xl shadow-black/70">
        <div className="flex items-center gap-3 border-b border-zinc-800 px-4">
          <Search className="size-4 shrink-0 text-sky-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((i) => Math.min(i + 1, results.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((i) => Math.max(i - 1, 0));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                go(results[active]);
              } else if (e.key === 'Escape') {
                onClose();
              }
            }}
            placeholder="搜尋英雄名、英文名、ID、稱號、勢力…"
            className="h-14 flex-1 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
          <kbd className="rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 font-mono text-[0.625rem] text-zinc-500">
            Esc
          </kbd>
        </div>

        <ul ref={listRef} className="max-h-[55vh] overflow-y-auto p-2">
          {results.length === 0 && (
            <li className="px-3 py-10 text-center text-sm text-zinc-500">找不到「{query}」相關的結果</li>
          )}
          {results.map((item, idx) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            return (
              <li key={item.key}>
                {header && (
                  <div className="px-3 pt-3 pb-1.5 font-display text-[0.625rem] font-semibold tracking-[0.25em] text-zinc-500 uppercase">
                    {header}
                  </div>
                )}
                <button
                  type="button"
                  data-idx={idx}
                  onMouseMove={() => setActive(idx)}
                  onClick={() => go(item)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors',
                    idx === active ? 'bg-sky-400/10 ring-1 ring-sky-400/30' : 'hover:bg-zinc-800/60'
                  )}
                >
                  <span
                    className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-700 bg-zinc-950 text-zinc-400"
                    style={item.accent ? { borderColor: `${item.accent}66` } : undefined}
                  >
                    {item.image ? (
                      <SmoothImage
                        src={item.image}
                        alt=""
                        className={cn('size-full', item.group === '勢力' ? 'object-contain p-1' : 'object-cover object-top')}
                      />
                    ) : item.icon ? (
                      item.icon
                    ) : (
                      <span className="font-serif text-sm font-bold" style={{ color: item.accent }}>
                        {item.title.slice(0, 1)}
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-zinc-100">{item.title}</span>
                    <span className="block truncate text-[0.6875rem] text-zinc-500">{item.subtitle}</span>
                  </span>
                  {idx === active && <CornerDownLeft className="size-3.5 shrink-0 text-sky-300" />}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-4 border-t border-zinc-800 px-4 py-2 text-[0.625rem] text-zinc-500">
          <span>
            <kbd className="font-mono">↑↓</kbd> 選擇
          </span>
          <span>
            <kbd className="font-mono">Enter</kbd> 開啟
          </span>
          <span className="ml-auto">
            隨時按 <kbd className="font-mono">Ctrl K</kbd> 或 <kbd className="font-mono">/</kbd> 叫出
          </span>
        </div>
      </div>
    </div>
  );
}
