import fs from 'node:fs';
import path from 'node:path';

const SCRATCH_DUMP =
  'C:/Users/Kaice Chou/.gemini/antigravity/brain/772d4c24-8b23-4b09-987e-ee7662465d8a/scratch/sheet_dump.json';
const ATHENA_DIR = 'C:/AiProject/NoneReturnAlone/Athena';
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

function parseDump(raw) {
  const parts = raw.split(/^--- (.+?) ---\r?\n/m);
  const sheets = {};
  for (let i = 1; i < parts.length; i += 2) {
    const name = parts[i].trim();
    const body = parts[i + 1].trim();
    const rows = JSON.parse(body);
    sheets[name] = rows.filter((r) => Array.isArray(r) && r.some((c) => String(c || '').trim() !== ''));
  }
  return sheets;
}

function cell(row, idx) {
  return String((row && row[idx]) ?? '').trim();
}

function copyAthenaAssets() {
  const destDir = path.join(PUBLIC_DIR, 'images', 'characters');
  fs.mkdirSync(destDir, { recursive: true });
  const assets = [
    { src: 'Portrait.png', dest: 'M001-portrait.png', label: '雅典娜 頭像立繪', category: '立繪' },
    { src: 'Athena.png', dest: 'M001-fullbody.png', label: '雅典娜 全身立繪', category: '立繪' },
    { src: 'turnFinal.png', dest: 'M001-turnaround.png', label: '雅典娜 三視圖', category: '三視圖' },
    { src: 'FaceStudy.png', dest: 'M001-facestudy.png', label: '雅典娜 臉部設定', category: '臉部設定' },
    { src: 'Athena_Palette.png', dest: 'M001-palette.png', label: '雅典娜 配色表', category: '配色表' },
  ];

  const gallery = [];
  for (const item of assets) {
    const srcPath = path.join(ATHENA_DIR, item.src);
    const destPath = path.join(destDir, item.dest);
    if (fs.existsSync(srcPath) && !fs.existsSync(destPath)) {
      fs.copyFileSync(srcPath, destPath);
    }
    if (fs.existsSync(destPath)) {
      gallery.push({
        id: `img-${item.dest.replace(/\.[^.]+$/, '')}`,
        path: `images/characters/${item.dest}`,
        label: item.label,
        category: item.category,
        note: `從專案 Athena/${item.src} 匯入`,
      });
    }
  }
  return gallery;
}

const raw = fs.readFileSync(SCRATCH_DUMP, 'utf8');
const sheets = parseDump(raw);

const FACTION_COLORS = {
  M: '#38bdf8', // Sky / Frost Silver
  E: '#ef4444', // Crimson / Obsidian
  D: '#10b981', // Emerald / Azure Dragon
  G: '#f59e0b', // Amber / Ashfalcon
  A: '#a1a1aa', // Neutral / Reserved
};

const factionNameToId = new Map();
const factions = (sheets['勢力設定'] || []).slice(1).map((r, idx) => {
  const id = cell(r, 0);
  const name = cell(r, 4);
  if (name) factionNameToId.set(name, id);
  return {
    id,
    name,
    englishName: cell(r, 5),
    symbol: cell(r, 6),
    mainRace: cell(r, 7),
    region: cell(r, 8),
    style: cell(r, 9),
    elements: cell(r, 10),
    colors: cell(r, 11),
    namingRule: cell(r, 12),
    notes: cell(r, 13),
    accentColor: FACTION_COLORS[id] || '#38bdf8',
    flagImage: '',
    iconLightImage: '',
    iconDarkImage: '',
    sortOrder: idx,
  };
});

// Preserve reserved faction A since A001-A005 appear in 基礎數值 & 武器設計
if (!factions.some((f) => f.id === 'A')) {
  factions.push({
    id: 'A',
    name: '待定勢力（A 預留）',
    englishName: 'Reserved Faction A',
    symbol: '',
    mainRace: '',
    region: '待定',
    style: '工匠／廢料機關（預留勢力槽位，對應原表 A001～A005）',
    elements: '',
    colors: '',
    namingRule: '',
    notes: '原試算表「填寫說明」與「基礎數值／武器設計」中保留之 A 勢力編號。',
    accentColor: FACTION_COLORS.A,
    flagImage: '',
    iconLightImage: '',
    iconDarkImage: '',
    sortOrder: factions.length,
  });
}

const charMap = new Map();

