export type DesignStatus =
  | '尚未設計'
  | '靈感提案'
  | '討論中'
  | '初稿完成'
  | '等待測試'
  | '已定案'
  | '已廢棄'
  | '';

export const DESIGN_STATUS_OPTIONS: DesignStatus[] = [
  '尚未設計',
  '靈感提案',
  '討論中',
  '初稿完成',
  '等待測試',
  '已定案',
  '已廢棄',
];

/** 職業：每個英雄只有一個 */
export type ClassType =
  | 'Guardian'
  | 'Conqueror'
  | 'Duelist'
  | 'Predator'
  | 'Deadeye'
  | 'Arcanist'
  | 'Redeemer'
  | 'Tactician'
  | '';
export const CLASS_OPTIONS: Exclude<ClassType, ''>[] = [
  'Guardian',
  'Conqueror',
  'Duelist',
  'Predator',
  'Deadeye',
  'Arcanist',
  'Redeemer',
  'Tactician',
];
export const CLASS_META: Record<Exclude<ClassType, ''>, { zh: string; en: string; color: string }> = {
  Guardian: { zh: '守護者', en: 'Guardian', color: '#5389d5' },
  Conqueror: { zh: '征服者', en: 'Conqueror', color: '#f8b42b' },
  Duelist: { zh: '決鬥家', en: 'Duelist', color: '#30e2c3' },
  Predator: { zh: '追獵者', en: 'Predator', color: '#dd454f' },
  Deadeye: { zh: '神射手', en: 'Deadeye', color: '#f86e26' },
  Arcanist: { zh: '秘法師', en: 'Arcanist', color: '#a06ecb' },
  Redeemer: { zh: '救贖使', en: 'Redeemer', color: '#64bf62' },
  Tactician: { zh: '戰術家', en: 'Tactician', color: '#23c6ec' },
};

export function getClassLabel(c: { classType?: ClassType | string }): string {
  const meta = c.classType ? CLASS_META[c.classType as Exclude<ClassType, ''>] : undefined;
  return meta ? `${meta.zh} (${meta.en})` : '';
}

export type GenderType = 'Female' | 'Male' | 'Other' | '';
export const GENDER_OPTIONS: Array<{ value: Exclude<GenderType, ''>; zh: string; en: string; label: string }> = [
  { value: 'Female', zh: '女', en: 'Female', label: '女 (Female)' },
  { value: 'Male', zh: '男', en: 'Male', label: '男 (Male)' },
  { value: 'Other', zh: '其他', en: 'Other', label: '其他 (Other)' },
];

export function normalizeGender(v?: string): GenderType {
  const s = (v || '').trim().toLowerCase();
  if (s === 'f' || s === 'female' || s === '女') return 'Female';
  if (s === 'm' || s === 'male' || s === '男') return 'Male';
  if (s === 'other' || s === '其他') return 'Other';
  return '';
}

export function formatGenderZh(v?: string): string {
  const n = normalizeGender(v);
  if (n === 'Female') return '女';
  if (n === 'Male') return '男';
  if (n === 'Other') return '其他';
  return '';
}

export function formatGenderBilingual(v?: string): string {
  const n = normalizeGender(v);
  if (n === 'Female') return '女 (Female)';
  if (n === 'Male') return '男 (Male)';
  if (n === 'Other') return '其他 (Other)';
  return '';
}

export type SkillType = '被動' | '基礎操作' | '武器操作' | '主動' | '終極' | '';
export const SKILL_TYPE_OPTIONS: SkillType[] = ['被動', '基礎操作', '武器操作', '主動', '終極'];

/** 技能預設鍵的下拉選項；空字串代表「無」（例如尚未綁鍵的待選技能） */
export const KEYBIND_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: '無' },
  { value: 'Q', label: 'Q' },
  { value: 'E', label: 'E' },
  { value: 'R', label: 'R' },
  { value: 'F', label: 'F' },
  { value: 'LMB', label: '滑鼠左鍵 (LMB)' },
  { value: 'RMB', label: '滑鼠右鍵 (RMB)' },
  { value: 'MMB', label: '滑鼠滾輪 (MMB)' },
  { value: 'M4', label: '滑鼠側鍵 4 (M4)' },
  { value: 'M5', label: '滑鼠側鍵 5 (M5)' },
  { value: 'SHIFT', label: 'Shift' },
  { value: 'SPACE', label: 'Space' },
];

export type ImageCategory = '立繪' | '前視圖' | '左視圖' | '右視圖' | '後視圖' | '三視圖' | '臉部設定' | '配色表' | '概念草圖' | '武器/技能' | '其他';
export const IMAGE_CATEGORY_OPTIONS: ImageCategory[] = [
  '立繪',
  '前視圖',
  '左視圖',
  '右視圖',
  '後視圖',
  '三視圖',
  '臉部設定',
  '配色表',
  '概念草圖',
  '武器/技能',
  '其他',
];

export type VisualSlotKey = 'portrait' | 'front' | 'left' | 'right' | 'back';
export type CharacterVisualSlots = Partial<Record<VisualSlotKey, string>>;

export const VISUAL_SLOT_DEFS: Array<{ key: VisualSlotKey; label: string; enLabel: string }> = [
  { key: 'portrait', label: '立繪', enLabel: 'Portrait' },
  { key: 'front', label: '前視圖', enLabel: 'Front View' },
  { key: 'left', label: '左視圖', enLabel: 'Left View' },
  { key: 'right', label: '右視圖', enLabel: 'Right View' },
  { key: 'back', label: '後視圖', enLabel: 'Back View' },
];

export interface FactionDetailRow {
  label: string;
  value: string;
}

export interface FactionGalleryImage {
  path: string;
  caption?: string;
}

export interface FactionRecord {
  id: string;
  name: string;
  englishName: string;
  symbol: string;
  mainRace: string;
  region: string;
  style: string;
  elements: string;
  colors: string;
  namingRule: string;
  /** 勢力標語／代表台詞，顯示在勢力卡片最下方 */
  motto?: string;
  /** 局內勢力羈絆：同勢力英雄湊滿 2／4 位的效果 */
  bond?: BondEffects;
  /** 勢力頁：介紹長文（以空行分段） */
  lore?: string;
  /** 勢力頁：勢力故事長文（以空行分段） */
  story?: string;
  /** 勢力頁：自訂設定表（例如 首都 / 政治體制 / 核心理念） */
  details?: FactionDetailRow[];
  /** 勢力頁：圖庫與截圖 */
  gallery?: FactionGalleryImage[];
  notes: string;
  accentColor: string;
  flagImage: string;
  iconLightImage: string;
  iconDarkImage: string;
  sortOrder: number;
}

export interface CharacterImage {
  id: string;
  path: string;
  label: string;
  category: ImageCategory;
  note: string;
}

export interface CharacterProfile {
  race: string;
  age: string;
  height: string;
  hairAndEyes: string;
  outfitAndColors: string;
  personality: string;
  backgroundAndRelations: string;
  quote: string;
  sourceAndTodo: string;
}

export interface CharacterStats {
  hp: string;
  initialShield: string;
  stamina: string;
  moveSpeedMult: string;
  dodgeCost: string;
  threatMult: string;
  uniqueResource: string;
  resourceMax: string;
  resourceRule: string;
  notes: string;
}

export interface WeaponRecord {
  id: string;
  name: string;
  status: DesignStatus;
  combatStyle: string;
  lmbCombo: string;
  chargeAttack: string;
  rmbAction: string;
  rAction: string;
  guardAttack: string;
  enhancedMove: string;
  enhancedEffect: string;
  notes: string;
  /** 武器圖片（最多 3 張） */
  images?: string[];
  /** 舊版單張圖片欄位，讀取時會併入 images */
  image?: string;
}

/** 武器最多可放的圖片數 */
export const MAX_WEAPON_IMAGES = 3;

/** 取得武器的所有圖片（相容舊版單張 image 欄位） */
export function getWeaponImages(w: Pick<WeaponRecord, 'images' | 'image'>): string[] {
  const list = Array.isArray(w.images) ? w.images.filter(Boolean) : [];
  if (list.length === 0 && w.image) list.push(w.image);
  return list.slice(0, MAX_WEAPON_IMAGES);
}

/** 以新的圖片清單更新武器，並移除舊版 image 欄位 */
export function withWeaponImages(w: WeaponRecord, images: string[]): WeaponRecord {
  const { image: _legacy, ...rest } = w;
  void _legacy;
  return { ...rest, images: images.filter(Boolean).slice(0, MAX_WEAPON_IMAGES) };
}

export interface SkillRecord {
  id: string;
  name: string;
  type: SkillType;
  keybind: string;
  coreEffect: string;
  cooldownSec: string;
  durationSec: string;
  radiusM: string;
  dashM: string;
  widthM: string;
  specialRules: string;
  status: DesignStatus;
  sourceVersion: string;
  icon?: string;
}

export interface TalentRecord {
  id: string;
  branch: string;
  name: string;
  effectAndCondition: string;
  prerequisiteId: string;
  maxLevel: string;
  status: DesignStatus;
  source: string;
}

