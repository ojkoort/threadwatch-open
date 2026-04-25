const QUESTION_STARTERS = ["how", "what", "anyone", "can someone"] as const;

const startsWithQuestionStarter = (text: string): boolean => {
  const normalized = text.trim().toLowerCase();
  return QUESTION_STARTERS.some((starter) => normalized.startsWith(starter));
};

export const isLikelyQuestion = (text: string): boolean => {
  const normalized = text.trim();
  if (normalized.length === 0) return false;

  if (normalized.includes("?")) return true;
  return startsWithQuestionStarter(normalized);
};