function ensureChar(id, fallbackName = '') {
  if (!charMap.has(id)) {
    const inferredFaction = id.match(/^[A-Z]+/)?.[0] || 'M';
    charMap.set(id, {
      id,
      name: fallbackName,
      englishName: '',
      title: '',
      factionId: inferredFaction,
      classTitle: '',
      primaryRole: '',
      secondaryRole: '',
      status: '尚未設計',
      defaultWeapon: '',
      gameplaySummary: '',
      gender: '',
      sortOrder: charMap.size,
      coverImage: '',
      gallery: [],
      profile: {
        race: '',
        age: '',
        height: '',
        hairAndEyes: '',
        outfitAndColors: '',
        personality: '',
        backgroundAndRelations: '',
        quote: '',
        sourceAndTodo: '',
      },
      stats: {
        hp: '',
        initialShield: '',
        stamina: '',
        moveSpeedMult: '',
        dodgeCost: '',
        threatMult: '',
        uniqueResource: '',
        resourceMax: '',
        resourceRule: '',
        notes: '',
      },
      weapons: [],
      skills: [],
      talents: [],
      upgrades: [],
      drafts: [],
    });
  }
  const c = charMap.get(id);
  if (!c.name && fallbackName) c.name = fallbackName;
  return c;
}

// 1. 角色總覽
(sheets['角色總覽'] || []).slice(1).forEach((r, idx) => {
  const id = cell(r, 0);
  if (!id) return;
  const c = ensureChar(id, cell(r, 1));
  c.name = cell(r, 1);
  c.englishName = cell(r, 2);
  const fName = cell(r, 3);
  c.factionId = factionNameToId.get(fName) || id.match(/^[A-Z]+/)?.[0] || 'M';
  c.classTitle = cell(r, 4);
  c.primaryRole = cell(r, 5);
  c.secondaryRole = cell(r, 6);
  c.status = cell(r, 7) || '討論中';
  c.defaultWeapon = cell(r, 8);
  c.gameplaySummary = cell(r, 9);
  c.gender = cell(r, 10);
  c.title = cell(r, 11);
  c.sortOrder = idx;
});

// 2. 人物設定
(sheets['人物設定'] || []).slice(1).forEach((r) => {
  const id = cell(r, 0);
  if (!id) return;
  const c = ensureChar(id, cell(r, 1));
  c.profile = {
    race: cell(r, 3),
    age: cell(r, 4),
    height: cell(r, 5),
    hairAndEyes: cell(r, 6),
    outfitAndColors: cell(r, 7),
    personality: cell(r, 8),
    backgroundAndRelations: cell(r, 9),
    quote: cell(r, 10),
    sourceAndTodo: cell(r, 11),
  };
});

// 3. 基礎數值
(sheets['基礎數值'] || []).slice(1).forEach((r) => {
  const id = cell(r, 0);
  if (!id) return;
  const c = ensureChar(id, cell(r, 1));
  c.stats = {
    hp: cell(r, 2),
    initialShield: cell(r, 3),
    stamina: cell(r, 4),
    moveSpeedMult: cell(r, 5),
    dodgeCost: cell(r, 6),
    threatMult: cell(r, 7),
    uniqueResource: cell(r, 8),
    resourceMax: cell(r, 9),
    resourceRule: cell(r, 10),
    notes: cell(r, 11),
  };
});

// 4. 武器設計
(sheets['武器設計'] || []).slice(1).forEach((r) => {
  const charId = cell(r, 0);
  if (!charId) return;
  const c = ensureChar(charId, cell(r, 1));
  c.weapons.push({
    id: cell(r, 2) || `${charId}-W0${c.weapons.length + 1}`,
    name: cell(r, 3),
    status: cell(r, 4) || '討論中',
    combatStyle: cell(r, 5),
    lmbCombo: cell(r, 6),
    chargeAttack: cell(r, 7),
    rmbAction: cell(r, 8),
    rAction: cell(r, 9),
    guardAttack: cell(r, 10),
    enhancedMove: cell(r, 11),
    enhancedEffect: cell(r, 12),
    notes: cell(r, 13),
  });
});

// 5. 基礎技能設計
(sheets['基礎技能設計'] || []).slice(1).forEach((r) => {
  const charId = cell(r, 0);
  if (!charId) return;
  const c = ensureChar(charId, cell(r, 1));
  c.skills.push({
    id: cell(r, 2) || `${charId}-S0${c.skills.length + 1}`,
    name: cell(r, 3),
    type: cell(r, 4),
    keybind: cell(r, 5),
    coreEffect: cell(r, 6),
    cooldownSec: cell(r, 7),
    durationSec: cell(r, 8),
    radiusM: cell(r, 9),
    dashM: cell(r, 10),
    widthM: cell(r, 11),
    specialRules: cell(r, 12),
    status: cell(r, 13) || '靈感提案',
    sourceVersion: cell(r, 14),
  });
});

