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
  /** 主攻擊 LMB：輕點連段 */
  primaryTap: string;
  /** 主攻擊 LMB：按住蓄力 */
  primaryHold: string;
  /** 特殊動作 RMB：格擋、招架、瞄準、引導等 */
  secondaryAction: string;
  /** 武器機制 R：換彈、切屏障、納刀…，可留空 */
  weaponMechanism: string;
  /** 武器技能 Mouse4 / C */
  weaponSkill: string;
  notes: string;
  images: string[];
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

/** 一個職業的設定 */
export interface ClassRecord {
  id: Exclude<ClassType, ''>;
  /** 定位與玩法簡介 */
  summary: string;
  stats: ClassStats;
}

/** 職業基礎數值 */
export interface ClassStats {
  hp: string;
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
  /** 基礎減傷（%） */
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
