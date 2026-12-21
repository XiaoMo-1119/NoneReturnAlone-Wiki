import { Settings2 } from 'lucide-react';
import { cn } from '../lib/cn';
import type { FactionRecord } from '../types/schema';
import { FactionGlyph } from './FactionGlyph';

/** 勢力背景：頂部勢力大分頁（與職業頁相同樣式） */
export function FactionTabs({
  factions,
  current,
  onSelect,
  isEditorMode,
  onManage,
}: {
  factions: FactionRecord[];
  current?: string;
  onSelect: (id: string) => void;
  isEditorMode: boolean;
  onManage: () => void;
}) {
  return (
    <div className="space-y-2">
      <div
        role="tablist"
        aria-label="勢力"
        className="panel grid gap-1 rounded-2xl p-1.5"
        style={{ gridTemplateColumns: `repeat(${Math.max(factions.length, 1)}, minmax(0, 1fr))` }}
      >
        {factions.map((f) => {
          const color = f.accentColor || '#22d3ee';
          const active = f.id === current;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelect(f.id)}
              style={
                active
                  ? {
                      color,
                      backgroundColor: `${color}1f`,
                      boxShadow: `inset 0 0 0 1px ${color}99, 0 10px 30px -14px ${color}`,
                    }
                  : undefined
              }
              className={cn(
                'group flex flex-col items-center gap-1.5 rounded-xl px-2 py-3 transition-all duration-200',
                active ? 'font-semibold' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-100'
              )}
            >
              <FactionGlyph
                factionId={f.id}
                color={color}
                className={cn(
                  'size-10 transition-all duration-200 sm:size-12',
                  active ? 'scale-105' : 'opacity-60 grayscale-[35%] group-hover:opacity-100 group-hover:grayscale-0'
                )}
              />
              <span className="text-center text-xs whitespace-nowrap sm:text-base">{f.name}</span>
            </button>
          );
        })}
      </div>
      {isEditorMode && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onManage}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-zinc-100"
          >
            <Settings2 className="size-3.5" />
            管理勢力（新增／排序／刪除）
          </button>
        </div>
      )}
    </div>
  );
}
