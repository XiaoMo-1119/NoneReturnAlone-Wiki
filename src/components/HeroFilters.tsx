import { cn } from '../lib/cn';
import { CLASS_META, CLASS_OPTIONS, type CharacterRecord, type FactionRecord } from '../types/schema';
import { ClassIcon } from './ClassIcon';
import { FactionGlyph } from './FactionGlyph';

/** 勢力與職業兩排篩選，英雄名冊與命定武器共用。'ALL' 是不篩選 */
export function HeroFilters({
  characters,
  factions,
  factionFilter,
  classFilter,
  onFaction,
  onClass,
}: {
  characters: CharacterRecord[];
  factions: FactionRecord[];
  factionFilter: string;
  classFilter: string;
  onFaction: (id: string) => void;
  onClass: (cls: string) => void;
}) {
  return (
    <div className="panel relative z-20 space-y-3 rounded-2xl p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onFaction('ALL')}
          className={cn(
            'inline-flex flex-[1_1_7rem] items-center justify-center gap-2 self-stretch rounded-lg border px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
            factionFilter === 'ALL'
              ? 'border-sky-500 bg-sky-500 font-semibold text-zinc-950'
              : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
          )}
        >
          全勢力
          <span className="font-mono text-[0.6875rem] tabular-nums opacity-75">{characters.length}</span>
        </button>
        {factions.map((f) => {
          const count = characters.filter((c) => c.factionId === f.id).length;
          const active = factionFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => onFaction(f.id)}
              style={
                active
                  ? {
                      borderColor: `${f.accentColor || '#22d3ee'}`,
                      backgroundColor: `${f.accentColor || '#22d3ee'}26`,
                    }
                  : undefined
              }
              className={cn(
                'inline-flex flex-[1_1_10rem] items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                active
                  ? 'font-semibold text-zinc-50'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
              )}
            >
              <FactionGlyph factionId={f.id} color={f.accentColor || '#22d3ee'} className="size-7" />
              <span>{f.name}</span>
              <span className="font-mono text-[0.6875rem] tabular-nums opacity-70">{count}</span>
            </button>
          );
        })}

      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex w-full flex-wrap rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
          {(['ALL', ...CLASS_OPTIONS] as const).map((r) => {
            const meta = r === 'ALL' ? undefined : CLASS_META[r];
            const active = classFilter === r;
            return (
              <button
                key={r}
                type="button"
                title={meta ? `${meta.zh} ${meta.en}` : '全部職業'}
                onClick={() => onClass(r)}
                className={cn(
                  'inline-flex flex-[1_1_5.5rem] items-center justify-center gap-1.5 rounded-md px-2 sm:flex-[1_1_7rem] sm:px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                  active
                    ? meta
                      ? 'font-semibold'
                      : 'bg-sky-500 font-semibold text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                )}
                style={
                  active && meta
                    ? { color: meta.color, backgroundColor: `${meta.color}22`, boxShadow: `inset 0 0 0 1px ${meta.color}80` }
                    : undefined
                }
              >
                {meta && (
                  <span style={{ color: meta.color }} className={cn(!active && 'opacity-70')}>
                    <ClassIcon cls={r} className="size-7" />
                  </span>
                )}
                {meta ? meta.zh : '全職業'}
              </button>
            );
          })}
        </div>

      </div>

    </div>
  );
}
