import { BookOpen, Sparkles, Swords } from 'lucide-react';
import { cn } from '../lib/cn';
import { CLASS_META, CLASS_OPTIONS, type ClassType } from '../types/schema';
import { ClassIcon } from './ClassIcon';

type ClassKey = Exclude<ClassType, ''>;

/** 職業總覽：頂部 8 個職業大分頁，可隨時切換 */
export function ClassesPage({
  selected,
  onSelect,
}: {
  selected?: string;
  onSelect: (cls: ClassKey) => void;
}) {
  const current: ClassKey = CLASS_OPTIONS.includes(selected as ClassKey) ? (selected as ClassKey) : CLASS_OPTIONS[0];
  const meta = CLASS_META[current];

  return (
    <div className="space-y-6">
      {/* 8 個職業分頁 */}
      <div
        role="tablist"
        aria-label="職業"
        className="panel grid grid-cols-4 gap-1 rounded-2xl p-1.5 lg:grid-cols-8"
      >
        {CLASS_OPTIONS.map((cls) => {
          const m = CLASS_META[cls];
          const active = cls === current;
          return (
            <button
              key={cls}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelect(cls)}
              style={
                active
                  ? {
                      color: m.color,
                      backgroundColor: `${m.color}1f`,
                      boxShadow: `inset 0 0 0 1px ${m.color}99, 0 10px 30px -14px ${m.color}`,
                    }
                  : undefined
              }
              className={cn(
                'group flex flex-col items-center gap-1.5 rounded-xl px-2 py-3 transition-all duration-200',
                active ? 'font-semibold' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-100'
              )}
            >
              <ClassIcon
                cls={cls}
                className={cn(
                  'size-10 transition-all duration-200 sm:size-12',
                  active ? 'scale-105' : 'opacity-60 grayscale-[35%] group-hover:opacity-100 group-hover:grayscale-0'
                )}
              />
              <span className="text-sm sm:text-base">{m.zh}</span>
            </button>
          );
        })}
      </div>

      {/* 選中職業 */}
      <section
        key={current}
        role="tabpanel"
        style={{ ['--accent' as string]: meta.color }}
        className="panel relative animate-fade-in overflow-hidden rounded-2xl"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -top-32 -left-24 size-96 rounded-full opacity-20 blur-3xl"
          style={{ backgroundColor: meta.color }}
        />
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 h-px"
          style={{ background: `linear-gradient(90deg, transparent, ${meta.color}, transparent)` }}
        />

        <div className="relative flex flex-col items-center gap-6 px-6 py-8 sm:flex-row sm:items-center sm:px-10 sm:py-10">
          <ClassIcon cls={current} className="size-28 drop-shadow-[0_8px_24px_rgba(0,0,0,0.6)] sm:size-36" />
          <div className="text-center sm:text-left">
            <p className="font-display text-xs tracking-[0.35em] text-zinc-400 uppercase">{meta.en}</p>
            <h1 className="mt-1 font-serif text-4xl font-bold tracking-wide sm:text-5xl" style={{ color: meta.color }}>
              {meta.zh}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-zinc-400">職業定位與玩法簡介尚未填寫。</p>
          </div>
        </div>

        <div className="relative grid gap-4 border-t border-white/5 px-6 py-6 sm:px-10 md:grid-cols-3">
          {[
            { icon: BookOpen, title: '定位與被動', hint: '職業定位、被動與專屬資源' },
            { icon: Sparkles, title: '技能庫', hint: '6～12 招，開局選 3 招' },
            { icon: Swords, title: '可用武器', hint: '此職業可裝備的武器' },
          ].map((s) => (
            <div key={s.title} className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
                <s.icon className="size-4" style={{ color: meta.color }} />
                {s.title}
              </div>
              <p className="mt-2 text-xs text-zinc-500">{s.hint}</p>
              <p className="mt-3 text-xs text-zinc-600">尚未填寫</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
