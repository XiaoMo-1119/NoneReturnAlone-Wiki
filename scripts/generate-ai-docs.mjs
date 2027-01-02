import fs from 'node:fs';
import path from 'node:path';
import { DOWNED_LAYERS, DOWNED_RULES, ELEMENT_RULES, CLASS_LEVEL_RULES, CLASS_LEVELS, CLASS_META as LEVEL_CLASSES, CLASS_WEAPON_ORDER, FORGE_TIERS, LOOT_RULES } from '../src/types/schema.ts';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
const DB_PATH = path.join(PUBLIC_DIR, 'data', 'database.json');

const VISUAL_SLOT_DEFS = [
  { key: 'portrait', label: '立繪', enLabel: 'Portrait' },
  { key: 'front', label: '前視圖', enLabel: 'Front View' },
  { key: 'left', label: '左視圖', enLabel: 'Left View' },
  { key: 'right', label: '右視圖', enLabel: 'Right View' },
  { key: 'back', label: '後視圖', enLabel: 'Back View' },
];

function val(v, fallback = '—') {
  const s = String(v ?? '').trim();
  return s || fallback;
}

function formatGenderBilingual(v) {
  const s = String(v || '').trim().toLowerCase();
  if (s === 'f' || s === 'female' || s === '女') return '女 (Female)';
  if (s === 'm' || s === 'male' || s === '男') return '男 (Male)';
  if (s === 'other' || s === '其他') return '其他 (Other)';
  return '';
}

const CLASS_META = {
  Guardian: '守護者 (Guardian)',
  Conqueror: '征服者 (Conqueror)',
  Duelist: '決鬥家 (Duelist)',
  Predator: '追獵者 (Predator)',
  Deadeye: '神射手 (Deadeye)',
  Arcanist: '秘法師 (Arcanist)',
  Redeemer: '救贖使 (Redeemer)',
  Tactician: '戰術家 (Tactician)',
};
function getClassLabel(c) {
  return CLASS_META[c.classType] || '';
}

const TALENT_KIND_LABELS = {
  minor: '小節點',
  aura: '團隊光環',
  skill: '職業技能',
  ultimate: '終極技能',
  abilityMod: '大招改造',
  skillMod: '招式專精',
  keystone: '核心基石',
  unlock: '永久解鎖',
  starSlot: '星槽後勤',
};

const TREE_LABELS = {
  classTree: { mode: '三線交叉職業天賦樹', budget: '天賦點上限' },
  starMap: { mode: '五象限勢力星盤', budget: '星槽上限' },
};

/** 節點連到技能時，名稱與效果以技能為準（與 src/types/schema.ts 相同） */
function resolveSkillNodes(tree, cls) {
  const lists = { skill: cls.skills, ultimate: cls.ultimates };
  return {
    ...tree,
    nodes: tree.nodes.map((n) => {
      const skill = n.skillId ? lists[n.kind]?.find((k) => k.id === n.skillId) : undefined;
      return skill ? { ...n, name: skill.name || n.name, effect: skill.description } : n;
    }),
  };
}

function renderTalentTreeLines(title, tree) {
  if (!tree || !Array.isArray(tree.nodes) || tree.nodes.length === 0) return [];
  const labels = TREE_LABELS[tree.layout];
  const lines = [
    `## ${title}`,
    `- **模式**：${labels.mode} ｜ **${labels.budget}**：${tree.budget} ｜ **節點數**：${tree.nodes.length}`,
    '',
    '| ID | 名稱 | 類型 | 分組 | 互斥 | 消耗 | 上限 | 前置 | 進度 | 效果 |',
    '|---|---|---|---|---|---:|---:|---|---|---|',
  ];
  for (const n of tree.nodes) {
    const kindLabel = TALENT_KIND_LABELS[n.kind] || n.kind;
    const prereqs = Array.isArray(n.prereqIds) && n.prereqIds.length ? n.prereqIds.join(', ') : '起點';
    const gate = n.needPoints ? `（先投入 ${n.needPoints} 點）` : '';
    lines.push(
      `| ${n.id} | ${val(n.name)} | ${kindLabel} | ${val(n.group)} | ${val(n.exclusiveGroup)} | ${n.kind === 'unlock' ? 0 : n.cost} | ${n.maxRank} | ${prereqs}${gate} | ${val(n.status)} | ${n.paused ? '（目前沒有作用）' : ''}${val(n.effect).replace(/\|/g, '｜').replace(/\n/g, ' ')} |`
    );
  }
  lines.push('');
  return lines;
}

