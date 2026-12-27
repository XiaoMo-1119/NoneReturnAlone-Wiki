import { Check } from 'lucide-react';
import { TALENT_NODE_KIND_META, type TalentNodeDef } from '../../types/schema';
import { StatusBadge } from '../ui';
import { glyphFor } from './NodeGlyph';
import { EXCLUSIVE_LABEL } from './NodeEditor';

/** 節點圖示小方塊 */
export function NodeBadge({ node, color, iconUrl, className = 'size-9' }: { node: TalentNodeDef; color: string; iconUrl?: string; className?: string }) {
  const Glyph = glyphFor(node.kind, node.icon);
  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg border ${className}`}
      style={{ color, borderColor: `${color}66`, backgroundColor: `${color}1a` }}
    >
      {Glyph ? (
        <Glyph className="size-1/2" strokeWidth={1.8} />
      ) : (
        <img src={iconUrl} alt="" className="size-full object-cover" />
      )}
    </span>
  );
}

/** 節點內容（懸停提示與側欄共用） */
export function NodeInfo({
  node,
  color,
  iconUrl,
  rank,
  isStarMap,
}: {
  node: TalentNodeDef;
  color: string;
  iconUrl?: string;
  rank: number;
  isStarMap: boolean;
}) {
  const facts = [
    node.kind === 'unlock' ? '不佔星槽' : `${isStarMap ? '星槽' : '點數'} ${node.cost}`,
    node.needPoints ? `前面各層先投入 ${node.needPoints} 點` : '',
    node.maxRank > 1 ? `等級 ${rank}/${node.maxRank}` : '',
    node.exclusiveGroup ? `${EXCLUSIVE_LABEL[node.exclusiveGroup] || node.exclusiveGroup}只能選 1 個` : '',
  ].filter(Boolean);
  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2.5">
        <NodeBadge node={node} color={color} iconUrl={iconUrl} className="size-10" />
        <div className="min-w-0">
          <h4 className="text-base leading-snug font-bold text-zinc-50">{node.name || node.id}</h4>
          <p className="text-xs font-medium" style={{ color }}>
            {TALENT_NODE_KIND_META[node.kind].label}
          </p>
        </div>
      </div>
      {node.paused && <p className="rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-300">目前沒有作用，等天賦樹重新設計。</p>}
      <p className="text-[0.8125rem] leading-relaxed whitespace-pre-line text-zinc-300">{node.effect || '尚未填寫效果說明。'}</p>
      <p className="text-xs text-zinc-500">{facts.join('　')}</p>
    </div>
  );
}

/** 試點模式側欄：選中的節點與目前配置 */
export function BuildPanel({
  selected,
  active,
  ranks,
  isStarMap,
  colorOf,
  iconOf,
  onSelect,
  onInvest,
  onRefund,
}: {
  selected: TalentNodeDef | null;
  active: Array<{ node: TalentNodeDef; rank: number }>;
  ranks: Record<string, number>;
  isStarMap: boolean;
  colorOf: (n: TalentNodeDef) => string;
  iconOf: (n: TalentNodeDef) => string;
  onSelect: (id: string) => void;
  onInvest: (n: TalentNodeDef) => void;
  onRefund: (n: TalentNodeDef) => void;
}) {
  const rank = selected ? ranks[selected.id] || 0 : 0;
  return (
    <div className="flex min-h-0 flex-1 flex-col divide-y divide-white/5 overflow-y-auto">
      <div className="p-4">
        {selected ? (
          <>
            <NodeInfo node={selected} color={colorOf(selected)} iconUrl={iconOf(selected)} rank={rank} isStarMap={isStarMap} />
            <div className="mt-3 flex items-center justify-between gap-2">
              {selected.status ? <StatusBadge status={selected.status} /> : <span />}
              <span className="flex gap-1.5 text-xs">
                {rank > 0 && (
                  <button type="button" onClick={() => onRefund(selected)} className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-zinc-300 hover:text-white">
                    退回
                  </button>
                )}
                {rank < Math.max(1, selected.maxRank || 1) && (
                  <button type="button" onClick={() => onInvest(selected)} className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-3 py-1.5 font-semibold text-zinc-950 hover:bg-sky-400">
                    <Check className="size-3.5" />
                    點亮
                  </button>
                )}
              </span>
            </div>
          </>
        ) : (
          <p className="text-xs leading-relaxed text-zinc-500">點節點就會點亮，再點一次或按右鍵退回。</p>
        )}
      </div>

      <div className="flex-1 p-4">
        <div className="mb-2.5 flex items-center justify-between text-xs font-semibold text-zinc-300">
          <span>{isStarMap ? '目前星盤' : '目前配點'}</span>
          <span className="font-mono text-zinc-500 tabular-nums">{active.length}</span>
        </div>
        {active.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-800 p-4 text-center text-xs text-zinc-500">還沒點亮任何節點</p>
        ) : (
          <ul className="space-y-1.5">
            {active.map(({ node, rank: r }) => (
              <li key={node.id}>
                <button
                  type="button"
                  onClick={() => onSelect(node.id)}
                  className="flex w-full items-start gap-2.5 rounded-xl border border-white/5 bg-zinc-900/60 p-2 text-left transition-colors hover:border-white/20"
                >
                  <NodeBadge node={node} color={colorOf(node)} iconUrl={iconOf(node)} />
                  <span className="min-w-0">
                    <span className="block text-[0.8125rem] font-semibold text-zinc-100">
                      {node.name || node.id}
                      {node.maxRank > 1 && <span className="ml-1 font-mono text-xs text-sky-300">{r}/{node.maxRank}</span>}
                    </span>
                    {node.paused && <span className="mt-0.5 block text-xs text-amber-300">目前沒有作用</span>}
                    {node.effect && <span className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-zinc-400">{node.effect}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
