import { cn } from '../lib/cn';
import { GRADE_COLOR, GRADES, GROWTH_ATTRS, GROWTH_LEVELS, RUN_LEVEL_XP, RUN_MAPS, type ClassGrowth, type GrowthKey, type GrowthRow } from '../types/schema';
import { inputClass } from './ui';

/** 四個成長屬性：評級決定該項數值隨遠征等級成長多少 */
export function GrowthTable({ growth }: { growth: ClassGrowth | undefined }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-800/80 bg-zinc-950/70">
      <table className="w-full text-left tabular-nums">
        <thead>
          <tr className="border-b border-zinc-800/80 text-[0.6875rem] text-zinc-500">
            <th scope="col" className="px-3 py-2.5 font-normal sm:px-4">屬性</th>
            <th scope="col" className="px-2 py-2.5 text-center font-normal">評級</th>
            <th scope="col" className="px-3 py-2.5 font-normal max-sm:hidden">影響</th>
            {GROWTH_LEVELS.map((l) => (
              <th key={l.key} scope="col" className="px-1.5 py-2.5 text-right font-normal last:pr-3 sm:px-3 sm:last:pr-4">
                {l.level} 級
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {GROWTH_ATTRS.map((a) => {
            const row = growth?.[a.key];
            return (
              <tr key={a.key} className="border-b border-zinc-800/50 last:border-b-0">
                <th scope="row" className="px-3 py-2.5 text-sm font-semibold whitespace-nowrap text-zinc-100 sm:px-4">
                  {a.label}
                  <span className="block text-[0.625rem] font-normal text-zinc-500 sm:hidden">{a.stat.split('、')[0]}</span>
                </th>
                <td className="px-2 py-2.5 text-center text-lg font-bold" style={row?.grade ? { color: GRADE_COLOR[row.grade] } : undefined}>
                  {row?.grade || <span className="text-zinc-600">—</span>}
                </td>
                <td className="px-3 py-2.5 text-xs whitespace-nowrap text-zinc-400 max-sm:hidden">{a.stat}</td>
                {GROWTH_LEVELS.map((l) => (
                  <td
                    key={l.key}
                    className={cn('px-1.5 py-2.5 text-right font-mono text-base font-semibold last:pr-3 sm:px-3 sm:last:pr-4', !row?.[l.key] && 'text-zinc-600')}
                    style={row?.[l.key] ? { color: a.color } : undefined}
                  >
                    {row?.[l.key] || '—'}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** 遠征等級怎麼升、敵人何時變強：八個職業共用 */
export function RunLevels() {
  return (
    <div className="mt-3 grid gap-3 lg:grid-cols-2">
      <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5">
        <div className="text-[0.6875rem] text-zinc-500">升級所需經驗（全隊共享，每場重新開始）</div>
        <ol className="mt-2.5 grid grid-cols-6 gap-x-1 gap-y-2 text-center tabular-nums sm:grid-cols-11">
          {RUN_LEVEL_XP.map((xp, i) => (
            <li key={xp}>
              <span className="block text-[0.6875rem] text-zinc-500">{i + 2} 級</span>
              <span className="font-mono text-sm font-semibold text-zinc-100">{xp}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5">
        <div className="text-[0.6875rem] text-zinc-500">敵人只在換地圖時變強</div>
        <ul className="mt-2.5 grid grid-cols-3 gap-2 tabular-nums">
          {RUN_MAPS.map((m) => (
            <li key={m.name}>
              <span className="block text-xs font-semibold text-zinc-100">{m.name}</span>
              <span className="block text-[0.6875rem] text-zinc-500">
                約 {m.from}→{m.to} 級
              </span>
              <span className="block text-[0.6875rem] text-zinc-400">
                生命 ×{m.health}
              </span>
              <span className="block text-[0.6875rem] text-zinc-400">
                傷害 ×{m.damage}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** 編輯四個屬性的評級與各等級的數值 */
export function GrowthFields({ value, onChange }: { value: ClassGrowth | undefined; onChange: (next: ClassGrowth) => void }) {
  const set = (key: GrowthKey, patch: Partial<GrowthRow>) => onChange({ ...value, [key]: { ...value?.[key], ...patch } });
  return (
    <div role="group" aria-label="成長屬性" className="space-y-1.5">
      <span className="text-xs font-medium text-zinc-300">成長屬性（評級與 1／2／7／12 級的數值）</span>
      <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/50 p-3">
        {GROWTH_ATTRS.map((a) => (
          <div key={a.key} role="group" aria-label={a.label} className="grid grid-cols-[3.5rem_4.5rem_repeat(4,1fr)] items-center gap-1.5">
            <span className="text-sm text-zinc-300">
              {a.label}
              <span className="block text-[0.625rem] text-zinc-500">{a.stat}</span>
            </span>
            <select
              aria-label={`${a.label}評級`}
              className={inputClass}
              value={value?.[a.key]?.grade ?? ''}
              onChange={(e) => set(a.key, { grade: (e.target.value || undefined) as GrowthRow['grade'] })}
            >
              <option value="">—</option>
              {GRADES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
            {GROWTH_LEVELS.map((l) => (
              <input
                key={l.key}
                aria-label={`${a.label} ${l.level} 級`}
                className={cn(inputClass, 'px-2 font-mono')}
                value={value?.[a.key]?.[l.key] ?? ''}
                placeholder={`${l.level} 級`}
                onChange={(e) => set(a.key, { [l.key]: e.target.value })}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