const CLASS_RATINGS = [
  { key: 'damage', label: '傷害' },
  { key: 'survival', label: '生存' },
  { key: 'mobility', label: '機動' },
  { key: 'control', label: '控制' },
  { key: 'support', label: '輔助' },
];
const LANE_LABELS = { left: '左線', mid: '中線', right: '右線' };
function formatBoost(v) {
  return `${/^[-+−]/.test(v) ? '' : '+'}${v}%`;
}

/** 傷害與衝擊等級，沒填的不寫 */
const IMPACT_LABELS = ['無衝擊', '輕衝擊', '重衝擊', '超重衝擊'];
function hitNotes(damage, impact) {
  return [
    ...(damage ? [`傷害 ${damage}% 攻擊力`] : []),
    ...(impact === undefined ? [] : [`衝擊等級 ${impact} ${IMPACT_LABELS[impact]}`]),
  ];
}
function inputNote(damage, impact, cooldown, stamina) {
  const notes = [...(cooldown ? [`冷卻 ${cooldown} 秒`] : []), ...hitNotes(damage, impact), ...(stamina ? [`耐力消耗 ${stamina}`] : [])];
  return notes.length ? `（${notes.join('，')}）` : '';
}

/** 傷害吃哪一種攻擊、四個成長屬性：與 src/types/schema.ts 一致 */
const DAMAGE_TYPE_META = { physical: { attack: '物理攻擊' }, magic: { attack: '魔法攻擊' }, higher: { attack: '較高的攻擊' } };
const GROWTH_ATTRS = [
  { key: 'vitality', label: '體魄', stat: '生命' },
  { key: 'endurance', label: '持久', stat: '耐力' },
  { key: 'martial', label: '武藝', stat: '物理攻擊' },
  { key: 'spirit', label: '靈性', stat: '魔法攻擊' },
];
const GROWTH_LEVELS = [
  { key: 'lv1', level: 1 },
  { key: 'lv2', level: 2 },
  { key: 'lv6', level: 7 },
  { key: 'lv10', level: 12 },
];
const RUN_LEVEL_XP = [20, 43, 67, 92, 118, 145, 174, 203, 234, 266, 300];
const RUN_MAPS = [
  { name: '第一張地圖', from: 1, to: 7, health: 1, damage: 1 },
  { name: '第二張地圖', from: 7, to: 10, health: 1.6, damage: 1.5 },
  { name: '第三張地圖', from: 10, to: 12, health: 2, damage: 1.9 },
];
/** 倒地、叫醒與營火復活 */
function downedLines() {
  return [
    `- **倒地次數**：${DOWNED_LAYERS.map((l) => `${l.name}一人叫醒要 ${l.seconds} 秒`).join('、')}（待測試）`,
    ...DOWNED_RULES.map((r) => `- **${r.title}**：${r.text}`),
  ];
}

/** 遠征等級的經驗需求與三張地圖的敵人強度（與 src/lib/aiExport.ts 相同） */
function classLevelLines(weapons) {
  const nameOf = (id) => weapons.find((w) => w.id === id)?.name ?? '';
  return [
    `- **每級獎勵**：${CLASS_LEVELS.map((l) => `Lv ${l.level} ${[l.weapon && `第 ${l.weapon} 把武器`, l.point && '天賦點 +1', l.armory && '滿級軍械庫'].filter(Boolean).join('、')}`).join('；')}`,
    `- **武器解鎖順序（Lv 1、Lv 4、Lv 8、滿級軍械庫）**：${CLASS_WEAPON_ORDER.map((r) => `${LEVEL_CLASSES[r.classId].zh}：${r.weapons.map(nameOf).join('、')}`).join('；')}`,
    ...CLASS_LEVEL_RULES.map((r) => `- **${r.title}**：${r.text}`),
  ];
}
function runLevelLines() {
  return [
    `- **遠征等級**：上限 ${RUN_LEVEL_XP.length + 1} 級，全隊共享經驗，每場重新開始。升級所需經驗：${RUN_LEVEL_XP.map((xp, i) => `${i + 2} 級 ${xp}`).join('、')}`,
    `- **敵人強度**：同一張地圖內不變，只在換地圖時提升。${RUN_MAPS.map((m) => `${m.name}生命 ×${m.health}、傷害 ×${m.damage}（玩家約 ${m.from}→${m.to} 級）`).join('；')}`,
  ];
}
function growthLines(cls) {
  return GROWTH_ATTRS.flatMap((a) => {
    const row = cls.growth?.[a.key];
    return row ? [`- **${a.label}（${a.stat}）**：評級 ${row.grade ?? '—'}，${GROWTH_LEVELS.map((l) => `${l.level} 級 ${val(row[l.key])}`).join('、')}`] : [];
  });
}

