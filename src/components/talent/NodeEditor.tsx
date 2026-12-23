import { useEffect, useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignHorizontalSpaceAround,
  AlignVerticalSpaceAround,
  Copy,
  ImagePlus,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from '../../lib/cn';
import { prepareImageUpload, type PendingBinaryUpload } from '../../lib/storage';
import {
  DESIGN_STATUS_OPTIONS,
  SKILL_NODE_LIST,
  TALENT_NODE_KIND_META,
  type ClassRecord,
  type DesignStatus,
  type TalentNodeDef,
  type TalentNodeKind,
  type TalentTreeLayout,
} from '../../types/schema';
import { Field, inputClass, resolveAssetUrl } from '../ui';
import { variantEmblem } from './graph';
import { GLYPH_PREFIX, glyphFor, NODE_GLYPHS } from './NodeGlyph';

/** 會自動帶入互斥群組的類型 */
const DEFAULT_EXCLUSIVE: Partial<Record<TalentNodeKind, string>> = {
  aura: 'aura',
  ultimate: 'ultimate',
  keystone: 'keystone',
};

export const EXCLUSIVE_LABEL: Record<string, string> = { aura: '光環', ultimate: '大招', keystone: '基石' };

export function NodeEditor({
  node,
  nodeMap,
  kinds,
  groups,
  layout,
  color,
  skillSource,
  pendingUploads,
  focusNameTick,
  onQueueUpload,
  onPatch,
  onDuplicate,
  onDelete,
}: {
  node: TalentNodeDef;
  nodeMap: Map<string, TalentNodeDef>;
  kinds: TalentNodeKind[];
  groups: Array<{ id: string; label: string }>;
  layout: TalentTreeLayout;
  color: string;
  /** 可以連到節點的職業技能與終極技能 */
  skillSource?: Pick<ClassRecord, 'skills' | 'ultimates'>;
  pendingUploads: Map<string, PendingBinaryUpload>;
  /** 數字改變時把游標移到名稱欄（雙擊節點改名） */
  focusNameTick: number;
  onQueueUpload: (upload: PendingBinaryUpload) => void;
  onPatch: (patch: Partial<TalentNodeDef>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const nameRef = useRef<HTMLInputElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    if (focusNameTick === 0) return;
    nameRef.current?.focus();
    nameRef.current?.select();
  }, [focusNameTick]);

  const isStarMap = layout === 'starMap';
  /** 武器樹沒有左中右三線，只有勢力變體要選勢力 */
  const showGroup = layout !== 'weaponTree' || node.kind === 'variant';
  const exclusiveChoices = Object.entries(EXCLUSIVE_LABEL).filter(([key]) => kinds.includes(key as TalentNodeKind));
  const Glyph = glyphFor(node.kind, node.icon);
  const emblem = variantEmblem(node);
  const skillList = SKILL_NODE_LIST[node.kind];
  const skillChoices = (skillList && skillSource?.[skillList]) || [];
  /** 連到技能後，名稱、效果、圖示都在上方的技能區塊改 */
  const linked = skillChoices.some((k) => k.id === node.skillId);
  const customExclusive = Boolean(node.exclusiveGroup && !EXCLUSIVE_LABEL[node.exclusiveGroup]);

  return (
    <div className="flex-1 space-y-4 overflow-y-auto p-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setPickerOpen((v) => !v)}
          aria-expanded={pickerOpen}
          title="更換圖示"
          className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-zinc-950 transition-colors hover:brightness-125"
          style={{ borderColor: `${color}88`, color }}
        >
          {emblem ? (
            <img src={emblem} alt="" className="size-3/4 object-contain" />
          ) : Glyph ? (
            <Glyph className="size-7" strokeWidth={1.7} />
          ) : (
            <img src={resolveAssetUrl(node.icon, pendingUploads)} alt="" className="size-full object-cover" />
          )}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <span className="truncate font-mono text-[0.6875rem] text-zinc-500">{node.id}</span>
            <span className="flex shrink-0 gap-1">
              <button type="button" onClick={onDuplicate} title="複製一份（Ctrl+D）" aria-label="複製節點" className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100">
                <Copy className="size-4" />
              </button>
              <button type="button" onClick={onDelete} title="刪除（Delete）" aria-label="刪除節點" className="rounded-md p-1.5 text-rose-300/80 hover:bg-rose-500/15 hover:text-rose-200">
                <Trash2 className="size-4" />
              </button>
            </span>
          </div>
          <input
            ref={nameRef}
            aria-label="節點名稱"
            className={cn(inputClass, 'mt-1 py-1.5 font-semibold disabled:opacity-60')}
            value={node.name}
            disabled={linked}
            placeholder="節點名稱"
            onChange={(e) => onPatch({ name: e.target.value })}
          />
        </div>
      </div>

      {pickerOpen && (
        <div className="space-y-2 rounded-xl border border-white/10 bg-zinc-950/80 p-2.5">
          <div className="grid grid-cols-8 gap-1">
            {Object.entries(NODE_GLYPHS).map(([key, { icon: Icon, label }]) => {
              const value = `${GLYPH_PREFIX}${key}`;
              return (
                <button
                  key={key}
                  type="button"
                  title={label}
                  aria-label={label}
                  onClick={() => onPatch({ icon: value })}
                  className={cn(
                    'flex aspect-square items-center justify-center rounded-md transition-colors',
                    node.icon === value ? 'bg-sky-500/25 text-sky-200' : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
                  )}
                >
                  <Icon className="size-4" />
                </button>
              );
            })}
          </div>
          <div className="flex gap-1.5 border-t border-white/5 pt-2 text-xs">
            <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-zinc-700 px-2 py-1.5 text-zinc-200 hover:border-sky-500/60">
              <ImagePlus className="size-3.5" />
              上傳自己的圖示
            </button>
            {node.icon && (
              <button type="button" onClick={() => onPatch({ icon: undefined })} className="rounded-md border border-zinc-800 px-2 py-1.5 text-zinc-400 hover:text-zinc-100">
                用預設
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                const upload = await prepareImageUpload(file, 'items', `talent-${node.id}`);
                onQueueUpload(upload);
                onPatch({ icon: upload.path });
              }}
            />
          </div>
        </div>
      )}

      {skillList && (
        <Field label={`對應的${TALENT_NODE_KIND_META[node.kind].label}`}>
          <select className={inputClass} value={linked ? node.skillId : ''} onChange={(e) => onPatch({ skillId: e.target.value || undefined })}>
            <option value="">尚未對應</option>
            {skillChoices.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name || '尚未命名'}
              </option>
            ))}
          </select>
        </Field>
      )}

      <Field label={linked ? '效果說明（在上方的技能區塊修改）' : '效果說明'}>
        <textarea
          rows={4}
          disabled={linked}
          className={cn(inputClass, 'disabled:opacity-60')}
          value={node.effect}
          placeholder="填寫數值或機制觸發條件…"
          onChange={(e) => onPatch({ effect: e.target.value })}
        />
      </Field>

      <div>
        <span className="mb-1.5 block text-xs font-medium text-zinc-300">類型</span>
        <div className="flex flex-wrap gap-1.5">
          {kinds.map((k) => {
            const Icon = glyphFor(k)!;
            return (
              <button
                key={k}
                type="button"
                title={TALENT_NODE_KIND_META[k].desc}
                aria-pressed={node.kind === k}
                onClick={() =>
                  node.kind !== k &&
                  onPatch({
                    kind: k,
                    cost: TALENT_NODE_KIND_META[k].defaultCost,
                    exclusiveGroup: DEFAULT_EXCLUSIVE[k],
                    skillId: undefined,
                  })
                }
                className={cn(
                  'inline-flex grow items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors',
                  node.kind === k
                    ? 'border-sky-400/60 bg-sky-500/15 text-sky-100'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-100'
                )}
              >
                <Icon className="size-3.5" />
                {TALENT_NODE_KIND_META[k].label}
              </button>
            );
          })}
        </div>
      </div>

      <div className={cn('grid gap-2', showGroup ? 'grid-cols-3' : 'grid-cols-2')}>
        {showGroup && (
        <Field label={layout === 'classTree' ? '路線' : '勢力'}>
          <select className={cn(inputClass, 'px-2')} value={node.group || ''} onChange={(e) => onPatch({ group: e.target.value })}>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </Field>
        )}
        <Field label={isStarMap ? '星槽' : '點數'}>
          <input
            type="number"
            min={0}
            max={10}
            disabled={node.kind === 'unlock'}
            className={cn(inputClass, 'px-2 font-mono disabled:opacity-50')}
            value={node.kind === 'unlock' ? 0 : node.cost}
            onChange={(e) => onPatch({ cost: Math.max(0, Number(e.target.value) || 0) })}
          />
        </Field>
        <Field label="等級上限">
          <input
            type="number"
            min={1}
            max={5}
            className={cn(inputClass, 'px-2 font-mono')}
            value={node.maxRank}
            onChange={(e) => onPatch({ maxRank: Math.max(1, Number(e.target.value) || 1) })}
          />
        </Field>
      </div>

      {layout === 'classTree' && (
        <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-200">
          <input
            type="checkbox"
            className="size-4 accent-sky-500"
            checked={Boolean(node.preset)}
            onChange={(e) => onPatch({ preset: e.target.checked || undefined })}
          />
          LV1 預設點亮
        </label>
      )}

      {!isStarMap && (
        <div>
          <span className="mb-1.5 block text-xs font-medium text-zinc-300">互斥（同組只能點 1 個）</span>
          <div className="flex flex-wrap gap-1.5">
            {[['', '不互斥'], ...exclusiveChoices].map(([value, label]) => (
              <button
                key={label}
                type="button"
                aria-pressed={(node.exclusiveGroup || '') === value}
                onClick={() => onPatch({ exclusiveGroup: value || undefined })}
                className={cn(
                  'grow rounded-lg border px-2 py-1.5 text-xs transition-colors',
                  (node.exclusiveGroup || '') === value
                    ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-100'
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <input
            aria-label="自訂互斥群組"
            className={cn(inputClass, 'mt-1.5 py-1.5 text-xs')}
            value={customExclusive ? node.exclusiveGroup : ''}
            placeholder="或輸入自訂群組名稱"
            onChange={(e) => onPatch({ exclusiveGroup: e.target.value.trim() || undefined })}
          />
        </div>
      )}

      <div>
        <span className="mb-1.5 block text-xs font-medium text-zinc-300">前置節點（點亮任一個即可）</span>
        {node.prereqIds.length === 0 ? (
          <p className="text-xs text-zinc-500">沒有前置，這是起點。</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {node.prereqIds.map((pid) => (
              <button
                key={pid}
                type="button"
                title="移除這條連線"
                onClick={() => onPatch({ prereqIds: node.prereqIds.filter((x) => x !== pid) })}
                className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 hover:border-rose-500/50 hover:text-rose-200"
              >
                {nodeMap.get(pid)?.name || pid}
                <X className="size-3" />
              </button>
            ))}
          </div>
        )}
      </div>

      <Field label="設計進度">
        <select className={inputClass} value={node.status || '靈感提案'} onChange={(e) => onPatch({ status: e.target.value as DesignStatus })}>
          {DESIGN_STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </Field>

      <Field label="備註">
        <input className={inputClass} value={node.notes || ''} onChange={(e) => onPatch({ notes: e.target.value })} />
      </Field>
    </div>
  );
}

export type ArrangeAction = 'row' | 'column' | 'spreadX' | 'spreadY';

/** 多選時的批次工具 */
export function MultiNodeEditor({
  count,
  onArrange,
  onDuplicate,
  onDelete,
}: {
  count: number;
  onArrange: (action: ArrangeAction) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const tile =
    'flex flex-col items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-2 py-3 text-xs text-zinc-300 transition-colors hover:border-sky-500/50 hover:text-sky-100 disabled:pointer-events-none disabled:opacity-35';
  return (
    <div className="flex-1 space-y-4 overflow-y-auto p-4">
      <h4 className="text-sm font-bold text-zinc-100">已選取 {count} 個節點</h4>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={tile} onClick={() => onArrange('row')}>
          <AlignCenterHorizontal className="size-5" />
          橫向排齊
        </button>
        <button type="button" className={tile} onClick={() => onArrange('column')}>
          <AlignCenterVertical className="size-5" />
          直向排齊
        </button>
        <button type="button" className={tile} disabled={count < 3} onClick={() => onArrange('spreadX')}>
          <AlignHorizontalSpaceAround className="size-5" />
          左右等距
        </button>
        <button type="button" className={tile} disabled={count < 3} onClick={() => onArrange('spreadY')}>
          <AlignVerticalSpaceAround className="size-5" />
          上下等距
        </button>
        <button type="button" className={tile} onClick={onDuplicate}>
          <Copy className="size-5" />
          複製一份
        </button>
        <button type="button" className={cn(tile, 'text-rose-300 hover:border-rose-500/50 hover:text-rose-200')} onClick={onDelete}>
          <Trash2 className="size-5" />
          全部刪除
        </button>
      </div>
      <p className="text-xs leading-relaxed text-zinc-500">拖曳其中一個就會整組移動，方向鍵可以微調。</p>
    </div>
  );
}

/** 沒有選取節點時的操作說明 */
export function EditCheatSheet({ layout }: { layout: TalentTreeLayout }) {
  const rows: Array<[string, string]> = [
    ['拖曳節點', '移動，靠近別人會自動對齊'],
    ['拖曳綠色 ＋', '拉線；放在空白處會長出新節點'],
    ['點連線', layout === 'weaponTree' ? '先選節點，再點它的線移除' : '出現 ✕，按下就移除'],
    ['雙擊空白處', '新增節點'],
    ['雙擊節點', '改名'],
    ['Shift＋拖曳', '框選多個'],
    ['Shift＋點擊', '加選／取消'],
    ['滾輪', '縮放'],
    ['Ctrl＋Z／Y', '復原／重做'],
    ['Ctrl＋D', '複製'],
    ['Delete', '刪除'],
  ];
  return (
    <div className="flex-1 overflow-y-auto p-4">
      <h4 className="text-sm font-bold text-zinc-100">怎麼編輯</h4>
      <dl className="mt-3 divide-y divide-white/5 text-xs">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-3 py-2">
            <dt className="shrink-0 font-semibold text-sky-200">{k}</dt>
            <dd className="text-right text-zinc-400">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
