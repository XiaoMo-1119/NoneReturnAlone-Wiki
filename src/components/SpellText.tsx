/** 秘法師 14 招融合魔法的圖示，檔名是用到的屬性：F 火、I 冰、L 雷、A 奧 */
const SPELL_ICONS: Record<string, string> = {
  天火葬列: 'F',
  永冬之棺: 'I',
  九霄雷霆: 'L',
  群星同行: 'A',
  熔霜彈: 'FI',
  赤雷隕星: 'FL',
  聖焰吐息: 'FA',
  風雷加護: 'IL',
  霜時停滯: 'IA',
  貫天之槍: 'LA',
  極晝恩澤: 'FIA',
  天穹雷獄: 'ILA',
  星核崩解: 'FAL',
  萬象天災: 'FIL',
};

/** 技能說明：「・屬性「招式」：…」的列前面放那一招的圖示，其他文字照原樣 */
export function SpellText({ text }: { text: string }) {
  const lines = text.split('\n');
  const iconOf = (line: string) => SPELL_ICONS[line.match(/^・[^「：]*「([^」]+)」/)?.[1] ?? ''];
  if (!lines.some(iconOf)) return <>{text}</>;
  return (
    <>
      {lines.map((line, i) => {
        const icon = iconOf(line);
        if (!icon) return <span key={i} className="block min-h-[1lh]">{line}</span>;
        return (
          <span key={i} className="flex items-start gap-3 py-1">
            <img src={`./images/spells/Q_${icon}.webp`} alt="" loading="lazy" className="size-11 shrink-0" />
            <span className="min-w-0 self-center">{line.slice(1)}</span>
          </span>
        );
      })}
    </>
  );
}
