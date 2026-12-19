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

export type RoleType = 'Tank' | 'DPS' | 'Sup' | 'CC' | '';
export const ROLE_OPTIONS: RoleType[] = ['Tank', 'DPS', 'Sup', 'CC'];

export type GenderType = 'F' | 'M' | 'Other' | '';
export const GENDER_OPTIONS: GenderType[] = ['F', 'M', 'Other'];

export type SkillType = '被動' | '基礎操作' | '武器操作' | '主動' | '終極' | '';
export const SKILL_TYPE_OPTIONS: SkillType[] = ['被動', '基礎操作', '武器操作', '主動', '終極'];

export type ImageCategory = '立繪' | '三視圖' | '臉部設定' | '配色表' | '概念草圖' | '武器/技能' | '其他';
export const IMAGE_CATEGORY_OPTIONS: ImageCategory[] = [
  '立繪',
  '三視圖',
  '臉部設定',
  '配色表',
  '概念草圖',
  '武器/技能',
  '其他',
];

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
  image?: string;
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
  primaryRole: RoleType;
  secondaryRole: RoleType;
  status: DesignStatus;
  defaultWeapon: string;
  gameplaySummary: string;
  gender: GenderType;
  sortOrder: number;
  coverImage: string;
  gallery: CharacterImage[];
  profile: CharacterProfile;
  stats: CharacterStats;
  weapons: WeaponRecord[];
  skills: SkillRecord[];
  talents: TalentRecord[];
  upgrades: UpgradeRecord[];
  drafts: DraftRecord[];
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
  characters: CharacterRecord[];
  changelogs: ChangelogEntry[];
  guidelines: GuidelineEntry[];
}