/** 職業被動與格擋反擊 */
function counterLines(cls) {
  const p = cls.passive;
  const c = cls.counter;
  return [
    ...(p?.name ? [`- **${val(p.name)}**（被動）：${val(p.description).replace(/\n+/g, ' ')}`] : []),
    ...(c?.name ? [`- **${val(c.name)}**（${['格擋反擊', ...hitNotes(c.damage, c.impact)].join('，')}）：${val(c.description).replace(/\n+/g, ' ')}`] : []),
  ];
}

/** 職業的能力評級、職業技能與終極技能一覽 */
function classSkillLines(cls) {
  const line = (title, k) => {
    const facts = [
      title,
      k.lane && LANE_LABELS[k.lane],
      k.cost && `消耗 ${k.cost}`,
      k.charge && `所需充能 ${k.charge} 點`,
      title === '職業技能' && k.cooldown && `冷卻 ${k.cooldown} 秒`,
      k.damageType && `吃${DAMAGE_TYPE_META[k.damageType].attack}`,
      ...hitNotes(k.damage, k.impact),
      k.tags?.length && `標籤 ${k.tags.join('、')}`,
    ].filter(Boolean);
    const f = k.followUp;
    return [
      `- **${val(k.name)}**（${facts.join('，')}）：${val(k.description).replace(/\n/g, ' ')}`,
      ...(f ? [`  - **派生・${val(f.name)}**（${[f.cost && `消耗 ${f.cost}`, ...hitNotes(f.damage, f.impact)].filter(Boolean).join('，')}）：${val(f.description).replace(/\n/g, ' ')}`] : []),
    ];
  };
  const ratings = CLASS_RATINGS.map((r) => `${r.label} ${cls.ratings?.[r.key] ?? '—'}`).join('、');
  return [`- **能力評級（S 最高、F 最低）**：${ratings}`, ...growthLines(cls), ...counterLines(cls), ...(cls.skills || []).filter((k) => !k.archived).flatMap((k) => line('職業技能', k)), ...(cls.ultimates || []).filter((k) => !k.archived).flatMap((k) => line('終極技能', k))];
}

/** 武器技能：有名稱就放在描述前面 */
const skillText = (name, text) => (name ? `【${name}】${text}` : text);

/** 武器一覽（weapons.md，也收進 llms-full.txt） */
function renderWeaponsMarkdown(weapons, factions) {
  if (weapons.length === 0) return '';
  const lines = ['# 武器（Weapons）', ''];
  for (const w of weapons) {
    lines.push(`## ${w.id}｜${val(w.name)} [${val(w.status)}]`, '');
    lines.push(`- **可用職業**：${(w.classes || []).map((c) => CLASS_META[c] || c).join('、') || '—'}`);
    lines.push(`- **風格簡介**：${val(w.summary)}`);
    lines.push(`- **基礎攻擊力**：${val(w.attackPower)}（${w.damageType ? DAMAGE_TYPE_META[w.damageType].attack : '—'}）${w.reach ? ` ｜ **普攻距離**：${w.reach} 公尺` : ''} ｜ **普攻後搖（秒，格擋／翻滾）**：${val(w.recovery)} ｜ **翻滾耐力消耗**：${val(w.rollCost)}`);
    lines.push(`- **防禦性能**：${w.guard ? `${w.guard.rating} ｜ **格擋擋掉的傷害**：${w.guard.block}%` : '不能格擋'} ｜ **每下失衡**：${Object.entries({ 普攻: w.stance?.primaryTap, 蓄滿: w.stance?.primaryHold, 空中攻擊: w.stance?.jumpAttack }).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join('、') || '—'}`);
    if (w.trait) lines.push(`- **武器特性**：${w.trait}`);
    lines.push(`- **主攻擊・連段（LMB）**：${val(w.primaryTap)}${inputNote(w.damage?.primaryTap, w.impact?.primaryTap, '', w.staminaCost?.primaryTap)}`);
    if (w.hasCharge) lines.push(`- **主攻擊・蓄力（LMB 長按）**：${val(w.primaryHold)}${inputNote(w.damage?.primaryHold, w.impact?.primaryHold, '', w.staminaCost?.primaryHold)}`);
    lines.push(`- **${w.hasCharge ? '空中射擊' : '跳劈'}（空中 LMB）**：${val(w.jumpAttack)}${inputNote(w.damage?.jumpAttack, w.impact?.jumpAttack, '', w.staminaCost?.jumpAttack)}`);
    lines.push(`- **特殊動作（RMB）**：${val(w.secondaryAction)}${inputNote(w.damage?.secondaryAction, w.impact?.secondaryAction, '', w.staminaCost?.secondaryAction)}`);
    lines.push(`- **武器技能（Mouse 4 / C）**：${skillText(w.weaponSkillName, val(w.weaponSkill))}${inputNote(w.damage?.weaponSkill, w.impact?.weaponSkill, w.weaponSkillCooldown)}`);
    for (const v of w.variants || []) {
      const input = (label, key) =>
        (v[key] || (key === 'weaponSkill' && (v.weaponSkillName || v.weaponSkillCooldown)) || v.damage?.[key] || v.impact?.[key] !== undefined) &&
        `${label}：${skillText(key === 'weaponSkill' ? v.weaponSkillName : '', v[key] || '同基本版')}${inputNote(v.damage?.[key], v.impact?.[key], key === 'weaponSkill' ? v.weaponSkillCooldown : '')}`;
      const changes = [
        v.summary,
        v.trait && `特性：${v.trait}`,
        v.guardRating && `防禦性能：${v.guardRating}`,
        input('RMB', 'secondaryAction'),
        input('Mouse 4 / C', 'weaponSkill'),
      ].filter(Boolean);
      const faction = factions.find((f) => f.id === v.id)?.name || v.id;
      lines.push(`- **變體・${faction}｜${val(v.name)}** [${val(v.status)}]（沒列出的操作同基本版）：${changes.join(' ｜ ').replace(/\n+/g, ' ') || '—'}`);
    }
    if (w.notes) lines.push(`- **備註**：${w.notes}`);
    lines.push('');
  }
  return lines.join('\n');
}

