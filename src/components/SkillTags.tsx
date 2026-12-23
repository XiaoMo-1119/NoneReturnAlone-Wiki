import { cn } from '../lib/cn';
import { SKILL_TAG_COLOR, SKILL_TAGS, type SkillTag } from '../types/schema';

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
