import { normalizeDatabase, type DesignDatabase } from '../types/schema';

/**
 * 三方合併（base = 上次載入／存檔時的版本，mine = 我現在的版本，theirs = GitHub 上最新版本）。
 *
 * - 只有我改過的欄位會套用我的版本，別人改過的欄位保留別人的版本。
 * - 有 id 的陣列（英雄、勢力、技能、武器…）逐筆合併，新增與刪除都會保留。
 * - 只有「兩邊都改了同一個欄位、而且改得不一樣」才算衝突，交給使用者選擇。
 */

export type ConflictChoice = 'mine' | 'theirs';

export interface MergeConflict {
  /** 穩定的路徑字串，用來記住使用者的選擇 */
  key: string;
  /** 給人看的位置，例如「英雄 MO01 雅典娜 › 英雄故事」 */
  label: string;
  mine: unknown;
  theirs: unknown;
}

export interface MergeResult {
  merged: DesignDatabase;
  conflicts: MergeConflict[];
}

const TOP_LABELS: Record<string, string> = {
  meta: '網站設定',
  heroes: '英雄',
  factions: '勢力',
  classes: '職業',
  weapons: '武器',
  enemies: '敵人',
  factionStarMap: '勢力星盤',
  guidelines: '設計規範',
  changelogs: '更新紀錄',
};

const FIELD_LABELS: Record<string, string> = {
  name: '名稱',
  englishName: '英文名稱',
  story: '故事',
  lore: '勢力介紹',
  motto: '勢力標語',
  details: '設定資料',
  gallery: '圖庫',
  classTitle: '稱號',
  classType: '職業',
  classes: '職業',
  summary: '簡介',
  primaryTap: '主攻擊（連段）',
  primaryHold: '主攻擊（蓄力）',
  secondaryAction: '特殊動作',
  weaponMechanism: '舊的 R 鍵機制（已停用）',
  jumpAttack: '跳劈',
  hasCharge: '可以蓄力',
  ranged: '遠程武器',
  damageType: '物理／魔法',
  staminaCost: '耐力消耗',
  guard: '格擋',
  rating: '防禦性能',
  block: '擋掉的傷害',
  stance: '失衡累積',
  stanceMax: '失衡上限',
  moves: '招式衝擊力',
  unblockable: '擋不住',
  trait: '武器特性',
  rollCost: '翻滾耐力消耗',
  reach: '普攻距離',
  recovery: '後搖',
  growth: '成長屬性',
  vitality: '體魄',
  endurance: '持久',
  martial: '武藝',
  spirit: '靈性',
  grade: '評級',
  lv1: '1 級',
  lv2: '2 級',
  lv6: '7 級',
  lv10: '12 級',
  staminaRegen: '耐力恢復',
  weaponSkill: '武器技能描述',
  weaponSkillName: '武器技能名稱',
  weaponSkillIcon: '武器技能圖示',
  weaponSkillCooldown: '武器技能冷卻時間',
  impact: '衝擊等級',
  cooldown: '冷卻時間',
  charge: '所需充能',
  ratings: '能力評級',
  survival: '生存',
  mobility: '機動',
  control: '控制',
  support: '輔助',
  attackPower: '基礎攻擊力',
  statBoosts: '屬性提升',
  stat: '屬性',
  variants: '勢力變體',
  followUp: '派生',
  starEffects: '星級效果',
  s1: '1 星',
  s2: '2 星',
  s3: '3 星',
  bond: '羈絆',
  fatedWeapon: '命定武器',
  tags: '標籤',
  b2: '2 位',
  b3: '3 位',
  b4: '4 位',
  b5: '5 位',
  b6: '6 位',
  b8: '8 位',
  staggerResist: '抗衝擊等級',
  staggerImmune: '踉蹌保護冷卻',
  status: '設計進度',
  gameplaySummary: '玩法簡介',
  profile: '人物設定',
  stats: '基礎數值',
  weapons: '武器',
  skills: '技能',
  ultimates: '終極技能',
  counter: '格擋反擊',
  fixedKit: '固定招式',
  archived: '先收起來',
  paused: '暫時沒有作用',
  skillId: '對應技能',
  lane: '路線',
  preset: 'LV1 預設點亮',
  talents: '局外天賦',
  talentTree: '天賦樹',
  tier: '層級',
  range: '攻擊距離',
  threat: '仇恨倍率',
  hp: '生命',
  damage: '傷害',
  moveSpeed: '移動速度',
  weakPoint: '弱點',
  weakPointMultiplier: '弱點倍率',
  firstDifficulty: '出現難度',
  mechanics: '機制',
  counters: '應對方式',
  nodes: '節點',
  budget: '點數／星槽上限',
  prereqIds: '前置節點',
  needPoints: '解鎖門檻',
  startPoints: 'LV1 點數',
  tiers: '天賦樹層級',
  exclusiveGroup: '互斥群組',
  effect: '效果',
  cost: '消耗',
  maxRank: '最大等級',
  upgrades: '局內強化',
  drafts: '靈感草稿',
  coverImage: '封面圖',
  image: '圖片',
  visualSlots: '視覺圖',
  sortOrder: '排序',
  factionId: '所屬勢力',
  gender: '性別',
  defaultWeapon: '武器',
  coreEffect: '核心效果',
  specialRules: '特殊判定',
  personality: '性格',
  backgroundAndRelations: '背景與人際關係',
  quote: '代表台詞',
  flagImage: '旗幟',
  accentColor: '代表色',
  aiReadingPolicy: 'AI 閱讀規則',
};

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isIdArray(v: unknown): v is Array<Record<string, unknown> & { id: string }> {
  return (
    Array.isArray(v) &&
    v.every((x) => isPlainObject(x) && typeof x.id === 'string' && x.id !== '')
  );
}