const ENEMY_TIER_LABELS = { minion: '雜兵', special: '特殊', elite: '精英', invader: '敵將', boss: '首領' };
const ENEMY_ROLE_LABELS = { swarm: '圍攻', shield: '盾衛', ambush: '突襲', sniper: '遠射', caster: '術士', support: '支援', bruiser: '重擊', commander: '統帥' };
const ENEMY_FAMILY_LABELS = { horde: '灼角軍團', beast: '攻城巨獸', relic: '亡城遺骸' };
const ENEMY_ELEMENT_LABELS = { fire: '火', ice: '冰', lightning: '雷', poison: '毒', holy: '聖' };

/** 敵人一覽（enemies.md，也收進 llms-full.txt） */
function renderEnemiesMarkdown(enemies) {
  if (enemies.length === 0) return '';
  const lines = ['# 敵人（Enemies）', '', '數值以單人為基準；仇恨倍率沒列出的職業為 1。', '', '剩下的衝擊 = 招式衝擊力 ×（1 − 武器防禦性能%），沒格擋時防禦性能為 0。未滿 20 站穩；20 起後退（沒格擋是小踉蹌）；45 起防守打開（沒格擋是大踉蹌）；80 起打飛。格擋扣的耐力等於剩下的衝擊。', ''];
  for (const e of enemies) {
    const threat = Object.keys(CLASS_META).filter((c) => (e.threat?.[c] ?? 1) !== 1).map((c) => `${CLASS_META[c]} ${e.threat[c]}`).join('、');
    lines.push(`## ${e.id}｜${val(e.name)} [${val(e.status)}]`, '');
    lines.push(`- **層級**：${ENEMY_TIER_LABELS[e.tier] || e.tier} ｜ **攻擊距離**：${e.range === 'ranged' ? '遠程' : '近戰'}`);
    lines.push(`- **職責**：${e.role ? `${ENEMY_ROLE_LABELS[e.role]}。` : ''}${val(e.summary)}`);
    if (e.family) lines.push(`- **族群**：${ENEMY_FAMILY_LABELS[e.family]}`);
    if (e.weakTo || e.resistTo) lines.push(`- **屬性**：${[e.weakTo && `怕${ENEMY_ELEMENT_LABELS[e.weakTo]} ×1.35`, e.resistTo && `抗${ENEMY_ELEMENT_LABELS[e.resistTo]} ×0.65`].filter(Boolean).join('、')}`);
    lines.push(`- **生命**：${val(e.hp)} ｜ **傷害**：${val(e.damage)} ｜ **移動速度(m/s)**：${val(e.moveSpeed)} ｜ **弱點倍率**：${val(e.weakPointMultiplier)}`);
    lines.push(`- **弱點**：${val(e.weakPoint)}`);
    lines.push(`- **抗衝擊等級**：${val(e.staggerResist?.toString())} ｜ **踉蹌保護冷卻(秒)**：${val(e.staggerImmune)}`);
    if (e.stanceMax) lines.push(`- **失衡上限（單人）**：${e.stanceMax}`);
    if (e.moves?.length) lines.push(`- **招式衝擊力**：${e.moves.map((m) => `${val(m.name)} ${val(m.impact)}${m.unblockable ? '（擋不住）' : ''}`).join('、')}`);
    lines.push(`- **仇恨倍率**：${threat || '全職業 1'}`);
    for (const m of e.mechanics || []) {
      lines.push(`- **機制・${val(m.name)}**（可應對：${m.counters.join('、') || '無'}）：${val(m.description)}`);
    }
    if (e.notes) lines.push(`- **備註**：${e.notes}`);
    lines.push('');
  }
  return lines.join('\n');
}

