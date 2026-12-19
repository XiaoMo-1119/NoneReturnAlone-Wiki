import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Bot, Flag, History, ScrollText, Sparkles, Swords, Users } from 'lucide-react';
import { cn } from '../lib/cn';
import type { PendingBinaryUpload } from '../lib/storage';
import {
  DESIGN_STATUS_OPTIONS,
  getCharacterRoles,
  ROLE_OPTIONS,
  type DesignDatabase,
} from '../types/schema';
import { resolveAssetUrl, StatusBadge } from './ui';

const ROLE_META: Record<string, { label: string; bar: string; text: string }> = {
  Tank: { label: '坦克', bar: 'bg-blue-400', text: 'text-blue-300' },
  DPS: { label: '輸出', bar: 'bg-rose-400', text: 'text-rose-300' },
  Sup: { label: '支援', bar: 'bg-emerald-400', text: 'text-emerald-300' },
  CC: { label: '控場', bar: 'bg-violet-400', text: 'text-violet-300' },
};

const STATUS_BAR: Record<string, string> = {
  已定案: 'bg-emerald-400',
  等待測試: 'bg-blue-400',
  初稿完成: 'bg-teal-400',
  討論中: 'bg-amber-400',
  靈感提案: 'bg-indigo-400',
  尚未設計: 'bg-zinc-600',
  已廢棄: 'bg-rose-500',
};

// 固定位置的燈火餘燼，避免每次 render 重新亂數
const EMBERS = Array.from({ length: 18 }, (_, i) => ({
  left: `${(i * 53) % 100}%`,
  delay: `${(i * 1.7) % 14}s`,
  duration: `${11 + ((i * 7) % 9)}s`,
  drift: `${((i % 5) - 2) * 25}px`,
  size: i % 4 === 0 ? 4 : i % 3 === 0 ? 2 : 3,
}));

