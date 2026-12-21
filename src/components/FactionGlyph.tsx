import { cn } from '../lib/cn';

/**
 * 各勢力的極簡線條小圖示（以勢力 ID 對應）。
 * MO 密涅瓦修會：貓頭鷹｜OE 黑曜帝國：黑狼｜DI 潛龍群島：蒼龍｜AG 灰隼公會：獵鷹｜TA 荊冠同盟：白鹿
 * 沒有對應圖示的勢力會顯示一個圓點。
 */
const GLYPHS: Record<string, React.ReactNode> = {
  // Owl face: angled ear tufts, brow V, big ringed eyes, small beak
  MO: (
    <>
      <path d="M4 5.5c2 .6 3.4 1.6 4.4 2.6h7.2c1-1 2.4-2 4.4-2.6-.4 1.8-.5 3-.5 4.6 0 5-3.3 8.9-7.5 8.9s-7.5-3.9-7.5-8.9c0-1.6-.1-2.8-.5-4.6z" />
      <path d="M7.6 9.2 12 11.4l4.4-2.2" />
      <circle cx="8.9" cy="12.4" r="2.5" />
      <circle cx="15.1" cy="12.4" r="2.5" />
      <circle cx="8.9" cy="12.4" r="1" fill="currentColor" stroke="none" />
      <circle cx="15.1" cy="12.4" r="1" fill="currentColor" stroke="none" />
      <path d="m12 13.8-1 1.4 1 1.3 1-1.3z" fill="currentColor" />
    </>
  ),
  // Wolf head: tall ears, ruffed cheeks, long muzzle
  OE: (
    <>
      <path d="M4.2 3 8.6 8h6.8l4.4-5-.5 6.8L21 12.6l-3.1 1.3-2.3 3.5L12 21l-3.6-3.6-2.3-3.5L3 12.6l1.7-2.8z" />
      <path d="m8 11.2 2.2 1M16 11.2l-2.2 1" />
      <path d="M10.7 16.3h2.6L12 17.8z" fill="currentColor" />
    </>
  ),
  // Dragon head in profile: swept-back horns, brow, open jaw, whisker
  DI: (
    <>
      <path d="M3 10.2 8 8.7c1.9-2 4.3-3 7-2.8 2.6.2 4.6 2.4 5 5.2V20.5" />
      <path d="M3 10.2 9 11.5l-4.4 1.6 3.9 1.6h4.6l1 1V20.5" />
      <path d="M14.6 6 20.4 2.8M17.4 7.2l4.4-.6" />
      <path d="m10.8 7.9 3-.7" />
      <circle cx="12.6" cy="9.2" r="0.8" fill="currentColor" stroke="none" />
      <path d="M5.2 9.6C3.6 8.8 2.6 7.6 2.3 6.2" />
    </>
  ),
  // Falcon, heraldic spread wings with feathered tips, head turned aside
  AG: (
    <>
      <path d="M11 9.4C8.5 6.9 5.6 5.3 2.4 4.8l1.5 2.2-1 .4 2 1.8-1 .5 2.6 1.6c1.5.8 3.3 1.1 4.5 1" />
      <path d="M13 9.4c2.5-2.5 5.4-4.1 8.6-4.6l-1.5 2.2 1 .4-2 1.8 1 .5-2.6 1.6c-1.5.8-3.3 1.1-4.5 1" />
      <path d="M11 9.4c0 3.6.4 6.4 1 8 .6-1.6 1-4.4 1-8" />
      <path d="M11 9.4c-.4-1.7.2-3.2 1.3-3.7 1-.5 2.1.1 2.4 1.1l-1.5.5" />
      <path d="m10.7 17.6 1.3 3.2 1.3-3.2" />
    </>
  ),
};

/** 有圖檔的勢力 ID */
const FACTION_ICON_IDS = new Set(['MO', 'OE', 'DI', 'AG', 'TA']);

export function FactionGlyph({
  factionId,
  color,
  className,
}: {
  factionId: string;
  color?: string;
  className?: string;
}) {
  const id = (factionId || '').toUpperCase();
  // 使用者提供的勢力圖標（public/images/factions/<ID>_icon.png）
  if (FACTION_ICON_IDS.has(id)) {
    return (
      <img
        src={`./images/factions/${id}_icon.png`}
        alt=""
        aria-hidden="true"
        draggable={false}
        className={cn('size-4 shrink-0 object-contain', className)}
      />
    );
  }
  const glyph = GLYPHS[id];
  if (!glyph) {
    return (
      <span
        aria-hidden="true"
        className={cn('inline-block size-2 shrink-0 rounded-full', className && 'size-2')}
        style={{ backgroundColor: color }}
      />
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('size-4 shrink-0', className)}
      style={{ color }}
    >
      {glyph}
    </svg>
  );
}
