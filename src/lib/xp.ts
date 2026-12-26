export const XP_REWARDS = {
  DAILY_FINISH: 50,
  MARATHON_STAGE: 15,
  DUEL_WIN: 60,
  DUEL_PLAY: 20,
  STORY_NORMAL: 40,
  STORY_NORMAL_3STAR: 60,
  STORY_BOSS: 100,
  STORY_REALM_END: 200,
} as const;

export type AvatarFrameTier = "rookie" | "silver" | "gold" | "royal";

export function xpRequiredForLevel(level: number): number {
  if (level <= 1) return 0;
  return Math.round(100 * Math.pow(level - 1, 1.5));
}

export function levelFromXp(xp: number): number {
  const safeXp = Math.max(0, Math.floor(xp));
  // inverse of xp = 100 * (level-1)^1.5
  let level = Math.floor(Math.pow(safeXp / 100, 2 / 3)) + 1;
  if (level < 1) level = 1;
  while (xpRequiredForLevel(level + 1) <= safeXp) level++;
  while (level > 1 && xpRequiredForLevel(level) > safeXp) level--;
  return level;
}

export function levelProgress(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  progress: number;
} {
  const level = levelFromXp(xp);
  const currentLevelXp = xpRequiredForLevel(level);
  const nextLevelXp = xpRequiredForLevel(level + 1);
  const xpIntoLevel = Math.max(0, xp - currentLevelXp);
  const xpForNextLevel = Math.max(1, nextLevelXp - currentLevelXp);
  return {
    level,
    currentLevelXp,
    nextLevelXp,
    xpIntoLevel,
    xpForNextLevel,
    progress: Math.max(0, Math.min(1, xpIntoLevel / xpForNextLevel)),
  };
}

export function avatarFrameTier(level: number): AvatarFrameTier {
  if (level >= 20) return "royal";
  if (level >= 10) return "gold";
  if (level >= 5) return "silver";
  return "rookie";
}

export function avatarFrameClass(level: number): string {
  const tier = avatarFrameTier(level);
  switch (tier) {
    case "silver":
      return "border-slate-300 shadow-[0_0_10px_rgba(203,213,225,0.4)] ring-1 ring-slate-200/50";
    case "gold":
      return "border-[#F5B027] shadow-[0_0_12px_rgba(245,176,39,0.5)] ring-2 ring-[#F5B027]/35";
    case "royal":
      return "border-[#F5B027] shadow-[0_0_18px_rgba(245,176,39,0.45)] ring-2 ring-[#A68DF0]/70 animate-pulse";
    case "rookie":
    default:
      return "border-[#A68DF0]/50 ring-1 ring-[#A68DF0]/25";
  }
}
