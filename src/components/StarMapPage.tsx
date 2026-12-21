import { useMemo } from 'react';
import { Compass, ShieldCheck } from 'lucide-react';
import {
  createStarMapTemplate,
  type FactionRecord,
  type TalentTreeDef,
} from '../types/schema';
import { FactionGlyph } from './FactionGlyph';
import { buildStarSectors, TalentGraphCanvas } from './TalentGraphCanvas';

/** 全職業通用的《夢之形》式五象限勢力星盤頁 */
export function StarMapPage({
  starMap,
  factions,
  isEditorMode,
  onUpdateStarMap,
}: {
  starMap?: TalentTreeDef;
  factions: FactionRecord[];
  isEditorMode: boolean;
  onUpdateStarMap: (next: TalentTreeDef) => void;
}) {
  const sectors = useMemo(() => buildStarSectors(factions), [factions]);

  return (
    <div className="space-y-6">
      {/* 標題與核心設計原則卡片 */}
      <section className="panel relative overflow-hidden rounded-2xl px-6 py-7 sm:px-8">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-28 -right-20 size-80 rounded-full bg-sky-500/15 blur-3xl"
        />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 font-display text-xs tracking-[0.3em] text-sky-300/80 uppercase">
              <Compass className="size-4" />
              Faction Constellation
            </p>
            <h1 className="mt-1 font-serif text-3xl font-bold tracking-wide text-zinc-50 sm:text-4xl">
              五象限勢力星盤
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-400">
              全職業通用的局外養成星盤：分為<span className="text-amber-200">「永久解鎖（不佔星槽）」</span>與
              <span className="text-sky-200">「星槽後勤（出發前有限槽位自由混搭）」</span>。
            </p>
          </div>

          <div className="inline-flex items-start gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-400" />
            <span>
              <strong>拒絕卡池污染</strong>：40 位英雄祝福卡預設全進局內卡池；星盤僅解鎖武器、外觀、重骰／排除與勢力信物。
            </span>
          </div>
        </div>

        {/* 五勢力圖例 */}
        <div className="relative mt-5 flex flex-wrap gap-2">
          {sectors.map((sec) => (
            <span
              key={sec.id}
              className="inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-medium"
              style={{
                color: sec.color,
                borderColor: `${sec.color}44`,
                backgroundColor: `${sec.color}14`,
              }}
            >
              <FactionGlyph factionId={sec.id} color={sec.color} className="size-3.5" />
              {sec.name}
            </span>
          ))}
        </div>
      </section>

      {/* 互動五象限星盤畫布 */}
      <TalentGraphCanvas
        tree={starMap}
        layout="starMap"
        accentColor="#38bdf8"
        title="五象限勢力星盤（通用）"
        subtitle="試點模式：左鍵點亮永久解鎖（0 槽）或裝備星槽（消耗星槽），右鍵／再點退回；切到編輯模式可自由拖曳與連線。"
        isEditorMode={isEditorMode}
        sectors={sectors}
        onCreateTemplate={() => createStarMapTemplate(factions)}
        onChange={onUpdateStarMap}
      />
    </div>
  );
}
