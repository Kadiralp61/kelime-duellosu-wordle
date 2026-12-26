import type { Difficulty, WordLength } from "./solo-words";

export type StageConfig = {
  stage: number;
  length: WordLength;
  difficulty: Difficulty;
  seconds: number;
  reward: number;
};

/** Maraton aşama ayarları (istemci + sunucu ortak). */
export function stageConfig(stage: number): StageConfig {
  const s = Math.max(1, stage);
  let length: WordLength = 7;
  let difficulty: Difficulty = "zor";
  if (s <= 3) {
    length = 5;
    difficulty = s <= 2 ? "kolay" : "orta";
  } else if (s <= 6) {
    length = 6;
    difficulty = s === 4 ? "kolay" : s === 5 ? "orta" : "zor";
  } else if (s <= 8) {
    difficulty = s === 7 ? "kolay" : "orta";
  }
  return { stage: s, length, difficulty, seconds: s <= 3 ? 150 : 120, reward: s <= 3 ? 3 : 5 };
}