export interface UpgradeRecord {
  id: string;
  linkedId: string;
  name: string;
  triggerCondition: string;
  effect: string;
  rarity: string;
  maxStack: string;
  mutuallyExclusive: string;
  status: DesignStatus;
  notes: string;
}

export interface DraftRecord {
  id: string;
  source: string;
  category: string;
  content: string;
  status: DesignStatus;
  pendingQuestions: string;
}

export interface CharacterRecord {
  id: string;
  name: string;
  englishName: string;
  title: string;
  factionId: string;
  classTitle: string;
  /** 職業（唯一） */
  classType?: ClassType;
  status: DesignStatus;
  defaultWeapon: string;
  gameplaySummary: string;
  /** 英雄故事長文（以空行分段） */
  story?: string;
  gender: GenderType | 'F' | 'M';
  sortOrder: number;
  coverImage: string;
  visualSlots?: CharacterVisualSlots;
  gallery: CharacterImage[];
  profile: CharacterProfile;
  stats: CharacterStats;
  weapons: WeaponRecord[];
  skills: SkillRecord[];
  talents: TalentRecord[];
  upgrades: UpgradeRecord[];
  drafts: DraftRecord[];
  /** 局內英雄卡：升到 1～3 星的效果 */
  starEffects?: StarEffects;
  /** 局內英雄卡：1～3 種屬性百分比提升，隨星級成長 */
  statBoosts?: StatBoost[];
  /** 命定武器：局內的高稀有卡，名稱就是 defaultWeapon */
  fatedWeapon?: FatedWeapon;
}

/** 技能標籤：改造效果會套用到帶有同一標籤的技能 */
export const SKILL_TAGS = ['投射物', '範圍', '位移', '護盾／治療', '強化'] as const;
export type SkillTag = (typeof SKILL_TAGS)[number];
export const SKILL_TAG_COLOR: Record<SkillTag, string> = {
  投射物: '#fb923c',
  範圍: '#a78bfa',
  位移: '#38bdf8',
  '護盾／治療': '#4ade80',
  強化: '#facc15',
};

export interface FatedWeapon {
  effect?: string;
  tags?: SkillTag[];
  image?: string;
}

export type StarKey = 's1' | 's2' | 's3';
export type StarEffects = Partial<Record<StarKey, string>>;
export const STAR_LEVELS: readonly { key: StarKey; level: number }[] = [
  { key: 's1', level: 1 },
  { key: 's2', level: 2 },
  { key: 's3', level: 3 },
];

/** 英雄卡可以提升的屬性 */
export const BOOST_STATS = [
  '攻擊力',
  '攻擊速度',
  '爆擊率',
  '爆擊傷害',
  '冷卻縮減',
  '充能效率',
  '最大生命',
  '護盾量',
  '治療量',
  '減傷',
  '最大耐力',
  '耐力恢復',
] as const;
export const MAX_STAT_BOOSTS = 3;

/** 一種屬性提升：s1～s3 是該星級的總提升（%） */
export interface StatBoost extends Partial<Record<StarKey, string>> {
  id: string;
  stat: string;
}