function getEffectiveVisualSlots(c) {
  const s = c.visualSlots;
  return {
    portrait: s?.portrait !== undefined ? s.portrait : c.coverImage || '',
    front: s?.front || '',
    left: s?.left || '',
    right: s?.right || '',
    back: s?.back || '',
  };
}

function bondLines(bond) {
  return [2, 4].flatMap((n) => (bond[`b${n}`] ? [`- **${n} 位**：${bond[`b${n}`]}`] : []));
}

function factionBodyLines(f, members, h, root = '..') {
  const lines = [];
  lines.push(`- **象徵**：${val(f.symbol)}`);
  lines.push(`- **主要種族**：${val(f.mainRace)}`);
  lines.push(`- **所在區域**：${val(f.region)}`);
  lines.push(`- **勢力風格**：${val(f.style)}`);
  lines.push(`- **代表元素**：${val(f.elements)}`);
  lines.push(`- **代表色**：${val(f.colors)}`);
  lines.push(`- **命名制度**：${val(f.namingRule)}`);
  if (f.motto) lines.push(`- **勢力標語**：${f.motto}`);
  if (f.notes) lines.push(`- **備註**：${f.notes}`);
  if (f.flagImage) lines.push(`- **旗幟圖檔**：\`${f.flagImage}\``);
  if (f.lore) lines.push('', `${h} 勢力介紹`, '', f.lore.trim());
  if (f.story) lines.push('', `${h} 勢力故事`, '', f.story.trim());
  const details = (f.details || []).filter((row) => row.label || row.value);
  if (details.length) {
    lines.push('', `${h} 設定資料`, '');
    for (const row of details) lines.push(`- **${row.label || '設定'}**：${val(row.value)}`);
  }
  if (f.bond) lines.push('', `${h} 勢力羈絆`, '', ...bondLines(f.bond));
  const gallery = (f.gallery || []).filter((img) => img.path);
  if (gallery.length) {
    lines.push('', `${h} 圖庫與截圖`, '');
    for (const img of gallery) lines.push(`- \`${img.path}\`${img.caption ? `：${img.caption}` : ''}`);
  }
  if (members.length) {
    lines.push('', `${h} 所屬英雄`, '');
    for (const c of members) {
      lines.push(`- [${c.id} ${c.name || '未命名'}${c.englishName ? ` (${c.englishName})` : ''}](${root}/heroes/${c.id}.md)${c.classTitle ? `：${c.classTitle}` : ''}`);
    }
  }
  lines.push('');
  return lines;
}

function factionMembers(f, characters) {
  return characters.filter((c) => c.factionId === f.id).sort((a, b) => a.sortOrder - b.sortOrder);
}

/** One markdown page per faction (factions/<id>.md). */
export function renderSingleFactionMarkdown(f, characters = []) {
  const lines = [`# ${f.id}｜${f.name}${f.englishName ? ` (${f.englishName})` : ''}`, ''];
  lines.push(...factionBodyLines(f, factionMembers(f, characters), '##'));
  return lines.join('\n');
}

/** All factions in one block (used inside llms-full.txt). */
export function renderFactionMarkdown(factions, characters = []) {
  const lines = ['# 勢力背景（Factions）', ''];
  for (const f of [...factions].sort((a, b) => a.sortOrder - b.sortOrder)) {
    lines.push(`## ${f.id}｜${f.name}${f.englishName ? ` (${f.englishName})` : ''}`);
    lines.push(...factionBodyLines(f, factionMembers(f, characters), '###', '.'));
  }
  return lines.join('\n');
}

