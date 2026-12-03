export interface FinancialInput {
  contractedCents: number;
  completionBps: number;
  labourCents: number;
  expenseCents: number;
  budgetLabourCents: number;
  budgetExpenseCents: number;
  earnedCents?: number;
}
export function financials(v: FinancialInput) {
  const earnedCents =
    v.earnedCents ?? Math.round((v.contractedCents * v.completionBps) / 10000);
  const costCents = v.labourCents + v.expenseCents;
  const budgetCents = v.budgetLabourCents + v.budgetExpenseCents;
  const forecastCostCents =
    Math.max(v.labourCents, v.budgetLabourCents) +
    Math.max(v.expenseCents, v.budgetExpenseCents);
  return {
    earnedCents,
    costCents,
    budgetCents,
    grossProfitCents: earnedCents - costCents,
    margin: earnedCents
      ? ((earnedCents - costCents) / earnedCents) * 100
      : null,
    forecastCostCents,
    forecastProfitCents: v.contractedCents - forecastCostCents,
    forecastMargin: v.contractedCents
      ? ((v.contractedCents - forecastCostCents) / v.contractedCents) * 100
      : null,
    budgetUsage: budgetCents ? (costCents / budgetCents) * 100 : 0,
  };
}
export function labourCost(minutes: number, hourlyCents: number) {
  return Math.round((minutes * hourlyCents) / 60);
}
