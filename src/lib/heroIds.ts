import { CLASS_OPTIONS, type CharacterRecord, type ClassType } from '../types/schema';

// The old serials followed creation order, which differed between factions.
const LEGACY_HERO_IDS: Readonly<Record<string, string>> = {
  M001: 'M01', M002: 'M07', M003: 'M05', M004: 'M06', M005: 'M02', M006: 'M03',
  E001: 'E02', E002: 'E07', E003: 'E08', E004: 'E05', E005: 'E04',
  D001: 'D02', D002: 'D07', D003: 'D08', D004: 'D03', D005: 'D05',
  G001: 'G02', G002: 'G07', G003: 'G03', G004: 'G04', G005: 'G05',
};

const LEGACY_FACTIONS: Readonly<Record<string, string>> = {
  M: 'MO', E: 'OE', D: 'DI', G: 'AG', V: 'TA',
};

export function resolveFactionId(id: string): string {
  return Object.hasOwn(LEGACY_FACTIONS, id) ? LEGACY_FACTIONS[id] : id;
}

// Accept both the original serials and the single-letter class IDs in saved links.
export function resolveHeroId(id: string): string {
  const slot = Object.hasOwn(LEGACY_HERO_IDS, id) ? LEGACY_HERO_IDS[id] : id;
  return slot.replace(/^[MEDGV](?=0[1-8]$)/, resolveFactionId);
}

export function heroId(faction: string, cls?: ClassType): string {
  const slot = cls ? CLASS_OPTIONS.indexOf(cls) + 1 : 0;
  return faction && slot ? faction + String(slot).padStart(2, '0') : '';
}

export function firstVacancy(faction: string, heroes: CharacterRecord[]): ClassType {
  return CLASS_OPTIONS.find(cls => !heroes.some(h => h.id === heroId(faction, cls))) ?? '';
}

// Uploaded image paths are stable. Only the hero and its owned records change IDs.
export function moveHero(hero: CharacterRecord, id: string): CharacterRecord {
  if (id === hero.id) return hero;
  const rekey = <T extends { id: string }>(entry: T): T =>
    entry.id.startsWith(hero.id + '-') ? { ...entry, id: id + entry.id.slice(hero.id.length) } : entry;
  return {
    ...hero, id,
    weapons: hero.weapons.map(rekey),
    skills: hero.skills.map(rekey),
    talents: hero.talents.map(rekey),
    upgrades: hero.upgrades.map(rekey),
    drafts: hero.drafts.map(rekey),
  };
}