/** 還沒被其他列選走的第一個屬性，用來新增一列 */
export function newStatBoost(current: StatBoost[]): StatBoost {
  const used = new Set(current.map((b) => b.stat));
  return { id: `boost-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, stat: BOOST_STATS.find((s) => !used.has(s)) ?? BOOST_STATS[0] };
}

/** 拿掉沒填的星級；只先決定屬性、還沒定數字的列也保留 */
export function cleanStatBoosts(boosts: StatBoost[] | undefined): StatBoost[] | undefined {
  if (!boosts?.length) return undefined;
  return boosts.map(({ id, stat, ...tiers }) => ({ id, stat, ...cleanTiers<StarKey>(tiers) }));
}

const BOOST_SHORT: Record<string, string> = {
  攻擊速度: '攻速',
  爆擊傷害: '爆傷',
  冷卻縮減: '冷卻',
  最大生命: '生命',
  最大耐力: '耐力',
};

/** 英雄卡上放不下完整名稱時用的短名 */
export function boostSummary(boosts: StatBoost[] | undefined): string {
  return (boosts ?? []).map((b) => BOOST_SHORT[b.stat] ?? b.stat).join('・');
}

/** 「8」顯示成「+8%」；填負數就照原樣 */
export function formatBoost(v: string): string {
  return `${/^[-+−]/.test(v) ? '' : '+'}${v}%`;
}

/** 羈絆門檻：b2 ＝ 湊滿 2 位不同英雄 */
export type BondKey = 'b2' | 'b4';
export type BondEffects = Partial<Record<BondKey, string>>;
/** 勢力和職業羈絆的門檻相同 */
export const BOND_TIERS: readonly { key: BondKey; count: number }[] = [
  { key: 'b2', count: 2 },
  { key: 'b4', count: 4 },
];

/** 拿掉沒寫的階段；全部空白就不存 */
export function cleanTiers<K extends string>(tiers: Partial<Record<K, string>> | undefined): Partial<Record<K, string>> | undefined {
  const kept = Object.entries<string | undefined>(tiers ?? {}).flatMap(([k, v]) => (v?.trim() ? [[k, v.trim()]] : []));
  return kept.length ? (Object.fromEntries(kept) as Partial<Record<K, string>>) : undefined;
}

export function getEffectiveVisualSlots(c: CharacterRecord): Record<VisualSlotKey, string> {
  const s = c.visualSlots;
  return {
    portrait: s?.portrait !== undefined ? s.portrait : c.coverImage || '',
    front: s?.front || '',
    left: s?.left || '',
    right: s?.right || '',
    back: s?.back || '',
  };
}

export interface ChangelogEntry {
  id: string;
  version: string;
  target: string;
  item: string;
  before: string;
  after: string;
  reason: string;
  status: DesignStatus;
  date: string;
}

export interface GuidelineEntry {
  id: string;
  operation: string;
  location: string;
  instruction: string;
}

export interface DesignDatabase {
  meta: {
    projectName: string;
    subtitle: string;
    version: string;
    updatedAt: string;
    siteUrl?: string;
    aiReadingPolicy: string;
  };
  factions: FactionRecord[];
  /** 英雄（舊資料的欄位名為 characters，讀取時會自動轉換） */
  heroes: CharacterRecord[];
  changelogs: ChangelogEntry[];
  guidelines: GuidelineEntry[];
  /** 職業資料（職業制）；舊資料可能沒有 */
  classes?: ClassRecord[];
  /** 武器資料（職業制），可標記多個職業 */
  weapons?: WeaponDef[];
  /** 敵人與首領 */
  enemies?: EnemyDef[];
  /** 全職業通用的五象限勢力星盤 */
  factionStarMap?: TalentTreeDef;
}

/** 衝擊等級與抗衝擊等級共用的 0～3 級 */
export type ImpactLevel = 0 | 1 | 2 | 3;
export const IMPACT_LEVELS: ImpactLevel[] = [0, 1, 2, 3];
export interface LevelMeta {
  label: string;
  color: string;
  example: string;
}

/** 攻擊方：衝擊等級（ImpactLevel） */
export const IMPACT_META: Record<ImpactLevel, LevelMeta> = {
  0: { label: '無衝擊', color: '#94a3b8', example: '連射小口徑子彈、持續傷害' },
  1: { label: '輕衝擊', color: '#4ade80', example: '武器輕擊、一般步槍／弓箭' },
  2: { label: '重衝擊', color: '#fbbf24', example: '跳劈、蓄力重擊、盾推、霰彈／狙擊、多數小技能' },
  3: { label: '超重衝擊', color: '#f87171', example: '重武大砸、破陣技能、職業大招' },
};

/** 敵人方：抗衝擊等級（StaggerResist） */
export const STAGGER_RESIST_META: Record<ImpactLevel, LevelMeta> = {
  0: { label: '雜兵', color: '#94a3b8', example: '步兵、弓手、狼群' },
  1: { label: '特殊／盾兵', color: '#4ade80', example: '刺客、狙擊手、法師、戰鼓兵、盾兵' },
  2: { label: '重甲精英', color: '#fbbf24', example: '精英騎士、破盾巨人、指揮官' },
  3: { label: '首領／霸體', color: '#f87171', example: '大型首領；施放霸體招式期間也暫時是 3' },
};

export const STAGGER_RESULT_META = {
  none: { label: '未撼動', color: '#64748b', desc: '敵人維持動作' },
  light: { label: '輕踉蹌', color: '#fbbf24', desc: '打斷動作，微幅後退' },
  heavy: { label: '重踉蹌', color: '#f87171', desc: '強制打斷並震退' },
} as const;

/** 差值 = 衝擊等級 - 抗衝擊等級：0 以下未撼動，1 輕踉蹌，2 以上重踉蹌 */
export function staggerResult(impact: ImpactLevel, resist: ImpactLevel): keyof typeof STAGGER_RESULT_META {
  const diff = impact - resist;
  return diff <= 0 ? 'none' : diff === 1 ? 'light' : 'heavy';
}

/** 守護者站定展開完整屏障時，額外增加的防禦性能 */
export const BARRIER_GUARD_BONUS = 15;
/** 防禦性能加上卡片與天賦後的上限 */
export const GUARD_RATING_CAP = 85;

/** 剩下的衝擊 = 招式衝擊力 ×（1 − 防禦性能%），落在哪一格就是什麼結果 */
export const HIT_OUTCOMES = [
  { from: 0, guarded: '站穩', open: '站穩', color: '#4ade80', guardedDesc: '頓 0.15～0.25 秒，接著可以反擊' },
  { from: 20, guarded: '後退', open: '小踉蹌', color: '#fbbf24', guardedDesc: '往後滑約 1 公尺，頓 0.45 秒，接著可以反擊' },
  { from: 45, guarded: '防守打開', open: '大踉蹌', color: '#fb923c', guardedDesc: '0.8 秒不能動，退約 2 公尺' },
  { from: 80, guarded: '打飛', open: '打飛', color: '#f87171', guardedDesc: '飛出約 4 公尺倒地' },
] as const;

/** guard 沒填代表沒有格擋 */
export function hitOutcome(move: Pick<EnemyMove, 'impact' | 'unblockable'>, guard?: number) {
  const left = Number(move.impact) * (1 - (move.unblockable ? 0 : guard ?? 0) / 100);
  const row = [...HIT_OUTCOMES].reverse().find((o) => left >= o.from) ?? HIT_OUTCOMES[0];
  return { left: Math.round(left), label: guard === undefined ? row.open : row.guarded, color: row.color };
}

/** 失衡（敵人累積滿了會跪倒）共用的顏色 */
export const STANCE_COLOR = '#facc15';
/** 防禦性能共用的顏色 */
export const GUARD_COLOR = '#60a5fa';

/** 攻擊力與傷害 % 共用的顏色 */
export const ATTACK_COLOR = '#ff9166';

/** 傷害吃哪一種攻擊：武藝提升物理攻擊，靈性提升魔法攻擊、治療與護盾 */
export const DAMAGE_TYPES = ['physical', 'magic', 'higher'] as const;
export type DamageType = (typeof DAMAGE_TYPES)[number];
export const DAMAGE_TYPE_META: Record<DamageType, { label: string; attack: string; color: string; desc: string }> = {
  physical: { label: '物理', attack: '物理攻擊', color: '#ff9166', desc: '用物理攻擊計算，跟著武藝成長' },
  magic: { label: '魔法', attack: '魔法攻擊', color: '#c4a1ff', desc: '用魔法攻擊計算，跟著靈性成長；治療與護盾也算這一種' },
  higher: { label: '取較高', attack: '較高的攻擊', color: '#fde68a', desc: '物理攻擊和魔法攻擊取比較高的那個' },
};

export type WeaponInputKey = 'primaryTap' | 'primaryHold' | 'jumpAttack' | 'secondaryAction' | 'weaponMechanism' | 'weaponSkill';

/** 變體可以改的操作；普攻連段、蓄力與跳劈固定沿用基本版 */
export const VARIANT_INPUTS = ['secondaryAction', 'weaponMechanism', 'weaponSkill'] as const;
export type VariantInputKey = (typeof VARIANT_INPUTS)[number];

/** 武器的勢力變體：只記錄和基本版不同的部分，留空代表沿用基本版 */
export interface WeaponVariant {
  /** 勢力 ID，一個勢力最多一種變體 */
  id: string;
  name: string;
  status: DesignStatus;
  summary: string;
  secondaryAction: string;
  /** 武器特性；留空代表這個變體沒有特性，不沿用基本版 */
  trait?: string;
  /** 防禦性能（%）；留空代表同基本版 */
  guardRating?: string;
  weaponMechanism: string;
  /** 武器技能的描述 */
  weaponSkill: string;
  weaponSkillName?: string;
  /** 武器技能的圖示路徑 */
  weaponSkillIcon?: string;
  /** 武器技能的冷卻時間（秒） */
  weaponSkillCooldown?: string;
  /** 只填有改的操作 */
  impact?: Partial<Record<VariantInputKey, ImpactLevel>>;
  /** 只填有改的操作（% 攻擊力） */
  damage?: Partial<Record<VariantInputKey, string>>;
  images: string[];
}

export function emptyWeaponVariant(factionId: string): WeaponVariant {
  return { id: factionId, name: '', status: '靈感提案', summary: '', secondaryAction: '', weaponMechanism: '', weaponSkill: '', images: [] };
}

/** 完全沒有內容的變體不需要存 */
export function isVariantEmpty(v: WeaponVariant): boolean {
  return ![v.name, v.summary, v.trait ?? '', v.guardRating ?? '', v.weaponSkillName ?? '', v.weaponSkillIcon ?? '', v.weaponSkillCooldown ?? '', ...VARIANT_INPUTS.map((k) => v[k])].some((x) => x.trim()) && v.images.length === 0 && Object.keys(v.impact ?? {}).length === 0 && !cleanTiers(v.damage);
}

/** 一個操作實際生效的內容：變體有填就用變體的，否則沿用基本版 */
export function resolveWeaponInput(w: WeaponDef, variant: WeaponVariant | undefined, key: WeaponInputKey) {
  const k = (VARIANT_INPUTS as readonly string[]).includes(key) ? (key as VariantInputKey) : undefined;
  const text = (k && variant?.[k]) || '';
  const impact = k && variant?.impact?.[k];
  const damage = (k && variant?.damage?.[k]) || '';
  /** 只有武器技能有自己的名稱、圖示與冷卻時間 */
  const isSkill = key === 'weaponSkill';
  const name = (isSkill && variant?.weaponSkillName) || '';
  const icon = (isSkill && variant?.weaponSkillIcon) || '';
  const cooldown = (isSkill && variant?.weaponSkillCooldown) || '';
  return {
    name: name || (isSkill && w.weaponSkillName) || '',
    // 變體換了招式（有自己的名稱）卻沒有圖示時，不借用基本版的圖，免得圖文不符
    icon: icon || (isSkill && !name && w.weaponSkillIcon) || '',
    cooldown: cooldown || (isSkill && w.weaponSkillCooldown) || '',
    text: text || w[key] || '',
    impact: impact ?? w.impact?.[key],
    damage: damage || w.damage?.[key],
    changed: Boolean(text) || Boolean(name) || Boolean(icon) || Boolean(cooldown) || Boolean(damage) || impact !== undefined,
  };
}

/** 職業制武器：武器層的四個操作 */
export interface WeaponDef {
  id: string;
  name: string;
  status: DesignStatus;
  /** 可使用此武器的職業（可複選） */
  classes: Exclude<ClassType, ''>[];
  /** 一句話描述武器風格 */
  summary: string;
  /** 基礎攻擊力：角色的攻擊力由手上的武器決定，所有傷害 % 都以它為底 */
  attackPower?: string;
  /** 普攻與武器技能吃哪一種攻擊 */
  damageType?: DamageType;
  /** 格擋能力；沒有的代表不能格擋 */
  guard?: {
    /** 防禦性能（%）：抵掉招式衝擊力的比例 */
    rating: string;
    /** 格擋時擋掉的傷害（%） */
    block: string;
  };
  /** 每個操作命中一下累積的失衡 */
  stance?: Partial<Record<WeaponInputKey, string>>;
  /** 每個操作消耗的耐力；格擋扣的耐力等於剩下的衝擊，不填在這裡 */
  staminaCost?: Partial<Record<WeaponInputKey, string>>;
  /** 普攻打得到多遠（公尺）；同時有揮砍和突刺時寫「揮砍／突刺」 */
  reach?: string;
  /** 翻滾一次消耗的耐力 */
  rollCost?: string;
  /** 普攻後搖（秒）：揮完要等多久才能「格擋／翻滾」 */
  recovery?: string;
  /** 舊設計的閃避次數，已改成消耗耐力，不再顯示 */
  dodgeCharges?: string;
  /** 主攻擊 LMB：輕點連段 */
  primaryTap: string;
  /** 主攻擊 LMB：按住蓄力；只有 hasCharge 的武器能用 */
  primaryHold: string;
  /** 可以按住蓄力 */
  hasCharge?: boolean;
  /** 遠程武器（弓、步槍、法杖、聖典）：跳起來是射擊，不是跳劈 */
  ranged?: boolean;
  /** 空中 LMB：跳劈或空中射擊 */
  jumpAttack?: string;
  /** 特殊動作 RMB：格擋、招架、瞄準、引導等 */
  secondaryAction: string;
  /** 武器特性：不用按鍵、一直生效的效果 */
  trait?: string;
  /** 勢力變體也保留基本版的特性，變體自己的特性另外加上去 */
  traitShared?: boolean;
  /** 舊設計的 R 鍵機制，遊戲裡已停用；文字留著當之後武器改造的素材 */
  weaponMechanism: string;
  /** 武器技能 Mouse4 / C 的描述 */
  weaponSkill: string;
  weaponSkillName?: string;
  /** 武器技能的圖示路徑 */
  weaponSkillIcon?: string;
  /** 武器技能的冷卻時間（秒） */
  weaponSkillCooldown?: string;
  /** 每個操作各自的衝擊等級；沒有填代表尚未設定 */
  impact?: Partial<Record<WeaponInputKey, ImpactLevel>>;
  /** 每個操作的傷害（% 攻擊力）；沒有填代表沒有傷害或尚未設定 */
  damage?: Partial<Record<WeaponInputKey, string>>;
  notes: string;
  images: string[];
  /** 各勢力的變體；沒有的代表尚未設計 */
  variants?: WeaponVariant[];
}

export function emptyWeaponDef(id: string): WeaponDef {
  return {
    id,
    name: '',
    status: '靈感提案',
    classes: [],
    summary: '',
    primaryTap: '',
    primaryHold: '',
    secondaryAction: '',
    weaponMechanism: '',
    weaponSkill: '',
    notes: '',
    images: [],
  };
}

/** 職業能力評級：S 最高、F 最低 */
export const GRADES = ['S', 'A', 'B', 'C', 'D', 'E', 'F'] as const;
export type Grade = (typeof GRADES)[number];
export const GRADE_COLOR: Record<Grade, string> = {
  S: '#fbbf24',
  A: '#c084fc',
  B: '#38bdf8',
  C: '#4ade80',
  D: '#cbd5e1',
  E: '#94a3b8',
  F: '#64748b',
};

/** 雷達圖的五項；圖上的位置由 ClassRadar 決定 */
export const CLASS_RATINGS = [
  { key: 'damage', label: '傷害' },
  { key: 'survival', label: '生存' },
  { key: 'mobility', label: '機動' },
  { key: 'control', label: '控制' },
  { key: 'support', label: '輔助' },
] as const;
export type RatingKey = (typeof CLASS_RATINGS)[number]['key'];
export type ClassRatings = Partial<Record<RatingKey, Grade>>;

/** 四個成長屬性，評級決定數值隨遠征等級成長多少 */
export const GROWTH_ATTRS = [
  { key: 'vitality', label: '體魄', stat: '生命', color: '#f87171' },
  { key: 'endurance', label: '持久', stat: '耐力', color: '#facc15' },
  { key: 'martial', label: '武藝', stat: '物理攻擊', color: '#ff9166' },
  { key: 'spirit', label: '靈性', stat: '魔法攻擊', color: '#c4a1ff' },
] as const;
export type GrowthKey = (typeof GROWTH_ATTRS)[number]['key'];
/** 表格列出的遠征等級；key 是舊檔的欄位名（當時上限 10 級），不改名以免讀不到資料 */
export const GROWTH_LEVELS = [
  { key: 'lv1', level: 1 },
  { key: 'lv2', level: 2 },
  { key: 'lv6', level: 7 },
  { key: 'lv10', level: 12 },
] as const;
/** 遠征等級升到 2～12 級各需要的經驗（全隊共享，每場重新開始） */
export const RUN_LEVEL_XP = [20, 43, 67, 92, 118, 145, 174, 203, 234, 266, 300] as const;
/** 三張地圖：一般走法結束時的等級，與敵人的強度倍率（同一張地圖內不變） */
export const RUN_MAPS = [
  { name: '第一張地圖', from: 1, to: 7, health: 1, damage: 1 },
  { name: '第二張地圖', from: 7, to: 10, health: 1.6, damage: 1.5 },
  { name: '第三張地圖', from: 10, to: 12, health: 2, damage: 1.9 },
] as const;
/** 倒地與復活：八個職業共用，數值待測試 */
export const DOWNED_LAYERS = [
  { layer: 1, name: '第一次倒地', seconds: 2 },
  { layer: 2, name: '第二次倒地', seconds: 4 },
  { layer: 3, name: '第三次之後', seconds: 6 },
] as const;
export const DOWNED_RULES = [
  { title: '叫醒隊友', text: '靠近倒地的隊友按住 F，把他搧醒。兩個人一起搧會更快。放手 3 秒後，進度才慢慢退回去。' },
  { title: '探索時倒地', text: '倒地後有 15 秒，可以爬行，有人在搧就暫停倒數。時間到會在最近的已點燃營火復活，生命 50%，倒地次數保留。' },
  { title: '首領戰倒地', text: '沒有時間限制，打贏後全員起身，全隊倒地才算輸。單人遊玩時，每場首領戰可以自己站起來一次。' },
  { title: '營火', text: '回血營地、攻下的據點和首領門前都有營火。每次點燃營火，全隊的倒地次數都會歸零。' },
  { title: '全隊倒地', text: '探索時全隊倒地不算失敗，大家會一起回到營火。' },
  { title: '大招救援', text: '守護者、征服者、決鬥家、神射手、秘法師和戰術家的大招讓倒地的隊友減少 2 段，追獵者減少 1 段，救贖使減少 3 段。' },
  { title: '鎖定隊友', text: '滑鼠中鍵也可以鎖定倒地的隊友。會朝目標去的大招就會朝他去，不管旁邊有沒有敵人。' },
] as const;

export type GrowthRow = { grade?: Grade } & Partial<Record<(typeof GROWTH_LEVELS)[number]['key'], string>>;
export type ClassGrowth = Partial<Record<GrowthKey, GrowthRow>>;

/** 一個職業的設定 */
export interface ClassRecord {
  id: Exclude<ClassType, ''>;
  /** 定位與玩法簡介 */
  summary: string;
  /** 雷達圖的能力評級；沒有填代表尚未評 */
  ratings?: ClassRatings;
  /** 四個成長屬性的評級與各遠征等級的數值 */
  growth?: ClassGrowth;
  stats: ClassStats;
  /** 職業被動（一個） */
  passive?: ClassPassive;
  /** 擋下攻擊後的專屬反擊；沒有填代表這個職業沒有 */
  counter?: ClassCounter;
  /** 招式固定、不用點天賦就能用（重新設計過的職業） */
  fixedKit?: boolean;
  /** 職業技能（Q / E 小技能池，可新增／刪除） */
  skills?: ClassSkill[];
  /** 終極技能（三線各一招，3 選 1），沒有技能消耗 */
  ultimates?: ClassSkill[];
  /** 此職業專屬的三路交叉天賦樹 */
  talentTree?: TalentTreeDef;
  /** 局內職業羈絆：同職業英雄湊滿 2／4 位的效果 */
  bond?: BondEffects;
}

/** 天賦樹／勢力星盤的節點類型 */
export type TalentNodeKind =
  | 'minor'
  | 'aura'
  | 'skill'
  | 'ultimate'
  | 'abilityMod'
  | 'skillMod'
  | 'keystone'
  | 'unlock'
  | 'starSlot';

export const TALENT_NODE_KIND_META: Record<
  TalentNodeKind,
  { label: string; short: string; defaultCost: number; desc: string }
> = {
  minor: { label: '小節點', short: '基礎', defaultCost: 1, desc: '基礎屬性微調（血量、耐力、爆擊等）' },
  aura: { label: '團隊光環', short: '光環', defaultCost: 1, desc: '全隊光環效果（同群組 3 選 1 互斥）' },
  skill: { label: '職業技能', short: '技能', defaultCost: 1, desc: 'Q / E 職業技能，點亮後才能裝備' },
  ultimate: { label: '終極技能', short: '大招', defaultCost: 1, desc: 'M5 終極技能，點亮後才能使用（左／中／右三線 3 選 1 互斥）' },
  abilityMod: { label: '大招改造', short: '改造', defaultCost: 1, desc: '掛在終極技能下方的專屬質變分支，只能接在大招或另一個大招改造後面' },
  skillMod: { label: '招式專精', short: '專精', defaultCost: 1, desc: '調整一招固定招式的手感，同一招的兩個方向只能選 1 個' },
  keystone: { label: '核心基石', short: '基石', defaultCost: 1, desc: '底層流派核心循環（同群組 3 選 1 互斥）' },
  unlock: { label: '永久解鎖', short: '解鎖', defaultCost: 0, desc: '不佔星槽的正向收藏（武器、外觀、重骰／排除／勢力信物）' },
  starSlot: { label: '星槽後勤', short: '星槽', defaultCost: 1, desc: '佔用有限星槽的遠征後勤與規則強化，出發前自由混搭' },
};

export interface TalentNodeDef {
  id: string;
  name: string;
  kind: TalentNodeKind;
  /** 畫布座標（職業樹 0..1000 x 0..920；星盤 -480..480 x -480..480，中心為 0,0） */
  x: number;
  y: number;
  /** 職業樹：'left' | 'mid' | 'right'；勢力星盤：勢力 ID（如 'MO'|'OE'|'DI'|'AG'|'TA'） */
  group?: string;
  /** 互斥群組（同群組在試點模式只能選 1 個，如 'aura'、'keystone'） */
  exclusiveGroup?: string;
  /** 消耗點數或星槽數（unlock 類型預設 0） */
  cost: number;
  /** 最大等級（預設 1） */
  maxRank: number;
  /** 前置節點 ID（空陣列表示起點；任一前置點亮即可解鎖，支援交叉匯聚） */
  prereqIds: string[];
  /** 前面各層（門檻比這個節點低的）合計要先投入幾點才能解鎖 */
  needPoints?: number;
  effect: string;
  /** 圖示：`glyph:<內建圖示>` 或圖片路徑；留空用該類型的預設圖示 */
  icon?: string;
  notes?: string;
  status?: DesignStatus;
  /** 對應的職業技能／終極技能；名稱、效果、圖示跟著那一招走 */
  skillId?: string;
  /** LV1 就預設點亮 */
  preset?: boolean;
  /** 目前沒有作用：職業招式重新設計後，等天賦樹跟著改 */
  paused?: boolean;
}

/** 職業樹由上往下、星盤由中心往外 */
export type TalentTreeLayout = 'classTree' | 'starMap';

export interface TalentTreeDef {
  layout: TalentTreeLayout;
  /** 試點模擬點數／星槽上限 */
  budget: number;
  /** 每一層的名稱與高度，填了就取代依節點類型自動標的層級帶 */
  tiers?: TalentTierDef[];
  nodes: TalentNodeDef[];
}

export interface TalentTierDef {
  label: string;
  y: number;
}

/** 職業等級上限 */
export const CLASS_MAX_LEVEL = 10;
/** 每個職業等級拿到什麼；武器和天賦點錯開 */
export const CLASS_LEVELS: { level: number; weapon?: number; point?: boolean; armory?: boolean }[] = [
  { level: 1, weapon: 1 },
  { level: 2, point: true },
  { level: 3, point: true },
  { level: 4, weapon: 2 },
  { level: 5, point: true },
  { level: 6, point: true },
  { level: 7, point: true },
  { level: 8, weapon: 3 },
  { level: 9, point: true },
  { level: 10, armory: true },
];
const POINT_LEVELS = CLASS_LEVELS.filter((l) => l.point).map((l) => l.level);
/** 滿等時的天賦點總數 */
export const CLASS_TALENT_POINTS = POINT_LEVELS.length;

/** 花掉這些天賦點至少要幾級 */
export function classLevelForPoints(points: number): number {
  return points <= 0 ? 1 : POINT_LEVELS[Math.min(points, POINT_LEVELS.length) - 1];
}

/** 各職業武器的解鎖順序：Lv 1、Lv 4、Lv 8、滿級軍械庫 */
export const CLASS_WEAPON_ORDER: { classId: Exclude<ClassType, ''>; weapons: string[] }[] = [
  { classId: 'Guardian', weapons: ['W001', 'W009', 'W016', 'W017'] },
  { classId: 'Conqueror', weapons: ['W002', 'W015', 'W012'] },
  { classId: 'Duelist', weapons: ['W003', 'W013'] },
  { classId: 'Predator', weapons: ['W004', 'W014'] },
  { classId: 'Deadeye', weapons: ['W005', 'W011'] },
  { classId: 'Arcanist', weapons: ['W006', 'W022', 'W021'] },
  { classId: 'Redeemer', weapons: ['W007', 'W018', 'W019'] },
  { classId: 'Tactician', weapons: ['W008', 'W010'] },
];

/** 職業等級和星火（數值待測試） */
export const CLASS_LEVEL_RULES: { title: string; text: string }[] = [
  { title: '經驗', text: '每個職業各自升級。打下據點得 6 點，野外首領、主城各區和副首領 15 點，最終首領 45 點，順利通關一場大約 100 點。滿級合計要 900 點，提早回營地也留著。' },
  { title: '升級給什麼', text: '只給武器和天賦點，不增加生命和攻擊。天賦點滿級共 6 點，可以在營地免費重配。' },
  { title: '星火', text: '和經驗同時拿到，數量一樣，八個職業共用。用來點亮勢力星盤，也能在滿級軍械庫買武器。' },
  { title: '滿級軍械庫', text: '職業到 Lv 10 才會開，用星火買這個職業的第 4 把武器。目前守護者的騎士聖劍要 300 星火。' },
];

/** 節點類型對應到職業的哪一份技能清單 */
export type ClassSkillList = 'skills' | 'ultimates';
export const SKILL_NODE_LIST: Partial<Record<TalentNodeKind, ClassSkillList>> = { skill: 'skills', ultimate: 'ultimates' };

/** 天賦樹範本每一線放幾招：職業技能共 4 招，終極技能共 3 招 */
export const LANE_SKILL_SLOTS: Record<SkillLane, Record<ClassSkillList, number>> = {
  left: { skills: 1, ultimates: 1 },
  mid: { skills: 2, ultimates: 1 },
  right: { skills: 1, ultimates: 1 },
};

/** 依左線、中線、右線排序，還沒選路線的排最後；同一線維持原本順序 */
export function sortByLane(items: ClassSkill[]): ClassSkill[] {
  const rank = (k: ClassSkill) => (k.lane ? SKILL_LANES.indexOf(k.lane) : SKILL_LANES.length);
  return [...items].sort((a, b) => rank(a) - rank(b));
}

/**
 * 依路線標籤把技能放進天賦樹的節點：選了路線的只放在該線，沒選的補進剩下的空位。
 * 位置已經正確的不會移動；該線節點不夠時，多的技能不放進樹裡。
 */
export function placeSkillsInTree(tree: TalentTreeDef, list: ClassSkillList, items: ClassSkill[]): TalentTreeDef {
  const slots = tree.nodes.filter((n) => SKILL_NODE_LIST[n.kind] === list);
  const placed = new Map<string, string>(); // 節點 ID → 技能 ID
  const fits = (n: TalentNodeDef, k: ClassSkill) => !placed.has(n.id) && (!k.lane || n.group === k.lane);
  const place = (group: ClassSkill[]) => {
    const waiting = group.filter((k) => {
      const now = slots.find((n) => n.skillId === k.id && fits(n, k));
      if (now) placed.set(now.id, k.id);
      return !now;
    });
    for (const k of waiting) {
      const free = slots.find((n) => fits(n, k));
      if (free) placed.set(free.id, k.id);
    }
  };
  place(items.filter((k) => k.lane));
  place(items.filter((k) => !k.lane));
  return { ...tree, nodes: tree.nodes.map((n) => (slots.includes(n) ? { ...n, skillId: placed.get(n.id) } : n)) };
}

/** 節點連到技能時，名稱、效果、圖示都以技能為準 */
export function resolveSkillNodes(tree: TalentTreeDef | undefined, rec: Pick<ClassRecord, 'skills' | 'ultimates'>): TalentTreeDef | undefined {
  if (!tree || !tree.nodes.some((n) => n.skillId)) return tree;
  return {
    ...tree,
    nodes: tree.nodes.map((n) => {
      const list = SKILL_NODE_LIST[n.kind];
      const skill = list && n.skillId ? rec[list]?.find((k) => k.id === n.skillId) : undefined;
      return skill ? { ...n, name: skill.name || n.name, effect: skill.description, icon: skill.icon || n.icon } : n;
    }),
  };
}

/**
 * 產生職業天賦樹骨架範本（共 32 節點、預算 12 點）：
 * 4 招職業技能（左線 1、中線 2、右線 1）→ 終極技能（3 選 1，改造在兩側）→ 通用節點 1
 * → 團隊光環（3 選 1）→ 通用節點 2 → 5 個小強化 → 各線強化 → 核心基石（3 選 1）。
 */
export function createClassTreeTemplate(
  classId: Exclude<ClassType, ''>,
  rec: Pick<ClassRecord, 'skills' | 'ultimates'> = {}
): TalentTreeDef {
  const prefix = classId.slice(0, 3).toUpperCase();
  const id = (suffix: string) => `${prefix}-${suffix}`;
  const nodes: TalentNodeDef[] = [];
  const add = (
    suffix: string,
    kind: TalentNodeKind,
    name: string,
    x: number,
    y: number,
    group: string,
    prereqs: string[],
    effect: string,
    extra: Partial<TalentNodeDef> = {}
  ) =>
    nodes.push({ id: id(suffix), name, kind, x, y, group, cost: 1, maxRank: 1, prereqIds: prereqs.map(id), effect, status: '靈感提案', ...extra });

  const lanes: Array<{ key: SkillLane; label: string; x: number; ult: string; minor: string[]; aura: string; keystone: string }> = [
    { key: 'left', label: '左線', x: 200, ult: 'mountain', minor: ['shield', 'heart'], aura: 'shieldcheck', keystone: 'crown' },
    { key: 'mid', label: '中線', x: 500, ult: 'wand', minor: ['footprints', 'battery'], aura: 'users', keystone: 'gem' },
    { key: 'right', label: '右線', x: 800, ult: 'flame', minor: ['sword', 'crosshair'], aura: 'swords', keystone: 'skull' },
  ];

  // 上段：任一招職業技能就能接到該線的終極技能；中線的兩招還會各自接到靠近的左線、右線
  const ultimateFrom: Record<SkillLane, string[]> = { left: ['S1A', 'S2A'], mid: ['S2A', 'S2B'], right: ['S2B', 'S3A'] };
  lanes.forEach((lane, i) => {
    const n = i + 1;
    // LV1 的 3 點剛好點亮中線的兩招職業技能與終極技能
    const preset = lane.key === 'mid' ? { preset: true } : {};
    const sides = LANE_SKILL_SLOTS[lane.key].skills === 2 ? ['A', 'B'] : ['A'];
    sides.forEach((side, j) => {
      const x = sides.length === 2 ? lane.x + (j ? 100 : -100) : lane.x;
      add(`S${n}${side}`, 'skill', `${lane.label}職業技能${sides.length === 2 ? ` ${j + 1}` : ''}`, x, 80, lane.key, [], '尚未對應到職業技能', {
        ...preset,
      });
    });
    add(`U${n}`, 'ultimate', `終極技能 ${n}`, lane.x, 225, lane.key, ultimateFrom[lane.key], '尚未對應到終極技能', {
      ...preset,
      icon: `glyph:${lane.ult}`,
      exclusiveGroup: 'ultimate',
    });
    ['A', 'B'].forEach((side, j) =>
      add(`UM${n}${side}`, 'abilityMod', `改造 ${side}`, lane.x + (j ? 100 : -100), 225, lane.key, [`U${n}`], `終極技能 ${n} 專屬質變分支 ${side}`)
    );
  });

  // 中段：三招終極技能匯入通用節點 1，再選一個光環
  add('C1', 'minor', '通用節點 1', 500, 365, 'mid', ['U1', 'U2', 'U3'], '三線共用的基礎強化（可自由修改）', { icon: 'glyph:up' });
  lanes.forEach((lane, i) =>
    add(`A${i + 1}`, 'aura', `團隊光環 ${i + 1}`, lane.x, 500, lane.key, ['C1'], '團隊光環（同種光環不疊加，3 選 1）', {
      icon: `glyph:${lane.aura}`,
      exclusiveGroup: 'aura',
    })
  );

  // 下段：全部匯入通用節點 2，經過一排小強化，再分開到三個核心基石
  add('C2', 'minor', '通用節點 2', 500, 640, 'mid', ['A1', 'A2', 'A3'], '三線共用的基礎強化（可自由修改）', { icon: 'glyph:orbit' });
  // 5 個小強化排在 6 個強化的間隔上方，每個連到左右相鄰的兩個強化
  const smallBoosts = ['anchor', 'leaf', 'sparkles', 'timer', 'target'];
  smallBoosts.forEach((glyph, i) =>
    add(`M${i + 1}`, 'minor', `小強化 ${i + 1}`, 200 + i * 150, 760, ['left', 'left', 'mid', 'right', 'right'][i], ['C2'], '小幅強化（可自由修改）', { icon: `glyph:${glyph}` })
  );
  lanes.forEach((lane, i) => {
    ['A', 'B'].forEach((side, j) => {
      const order = i * 2 + j; // 由左到右第幾個強化（0～5）
      const above = [order, order + 1].filter((n) => n >= 1 && n <= smallBoosts.length).map((n) => `M${n}`);
      add(`E${i + 1}${side}`, 'minor', `${lane.label}強化 ${j + 1}`, lane.x + (j ? 70 : -70), 880, lane.key, above, '該線的強化（可自由修改）', {
        icon: `glyph:${lane.minor[j]}`,
      });
    });
    add(`K${i + 1}`, 'keystone', `核心基石 ${i + 1}`, lane.x, 1015, lane.key, [`E${i + 1}A`, `E${i + 1}B`], '流派核心循環基石（3 選 1）', {
      icon: `glyph:${lane.keystone}`,
      exclusiveGroup: 'keystone',
    });
  });

  const tree: TalentTreeDef = { layout: 'classTree', budget: CLASS_TALENT_POINTS, nodes };
  return placeSkillsInTree(placeSkillsInTree(tree, 'skills', rec.skills || []), 'ultimates', rec.ultimates || []);
}

/** 產生五象限勢力星盤範本（5 勢力 × 永久解鎖＋星槽星群，星槽上限 6） */
export function createStarMapTemplate(factions: FactionRecord[]): TalentTreeDef {
  const sorted = [...factions].sort((a, b) => a.sortOrder - b.sortOrder);
  const sectors: Array<{ id: string; name: string }> = [
    ...sorted.slice(0, 5).map((f) => ({ id: f.id, name: f.name })),
  ];
  while (sectors.length < 5) {
    const idx = sectors.length + 1;
    sectors.push({ id: `F${idx}`, name: `第五勢力` });
  }

  const nodes: TalentNodeDef[] = [];
  const polar = (deg: number, r: number) => {
    const rad = (deg * Math.PI) / 180;
    return { x: Math.round(Math.cos(rad) * r), y: Math.round(Math.sin(rad) * r) };
  };

  sectors.forEach((sec, idx) => {
    const baseAngle = -90 + idx * 72; // 由正上方開始，順時針每 72° 一象限
    const p1 = polar(baseAngle, 130);
    const p2L = polar(baseAngle - 16, 235);
    const p2R = polar(baseAngle + 16, 235);
    const p3 = polar(baseAngle, 325);
    const p4L = polar(baseAngle - 18, 415);
    const p4R = polar(baseAngle + 18, 415);

    nodes.push(
      {
        id: `STAR-${sec.id}-U1`,
        icon: 'glyph:flag',
        name: `${sec.name}・勢力信物`,
        kind: 'unlock',
        x: p1.x,
        y: p1.y,
        group: sec.id,
        cost: 0,
        maxRank: 1,
        prereqIds: [],
        effect: `永久解鎖（不佔星槽）：出發前可選擇配戴「${sec.name}信物」，提高該勢力英雄祝福出現權重。`,
        status: '靈感提案',
      },
      {
        id: `STAR-${sec.id}-S1`,
        icon: 'glyph:package',
        name: `${sec.name}・遠征支援 I`,
        kind: 'starSlot',
        x: p2L.x,
        y: p2L.y,
        group: sec.id,
        cost: 1,
        maxRank: 1,
        prereqIds: [`STAR-${sec.id}-U1`],
        effect: '佔用 1 星槽：填入該勢力的基礎後勤支援效果。',
        status: '靈感提案',
      },
      {
        id: `STAR-${sec.id}-U2`,
        icon: 'glyph:swords',
        name: `${sec.name}・武器變體權限`,
        kind: 'unlock',
        x: p2R.x,
        y: p2R.y,
        group: sec.id,
        cost: 0,
        maxRank: 1,
        prereqIds: [`STAR-${sec.id}-U1`],
        effect: `永久解鎖（不佔星槽）：所有武器都能在營地選擇${sec.name}變體。`,
        status: '靈感提案',
      },
      {
        id: `STAR-${sec.id}-S2`,
        icon: 'glyph:dices',
        name: `${sec.name}・戰術星紋`,
        kind: 'starSlot',
        x: p3.x,
        y: p3.y,
        group: sec.id,
        cost: 1,
        maxRank: 1,
        prereqIds: [`STAR-${sec.id}-S1`, `STAR-${sec.id}-U2`],
        effect: '佔用 1 星槽：中階遠征規則改造（例如重骰、補給或事件增益）。',
        status: '靈感提案',
      },
      {
        id: `STAR-${sec.id}-S3`,
        icon: 'glyph:sparkles',
        name: `${sec.name}・高階星輝 A`,
        kind: 'starSlot',
        x: p4L.x,
        y: p4L.y,
        group: sec.id,
        cost: 2,
        maxRank: 1,
        prereqIds: [`STAR-${sec.id}-S2`],
        effect: '佔用 2 星槽：高階勢力核心後勤強化。',
        status: '靈感提案',
      },
      {
        id: `STAR-${sec.id}-U3`,
        icon: 'glyph:ban',
        name: `${sec.name}・卡池排除許可`,
        kind: 'unlock',
        x: p4R.x,
        y: p4R.y,
        group: sec.id,
        cost: 0,
        maxRank: 1,
        prereqIds: [`STAR-${sec.id}-S2`],
        effect: '永久解鎖（不佔星槽）：解鎖局內三選一排除（Banish）或進階自訂外觀色票。',
        status: '靈感提案',
      }
    );
  });

  return {
    layout: 'starMap',
    budget: 6,
    nodes,
  };
}

/** 敵人的層級，由弱到強 */
export type EnemyTier = 'minion' | 'special' | 'elite' | 'invader' | 'boss';

export const ENEMY_TIER_META: Record<EnemyTier, { label: string; color: string; desc: string }> = {
  minion: { label: '雜兵', color: '#94a3b8', desc: '成群出現，單隻威脅低' },
  special: { label: '特殊', color: '#4ade80', desc: '數量少，要優先處理' },
  elite: { label: '精英', color: '#fbbf24', desc: '需要隊伍合作應對' },
  invader: { label: '敵將', color: '#f472b6', desc: '帶隊的將領，算首領級：凍不住、不能被控制' },
  boss: { label: '首領', color: '#f87171', desc: '多階段的終點戰' },
};
/** 各層級預設的抗衝擊等級，新增敵人或換層級時帶入 */
export const ENEMY_TIER_RESIST: Record<EnemyTier, ImpactLevel> = { minion: 0, special: 1, elite: 2, invader: 3, boss: 3 };
export const ENEMY_TIERS = Object.keys(ENEMY_TIER_META) as EnemyTier[];

/** 職責：牠逼玩家改變什麼行為 */
export type EnemyRole = 'swarm' | 'shield' | 'ambush' | 'sniper' | 'caster' | 'support' | 'bruiser' | 'commander';
export const ENEMY_ROLE_META: Record<EnemyRole, { label: string; desc: string }> = {
  swarm: { label: '圍攻', desc: '看時機格擋、翻滾，不要被包圍' },
  shield: { label: '盾衛', desc: '繞到側面或破盾' },
  ambush: { label: '突襲', desc: '回頭保護後排和救人的隊友' },
  sniper: { label: '遠射', desc: '找掩護，派人去後排' },
  caster: { label: '術士', desc: '不要一直站在原地' },
  support: { label: '支援', desc: '先打牠，不然其他敵人變強' },
  bruiser: { label: '重擊', desc: '坦克穩住正面，其他人等收招' },
  commander: { label: '統帥', desc: '全隊一起對付，找機會打跪' },
};
export const ENEMY_ROLES = Object.keys(ENEMY_ROLE_META) as EnemyRole[];

export type EnemyFamily = 'horde' | 'beast' | 'relic';
export const ENEMY_FAMILY_META: Record<EnemyFamily, { label: string; desc: string }> = {
  horde: { label: '灼角軍團', desc: '異界魔裔的正規軍' },
  beast: { label: '攻城巨獸', desc: '軍團帶來的大型野獸' },
  relic: { label: '亡城遺骸', desc: '被蝕霧困住的守軍' },
};
export const ENEMY_FAMILIES = Object.keys(ENEMY_FAMILY_META) as EnemyFamily[];

export type EnemyElement = 'fire' | 'ice' | 'lightning' | 'poison';
export const ENEMY_ELEMENT_META: Record<EnemyElement, { label: string; color: string }> = {
  fire: { label: '火', color: '#fb923c' },
  ice: { label: '冰', color: '#7dd3fc' },
  lightning: { label: '雷', color: '#6ba1ff' },
  poison: { label: '毒', color: '#a3e635' },
};
export const ENEMY_ELEMENTS = Object.keys(ENEMY_ELEMENT_META) as EnemyElement[];
/** 怕或抗的屬性，物理和魔法不在內：傷害和累積（燃燒、冰霜、失衡、中毒）都乘這個倍率 */
export const ELEMENT_WEAK = 1.35;
export const ELEMENT_RESIST = 0.65;

/** 數值檔位：第一張地圖、單人。新增敵人時整組帶入 */
export interface EnemyPreset {
  label: string;
  tier: EnemyTier;
  hp: string;
  damage: string;
  staggerResist: ImpactLevel;
  staggerImmune: string;
  stanceMax?: string;
}
export const ENEMY_PRESETS: EnemyPreset[] = [
  { label: '雜兵', tier: 'minion', hp: '70', damage: '29', staggerResist: 0, staggerImmune: '' },
  { label: '特殊', tier: 'special', hp: '190', damage: '45', staggerResist: 1, staggerImmune: '1' },
  { label: '精英', tier: 'elite', hp: '730', damage: '41', staggerResist: 2, staggerImmune: '1', stanceMax: '50' },
  { label: '敵將', tier: 'invader', hp: '1830', damage: '36', staggerResist: 3, staggerImmune: '', stanceMax: '80' },
  { label: '野外首領', tier: 'boss', hp: '2400', damage: '31', staggerResist: 3, staggerImmune: '', stanceMax: '80' },
  { label: '副首領', tier: 'boss', hp: '9600', damage: '54', staggerResist: 3, staggerImmune: '', stanceMax: '100' },
  { label: '最終首領', tier: 'boss', hp: '11000', damage: '56', staggerResist: 3, staggerImmune: '', stanceMax: '120' },
];

export type EnemyRange = 'melee' | 'ranged';
export const ENEMY_RANGE_META: Record<EnemyRange, { label: string; color: string }> = {
  melee: { label: '近戰', color: '#fb923c' },
  ranged: { label: '遠程', color: '#60a5fa' },
};
export const ENEMY_RANGES = Object.keys(ENEMY_RANGE_META) as EnemyRange[];

/** 玩家可以用哪些方式應對一個招式 */
export const ENEMY_COUNTERS = ['格擋', '閃避', '打斷'] as const;
export type EnemyCounter = (typeof ENEMY_COUNTERS)[number];

/** 敵人的一招有多重；結果由玩家武器的防禦性能算出來 */
export interface EnemyMove {
  id: string;
  name: string;
  /** 衝擊力 */
  impact: string;
  /** 閃紅光、無視格擋的招式 */
  unblockable?: boolean;
}

/** 敵人的一個機制或招式 */
export interface EnemyMechanic {
  id: string;
  name: string;
  description: string;
  counters: EnemyCounter[];
}

export interface EnemyDef {
  id: string;
  name: string;
  status: DesignStatus;
  tier: EnemyTier;
  /** 攻擊距離 */
  range: EnemyRange;
  role?: EnemyRole;
  family?: EnemyFamily;
  /** 最多怕一種、抗一種；沒有填代表全部普通 */
  weakTo?: EnemyElement;
  resistTo?: EnemyElement;
  /** 一句話職責：逼玩家改變什麼行為 */
  summary: string;
  /** 數值以單人為基準；空白代表尚無資料 */
  hp: string;
  damage: string;
  moveSpeed: string;
  /** 弱點傷害倍率 */
  weakPointMultiplier: string;
  /** 弱點部位與說明 */
  weakPoint: string;
  /** 抗衝擊等級；沒有填代表尚未設定 */
  staggerResist?: ImpactLevel;
  /** 每次踉蹌結束後的免疫時間（秒） */
  staggerImmune?: string;
  /** 單人時的失衡上限，滿了會跪倒 5 秒；沒有的代表沒有失衡 */
  stanceMax?: string;
  /** 每一招的衝擊力 */
  moves?: EnemyMove[];
  /** 對各職業的仇恨倍率；沒有填的職業為 1 */
  threat: Partial<Record<Exclude<ClassType, ''>, number>>;
  mechanics: EnemyMechanic[];
  notes: string;
  images: string[];
}

export function emptyEnemyDef(id: string): EnemyDef {
  return {
    id,
    name: '',
    status: '靈感提案',
    tier: 'minion',
    range: 'melee',
    summary: '',
    hp: '',
    damage: '',
    moveSpeed: '',
    weakPointMultiplier: '',
    weakPoint: '',
    staggerResist: ENEMY_TIER_RESIST.minion,
    staggerImmune: '',
    threat: {},
    mechanics: [],
    notes: '',
    images: [],
  };
}

export function emptyEnemyMove(): EnemyMove {
  return { id: `move-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: '', impact: '' };
}

