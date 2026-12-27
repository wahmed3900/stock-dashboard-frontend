export type RiskRewardInput = {
  entry: number;
  stop: number;
  target: number;
};

export type RiskRewardResult = {
  risk: number;
  reward: number;
  ratio: number;
  side: "long" | "short";
  good: boolean;
  label: string;
};

export function computeRiskReward({ entry, stop, target }: RiskRewardInput): RiskRewardResult | { error: string } {
  if (![entry, stop, target].every((n) => Number.isFinite(n) && n > 0)) {
    return { error: "Enter positive numbers for entry, stop, and target." };
  }
  if (entry === stop) return { error: "Stop cannot equal entry." };
  if (entry === target) return { error: "Target cannot equal entry." };

  const long = target > entry;
  if (long && stop >= entry) return { error: "For a long setup, stop should sit below entry." };
  if (!long && stop <= entry) return { error: "For a short setup, stop should sit above entry." };

  const risk = Math.abs(entry - stop);
  const reward = Math.abs(target - entry);
  const ratio = reward / risk;
  const good = ratio >= 2;
  return {
    risk,
    reward,
    ratio,
    side: long ? "long" : "short",
    good,
    label: `${ratio.toFixed(2)} : 1`,
  };
}