// 6. 局外天賦
(sheets['局外天賦'] || []).slice(1).forEach((r) => {
  const charId = cell(r, 0);
  if (!charId) return;
  const c = ensureChar(charId, cell(r, 1));
  c.talents.push({
    id: cell(r, 2) || `${charId}-T0${c.talents.length + 1}`,
    branch: cell(r, 3),
    name: cell(r, 4),
    effectAndCondition: cell(r, 5),
    prerequisiteId: cell(r, 6),
    maxLevel: cell(r, 7),
    status: cell(r, 8) || '靈感提案',
    source: cell(r, 9),
  });
});

// 7. 局內強化
(sheets['局內強化'] || []).slice(1).forEach((r) => {
  const charId = cell(r, 0);
  if (!charId) return;
  const c = ensureChar(charId, cell(r, 1));
  c.upgrades.push({
    id: cell(r, 2) || `${charId}-Ug0${c.upgrades.length + 1}`,
    linkedId: cell(r, 3),
    name: cell(r, 4),
    triggerCondition: cell(r, 5),
    effect: cell(r, 6),
    rarity: cell(r, 7),
    maxStack: cell(r, 8),
    mutuallyExclusive: cell(r, 9),
    status: cell(r, 10) || '尚未設計',
    notes: cell(r, 11),
  });
});

// 8. 靈感草稿
(sheets['靈感草稿'] || []).slice(1).forEach((r, idx) => {
  const charId = cell(r, 0);
  if (!charId) return;
  const c = ensureChar(charId, cell(r, 1));
  c.drafts.push({
    id: `${charId}-DR${String(idx + 1).padStart(2, '0')}`,
    source: cell(r, 2),
    category: cell(r, 3),
    content: cell(r, 4),
    status: cell(r, 5) || '討論中',
    pendingQuestions: cell(r, 6),
  });
});

// Attach Athena images
const athenaGallery = copyAthenaAssets();
const m001 = charMap.get('M001');
if (m001 && athenaGallery.length > 0) {
  m001.coverImage = athenaGallery[0].path;
  m001.gallery = athenaGallery;
}

// 9. 修改紀錄
const changelogs = (sheets['修改紀錄'] || []).slice(1).map((r, idx) => ({
  id: `log-${String(idx + 1).padStart(3, '0')}`,
  version: cell(r, 0),
  target: cell(r, 1),
  item: cell(r, 2),
  before: cell(r, 3),
  after: cell(r, 4),
  reason: cell(r, 5),
  status: cell(r, 6) || '初稿完成',
  date: cell(r, 7),
}));

// 10. 填寫說明
const guidelines = (sheets['填寫說明'] || []).slice(1).map((r, idx) => ({
  id: `guide-${String(idx + 1).padStart(2, '0')}`,
  operation: cell(r, 0),
  location: cell(r, 1),
  instruction: cell(r, 2),
}));

const characters = Array.from(charMap.values()).sort((a, b) => a.sortOrder - b.sortOrder);

const database = {
  meta: {
    projectName: 'NoneReturnAlone',
    subtitle: '角色設計手冊｜勢力、角色、武器與技能資料庫',
    version: 'V1.2',
    updatedAt: new Date().toISOString(),
    aiReadingPolicy:
      '請優先以現行結構化資料和狀態標記為「已定案」的項目為準。標記為「靈感提案」、「討論中」、「尚未設計」以及「靈感草稿」與空白欄位均不得視為已確認規格；遇到衝突時請先列出差異。倍率以 1 為基準；空白代表尚無資料，0 代表確定為零。',
  },
  factions,
  characters,
  changelogs,
  guidelines,
};

const dataDir = path.join(PUBLIC_DIR, 'data');
fs.mkdirSync(dataDir, { recursive: true });
fs.writeFileSync(path.join(dataDir, 'database.json'), JSON.stringify(database, null, 2), 'utf8');
console.log(
  `Migrated ${factions.length} factions, ${characters.length} characters, ${changelogs.length} changelogs, ${guidelines.length} guidelines, and ${athenaGallery.length} Athena images.`
);