export function emptyEnemyMechanic(): EnemyMechanic {
  return { id: `mech-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: '', description: '', counters: [] };
}

/** 職業基礎數值 */
export interface ClassStats {
  /** 營地裡的生命；遠征中看 growth */
  hp: string;
  /** 營地裡的耐力；遠征中看 growth */
  stamina: string;
  /** 耐力恢復（每秒） */
  staminaRegen: string;
  sprintSpeed: string;
  uniqueResource: string;
  /** 專屬資源圖示（圖片路徑） */
  resourceIcon: string;
  resourceMax: string;
  resourceRule: string;
  /** 爆擊機率（%） */
  critChance: string;
  /** 舊設計的基礎減傷，已拿掉，固定為 0、不再顯示 */
  damageReduction: string;
  notes: string;
}

export function emptyClassStats(): ClassStats {
  return {
    hp: '',
    stamina: '',
    staminaRegen: '',
    sprintSpeed: '',
    uniqueResource: '',
    resourceIcon: '',
    resourceMax: '',
    resourceRule: '',
    critChance: '',
    damageReduction: '',
    notes: '',
  };
}

/** 職業被動：圖示、名稱、效果 */
export interface ClassPassive {
  name: string;
  icon: string;
  description: string;
}

/** 格擋反擊：擋下攻擊後短時間內按左鍵打出的招式 */
export interface ClassCounter extends ClassPassive {
  /** 區塊標題；沒有填時顯示「格擋反擊」 */
  label?: string;
  /** 傷害（% 攻擊力） */
  damage?: string;
  damageType?: DamageType;
  impact?: ImpactLevel;
}

export function emptyClassPassive(): ClassPassive {
  return { name: '', icon: '', description: '' };
}

/** 職業技能或終極技能的一招：圖示、名稱、技能消耗、效果 */
/** 天賦樹的三條路線，由左到右 */
export const SKILL_LANES = ['left', 'mid', 'right'] as const;
export type SkillLane = (typeof SKILL_LANES)[number];
export const LANE_LABELS: Record<SkillLane, string> = { left: '左線', mid: '中線', right: '右線' };

export interface ClassSkill {
  id: string;
  name: string;
  icon: string;
  cost: string;
  /** 冷卻時間（秒）；終極技能不看冷卻，改看 charge */
  cooldown?: string;
  /** 終極技能專用：所需充能（點），集滿才能施放 */
  charge?: string;
  /** 衝擊等級；沒有填代表尚未設定 */
  impact?: ImpactLevel;
  /** 傷害（% 攻擊力）；沒有填代表沒有傷害或尚未設定 */
  damage?: string;
  /** 吃物理攻擊還是魔法攻擊；治療與護盾技能算魔法 */
  damageType?: DamageType;
  /** 技能標籤：命定武器的改造效果依標籤套用 */
  tags?: SkillTag[];
  /** 放在天賦樹的哪一線；沒有填代表尚未決定 */
  lane?: SkillLane;
  description: string;
  /** 派生：施放後再按一次同一個鍵打出的第二段（目前只有決鬥家） */
  followUp?: SkillFollowUp;
  /** 先收起來：遊戲裡暫時不能用，只有編輯模式看得到 */
  archived?: boolean;
}

export interface SkillFollowUp {
  name: string;
  icon: string;
  /** 消耗幾層職業核心 */
  cost: string;
  impact?: ImpactLevel;
  /** 傷害（% 攻擊力） */
  damage?: string;
  description: string;
}

/** 技能有派生的職業：職業技能會把每一招拆成「第一次按下」與「再按一次」兩行 */
export const FOLLOW_UP_CLASSES: ClassType[] = ['Duelist'];

export function emptySkillFollowUp(): SkillFollowUp {
  return { name: '', icon: '', cost: '1', description: '' };
}

/** 舊資料把派生寫在效果文字裡（「派生：…」另起一段），讀取時拆成獨立的一段 */
export function splitFollowUp(skill: ClassSkill): ClassSkill {
  if (skill.followUp) return skill;
  const m = /^([\s\S]*?)(?:^|\n)[ \t]*派生[：:]\s*([\s\S]+)$/.exec(skill.description);
  if (!m) return skill;
  return { ...skill, description: m[1].trim(), followUp: { ...emptySkillFollowUp(), description: m[2].trim() } };
}

export function emptyClassSkill(): ClassSkill {
  return { id: `skill-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: '', icon: '', cost: '', cooldown: '', description: '' };
}

