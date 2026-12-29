import { DOWNED_LAYERS, DOWNED_RULES, type ClassRecord } from '../types/schema';

/** 頭上標誌的三片羽毛（右翼，左翼鏡像），由下往上是第 1～3 段 */
const FEATHERS = [
  { d: 'M9.4,29.9 C10.5,28 11.8,26.3 13.1,24.8 C14.4,23.4 15.8,22.2 17.3,21.2 C18.7,20.3 20.4,19.5 22,19 C23.5,18.4 25.1,18 26.7,17.8 C28.4,17.7 30.1,18.1 31.9,18.1 C33.9,18.1 36,18.1 38,17.9 C39.8,17.7 41.6,17.4 43.3,17 C45.1,16.6 47,16.1 48.7,15.4 C50.5,14.7 52.2,13.7 53.7,12.8 C55,12 56.1,11.1 57.2,10.3 C56.6,11.9 55.8,13.5 54.9,15.1 C53.9,16.7 52.6,18.3 51.3,19.8 C49.9,21.4 48.3,23.1 46.6,24.4 C45,25.7 43,26.9 41.1,27.7 C39.3,28.5 37.3,29 35.4,29.3 C33.4,29.5 31.3,29.4 29.3,29.2 C27.2,29 25.1,28.3 23.1,28 C21.3,27.8 19.6,27.5 17.9,27.6 C16.4,27.6 14.9,27.8 13.5,28.2 C12.1,28.6 10.7,29.2 9.4,29.9 Z', from: [9.44, 29.95], to: [57.16, 10.26] },
  { d: 'M24.4,15 C24.8,12.2 25.5,9.6 26.4,7.2 C27.3,5 28.4,3 29.6,1.3 C30.9,-0.4 32.5,-1.9 34.1,-3.2 C35.7,-4.5 37.3,-5.6 39.1,-6.4 C41,-7.2 43.2,-7.4 45.3,-8 C47.5,-8.8 50,-9.6 52.2,-10.5 C54.2,-11.4 56.1,-12.4 58,-13.6 C59.9,-14.7 61.9,-16 63.6,-17.4 C65.4,-18.9 67.1,-20.7 68.5,-22.4 C69.6,-23.8 70.6,-25.2 71.5,-26.5 C71.4,-24.4 71.1,-22.2 70.6,-20.1 C70.1,-17.8 69.2,-15.5 68.3,-13.3 C67.2,-10.9 66.1,-8.4 64.6,-6.3 C63.2,-4.1 61.4,-2 59.5,-0.3 C57.7,1.3 55.6,2.6 53.4,3.6 C51.2,4.6 48.8,5.3 46.4,5.8 C44,6.3 41.2,6.4 38.9,6.8 C36.7,7.3 34.7,7.7 32.8,8.4 C31.1,9.1 29.6,10 28.2,11.1 C26.8,12.2 25.5,13.5 24.4,15 Z', from: [24.41, 14.96], to: [71.46, -26.54] },
  { d: 'M27.5,-1 C26.9,-4.2 26.6,-7.3 26.7,-10.2 C26.8,-12.9 27.2,-15.5 28,-17.9 C28.7,-20.2 29.9,-22.4 31.1,-24.4 C32.4,-26.3 33.7,-28 35.4,-29.5 C37.2,-31.1 39.5,-32.1 41.5,-33.5 C43.7,-35.1 46.1,-36.8 48.1,-38.6 C50,-40.3 51.6,-42.1 53.3,-44 C55,-45.9 56.7,-47.9 58,-50.1 C59.4,-52.3 60.6,-54.9 61.5,-57.1 C62.3,-59.1 62.9,-60.9 63.3,-62.7 C64,-60.4 64.4,-58 64.6,-55.5 C64.9,-52.8 64.7,-50 64.5,-47.2 C64.2,-44.3 63.8,-41.2 63,-38.4 C62.2,-35.5 61,-32.7 59.6,-30.2 C58.1,-27.8 56.4,-25.6 54.4,-23.8 C52.4,-21.9 50,-20.4 47.5,-18.9 C45.1,-17.5 42.2,-16.5 39.9,-15.2 C37.7,-13.9 35.6,-12.7 33.9,-11.2 C32.4,-9.8 31.1,-8.3 30,-6.6 C28.9,-4.9 28.1,-3 27.5,-1 Z', from: [27.49, -0.96], to: [63.29, -62.72] },
];

