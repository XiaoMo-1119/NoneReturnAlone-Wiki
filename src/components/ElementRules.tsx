import { ELEMENT_RULES } from '../types/schema';

/** 屬性效果：八個職業共用 */
export function ElementRules() {
  return (
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5 sm:p-5">
      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        {ELEMENT_RULES.map((e) => (
          <div key={e.name}>
            <dt className="flex items-baseline gap-2 text-sm font-semibold text-zinc-100">
              <span style={{ color: e.color }}>{e.name}</span>
              {e.short}
            </dt>
            <dd className="mt-0.5 text-[0.8125rem] leading-relaxed text-pretty text-zinc-400">{e.text}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 border-t border-zinc-800/80 pt-3 text-xs text-zinc-500">秘法師的魔法本身就帶屬性，其他職業在鍛造台附魔後，普攻、重擊、跳擊和武器技都會帶上。</p>
    </div>
  );
}