export function emptyClassRecord(id: Exclude<ClassType, ''>): ClassRecord {
  return { id, summary: '', stats: emptyClassStats() };
}

/**
 * 把舊格式（英雄存在 `characters` 欄位）轉成新格式 `heroes`。
 * 讀檔、合併前都先經過這裡，舊頁面存回來的資料也能正確合併。
 */
export function normalizeDatabase<T extends DesignDatabase | null | undefined>(db: T): T {
  if (!db) return db;
  const legacy = db as unknown as { characters?: CharacterRecord[]; heroes?: CharacterRecord[] };
  if (legacy.characters && !legacy.heroes) {
    const { characters, ...rest } = legacy;
    return { ...rest, heroes: characters } as unknown as T;
  }
  if (legacy.characters) {
    const { characters: _drop, ...rest } = legacy;
    return rest as unknown as T;
  }
  return db;
}

/** 武器在一趟遠征裡怎麼變強：四個階級，鍛造台升階 */
export const FORGE_TIERS: { name: string; color: string; cost: number; text: string }[] = [
  { name: '白階', color: '#d8dee8', cost: 0, text: '每次出發都從這裡開始，是沒有勢力的基本版。' },
  { name: '藍階', color: '#5aa2ff', cost: 2, text: '勢力覺醒：從星盤已點亮的勢力裡三選一，換上外觀、特性、武器技和大招的英靈。攻擊力 +8%。' },
  { name: '紫階', color: '#b98bff', cost: 4, text: '攻擊力合計 +16%，勢力特性變強。' },
  { name: '金階', color: '#f2c25a', cost: 6, text: '攻擊力合計 +25%，勢力特性再變強。' },
];

