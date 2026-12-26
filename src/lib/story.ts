export type StoryRealmId = "cirak-koyu" | "sozcu-kutuphanesi" | "bilge-kulesi" | "kraliyet-avlusu" | "buyuk-taht";

export type StoryStageConfig = {
  stage: number;
  realmIndex: number;
  realmId: StoryRealmId;
  realmName: string;
  lengths: number[];
  isBoss: boolean;
  isRealmEnd: boolean;
  baseXp: number;
  baseGold: number;
  star3Xp: number;
  star3Gold: number;
};

export type StoryStageProgress = {
  stars: number;
  bestGuesses: number;
};

export const STORY_TOTAL_STAGES = 50;
export const REALM_SIZE = 10;
export const REALM_GATE_STARS = 22;

export const REALMS: Array<{ index: number; id: StoryRealmId; name: string; lengths: number[] }> = [
  { index: 1, id: "cirak-koyu", name: "Çırak Köyü", lengths: [5] },
  { index: 2, id: "sozcu-kutuphanesi", name: "Sözcü Kütüphanesi", lengths: [5, 6] },
  { index: 3, id: "bilge-kulesi", name: "Bilge Kulesi", lengths: [6] },
  { index: 4, id: "kraliyet-avlusu", name: "Kraliyet Avlusu", lengths: [6, 7] },
  { index: 5, id: "buyuk-taht", name: "Büyük Taht", lengths: [7] },
];

export function clampStage(stage: number): number {
  return Math.max(1, Math.min(STORY_TOTAL_STAGES, Math.floor(stage)));
}

export function getRealmIndexForStage(stage: number): number {
  return Math.floor((clampStage(stage) - 1) / REALM_SIZE) + 1;
}

export function getRealmForStage(stage: number) {
  return REALMS[getRealmIndexForStage(stage) - 1] ?? REALMS[0];
}

export function getStageConfig(stage: number): StoryStageConfig {
  const s = clampStage(stage);
  const realm = getRealmForStage(s);
  const stageInRealm = ((s - 1) % REALM_SIZE) + 1;
  const isBoss = stageInRealm === 5;
  const isRealmEnd = stageInRealm === 10;
  return {
    stage: s,
    realmIndex: realm.index,
    realmId: realm.id,
    realmName: realm.name,
    lengths: realm.lengths,
    isBoss,
    isRealmEnd,
    baseXp: isRealmEnd ? 200 : isBoss ? 100 : 40,
    baseGold: isRealmEnd ? 100 : isBoss ? 50 : 15,
    star3Xp: !isBoss && !isRealmEnd ? 20 : 0,
    star3Gold: !isBoss && !isRealmEnd ? 10 : 0,
  };
}

export function starsForGuesses(guesses: number, won: boolean): number {
  if (!won) return 0;
  if (guesses <= 4) return 3;
  if (guesses === 5) return 2;
  return 1;
}

export function isGateAfterStage(stage: number): boolean {
  return stage % REALM_SIZE === 0 && stage < STORY_TOTAL_STAGES;
}

export function realmStageRange(realmIndex: number): { start: number; end: number } {
  const idx = Math.max(1, Math.min(REALMS.length, realmIndex));
  const start = (idx - 1) * REALM_SIZE + 1;
  return { start, end: start + REALM_SIZE - 1 };
}

export function countRealmStars(storyStars: Record<string, StoryStageProgress> | null | undefined, realmIndex: number): number {
  const { start, end } = realmStageRange(realmIndex);
  let total = 0;
  for (let s = start; s <= end; s++) {
    const entry = storyStars?.[String(s)];
    total += Math.max(0, Math.min(3, entry?.stars ?? 0));
  }
  return total;
}

export function totalStars(storyStars: Record<string, StoryStageProgress> | null | undefined): number {
  if (!storyStars) return 0;
  let total = 0;
  for (const value of Object.values(storyStars)) total += Math.max(0, Math.min(3, value?.stars ?? 0));
  return total;
}

export function isRealmGateOpen(storyStars: Record<string, StoryStageProgress> | null | undefined, realmIndex: number): boolean {
  if (realmIndex <= 1) return true;
  return countRealmStars(storyStars, realmIndex - 1) >= REALM_GATE_STARS;
}

export function canPlayStage(
  stage: number,
  storyStage: number,
  storyStars: Record<string, StoryStageProgress> | null | undefined,
): { ok: boolean; reason?: string } {
  const s = clampStage(stage);
  const realmIndex = getRealmIndexForStage(s);
  if (!isRealmGateOpen(storyStars, realmIndex)) {
    return { ok: false, reason: `Önceki diyardan en az ${REALM_GATE_STARS} yıldız toplamalısın.` };
  }
  if (s > clampStage(storyStage)) {
    return { ok: false, reason: "Bu bölüm henüz kilitli." };
  }
  return { ok: true };
}

export function trophyIdForRealm(realmIndex: number): string {
  const realm = REALMS[realmIndex - 1];
  return realm ? `realm-${realm.index}-${realm.id}` : `realm-${realmIndex}`;
}
