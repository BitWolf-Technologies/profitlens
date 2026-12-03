import { describe, it, expect } from "vitest";
import { financials, labourCost } from "../apps/api/src/services/finance.js";
describe("Financial calculations in integer cents", () => {
  it("distinguishes certified earned revenue, gross margin and contract forecast", () => {
    const r = financials({
      contractedCents: 100000,
      completionBps: 5000,
      labourCents: 20000,
      expenseCents: 5000,
      budgetLabourCents: 65000,
      budgetExpenseCents: 10000,
    });
    expect(r.earnedCents).toBe(50000);
    expect(r.grossProfitCents).toBe(25000);
    expect(r.margin).toBe(50);
    expect(r.forecastCostCents).toBe(75000);
    expect(r.forecastMargin).toBe(25);
  });
  it("never forecasts cost below actual in either cost class", () => {
    const r = financials({
      contractedCents: 100000,
      completionBps: 10000,
      labourCents: 90000,
      expenseCents: 15000,
      budgetLabourCents: 50000,
      budgetExpenseCents: 10000,
    });
    expect(r.forecastCostCents).toBe(105000);
    expect(r.forecastMargin).toBe(-5);
    expect(r.grossProfitCents).toBe(-5000);
  });
  it("has no defined margin when earned revenue is zero", () => {
    expect(
      financials({
        contractedCents: 0,
        completionBps: 0,
        labourCents: 1,
        expenseCents: 0,
        budgetLabourCents: 0,
        budgetExpenseCents: 0,
      }).margin,
    ).toBeNull();
  });
  it("rounds a historical hourly rate once per time entry", () => {
    expect(labourCost(17, 6500)).toBe(1842);
    expect(labourCost(60, 6500)).toBe(6500);
  });
  it("can exclude a certificate from period earned revenue", () => {
    const r = financials({
      contractedCents: 100000,
      completionBps: 10000,
      earnedCents: 0,
      labourCents: 1000,
      expenseCents: 0,
      budgetLabourCents: 10000,
      budgetExpenseCents: 0,
    });
    expect(r.earnedCents).toBe(0);
    expect(r.grossProfitCents).toBe(-1000);
  });
  it("rounds a half-cent certificate up, consistent with the MongoDB trend pipeline", () => {
    expect(
      financials({
        contractedCents: 1,
        completionBps: 5000,
        labourCents: 0,
        expenseCents: 0,
        budgetLabourCents: 0,
        budgetExpenseCents: 0,
      }).earnedCents,
    ).toBe(1);
  });
});