/** 遠征中的寶箱、商人、附魔與背包（全職業共用）；icons 是 public/images/loot 裡的檔名 */
export const LOOT_RULES: { title: string; icons: string[]; text: string }[] = [
  { title: '據點寶箱', icons: ['Loot_Chest', 'Loot_Coin'], text: '每座據點都有火、冰、雷、毒其中一種屬性，寶箱上的寶石顏色就是。打開後全隊每人都拿到 50 金幣，再各自從鍛造石、該屬性的屬性石、道具選一個；秘法師沒有屬性石，會多一個道具可選。' },
  { title: '商人和鍛造台', icons: ['Map_Merchant', 'Mat_Forge'], text: '商人旁邊一定有鍛造台。第一張地圖的起點附近、副首領門口、主城外和最終首領前固定有一位。賣鍛造石（150 金幣）、兩種屬性石（120 金幣）、一種屬性炸彈（40 金幣）、兩種道具、兩張英雄祝福（120 金幣）、重骰券和排除券（各 40 金幣），還有背包的新格子。' },
  { title: '屬性附魔', icons: ['Mat_Fire', 'Mat_Ice', 'Mat_Thunder', 'Mat_Poison'], text: '在鍛造台用屬性石讓武器帶上屬性，升到 1、2、3 級各要 1、3、5 顆。一次只能有一種，換別種時原本的會消失，石頭不退。秘法師的魔法自帶屬性，武器不能附魔，屬性石可以丟給隊友。' },
  { title: '祝福三選一', icons: [], text: '英雄祝福和命定武器都是三選一。英雄祝福最多帶 4 個，再選到同一位會升星，最高 3 星；滿了可以換掉一個。同勢力或同職業湊到 2 個、4 個會有羈絆效果。命定武器是更稀有的祝福，會改變打法，不會換掉手上的武器。' },
  { title: '背包', icons: ['Item_Bag', 'Mat_Forge'], text: '出發時 3 格，向商人加買格子（80、120、160 金幣），最多 8 格。鍛造石、屬性石和道具都佔格子，同一種會疊：石頭每格 3 顆，道具每格 2 個。前 4 格按 1 到 4 直接使用，用完由後面的同種道具補上。' },
  { title: '丟給隊友', icons: ['Item_Bag'], text: '背包裡的東西都能給隊友。打開 Tab，選一格按 G 丟一個，或拖到畫面空白處整格丟出去；地上的東西任何人按 F 都能撿。背包滿了就選一格交換。' },
  { title: '道具：攻擊和控場', icons: ['Item_Bomb', 'Item_Oil', 'Item_Doll'], text: '用一次就沒了。屬性炸彈：丟出去，在 3 公尺內爆炸。油罐：灑出一灘 4 公尺的油，留 12 秒，敵人踩到走慢 30%，碰到火會燒起來。稻草璐米：8 秒內附近的小兵都去打牠，精英只會被騙 3 秒，首領不上當。' },
  { title: '道具：回復', icons: ['Item_Vial', 'Item_Herb', 'Item_Tea'], text: '微光瓶：邊喝邊慢走 1.5 秒，喝完後 5 秒內回 35% 生命，喝到一半被打斷就不回，瓶子還在。凝光草：蹲下 2 秒種一朵花，不能取消，3 公尺內的隊友和自己每秒回 3% 生命，持續 10 秒。耐力茶：耐力馬上補滿。' },
  { title: '道具：保護和救人', icons: ['Item_Barrier', 'Item_Smoke', 'Item_Bell'], text: '光牆瓶：升起 4 公尺寬的光牆，6 秒內擋下敵人的箭和法術，自己人的攻擊穿得過去。煙霧瓶：冒出 5 公尺的煙，留 6 秒，敵人找不到煙裡的人，首領例外；在煙裡攻擊會現身 1.5 秒。喚醒鈴：附近倒地的隊友少一段。' },
];

