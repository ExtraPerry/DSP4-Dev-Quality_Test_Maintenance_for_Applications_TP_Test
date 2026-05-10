import { describe, it, expect, beforeEach } from "vitest";
import { computeBalances } from "../../src/domain/balances";
import type {
  Group,
  Member,
  Expense,
} from "../../src/domain/types";

//?---------------------------------
//? TEST HELPERS
//?---------------------------------

let memberCounter = 0;

function createMember(overrides: Partial<Member> = {}): Member {
  memberCounter++;
  return {
    id: overrides.id ?? `member-${memberCounter}`,
    name: overrides.name ?? `Member ${memberCounter}`,
    email: overrides.email ?? `member${memberCounter}@test.com`,
  };
}

function createGroup(members: Member[], overrides: Partial<Group> = {}): Group {
  return {
    id: overrides.id ?? "group-1",
    name: overrides.name ?? "Test Group",
    currency: overrides.currency ?? "EUR",
    members,
  };
}

function createExpense(
  overrides: Partial<Expense> & Pick<Expense, "amount" | "paidBy" | "split">,
): Expense {
  return {
    id: overrides.id ?? "expense-1",
    groupId: overrides.groupId ?? "group-1",
    description: overrides.description ?? "Test expense",
    currency: overrides.currency ?? "EUR",
    paidAt: overrides.paidAt ?? new Date("2025-01-15"),
    createdAt: overrides.createdAt ?? new Date("2025-01-15"),
    category: overrides.category,
    amount: overrides.amount,
    paidBy: overrides.paidBy,
    split: overrides.split,
  };
}

function sumOfBalances(balances: Record<string, number>): number {
  return Object.values(balances).reduce((sum, value) => sum + value, 0);
}

//?---------------------------------
//? MANDATORY TEST CASES
//?---------------------------------