export function renderCharacterMarkdown(c, faction) {
  const displayName = c.name || '（未命名）';
  const genderText = formatGenderBilingual(c.gender);
  const slots = getEffectiveVisualSlots(c);
  const slotPaths = new Set(Object.values(slots).filter(Boolean));
  const extraGallery = (c.gallery || []).filter((img) => !slotPaths.has(img.path));

  const lines = [
    `# ${c.id}｜${displayName}${c.englishName ? ` (${c.englishName})` : ''}`,
    '',
    `- **勢力**：${faction ? `${faction.name} (${faction.id})` : c.factionId}`,
    `- **稱號**：${val(c.classTitle)}`,
    `- **職業**：${getClassLabel(c) || '—'}`,
    `- **性別**：${val(genderText)}`,
    `- **命定武器**：${val(c.defaultWeapon)}`,
    `- **命定武器效果**：${val(c.fatedWeapon?.effect)}`,
    `- **命定武器標籤**：${val(c.fatedWeapon?.tags?.join('、'))}`,
    `- **設計進度**：${val(c.status)}`,
    `- **玩法簡介**：${val(c.gameplaySummary)}`,
    '',
  ];

  if (c.coverImage || slotPaths.size > 0 || extraGallery.length > 0) {
    lines.push('## 視覺與圖庫');
    if (c.coverImage) lines.push(`- **封面立繪**：\`${c.coverImage}\``);
    for (const def of VISUAL_SLOT_DEFS) {
      const p = slots[def.key];
      if (p) lines.push(`- [${def.label} / ${def.enLabel}] \`${p}\``);
    }
    for (const img of extraGallery) {
      lines.push(`- [${img.category}] ${img.label}：\`${img.path}\`${img.note ? `（${img.note}）` : ''}`);
    }
    lines.push('');
  }

  lines.push('## 星級效果（局內英雄卡）');
  lines.push(
    `- **屬性提升（1／2／3 星）**：${(c.statBoosts || []).map((b) => `${b.stat} ${[b.s1, b.s2, b.s3].map((v) => (v ? formatBoost(v) : '—')).join('／')}`).join('、') || '—'}`
  );
  for (const [key, label] of [['s1', '1 星'], ['s2', '2 星'], ['s3', '3 星']]) {
    lines.push(`- **${label}**：${val(c.starEffects?.[key])}`);
  }
  lines.push('');

  const p = c.profile || {};
  lines.push('## 人物設定');
  lines.push(`- **種族**：${val(p.race)} ｜ **年齡**：${val(p.age)} ｜ **身高(cm)**：${val(p.height)}`);
  lines.push(`- **髮型與瞳色**：${val(p.hairAndEyes)}`);
  lines.push(`- **服裝與配色**：${val(p.outfitAndColors)}`);
  lines.push(`- **性格**：${val(p.personality)}`);
  lines.push(`- **背景與人際關係**：${val(p.backgroundAndRelations)}`);
  lines.push(`- **代表台詞**：${val(p.quote)}`);
  if (p.sourceAndTodo) lines.push(`- **來源與待確認事項**：${p.sourceAndTodo}`);
  lines.push('');

  if (c.story) {
    lines.push('## 英雄故事', '', c.story.trim(), '');
  }

  const s = c.stats || {};
  lines.push('## 基礎數值');
  lines.push('| 基礎生命值 | 耐力上限 | 閃避消耗 | 專屬資源 | 資源上限 |');
  lines.push('|---:|---:|---:|---|---:|');
  lines.push(
    `| ${val(s.hp)} | ${val(s.stamina)} | ${val(s.dodgeCost)} | ${val(s.uniqueResource)} | ${val(s.resourceMax)} |`
  );
  if (s.resourceRule) lines.push(`- **資源取得與消耗**：${s.resourceRule}`);
  if (s.notes) lines.push(`- **數值備註**：${s.notes}`);
  lines.push('');

  lines.push('## 武器設計');
  if (!c.weapons || c.weapons.length === 0) {
    lines.push('尚無武器資料。');
  } else {
    for (const w of c.weapons) {
      lines.push(`### ${w.id}｜${val(w.name)} [${val(w.status)}]`);
      { const imgs = (Array.isArray(w.images) && w.images.length ? w.images : w.image ? [w.image] : []).filter(Boolean); if (imgs.length) lines.push(`- **武器圖片**：${imgs.map((i) => `\`${i}\``).join('、')}`); }
      if (w.combatStyle) lines.push(`- **戰鬥風格**：${w.combatStyle}`);
      if (w.lmbCombo) lines.push(`- **左鍵連段**：${w.lmbCombo}`);
      if (w.chargeAttack) lines.push(`- **蓄力攻擊**：${w.chargeAttack}`);
      if (w.rmbAction) lines.push(`- **右鍵操作**：${w.rmbAction}`);
      if (w.rAction) lines.push(`- **R 武器操作**：${w.rAction}`);
      if (w.guardAttack) lines.push(`- **防禦時攻擊**：${w.guardAttack}`);
      if (w.enhancedMove || w.enhancedEffect) {
        lines.push(`- **強化招式**：${val(w.enhancedMove)} — ${val(w.enhancedEffect)}`);
      }
      if (w.notes) lines.push(`- **備註**：${w.notes}`);
      lines.push('');
    }
  }

  lines.push('## 基礎技能設計');
  if (!c.skills || c.skills.length === 0) {
    lines.push('尚無技能資料。');
  } else {
    for (const sk of c.skills) {
      lines.push(
        `### ${sk.id}｜${val(sk.name)}（${val(sk.type)}${sk.keybind ? ` · ${sk.keybind}` : ''}）[${val(sk.status)}]`
      );
      lines.push(`- **核心效果**：${val(sk.coreEffect)}`);
      const metrics = [
        sk.cooldownSec && `冷卻 ${sk.cooldownSec}s`,
        sk.durationSec && `持續 ${sk.durationSec}s`,
        sk.radiusM && `半徑 ${sk.radiusM}m`,
        sk.dashM && `位移 ${sk.dashM}m`,
        sk.widthM && `寬度 ${sk.widthM}m`,
      ].filter(Boolean);
      if (metrics.length) lines.push(`- **參數**：${metrics.join(' ｜ ')}`);
      if (sk.specialRules) lines.push(`- **特殊判定與限制**：${sk.specialRules}`);
      if (sk.sourceVersion) lines.push(`- **來源版本**：${sk.sourceVersion}`);
      lines.push('');
    }
  }

  if (c.drafts && c.drafts.length > 0) {
    lines.push('## 靈感草稿（非定案）');
    for (const d of c.drafts) {
      lines.push(
        `- [${val(d.category)} / ${val(d.source)} / ${val(d.status)}] ${d.content}${d.pendingQuestions ? `（待確認：${d.pendingQuestions}）` : ''}`
      );
    }
    lines.push('');
  }

  return lines.join('\n');
}

