import { cn } from '../lib/cn';
import { LANE_LABELS, SKILL_LANES, SKILL_TAG_COLOR, SKILL_TAGS, type SkillLane, type SkillTag } from '../types/schema';

export function TagButton({ tag, active, onClick }: { tag: SkillTag; active: boolean; onClick: () => void }) {
  const color = SKILL_TAG_COLOR[tag];
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      style={active ? { color, borderColor: `${color}99`, backgroundColor: `${color}22` } : undefined}
      className={cn(
        'rounded-lg border px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors',
        !active && 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
      )}
    >
      {tag}
    </button>
  );
}

/** 唯讀標籤，職業技能與命定武器共用 */
export function TagList({ tags, className }: { tags: SkillTag[] | undefined; className: string }) {
  return (
    <>
      {tags?.map((t) => (
        <span
          key={t}
          className={cn('rounded border font-medium whitespace-nowrap', className)}
          style={{ color: SKILL_TAG_COLOR[t], borderColor: `${SKILL_TAG_COLOR[t]}55`, backgroundColor: `${SKILL_TAG_COLOR[t]}14` }}
        >
          {t}
        </span>
      ))}
    </>
  );
}

/** 編輯視窗的標籤複選；都沒選時回傳 undefined，不存空陣列 */
export function TagPicker({ value, onChange }: { value: SkillTag[] | undefined; onChange: (next: SkillTag[] | undefined) => void }) {
  const toggle = (tag: SkillTag) => {
    const next = SKILL_TAGS.filter((t) => (t === tag ? !value?.includes(t) : value?.includes(t)));
    onChange(next.length > 0 ? next : undefined);
  };
  return (
    <div role="group" aria-label="標籤" className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-zinc-300">標籤</span>
        <span className="text-[0.6875rem] text-zinc-500">可以複選</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {SKILL_TAGS.map((t) => (
          <TagButton key={t} tag={t} active={Boolean(value?.includes(t))} onClick={() => toggle(t)} />
        ))}
      </div>
    </div>
  );
}

/** 三顆菱形代表左、中、右線，亮起的那顆是所在的路線；和天賦點同一套圖樣 */
function LanePips({ lane, color, lit = true }: { lane: SkillLane; color: string; lit?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5" aria-hidden>
      {SKILL_LANES.map((l) => {
        const on = l === lane;
        return (
          <span
            key={l}
            className={cn('rotate-45 rounded-[1px]', on ? 'size-2' : 'size-1.5 border border-zinc-600', on && !lit && 'bg-zinc-500')}
            style={on && lit ? { backgroundColor: color, boxShadow: `0 0 8px ${color}` } : undefined}
          />
        );
      })}
    </span>
  );
}

/** 技能屬於天賦樹的哪一線；用菱形和襯線字，沒有外框，和技能標籤區分 */
export function LaneTag({ lane, color }: { lane: SkillLane | undefined; color: string }) {
  if (!lane) return null;
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <LanePips lane={lane} color={color} />
      <span className="font-display text-sm font-semibold tracking-[0.15em] text-zinc-200">{LANE_LABELS[lane]}</span>
      <span aria-hidden className="h-4 w-px bg-gradient-to-b from-transparent via-zinc-500 to-transparent" />
    </span>
  );
}

/** 路線單選：再按一次已選的會取消 */
export function LanePicker({ value, color, onChange, note }: { value: SkillLane | undefined; color: string; onChange: (lane: SkillLane | undefined) => void; note?: string }) {
  return (
    <div role="group" aria-label="天賦路線" className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-zinc-300">天賦路線</span>
        <span className="text-[0.6875rem] text-zinc-500">選 1 個，技能會依左、中、右排列</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {SKILL_LANES.map((lane) => (
          <button
            key={lane}
            type="button"
            aria-pressed={value === lane}
            onClick={() => onChange(value === lane ? undefined : lane)}
            style={value === lane ? { borderColor: `${color}99`, backgroundColor: `${color}22` } : undefined}
            className={cn(
              'flex items-center justify-center gap-2.5 rounded-lg border px-3 py-2 font-display text-sm font-semibold tracking-[0.15em] transition-colors',
              value === lane ? 'text-zinc-100' : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
            )}
          >
            <LanePips lane={lane} color={color} lit={value === lane} />
            {LANE_LABELS[lane]}
          </button>
        ))}
      </div>
      {note && <p className="text-xs text-amber-300">{note}</p>}
    </div>
  );
}