describe("computeBalances", () => {
  beforeEach(() => {
    memberCounter = 0;
  });

  describe("mandatory cases", () => {
    it("should return all balances at 0 when there are no expenses", () => {
      const merp = createMember({ id: "merp" });
      const perry = createMember({ id: "perry" });
      const extra = createMember({ id: "extra" });
      const group = createGroup([merp, perry, extra]);

      const balances = computeBalances(group, []);

      expect(balances).toEqual({ merp: 0, perry: 0, extra: 0 });
      expect(sumOfBalances(balances)).toBeCloseTo(0);
    });

    it("should compute equal split when the payer is included as beneficiary", () => {
      const merp = createMember({ id: "merp" });
      const perry = createMember({ id: "perry" });
      const extra = createMember({ id: "extra" });
      const group = createGroup([merp, perry, extra]);

      const expense = createExpense({
        amount: 90,
        paidBy: "merp",
        split: { mode: "equal", beneficiaries: ["merp", "perry", "extra"] },
      });

      const balances = computeBalances(group, [expense]);

      //* Merp paid 90, owes 30 → net +60
      //* Perry owes 30 → net -30
      //* Extra owes 30 → net -30
      expect(balances.merp).toBeCloseTo(60);
      expect(balances.perry).toBeCloseTo(-30);
      expect(balances.extra).toBeCloseTo(-30);
      expect(sumOfBalances(balances)).toBeCloseTo(0);
    });

    it("should compute equal split when the payer is NOT a beneficiary", () => {
      const merp = createMember({ id: "merp" });
      const perry = createMember({ id: "perry" });
      const extra = createMember({ id: "extra" });
      const wifi = createMember({ id: "wifi" });
      const group = createGroup([merp, perry, extra, wifi]);

      const expense = createExpense({
        amount: 90,
        paidBy: "wifi",
        split: { mode: "equal", beneficiaries: ["merp", "perry", "extra"] },
      });

      const balances = computeBalances(group, [expense]);

      //* Wifi paid 90, not a beneficiary → net +90
      //* Merp, Perry, Extra each owe 30 → net -30 each
      expect(balances.wifi).toBeCloseTo(90);
      expect(balances.merp).toBeCloseTo(-30);
      expect(balances.perry).toBeCloseTo(-30);
      expect(balances.extra).toBeCloseTo(-30);
      expect(sumOfBalances(balances)).toBeCloseTo(0);
    });

    it("should handle multiple expenses that partially compensate", () => {
      const merp = createMember({ id: "merp" });
      const perry = createMember({ id: "perry" });
      const group = createGroup([merp, perry]);

      const expenseByMerp = createExpense({
        id: "exp-1",
        amount: 40,
        paidBy: "merp",
        split: { mode: "equal", beneficiaries: ["merp", "perry"] },
      });

      const expenseByPerry = createExpense({
        id: "exp-2",
        amount: 20,
        paidBy: "perry",
        split: { mode: "equal", beneficiaries: ["merp", "perry"] },
      });

      const balances = computeBalances(group, [expenseByMerp, expenseByPerry]);

      //* Merp: paid 40, owes 20 (from exp-1) + 10 (from exp-2) → 40 - 20 - 10 = +10
      //* Perry: paid 20, owes 20 (from exp-1) + 10 (from exp-2) → 20 - 20 - 10 = -10
      expect(balances.merp).toBeCloseTo(10);
      expect(balances.perry).toBeCloseTo(-10);
      expect(sumOfBalances(balances)).toBeCloseTo(0);
    });

    it("should compute weighted split with non-uniform weights", () => {
      const merp = createMember({ id: "merp" });
      const perry = createMember({ id: "perry" });
      const extra = createMember({ id: "extra" });
      const group = createGroup([merp, perry, extra]);

      const expense = createExpense({
        amount: 60,
        paidBy: "merp",
        split: {
          mode: "weighted",
          weights: { merp: 1, perry: 2, extra: 3 },
        },
      });

      const balances = computeBalances(group, [expense]);

      //* Total weight = 6
      //* Merp: paid 60, owes 60*(1/6) = 10 → net +50
      //* Perry: owes 60*(2/6) = 20 → net -20
      //* Extra: owes 60*(3/6) = 30 → net -30
      expect(balances.merp).toBeCloseTo(50);
      expect(balances.perry).toBeCloseTo(-20);
      expect(balances.extra).toBeCloseTo(-30);
      expect(sumOfBalances(balances)).toBeCloseTo(0);
    });

    it("should compute percentage split with rounding", () => {
      const merp = createMember({ id: "merp" });
      const perry = createMember({ id: "perry" });
      const extra = createMember({ id: "extra" });
      const group = createGroup([merp, perry, extra]);

      const expense = createExpense({
        amount: 100,
        paidBy: "merp",
        split: {
          mode: "percentage",
          percentages: { merp: 33.33, perry: 33.33, extra: 33.34 },
        },
      });

      const balances = computeBalances(group, [expense]);

      //* Merp: paid 100, owes 33.33 → net +66.67
      //* Perry: owes 33.33 → net -33.33
      //* Extra: owes 33.34 → net -33.34
      expect(balances.merp).toBeCloseTo(66.67);
      expect(balances.perry).toBeCloseTo(-33.33);
      expect(balances.extra).toBeCloseTo(-33.34);
      expect(sumOfBalances(balances)).toBeCloseTo(0);
    });
  });

//?---------------------------------
//? EDGE CASES
//?---------------------------------

  describe("edge cases", () => {
    it("should track balance for a deleted member who appears in an old expense", () => {
      const merp = createMember({ id: "merp" });
      const perry = createMember({ id: "perry" });
      // Extra was in the group but has since been removed
      const group = createGroup([merp, perry]);

      const expense = createExpense({
        amount: 90,
        paidBy: "merp",
        split: {
          mode: "equal",
          beneficiaries: ["merp", "perry", "extra"],
        },
      });

      const balances = computeBalances(group, [expense]);

      //* Merp: paid 90, owes 30 → net +60
      //* Perry: owes 30 → net -30
      //* Extra (deleted): owes 30 → net -30
      expect(balances.merp).toBeCloseTo(60);
      expect(balances.perry).toBeCloseTo(-30);
      expect(balances.extra).toBeCloseTo(-30);
      expect(sumOfBalances(balances)).toBeCloseTo(0);
    });

    it("should accept a 0 EUR expense and produce no balance changes", () => {
      const merp = createMember({ id: "merp" });
      const perry = createMember({ id: "perry" });
      const group = createGroup([merp, perry]);

      const expense = createExpense({
        amount: 0,
        paidBy: "merp",
        split: { mode: "equal", beneficiaries: ["merp", "perry"] },
      });

      const balances = computeBalances(group, [expense]);

      expect(balances.merp).toBeCloseTo(0);
      expect(balances.perry).toBeCloseTo(0);
      expect(sumOfBalances(balances)).toBeCloseTo(0);
    });

    it("should produce a 0 balance when the payer is the sole beneficiary", () => {
      const merp = createMember({ id: "merp" });
      const perry = createMember({ id: "perry" });
      const group = createGroup([merp, perry]);

      const expense = createExpense({
        amount: 50,
        paidBy: "merp",
        split: { mode: "equal", beneficiaries: ["merp"] },
      });

      const balances = computeBalances(group, [expense]);

      //* Merp: paid 50, owes 50 → net 0
      //* Perry: no involvement → 0
      expect(balances.merp).toBeCloseTo(0);
      expect(balances.perry).toBeCloseTo(0);
      expect(sumOfBalances(balances)).toBeCloseTo(0);
    });

    it("should return all balances at 0 when the expenses list is empty", () => {
      const merp = createMember({ id: "merp" });
      const perry = createMember({ id: "perry" });
      const extra = createMember({ id: "extra" });
      const group = createGroup([merp, perry, extra]);

      const balances = computeBalances(group, []);

      expect(balances).toEqual({ merp: 0, perry: 0, extra: 0 });
    });

    it("should initialize and track balance for a payer who is not a group member", () => {
      const merp = createMember({ id: "merp" });
      const perry = createMember({ id: "perry" });
      const group = createGroup([merp, perry]);

      const expense = createExpense({
        amount: 60,
        paidBy: "outsider",
        split: { mode: "equal", beneficiaries: ["merp", "perry"] },
      });

      const balances = computeBalances(group, [expense]);

      expect(balances.outsider).toBeCloseTo(60);
      expect(balances.merp).toBeCloseTo(-30);
      expect(balances.perry).toBeCloseTo(-30);
      expect(sumOfBalances(balances)).toBeCloseTo(0);
    });

    it("should initialize and track balance for a non-group beneficiary in weighted split", () => {
      const merp = createMember({ id: "merp" });
      const group = createGroup([merp]);

      const expense = createExpense({
        amount: 100,
        paidBy: "merp",
        split: {
          mode: "weighted",
          weights: { merp: 1, outsider: 1 },
        },
      });

      const balances = computeBalances(group, [expense]);

      expect(balances.merp).toBeCloseTo(50);
      expect(balances.outsider).toBeCloseTo(-50);
      expect(sumOfBalances(balances)).toBeCloseTo(0);
    });

    it("should initialize and track balance for a non-group beneficiary in percentage split", () => {
      const merp = createMember({ id: "merp" });
      const group = createGroup([merp]);

      const expense = createExpense({
        amount: 200,
        paidBy: "merp",
        split: {
          mode: "percentage",
          percentages: { merp: 60, outsider: 40 },
        },
      });

      const balances = computeBalances(group, [expense]);

      expect(balances.merp).toBeCloseTo(80);
      expect(balances.outsider).toBeCloseTo(-80);
      expect(sumOfBalances(balances)).toBeCloseTo(0);
    });
  });
});