/** 屬性效果：打中敵人之後會發生什麼，八個職業共用（數值待測試） */
export const ELEMENT_RULES: { name: string; color: string; short: string; text: string }[] = [
  { name: '火', color: '#fb923c', short: '疊燃燒', text: '每打中一次疊一層，3 秒內再扣那一下傷害的 9%。每一層自己倒數，新的不會刷新舊的。直接打中凍住的敵人，會讓他提早解凍。' },
  { name: '冰', color: '#7dd3fc', short: '滿了就凍住', text: '打中會累積冰霜，血條下的冰藍線滿了就凍住，小兵 3 秒、精英 2 秒。每凍一次，下一次就更難凍。首領不會被凍住，滿了只扣一次血，約攻擊力的 200%。' },
  { name: '雷', color: '#6ba1ff', short: '高衝擊', text: '沒有累積條。打得比較重，更容易讓精英和首領失衡跪倒。' },
  { name: '毒', color: '#a6d84a', short: '照生命扣血', text: '跟冰霜一樣要先累積。滿了中毒 15 秒，合計扣最大生命的 10%，最少是攻擊力的 200%，最多 400%。' },
  { name: '奧', color: '#c084fc', short: '沒有異常', text: '不附加狀態，靠追蹤、牽引和位移取勝。' },
];
