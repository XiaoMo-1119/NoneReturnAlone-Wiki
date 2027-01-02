import { RunLevels } from './ClassGrowth';
import type { WeaponDef } from '../types/schema';
import { ClassLevels } from './ClassLevels';
import { DownedRules } from './DownedRules';
import { ElementRules } from './ElementRules';
import { LootRules } from './LootRules';
import { PageHeader } from './ui';

/** 遊戲玩法：不屬於任何一個職業、全隊共用的規則都放這裡 */
export function GameplayPage({ weapons }: { weapons: WeaponDef[] }) {
  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Gameplay" title="遊戲玩法" description="不管選哪個職業都一樣的規則。" />
      <section className="animate-fade-up">
        <h2 className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-serif text-xl font-bold text-zinc-50">
          倒地與復活
          <span className="font-sans text-xs font-normal text-zinc-500">數值待測試</span>
        </h2>
        <DownedRules />
      </section>
      <section className="animate-fade-up">
        <h2 className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-serif text-xl font-bold text-zinc-50">
          寶箱、商人與武器鍛造
          <span className="font-sans text-xs font-normal text-zinc-500">數值待測試</span>
        </h2>
        <LootRules />
      </section>
      <section className="animate-fade-up">
        <h2 className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-serif text-xl font-bold text-zinc-50">
          屬性效果
          <span className="font-sans text-xs font-normal text-zinc-500">數值待測試</span>
        </h2>
        <ElementRules />
      </section>
      <section className="animate-fade-up">
        <h2 className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-serif text-xl font-bold text-zinc-50">
          職業等級與星火
          <span className="font-sans text-xs font-normal text-zinc-500">數值待測試</span>
        </h2>
        <ClassLevels weapons={weapons} />
      </section>
      <section className="animate-fade-up">
        <h2 className="mb-3 font-serif text-xl font-bold text-zinc-50">遠征等級</h2>
        <RunLevels />
      </section>
    </div>
  );
}