/** 八個職業圖標（512 像素）的視覺中心與半徑，縮放後都落在同一個圓裡 */
const ICON_FIT: Record<ClassRecord['id'], readonly [x: number, y: number, r: number]> = {
  Guardian: [255.5, 255.5, 182.0],
  Conqueror: [255.5, 285.5, 214.4],
  Duelist: [255.5, 253.5, 186.0],
  Predator: [255.5, 255.0, 184.6],
  Deadeye: [255.5, 255.0, 187.9],
  Tactician: [255.5, 255.5, 206.9],
  Arcanist: [258.5, 255.5, 191.0],
  Redeemer: [255.5, 241.0, 193.1],
};
const ICON_RADIUS = 25;

function DownedMark({ layers, cls }: { layers: number; cls: ClassRecord['id'] }) {
  const [cx, cy, r] = ICON_FIT[cls];
  const k = ICON_RADIUS / r;
  return (
    <svg viewBox="-76 -68 152 102" className="mx-auto w-full max-w-36" aria-hidden="true">
      <defs>
        {FEATHERS.map((f, i) => (
          <linearGradient key={f.d} id={`downed-${layers}-${i}`} gradientUnits="userSpaceOnUse" x1={f.from[0]} y1={f.from[1]} x2={f.to[0]} y2={f.to[1]}>
            <stop offset="0" stopColor="#7a68ff" />
            <stop offset="0.6" stopColor="#a99bff" />
            <stop offset="1" stopColor="#efeaff" />
          </linearGradient>
        ))}
      </defs>
      {[1, -1].map((side) => (
        <g key={side} transform={`scale(${side},1)`}>
          {FEATHERS.map((f, i) => (
            <path key={f.d} d={f.d} fill={i < layers ? `url(#downed-${layers}-${i})` : '#ffffff'} fillOpacity={i < layers ? 1 : 0.08} />
          ))}
        </g>
      ))}
      <ellipse cx="0" cy="-38.3" rx="19" ry="5.6" fill="none" stroke="#ffe7b4" strokeWidth="3" />
      <image href={`./images/classes/${cls}.png`} x={-cx * k} y={-cy * k} width={512 * k} height={512 * k} />
    </svg>
  );
}

/** 倒地、叫醒與營火復活：八個職業共用 */
export function DownedRules({ cls }: { cls: ClassRecord['id'] }) {
  return (
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5 sm:p-5">
      <ol className="grid grid-cols-3 gap-2 text-center tabular-nums">
        {DOWNED_LAYERS.map((l) => (
          <li key={l.layer}>
            <DownedMark layers={l.layer} cls={cls} />
            <span className="mt-1.5 block text-xs font-semibold text-zinc-100 sm:text-sm">{l.name}</span>
            <span className="block text-[0.6875rem] text-zinc-400 sm:text-xs">一人叫醒要 {l.seconds} 秒</span>
          </li>
        ))}
      </ol>
      <dl className="mt-4 grid gap-x-6 gap-y-3 border-t border-zinc-800/80 pt-4 sm:grid-cols-2">
        {DOWNED_RULES.map((r) => (
          <div key={r.title}>
            <dt className="text-sm font-semibold text-zinc-100">{r.title}</dt>
            <dd className="mt-0.5 text-[0.8125rem] leading-relaxed text-pretty text-zinc-400">{r.text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