export function generateAllAiFiles(db) {
  const factionMap = new Map(db.factions.map((f) => [f.id, f]));
  const sortedChars = [...db.heroes].sort((a, b) => a.sortOrder - b.sortOrder);

  const files = new Map();

  // 1. Per-character markdown
  for (const c of sortedChars) {
    files.set(`heroes/${c.id}.md`, renderCharacterMarkdown(c, factionMap.get(c.factionId)));
  }

  // 2. Factions markdown
  const sortedFactions = [...db.factions].sort((a, b) => a.sortOrder - b.sortOrder);
  for (const f of sortedFactions) {
    files.set(`factions/${f.id}.md`, renderSingleFactionMarkdown(f, db.heroes));
  }
  const factionsMd = renderFactionMarkdown(db.factions, db.heroes);

  const weaponsMd = renderWeaponsMarkdown(db.weapons || [], db.factions);
  const enemiesMd = renderEnemiesMarkdown(db.enemies || []);
  if (weaponsMd) files.set('weapons.md', weaponsMd);
  if (enemiesMd) files.set('enemies.md', enemiesMd);

  // 3. llms.txt (index)
  const llmsLines = [
    `# ${db.meta.projectName} — ${db.meta.subtitle}`,
    '',
    `> ${db.meta.aiReadingPolicy}`,
    '',
    '## Core Data Endpoints',
    '- [完整設計手冊 Markdown（一頁讀完）](./llms-full.txt)',
    '- [完整結構化 JSON 資料庫](./data/database.json)',
    ...(weaponsMd ? ['- [武器](./weapons.md)'] : []),
    ...(enemiesMd ? ['- [敵人](./enemies.md)'] : []),
    '',
    '## Factions',
    ...sortedFactions.map(
      (f) => `- [${f.id} ${f.name}${f.englishName ? ` (${f.englishName})` : ''}](./factions/${f.id}.md)${f.motto ? `: ${f.motto}` : ''}`
    ),
    '',
    '## Characters',
  ];
  for (const c of sortedChars) {
    const f = factionMap.get(c.factionId);
      const label = `${c.id} ${c.name || '未命名'}${c.englishName ? ` (${c.englishName})` : ''}`;
    const meta = [f?.name, c.classTitle, getClassLabel(c), c.status].filter(Boolean).join(' · ');
    llmsLines.push(`- [${label}](./heroes/${c.id}.md): ${meta}${c.gameplaySummary ? ` — ${c.gameplaySummary}` : ''}`);
  }
  llmsLines.push('');
  files.set('llms.txt', llmsLines.join('\n'));

  // 4. llms-full.txt (complete single-file markdown)
  const fullLines = [
    `# ${db.meta.projectName}｜完整遊戲英雄與系統設計手冊`,
    '',
    `- **版本**：${db.meta.version}`,
    `- **最後更新**：${db.meta.updatedAt}`,
    `- **AI 閱讀規則**：${db.meta.aiReadingPolicy}`,
    '',
    '---',
    '',
    factionsMd,
    '---',
    '',
    '# 英雄總覽表',
    '',
    '| ID | 英雄名 | 英文名 | 勢力 | 稱號 | 職業 | 性別 | 進度 | 命定武器 | 玩法簡介 |',
    '|---|---|---|---|---|---|---|---|---|---|',
  ];
  for (const c of sortedChars) {
    const f = factionMap.get(c.factionId);
      fullLines.push(
      `| ${c.id} | ${val(c.name)} | ${val(c.englishName)} | ${val(f?.name, c.factionId)} | ${val(c.classTitle)} | ${val(getClassLabel(c))} | ${val(formatGenderBilingual(c.gender))} | ${val(c.status)} | ${val(c.defaultWeapon)} | ${val(c.gameplaySummary).replace(/\|/g, '｜')} |`
    );
  }
  fullLines.push('', '---', '');
  const classBonds = (db.classes || []).filter((c) => c.bond);
  if (classBonds.length > 0) {
    fullLines.push('# 職業羈絆', '');
    for (const c of classBonds) fullLines.push(`## ${CLASS_META[c.id] || c.id}`, '', ...bondLines(c.bond), '');
    fullLines.push('---', '');
  }
  const skillClasses = (db.classes || []).filter((c) => c.ratings || c.skills?.length || c.ultimates?.length);
  if (skillClasses.length > 0) {
    fullLines.push('# 遊戲玩法（全職業共用）', '', '## 倒地與復活', '', ...downedLines(), '', '## 寶箱、商人與武器鍛造（待測試）', '', ...FORGE_TIERS.map((t) => `- **${t.name}**${t.cost ? `（鍛造石 ${t.cost} 顆）` : ''}：${t.text}`), ...LOOT_RULES.map((r) => `- **${r.title}**：${r.text}`), '', '## 屬性效果（待測試）', '', ...ELEMENT_RULES.map((e) => `- **${e.name}（${e.short}）**：${e.text}`), '', '## 職業等級與星火（待測試）', '', ...classLevelLines(db.weapons || []), '', '## 遠征等級', '', ...runLevelLines(), '', '---', '');
    fullLines.push('# 職業：能力評級、職業技能與終極技能', '');
    for (const c of skillClasses) fullLines.push(`## ${CLASS_META[c.id] || c.id}`, '', ...classSkillLines(c), '');
    fullLines.push('---', '');
  }
  const talentSections = [];
  if (db.factionStarMap && Array.isArray(db.factionStarMap.nodes) && db.factionStarMap.nodes.length > 0) {
    talentSections.push(...renderTalentTreeLines('五象限勢力星盤（全職業通用）', db.factionStarMap));
  }
  for (const cls of db.classes || []) {
    if (cls.talentTree && Array.isArray(cls.talentTree.nodes) && cls.talentTree.nodes.length > 0) {
      talentSections.push(
        ...renderTalentTreeLines(`${CLASS_META[cls.id] || cls.id}・職業天賦樹`, resolveSkillNodes(cls.talentTree, cls))
      );
    }
  }
  if (talentSections.length > 0) {
    fullLines.push('# 局外養成：職業天賦樹與勢力星盤', '', ...talentSections, '---', '');
  }

  for (const md of [weaponsMd, enemiesMd]) if (md) fullLines.push(md, '---', '');

  for (const c of sortedChars) {
    fullLines.push(renderCharacterMarkdown(c, factionMap.get(c.factionId)));
    fullLines.push('---', '');
  }

  fullLines.push('# 設計規範與填寫說明', '');
  for (const g of db.guidelines) {
    fullLines.push(`- **${g.operation}**（${g.location}）：${g.instruction}`);
  }
  fullLines.push('');

  files.set('llms-full.txt', fullLines.join('\n'));
  return files;
}

// Run when invoked directly via node
const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/i, '$1'));
if (isMain) {
  const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  const files = generateAllAiFiles(db);
  // Remove per-character / per-faction files that no longer exist in the database.
  for (const dir of ['heroes', 'characters', 'factions']) {
    const absDir = path.join(PUBLIC_DIR, dir);
    if (!fs.existsSync(absDir)) continue;
    for (const name of fs.readdirSync(absDir)) {
      if (name.endsWith('.md') && !files.has(`${dir}/${name}`)) fs.unlinkSync(path.join(absDir, name));
    }
  }
  for (const name of ['weapons.md', 'enemies.md']) {
    if (!files.has(name)) fs.rmSync(path.join(PUBLIC_DIR, name), { force: true });
  }
  for (const [relPath, content] of files.entries()) {
    const outPath = path.join(PUBLIC_DIR, relPath);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, content, 'utf8');
  }
  console.log(`Generated ${files.size} AI documentation files (llms.txt, llms-full.txt, public/heroes/*.md, public/factions/*.md).`);
}
