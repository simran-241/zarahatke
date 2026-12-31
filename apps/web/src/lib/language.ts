import { useMe } from "./api";
import type { LifelineSlug } from "./types";

export const useEnglish = () => useMe().data?.language === "en";

export const lifelineHelp: Record<LifelineSlug, string> = {
  janta: "See popular answers so you can avoid them.",
  dost: "Pause for up to 45 seconds. Send a friend the link to get their answer here.",
  ishara: "Get a hint towards a less common answer.",
  palat: "Swap this question for a new one with a fresh 30 seconds.",
  ruko: "Get 15 extra seconds.",
  double: "Use before answering. Hatke or rarer scores double. Aam and Khaas score normally. Either way, the lifeline is spent.",
};
