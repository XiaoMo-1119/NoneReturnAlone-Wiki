import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Bot, Flag, ScrollText, Shield, Sparkles, Swords, Users } from 'lucide-react';
import { cn } from '../lib/cn';
import type { PendingBinaryUpload } from '../lib/storage';
import {
  DESIGN_STATUS_OPTIONS,
  CLASS_META,
  CLASS_OPTIONS,
  type DesignDatabase,
} from '../types/schema';
import { resolveAssetUrl } from './ui';
import { ClassIcon } from './ClassIcon';
import { FactionGlyph } from './FactionGlyph';
import { SmoothImage } from './SmoothImage';

export const STATUS_BAR: Record<string, string> = {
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
    () => [...db.heroes].sort((a, b) => a.sortOrder - b.sortOrder),
    [db.heroes]
  );
  const sortedFactions = useMemo(
    () => [...db.factions].sort((a, b) => a.sortOrder - b.sortOrder),
    [db.factions]
  );
  const factionMap = useMemo(() => new Map(db.factions.map((f) => [f.id, f])), [db.factions]);

  // 有立繪的英雄輪播；沒有任何立繪時退回第一位有名字的英雄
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
    const weapons = db.weapons ?? [];
    const filledClasses = (db.classes ?? []).filter(
      (c) => c.summary.trim() || Object.values(c.stats ?? {}).some((v) => String(v ?? '').trim())
    ).length;
    return [
      { label: '職業數量', value: CLASS_OPTIONS.length, sub: '多職業相互配合', icon: Shield, hash: '#/classes' },
      { label: '武器數量', value: weapons.length, sub: '每把武器都有獨有技能', icon: Swords, hash: '#/weapons' },
      { label: '勢力陣營', value: db.factions.length, sub: '不同勢力有不同增幅', icon: Flag, hash: '#/factions' },
    ];
  }, [db]);

  const classCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of db.heroes) counts.set(c.classType || '', (counts.get(c.classType || '') || 0) + 1);
    return {
      rows: CLASS_OPTIONS.map((cls) => ({ cls, count: counts.get(cls) || 0 })),
      unassigned: counts.get('') || 0,
    };
  }, [db.heroes]);
  const maxClass = Math.max(1, ...classCounts.rows.map((r) => r.count));

  const statusCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of db.heroes) counts.set(c.status, (counts.get(c.status) || 0) + 1);
    return DESIGN_STATUS_OPTIONS.map((s) => ({ status: s, count: counts.get(s) || 0 })).filter(
      (s) => s.count > 0
    );
  }, [db.heroes]);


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
          <div className="absolute inset-0 bg-[radial-gradient(40%_50%_at_72%_45%,rgb(34_211_238/0.10),transparent_70%)]" />
        </div>

        <div className="relative grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="animate-fade-up">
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
                '英雄設計手冊｜勢力、英雄、武器與技能資料庫'}
              。在這裡翻閱每一位英雄的立繪、背景、數值與戰鬥設計。
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('#/classes')}
                className="group inline-flex items-center gap-2 rounded-lg bg-gradient-to-b from-cyan-300 to-cyan-500 px-5 py-2.5 text-sm font-bold text-zinc-950 shadow-[0_0_30px_-6px_rgb(34_211_238/0.7)] transition-all hover:from-cyan-200 hover:to-cyan-400 hover:shadow-[0_0_40px_-4px_rgb(34_211_238/0.9)]"
              >
                <Shield className="size-4" />
                職業預覽
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('#/weapons')}
                className="inline-flex items-center gap-2 rounded-lg border border-cyan-400/40 bg-cyan-400/5 px-5 py-2.5 text-sm font-semibold text-cyan-100 backdrop-blur transition-colors hover:border-cyan-300/80 hover:bg-cyan-400/10"
              >
                <Swords className="size-4" />
                查看武器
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
              onClick={() => onNavigate(`#/hero/${encodeURIComponent(hero.id)}`)}
              className="group relative mx-auto w-full max-w-sm animate-fade-up text-left [animation-delay:120ms]"
              aria-label={`查看英雄 ${hero.name}`}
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
                    <>
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 opacity-90 transition-opacity duration-500 group-hover:opacity-100"
                        style={{
                          background: `radial-gradient(ellipse 90% 68% at 50% 28%, color-mix(in oklab, ${heroFaction?.accentColor || '#e4b444'} 34%, transparent), color-mix(in oklab, ${heroFaction?.accentColor || '#e4b444'} 12%, transparent) 56%, transparent 84%), linear-gradient(180deg, color-mix(in oklab, ${heroFaction?.accentColor || '#e4b444'} 14%, rgb(9 9 11)) 0%, rgb(14 14 18) 68%, rgb(9 9 11) 100%)`,
                        }}
                      />
                      <div className="absolute inset-x-0 top-0 bottom-1">
                        <SmoothImage
                          key={hero.id}
                          src={heroSrc}
                          alt={hero.name || hero.id}
                          className="size-full animate-fade-in object-cover object-top transition-transform duration-700 group-hover:scale-[1.04]"
                        />
                      </div>
                    </>
                  ) : (
                    <div className="flex size-full items-center justify-center font-display text-5xl text-zinc-700">
                      {hero.id}
                    </div>
                  )}
                  <div className="absolute inset-x-0 -bottom-px h-2/3 bg-gradient-to-t from-zinc-950 from-[4px] via-zinc-950/70 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-5">
                    <div className="flex items-center gap-2 text-[0.6875rem] font-medium text-zinc-300">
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
        <div className="relative mt-14 flex flex-wrap gap-3">
          {stats.map((s, i) => (
            <button
              type="button"
              key={s.label}
              onClick={() => onNavigate(s.hash)}
              className="panel group flex w-full animate-fade-up items-center gap-3.5 rounded-xl py-3 pr-5 pl-3 text-left transition-colors hover:border-cyan-400/40 sm:w-auto sm:min-w-52"
              style={{ animationDelay: `${200 + i * 70}ms` }}
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-cyan-400/10 text-cyan-300 ring-1 ring-cyan-400/20 transition-colors group-hover:bg-cyan-400/15">
                <s.icon className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="flex items-baseline gap-2">
                  <span className="font-display text-2xl leading-none font-bold text-zinc-50 tabular-nums">{s.value}</span>
                  <span className="text-xs font-medium text-zinc-300">{s.label}</span>
                </span>
                <span className="mt-1 block text-[0.6875rem] text-zinc-500">{s.sub}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* ───────── CLASSES ───────── */}
      <section>
        <SectionTitle
          eyebrow="Classes"
          title="職業一覽"
          action={
            <button
              type="button"
              onClick={() => onNavigate('#/classes')}
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-300 hover:text-sky-200"
            >
              完整職業介紹 <ArrowRight className="size-3.5" />
            </button>
          }
        />
        <div className="grid grid-cols-4 gap-2 sm:gap-3 lg:grid-cols-8">
          {CLASS_OPTIONS.map((cls) => {
            const meta = CLASS_META[cls];
            return (
              <button
                key={cls}
                type="button"
                onClick={() => onNavigate(`#/classes/${cls}`)}
                className="group relative flex flex-col items-center gap-2 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60 px-2 py-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[color:var(--accent)]"
                style={{ '--accent': `${meta.color}99` } as React.CSSProperties}
              >
                <div
                  className="absolute inset-0 opacity-30 transition-opacity duration-300 group-hover:opacity-70"
                  style={{ background: `radial-gradient(100% 70% at 50% 0%, ${meta.color}33, transparent 70%)` }}
                />
                <ClassIcon cls={cls} className="relative size-10 transition-transform duration-200 group-hover:scale-110 sm:size-12" />
                <span className="relative text-center">
                  <span className="block text-sm font-semibold whitespace-nowrap text-zinc-100 sm:text-base">{meta.zh}</span>
                  <span
                    className="block font-display text-[0.625rem] tracking-[0.2em] uppercase"
                    style={{ color: meta.color }}
                  >
                    {meta.en}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ───────── GAMEPLAY ───────── */}
      <section>
        <SectionTitle eyebrow="Gameplay" title="遊戲玩法" />
        <button
          type="button"
          onClick={() => onNavigate('#/gameplay')}
          className="panel group flex w-full items-center gap-3.5 rounded-xl p-4 text-left transition-colors hover:border-cyan-400/40"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-cyan-400/10 text-cyan-300 ring-1 ring-cyan-400/20 transition-colors group-hover:bg-cyan-400/15">
            <BookOpen className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold text-zinc-100">倒地與復活、寶箱與鍛造、屬性效果、遠征等級</span>
            <span className="mt-0.5 block text-xs text-zinc-400">怎麼叫醒隊友、在哪裡復活、火冰雷有什麼用、怎麼升級、敵人何時變強</span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-sky-300 transition-transform group-hover:translate-x-0.5" />
        </button>
      </section>

      {/* ───────── FACTIONS ───────── */}
      <section>
        <SectionTitle
          eyebrow="Factions"
          title="勢力陣營"
          action={
            <button
              type="button"
              onClick={() => onNavigate('#/factions')}
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-300 hover:text-sky-200"
            >
              完整勢力背景 <ArrowRight className="size-3.5" />
            </button>
          }
        />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
          {sortedFactions.map((f) => {
            const accent = f.accentColor || '#e4b444';
            const flag = resolveAssetUrl(f.flagImage, pendingUploads);
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onNavigate(`#/faction/${encodeURIComponent(f.id)}`)}
                className="group relative flex items-center gap-3 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60 px-3 py-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[color:var(--accent)]"
                style={{ '--accent': `${accent}99` } as React.CSSProperties}
              >
                <div
                  className="absolute inset-0 opacity-30 transition-opacity duration-300 group-hover:opacity-70"
                  style={{ background: `radial-gradient(100% 90% at 0% 50%, ${accent}33, transparent 70%)` }}
                />
                <div className="relative flex h-14 w-10 shrink-0 items-center justify-center">
                  {flag ? (
                    <img
                      src={flag}
                      alt=""
                      className="max-h-14 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.6)] transition-transform duration-200 group-hover:scale-110"
                    />
                  ) : (
                    <FactionGlyph factionId={f.id} color={accent} className="size-9" />
                  )}
                </div>
                <div className="relative min-w-0">
                  <div className="truncate font-serif text-base font-bold text-zinc-50">{f.name}</div>
                  <div
                    className="mt-0.5 font-display text-[0.625rem] leading-snug tracking-[0.2em] uppercase"
                    style={{ color: accent }}
                  >
                    {(() => {
                      // 英文名固定分兩行：第一個字一行，其餘一行
                      const [first, ...rest] = (f.englishName || f.id).trim().split(/\s+/);
                      return (
                        <>
                          <span className="block truncate">{first}</span>
                          <span className="block min-h-[1.375em] truncate">{rest.join(' ')}</span>
                        </>
                      );
                    })()}
                  </div>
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
          title="英雄名冊"
          action={
            <button
              type="button"
              onClick={() => onNavigate('#/heroes')}
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-300 hover:text-sky-200"
            >
              查看全部 {db.heroes.length} 位 <ArrowRight className="size-3.5" />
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
                  onClick={() => onNavigate(`#/hero/${encodeURIComponent(c.id)}`)}
                  className="group relative w-36 shrink-0 snap-start overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 text-left transition-all hover:-translate-y-0.5 hover:border-zinc-600"
                >
                  <div className="relative aspect-[3/4] overflow-hidden bg-zinc-950">
                    {src ? (
                      <>
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 opacity-85 transition-opacity duration-500 group-hover:opacity-100"
                          style={{
                            background: `radial-gradient(ellipse 90% 72% at 50% 28%, color-mix(in oklab, ${accent} 34%, transparent), color-mix(in oklab, ${accent} 12%, transparent) 56%, transparent 84%), linear-gradient(180deg, color-mix(in oklab, ${accent} 14%, rgb(9 9 11)) 0%, rgb(15 15 19) 68%, rgb(9 9 11) 100%)`,
                          }}
                        />
                        <SmoothImage
                          src={src}
                          alt={c.name}
                          className="relative z-0 size-full object-cover object-top transition-transform duration-500 group-hover:scale-105 [clip-path:inset(0_1px_2px)]"
                        />
                      </>
                    ) : (
                      <Silhouette accent={accent} flag={f ? resolveAssetUrl(f.flagImage, pendingUploads) : ''} />
                    )}
                    <div className="absolute -inset-x-px bottom-0 h-1/2 bg-gradient-to-t from-zinc-950 to-transparent" />
                    <div className="absolute inset-x-0 top-0 h-0.5" style={{ backgroundColor: accent }} />
                    <div className="absolute inset-x-0 bottom-0 p-2.5">
                      <div className="font-serif text-sm font-bold text-zinc-50">{c.name}</div>
                      <div className="truncate text-[0.625rem] text-zinc-400">{c.classTitle || '未定稱號'}</div>
                    </div>
                  </div>
                </button>
              );
            })}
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
        <div className="font-display text-[0.6875rem] font-semibold tracking-[0.3em] text-sky-400/90 uppercase">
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
