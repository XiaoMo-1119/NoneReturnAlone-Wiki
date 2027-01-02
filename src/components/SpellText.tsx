/** 說明裡有自己圖示的招式。秘法師融合魔法的檔名是用到的屬性：F 火、I 冰、L 雷、A 奧；戰術家八道軍令照編號 */
const SPELL_ICONS: Record<string, string> = {
  天火葬列: 'Q_F',
  永冬之棺: 'Q_I',
  九霄雷霆: 'Q_L',
  群星同行: 'Q_A',
  熔霜彈: 'Q_FI',
  赤雷隕星: 'Q_FL',
  聖焰吐息: 'Q_FA',
  風雷加護: 'Q_IL',
  霜時停滯: 'Q_IA',
  貫天之槍: 'Q_LA',
  極晝恩澤: 'Q_FIA',
  天穹雷獄: 'Q_ILA',
  星核崩解: 'Q_FAL',
  萬象天災: 'Q_FIL',
  破陣衝鋒: 'Order01',
  萬箭齊發: 'Order02',
  協同進擊: 'Order03',
  火力掩護: 'Order04',
  休養生息: 'Order05',
  重整旗鼓: 'Order06',
  盾牆推進: 'Order07',
  長槍拒馬: 'Order08',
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
            <img src={`./images/spells/${icon}.webp`} alt="" loading="lazy" className="size-11 shrink-0" />
            <span className="min-w-0 self-center">{line.slice(1)}</span>
          </span>
        );
      })}
    </>
  );
}