export function HomePage({
  db,
  pendingUploads,
  onNavigate,
  showAi = false,
}: {
  db: DesignDatabase;
  pendingUploads: Map<string, PendingBinaryUpload>;
  onNavigate: (hash: string) => void;
  showAi?: boolean;
}) {
  const sortedChars = useMemo(
    () => [...db.characters].sort((a, b) => a.sortOrder - b.sortOrder),
    [db.characters]
  );
  const sortedFactions = useMemo(
    () => [...db.factions].sort((a, b) => a.sortOrder - b.sortOrder),
    [db.factions]
  );
  const factionMap = useMemo(() => new Map(db.factions.map((f) => [f.id, f])), [db.factions]);

  // 有立繪的角色輪播；沒有任何立繪時退回第一位有名字的角色
  const featured = useMemo(() => {
    const withArt = sortedChars.filter((c) => c.coverImage);
    return withArt.length > 0 ? withArt : sortedChars.filter((c) => c.name).slice(0, 1);
  }, [sortedChars]);
  const [featuredIdx, setFeaturedIdx] = useState(0);
  useEffect(() => {
    if (featured.length < 2) return;
    const t = window.setInterval(() => setFeaturedIdx((i) => (i + 1) % featured.length), 6000);
    return () => window.clearInterval(t);
  }, [featured.length]);
  const hero = featured[featuredIdx % Math.max(featured.length, 1)];
  const heroFaction = hero ? factionMap.get(hero.factionId) : undefined;
  const heroSrc = hero ? resolveAssetUrl(hero.coverImage, pendingUploads) : '';

  const stats = useMemo(() => {
    const named = db.characters.filter((c) => c.name).length;
    const weapons = db.characters.reduce((n, c) => n + c.weapons.length, 0);
    const skills = db.characters.reduce((n, c) => n + c.skills.length, 0);
    const talents = db.characters.reduce((n, c) => n + c.talents.length, 0);
    return [
      { label: '登錄角色', value: db.characters.length, sub: `${named} 位已命名`, icon: Users },
      { label: '勢力陣營', value: db.factions.length, sub: '各自的旗幟與文化', icon: Flag },
      { label: '專屬武器', value: weapons, sub: '每人規劃 2～3 種', icon: Swords },
      { label: '技能與天賦', value: skills + talents, sub: `${skills} 技能 · ${talents} 天賦`, icon: Sparkles },
    ];
  }, [db]);

  const roleCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of db.characters) {
      for (const r of getCharacterRoles(c)) counts.set(r, (counts.get(r) || 0) + 1);
    }
    return ROLE_OPTIONS.map((r) => ({ role: r, count: counts.get(r) || 0 }));
  }, [db.characters]);
  const maxRole = Math.max(1, ...roleCounts.map((r) => r.count));

  const statusCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of db.characters) counts.set(c.status, (counts.get(c.status) || 0) + 1);
    return DESIGN_STATUS_OPTIONS.map((s) => ({ status: s, count: counts.get(s) || 0 })).filter(
      (s) => s.count > 0
    );
  }, [db.characters]);

  const recentLogs = useMemo(() => [...db.changelogs].reverse().slice(0, 5), [db.changelogs]);

  return (
    <div className="space-y-16 pb-8">
      {/* ───────── HERO ───────── */}
      <section className="relative -mx-4 -mt-6 overflow-hidden px-4 pt-10 pb-12 sm:-mx-6 sm:px-6 lg:pt-16">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {EMBERS.map((e, i) => (
            <span
              key={i}
              className="ember"
              style={
                {
                  left: e.left,
                  width: e.size,
                  height: e.size,
                  animationDelay: e.delay,
                  animationDuration: e.duration,
                  '--drift': e.drift,
                } as React.CSSProperties
              }
            />
          ))}
          <div className="absolute inset-0 bg-[radial-gradient(40%_50%_at_72%_45%,rgb(228_180_68/0.10),transparent_70%)]" />
        </div>

        <div className="relative grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="animate-fade-up">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1 font-display text-[11px] font-semibold tracking-[0.25em] text-sky-200 uppercase">
              <span className="size-1.5 animate-glow rounded-full bg-sky-300" />
              Design Codex · {db.meta.version || 'V1'}
            </div>

            <h1 className="font-display text-5xl leading-[0.95] font-bold tracking-wide sm:text-6xl xl:text-7xl">
              <span className="block text-zinc-100">None Return</span>
              <span className="text-gilded block">Alone</span>
            </h1>

            <div className="mt-6 flex items-center gap-3 font-serif text-lg text-zinc-200 sm:text-xl">
              <span className="h-px w-10 bg-gradient-to-r from-transparent to-sky-400/70" />
              沒有人會獨自歸來
            </div>

            <p className="mt-4 max-w-xl text-pretty text-sm leading-relaxed text-zinc-400 sm:text-base">
              {db.meta.subtitle ||
                '角色設計手冊｜勢力、角色、武器與技能資料庫'}
              。在這裡翻閱每一位角色的立繪、背景、數值與戰鬥設計。
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('#/roster')}
                className="group inline-flex items-center gap-2 rounded-lg bg-gradient-to-b from-cyan-300 to-cyan-500 px-5 py-2.5 text-sm font-bold text-zinc-950 shadow-[0_0_30px_-6px_rgb(34_211_238/0.7)] transition-all hover:from-cyan-200 hover:to-cyan-400 hover:shadow-[0_0_40px_-4px_rgb(34_211_238/0.9)]"
              >
                <Users className="size-4" />
                瀏覽角色名冊
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('#/factions')}
                className="inline-flex items-center gap-2 rounded-lg border border-cyan-400/40 bg-cyan-400/5 px-5 py-2.5 text-sm font-semibold text-cyan-100 backdrop-blur transition-colors hover:border-cyan-300/80 hover:bg-cyan-400/10"
              >
                <Flag className="size-4" />
                探索勢力
              </button>
              {showAi && (
              <button
                type="button"
                onClick={() => onNavigate('#/ai')}
                className="inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-zinc-400 transition-colors hover:text-cyan-200"
              >
                <Bot className="size-4" />
                AI 讀取中心
              </button>
              )}
            </div>
          </div>

          {/* Featured portrait */}
          {hero && (
            <button
              type="button"
              onClick={() => onNavigate(`#/character/${encodeURIComponent(hero.id)}`)}
              className="group relative mx-auto w-full max-w-sm animate-fade-up text-left [animation-delay:120ms]"
              aria-label={`查看角色 ${hero.name}`}
            >
              <div
                className="absolute -inset-6 rounded-[2.5rem] opacity-60 blur-2xl transition-opacity group-hover:opacity-90"
                style={{
                  background: `radial-gradient(closest-side, ${heroFaction?.accentColor || '#e4b444'}55, transparent)`,
                }}
              />
              <div className="relative rounded-t-[10rem] rounded-b-2xl border border-sky-300/30 bg-zinc-950 p-1.5 shadow-2xl shadow-black/60">
                <div className="relative isolate aspect-[3/4] overflow-hidden rounded-t-[9.6rem] rounded-b-xl bg-zinc-950 [clip-path:inset(0_round_9.6rem_9.6rem_0.75rem_0.75rem)]">
                  {heroSrc ? (
                    <div className="absolute inset-x-0 top-0 bottom-1">
                      <img
                        key={hero.id}
                        src={heroSrc}
                        alt={hero.name || hero.id}
                        className="size-full animate-fade-in object-cover object-top transition-transform duration-700 group-hover:scale-[1.04]"
                      />
                    </div>
                  ) : (
                    <div className="flex size-full items-center justify-center font-display text-5xl text-zinc-700">
                      {hero.id}
                    </div>
                  )}
                  <div className="absolute inset-x-0 -bottom-px h-2/3 bg-gradient-to-t from-zinc-950 from-[4px] via-zinc-950/70 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-5">
                    <div className="flex items-center gap-2 text-[11px] font-medium text-zinc-300">
                      {heroFaction?.flagImage && (
                        <img
                          src={resolveAssetUrl(heroFaction.flagImage, pendingUploads)}
                          alt=""
                          className="h-5 object-contain"
                        />
                      )}
                      {heroFaction?.name}
                      <span className="text-zinc-600">·</span>
                      {hero.classTitle}
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-serif text-3xl font-bold text-zinc-50">{hero.name}</span>
                      <span className="font-display text-sm tracking-widest text-sky-200/80 uppercase">
                        {hero.englishName}
                      </span>
                    </div>
                    {hero.profile.quote && (
                      <p className="mt-2 line-clamp-2 font-serif text-sm text-zinc-300 italic">
                        {hero.profile.quote}
                      </p>
                    )}
                  </div>
                </div>
              </div>
              {featured.length > 1 && (
                <div className="mt-3 flex justify-center gap-1.5">
                  {featured.map((c, i) => (
                    <span
                      key={c.id}
                      className={cn(
                        'h-1 rounded-full transition-all',
                        i === featuredIdx ? 'w-6 bg-sky-300' : 'w-2 bg-zinc-700'
                      )}
                    />
                  ))}
                </div>
              )}
            </button>
          )}
        </div>

        {/* Stats strip */}
        <div className="relative mt-14 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map((s, i) => (
            <div
              key={s.label}
              className="panel animate-fade-up rounded-xl px-4 py-4"
              style={{ animationDelay: `${200 + i * 70}ms` }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">{s.label}</span>
                <s.icon className="size-4 text-sky-400/80" />
              </div>
              <div className="mt-1 font-display text-3xl font-bold text-zinc-50 tabular-nums">
                {s.value}
              </div>
              <div className="text-[11px] text-zinc-500">{s.sub}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ───────── FACTIONS ───────── */}
      <section>
        <SectionTitle
          eyebrow="Factions"
          title="四方勢力"
          action={
            <button
              type="button"
              onClick={() => onNavigate('#/factions')}
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-300 hover:text-sky-200"
            >
              完整勢力設定 <ArrowRight className="size-3.5" />
            </button>
          }
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {sortedFactions.map((f) => {
            const members = sortedChars.filter((c) => c.factionId === f.id);
            const accent = f.accentColor || '#e4b444';
            const flag = resolveAssetUrl(f.flagImage, pendingUploads);
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onNavigate(`#/faction/${encodeURIComponent(f.id)}`)}
                className="group relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 text-left transition-all duration-300 hover:-translate-y-1 hover:border-[color:var(--accent)]"
                style={{ '--accent': `${accent}99` } as React.CSSProperties}
              >
                <div
                  className="absolute inset-0 opacity-40 transition-opacity duration-300 group-hover:opacity-80"
                  style={{
                    background: `radial-gradient(120% 70% at 50% 0%, ${accent}33, transparent 70%)`,
                  }}
                />
                {flag && (
                  <img
                    src={flag}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-6 -bottom-8 h-44 rotate-12 object-contain opacity-[0.08] transition-all duration-500 group-hover:rotate-6 group-hover:opacity-[0.16]"
                  />
                )}
                <div className="relative flex items-start gap-4">
                  <div className="flex h-20 w-14 shrink-0 items-center justify-center">
                    {flag ? (
                      <img
                        src={flag}
                        alt={`${f.name}旗幟`}
                        className="max-h-20 object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.6)] transition-transform duration-300 group-hover:scale-110"
                      />
                    ) : (
                      <Flag className="size-8" style={{ color: accent }} />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-[10px] tracking-[0.25em] uppercase" style={{ color: accent }}>
                      {f.englishName || f.id}
                    </div>
                    <div className="mt-0.5 font-serif text-xl font-bold text-zinc-50">{f.name}</div>
                    <div className="mt-1 text-xs text-zinc-400">
                      {[f.symbol && `象徵 ${f.symbol}`, f.mainRace].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                </div>
                <p className="relative mt-4 line-clamp-2 min-h-[2.5rem] text-xs leading-relaxed text-zinc-300">
                  {f.style || '尚未填寫勢力風格'}
                </p>
                <div className="relative mt-4 flex items-center justify-between border-t border-white/5 pt-3">
                  <div className="flex -space-x-1.5">
                    {members.slice(0, 5).map((m) => (
                      <span
                        key={m.id}
                        title={m.name || m.id}
                        className="flex size-7 items-center justify-center overflow-hidden rounded-full border-2 border-zinc-900 bg-zinc-800 font-serif text-[11px] font-bold text-zinc-200"
                      >
                        {m.coverImage ? (
                          <img
                            src={resolveAssetUrl(m.coverImage, pendingUploads)}
                            alt=""
                            className="size-full object-cover object-top"
                          />
                        ) : (
                          (m.name || m.id).slice(0, 1)
                        )}
                      </span>
                    ))}
                  </div>
                  <span className="text-xs font-medium text-zinc-400 tabular-nums group-hover:text-zinc-200">
                    {members.length} 名成員 →
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ───────── ROSTER STRIP ───────── */}
      <section>
        <SectionTitle
          eyebrow="Roster"
          title="角色名冊"
          action={
            <button
              type="button"
              onClick={() => onNavigate('#/roster')}
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-300 hover:text-sky-200"
            >
              查看全部 {db.characters.length} 位 <ArrowRight className="size-3.5" />
            </button>
          }
        />
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:px-6">
          {sortedChars
            .filter((c) => c.name)
            .map((c) => {
              const f = factionMap.get(c.factionId);
              const accent = f?.accentColor || '#e4b444';
              const src = resolveAssetUrl(c.coverImage, pendingUploads);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onNavigate(`#/character/${encodeURIComponent(c.id)}`)}
                  className="group relative w-36 shrink-0 snap-start overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 text-left transition-all hover:-translate-y-0.5 hover:border-zinc-600"
                >
                  <div className="relative aspect-[3/4] overflow-hidden">
                    {src ? (
                      <img
                        src={src}
                        alt={c.name}
                        loading="lazy"
                        className="size-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <Silhouette accent={accent} flag={f ? resolveAssetUrl(f.flagImage, pendingUploads) : ''} />
                    )}
                    <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-zinc-950 to-transparent" />
                    <div className="absolute inset-x-0 top-0 h-0.5" style={{ backgroundColor: accent }} />
                    <div className="absolute inset-x-0 bottom-0 p-2.5">
                      <div className="font-serif text-sm font-bold text-zinc-50">{c.name}</div>
                      <div className="truncate text-[10px] text-zinc-400">{c.classTitle || '未定職階'}</div>
                    </div>
                  </div>
                </button>
              );
            })}
        </div>
      </section>

      {/* ───────── INSIGHTS ───────── */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="panel rounded-2xl p-5">
          <h3 className="flex items-center gap-2 font-serif text-base font-bold text-zinc-100">
            <Swords className="size-4 text-sky-400" />
            隊伍定位分布
          </h3>
          <p className="mt-0.5 text-[11px] text-zinc-500">一名角色可兼任多個定位</p>
          <div className="mt-4 space-y-3">
            {roleCounts.map(({ role, count }) => {
              const meta = ROLE_META[role];
              return (
                <div key={role}>
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-zinc-300">
                      <span className={cn('mr-1.5 font-mono font-semibold', meta?.text)}>{role}</span>
                      {meta?.label}
                    </span>
                    <span className="font-mono text-zinc-400 tabular-nums">{count}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className={cn('h-full rounded-full', meta?.bar)}
                      style={{ width: `${(count / maxRole) * 100}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="panel rounded-2xl p-5">
          <h3 className="flex items-center gap-2 font-serif text-base font-bold text-zinc-100">
            <ScrollText className="size-4 text-sky-400" />
            設計進度
          </h3>
          <p className="mt-0.5 text-[11px] text-zinc-500">依角色狀態標記統計</p>
          <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-zinc-800">
            {statusCounts.map(({ status, count }) => (
              <div
                key={status}
                title={`${status} ${count}`}
                className={cn('h-full first:rounded-l-full last:rounded-r-full', STATUS_BAR[status] || 'bg-zinc-500')}
                style={{ width: `${(count / db.characters.length) * 100}%` }}
              />
            ))}
          </div>
          <ul className="mt-4 space-y-2">
            {statusCounts.map(({ status, count }) => (
              <li key={status} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-zinc-300">
                  <span className={cn('size-2 rounded-full', STATUS_BAR[status] || 'bg-zinc-500')} />
                  {status}
                </span>
                <span className="font-mono text-zinc-400 tabular-nums">
                  {count}
                  <span className="ml-1 text-zinc-600">
                    ({Math.round((count / db.characters.length) * 100)}%)
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="panel rounded-2xl p-5">
          <h3 className="flex items-center gap-2 font-serif text-base font-bold text-zinc-100">
            <History className="size-4 text-sky-400" />
            設計紀錄
          </h3>
          <p className="mt-0.5 text-[11px] text-zinc-500">最近的規格調整</p>
          {recentLogs.length === 0 ? (
            <p className="mt-4 text-xs text-zinc-500">尚無修改紀錄。</p>
          ) : (
            <ol className="relative mt-4 space-y-4 border-l border-zinc-800 pl-4">
              {recentLogs.map((log) => (
                <li key={log.id} className="relative">
                  <span className="absolute top-1 -left-[21px] size-2.5 rounded-full border-2 border-zinc-900 bg-sky-400" />
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500">
                    <span className="font-medium text-zinc-300">{log.target}</span>
                    {log.version && <span className="font-mono">{log.version}</span>}
                    {log.status && <StatusBadge status={log.status} className="px-1.5 py-0 text-[10px]" />}
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-zinc-100">{log.item}</div>
                  {log.after && (
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-zinc-400">{log.after}</p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
    </div>
  );
}

function SectionTitle({
  eyebrow,
  title,
  action,
}: {
  eyebrow: string;
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex items-end justify-between gap-3">
      <div>
        <div className="font-display text-[11px] font-semibold tracking-[0.3em] text-sky-400/90 uppercase">
          {eyebrow}
        </div>
        <h2 className="mt-1 font-serif text-2xl font-bold text-zinc-50">{title}</h2>
      </div>
      {action}
    </div>
  );
}

/** 尚無立繪時的剪影佔位：勢力色光暈 + 淡淡的旗幟浮水印 */
export function Silhouette({ accent, flag, label }: { accent: string; flag?: string; label?: string }) {
  return (
    <div
      className="relative flex size-full items-end justify-center overflow-hidden bg-zinc-950"
      style={{ background: `radial-gradient(80% 60% at 50% 35%, ${accent}26, transparent 70%), #0d0e14` }}
    >
      {flag && (
        <img
          src={flag}
          alt=""
          aria-hidden="true"
          className="absolute top-[14%] left-1/2 h-1/2 -translate-x-1/2 object-contain opacity-[0.12] grayscale"
        />
      )}
      <svg viewBox="0 0 100 120" className="relative h-[78%] opacity-60" aria-hidden="true">
        <defs>
          <linearGradient id={`sil-${accent.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={accent} stopOpacity="0.35" />
            <stop offset="1" stopColor="#0d0e14" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M50 14c10 0 17 8 17 18 0 7-3 13-8 16 14 4 25 14 29 30l4 42H8l4-42c4-16 15-26 29-30-5-3-8-9-8-16 0-10 7-18 17-18z"
          fill={`url(#sil-${accent.replace('#', '')})`}
        />
      </svg>
      {label && (
        <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 font-display text-xl font-bold tracking-widest text-zinc-500/50">
          {label}
        </span>
      )}
    </div>
  );
}
