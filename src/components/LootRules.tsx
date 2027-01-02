import { FORGE_TIERS, LOOT_RULES } from '../types/schema';

const icon = (name: string) => `./images/loot/${name}.webp`;

/** 寶箱、商人、武器鍛造與背包：全職業共用 */
export function LootRules() {
  return (
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5 sm:p-5">
      <ol className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
        {FORGE_TIERS.map((t) => (
          <li key={t.name} className="border-t-2 pt-2.5" style={{ borderColor: t.color }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold" style={{ color: t.color }}>{t.name}</span>
              {t.cost > 0 && (
                <span className="flex items-center gap-1 text-xs text-zinc-400 tabular-nums">
                  <img src={icon('Mat_Forge')} alt="鍛造石" width={16} height={16} className="size-4" />
                  {t.cost} 顆
                </span>
              )}
            </div>
            <p className="mt-1 text-[0.8125rem] leading-relaxed text-pretty text-zinc-400">{t.text}</p>
          </li>
        ))}
      </ol>
      <dl className="mt-5 grid gap-x-6 gap-y-4 border-t border-zinc-800/80 pt-4 sm:grid-cols-2">
        {LOOT_RULES.map((r) => (
          <div key={r.title}>
            <dt className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              {r.title}
              <span className="flex gap-1" aria-hidden="true">
                {r.icons.map((n) => <img key={n} src={icon(n)} alt="" width={20} height={20} loading="lazy" className="size-5" />)}
              </span>
            </dt>
            <dd className="mt-1 text-[0.8125rem] leading-relaxed text-pretty text-zinc-400">{r.text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
