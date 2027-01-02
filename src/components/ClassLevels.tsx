import { CLASS_LEVEL_RULES, CLASS_LEVELS, CLASS_META, CLASS_WEAPON_ORDER, type WeaponDef } from '../types/schema';

const WEAPON_HEADS = ['Lv 1', 'Lv 4', 'Lv 8', '軍械庫'];

/** 職業等級、天賦點與武器解鎖：全職業共用 */
export function ClassLevels({ weapons }: { weapons: WeaponDef[] }) {
  const nameOf = (id?: string) => weapons.find((w) => w.id === id)?.name ?? '';
  return (
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5 sm:p-5">
      <ol className="grid grid-cols-2 gap-x-4 gap-y-3 min-[480px]:grid-cols-5 lg:grid-cols-10">
        {CLASS_LEVELS.map((l) => (
          <li key={l.level} className="border-t-2 pt-2" style={{ borderColor: l.weapon || l.armory ? '#FFB25A' : '#3f3f46' }}>
            <span className="block text-sm font-semibold text-zinc-100 tabular-nums">Lv {l.level}</span>
            <span className="block text-[0.8125rem] leading-relaxed text-zinc-400">
              {[l.weapon && `第 ${l.weapon} 把武器`, l.point && '天賦點 +1', l.armory && '滿級軍械庫'].filter(Boolean).map((t) => (
                <span key={String(t)} className="block">{t}</span>
              ))}
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-5 overflow-x-auto border-t border-zinc-800/80 pt-4">
        <table className="w-full min-w-[30rem] text-left text-[0.8125rem]">
          <thead>
            <tr className="text-xs text-zinc-500">
              <th className="pb-2 font-normal">職業</th>
              {WEAPON_HEADS.map((h) => <th key={h} className="pb-2 font-normal">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {CLASS_WEAPON_ORDER.map((row) => (
              <tr key={row.classId} className="border-t border-zinc-900">
                <th className="py-1.5 font-semibold" style={{ color: CLASS_META[row.classId].color }}>{CLASS_META[row.classId].zh}</th>
                {WEAPON_HEADS.map((h, i) => <td key={h} className="py-1.5 text-zinc-300">{nameOf(row.weapons[i])}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="mt-4 grid gap-x-6 gap-y-4 border-t border-zinc-800/80 pt-4 sm:grid-cols-2">
        {CLASS_LEVEL_RULES.map((r) => (
          <div key={r.title}>
            <dt className="text-sm font-semibold text-zinc-100">{r.title}</dt>
            <dd className="mt-1 text-[0.8125rem] leading-relaxed text-pretty text-zinc-400">{r.text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