function hasUniqueIds(arr: Array<{ id: string }>): boolean {
  return new Set(arr.map((x) => x.id)).size === arr.length;
}

export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((x, i) => deepEqual(x, b[i]));
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const ka = Object.keys(a).filter((k) => a[k] !== undefined);
    const kb = Object.keys(b).filter((k) => b[k] !== undefined);
    return ka.length === kb.length && ka.every((k) => deepEqual(a[k], b[k]));
  }
  return false;
}

interface Ctx {
  conflicts: MergeConflict[];
  resolutions: Record<string, ConflictChoice>;
}

function itemLabel(item: Record<string, unknown> | undefined, id: string): string {
  const name = item && typeof item.name === 'string' && item.name ? ` ${item.name}` : '';
  return `${id}${name}`;
}

function merge3(
  base: unknown,
  mine: unknown,
  theirs: unknown,
  keyPath: string[],
  labelPath: string[],
  ctx: Ctx
): unknown {
  if (deepEqual(mine, theirs)) return mine;
  if (deepEqual(base, mine)) return theirs;
  if (deepEqual(base, theirs)) return mine;

  // 兩邊都是物件：逐欄位合併
  if (isPlainObject(mine) && isPlainObject(theirs) && (base === undefined || isPlainObject(base))) {
    const b = (base ?? {}) as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    const keys = [...Object.keys(mine), ...Object.keys(theirs).filter((k) => !(k in mine))];
    for (const k of keys) {
      const label = keyPath.length === 0 ? TOP_LABELS[k] || k : FIELD_LABELS[k] || k;
      const v = merge3(b[k], mine[k], theirs[k], [...keyPath, k], [...labelPath, label], ctx);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }

  // 兩邊都是有 id 的陣列：逐筆合併
  if (
    isIdArray(mine) &&
    isIdArray(theirs) &&
    (base === undefined || isIdArray(base)) &&
    hasUniqueIds(mine) &&
    hasUniqueIds(theirs)
  ) {
    const b = (base ?? []) as Array<Record<string, unknown> & { id: string }>;
    const bMap = new Map(b.map((x) => [x.id, x]));
    const mMap = new Map(mine.map((x) => [x.id, x]));
    const tMap = new Map(theirs.map((x) => [x.id, x]));
    const ids = [
      ...mine.map((x) => x.id),
      ...theirs.map((x) => x.id).filter((id) => !mMap.has(id)),
    ];
    const out: unknown[] = [];
    for (const id of ids) {
      const bi = bMap.get(id);
      const mi = mMap.get(id);
      const ti = tMap.get(id);
      const v = merge3(
        bi,
        mi,
        ti,
        [...keyPath, `#${id}`],
        [...labelPath, itemLabel(mi ?? ti ?? bi, id)],
        ctx
      );
      if (v !== undefined) out.push(v);
    }
    return out;
  }

  // 真正的衝突：兩邊都改了同一個值
  const key = keyPath.join('/');
  const choice = ctx.resolutions[key];
  if (!choice) {
    ctx.conflicts.push({ key, label: labelPath.filter(Boolean).join(' › '), mine, theirs });
  }
  return choice === 'theirs' ? theirs : mine;
}

/** 存檔時間戳每次都會變，不參與合併 */
function withoutTimestamp(raw: DesignDatabase): DesignDatabase {
  // 舊格式（characters）先轉成 heroes 再合併
  const db = normalizeDatabase(raw);
  return { ...db, meta: { ...db.meta, updatedAt: '' } };
}

export function mergeDatabases(
  base: DesignDatabase,
  mine: DesignDatabase,
  theirs: DesignDatabase,
  resolutions: Record<string, ConflictChoice> = {}
): MergeResult {
  const ctx: Ctx = { conflicts: [], resolutions };
  const merged = merge3(
    withoutTimestamp(base),
    withoutTimestamp(mine),
    withoutTimestamp(theirs),
    [],
    [],
    ctx
  ) as DesignDatabase;
  merged.meta = { ...merged.meta, updatedAt: mine.meta.updatedAt };
  return { merged, conflicts: ctx.conflicts };
}
