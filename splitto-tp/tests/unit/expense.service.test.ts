import { describe, it, expect, beforeEach, vi } from "vitest";
import { ExpenseService } from "../../src/domain/expense.service";
import type { Expense, CreateExpenseInput } from "../../src/domain/types";
import type { ExpenseRepository } from "../../src/ports/expense.repository";
import type { EmailNotifier } from "../../src/ports/notifier";
import type { Clock } from "../../src/ports/clock";
import type { IdGenerator } from "../../src/ports/id-generator";
import type { Logger } from "../../src/ports/logger";

//?---------------------------------
//? DUMMY
//?---------------------------------
//* A Dummy is passed to satisfy a parameter list but is never meaningfully used.
//* Here the Logger is required by the constructor but we don't verify its calls.
const dummyLogger: Logger = {
  info: () => {},
  error: () => {},
};

//?---------------------------------
//? STUB
//?---------------------------------
//* A Stub provides predetermined answers. The Clock always returns a fixed date
//* so we can assert on the createdAt value deterministically.
const FIXED_DATE = new Date("2024-01-15T10:00:00.000Z");
const stubClock: Clock = {
  now: () => FIXED_DATE,
};

//?---------------------------------
//? SPY
//?---------------------------------
//* A Spy records indirect outputs of the SUT for later verification.
//* We manually track calls to notifyGroupMembers and assert on them after the fact.
class SpyNotifier implements EmailNotifier {
  calls: Array<{ groupId: string; message: string }> = [];

  async notifyGroupMembers(groupId: string, message: string): Promise<void> {
    this.calls.push({ groupId, message });
  }

  reset(): void {
    this.calls = [];
  }
}

//?---------------------------------
//? MOCK
//?---------------------------------
//* A Mock is pre-programmed with expectations (return values) and we verify
//* that it was called correctly using vitest matchers.
function createMockIdGenerator(returnValue: string): IdGenerator {
  return { next: vi.fn().mockReturnValue(returnValue) };
}

//?---------------------------------
//? FAKE
//?---------------------------------
//* A Fake has a working but simplified implementation (in-memory store instead
//* of a real database). It can be used to verify state after operations.
class FakeExpenseRepository implements ExpenseRepository {
  private store = new Map<string, Expense>();

  async save(expense: Expense): Promise<void> {
    this.store.set(expense.id, expense);
  }

  async findById(id: string): Promise<Expense | null> {
    return this.store.get(id) ?? null;
  }

  async findByGroupId(groupId: string): Promise<Expense[]> {
    return [...this.store.values()].filter((e) => e.groupId === groupId);
  }

  async findInDateRange(
    groupId: string,
    from: Date,
    to: Date,
  ): Promise<Expense[]> {
    return [...this.store.values()].filter(
      (e) =>
        e.groupId === groupId &&
        e.paidAt >= from &&
        e.paidAt <= to,
    );
  }

  reset(): void {
    this.store.clear();
  }

  getAll(): Expense[] {
    return [...this.store.values()];
  }
}

//?---------------------------------
//? TEST HELPERS
//?---------------------------------
function createValidInput(overrides: Partial<CreateExpenseInput> = {}): CreateExpenseInput {
  return {
    groupId: "group-1",
    description: "Restaurant",
    amount: 60,
    currency: "EUR",
    paidBy: "member-1",
    paidAt: new Date("2024-01-14T20:00:00.000Z"),
    split: { mode: "equal", beneficiaries: ["member-1", "member-2", "member-3"] },
    ...overrides,
  };
}

//?---------------------------------
//? TESTS
//?---------------------------------
describe("ExpenseService.create()", () => {
  let fakeRepo: FakeExpenseRepository;
  let spyNotifier: SpyNotifier;
  let mockIdGenerator: IdGenerator;
  let service: ExpenseService;

  const GENERATED_ID = "expense-123";

  beforeEach(() => {
    fakeRepo = new FakeExpenseRepository();
    spyNotifier = new SpyNotifier();
    mockIdGenerator = createMockIdGenerator(GENERATED_ID);

    service = new ExpenseService(
      fakeRepo,
      spyNotifier,
      stubClock,
      mockIdGenerator,
      dummyLogger,
    );
  });

  it("returns an expense with the correct values", async () => {
    const input = createValidInput();

    const result = await service.create(input);

    expect(result.id).toBe(GENERATED_ID);
    expect(result.createdAt).toEqual(FIXED_DATE);
    expect(result.groupId).toBe(input.groupId);
    expect(result.description).toBe(input.description);
    expect(result.amount).toBe(input.amount);
    expect(result.currency).toBe(input.currency);
    expect(result.paidBy).toBe(input.paidBy);
    expect(result.paidAt).toEqual(input.paidAt);
    expect(result.split).toEqual(input.split);
  });

  it("persists the expense in the repository (FAKE)", async () => {
    const input = createValidInput();

    await service.create(input);

    const stored = await fakeRepo.findById(GENERATED_ID);
    expect(stored).not.toBeNull();
    expect(stored!.id).toBe(GENERATED_ID);
    expect(stored!.groupId).toBe(input.groupId);
    expect(stored!.amount).toBe(input.amount);
  });

  it("calls the IdGenerator exactly once (MOCK)", async () => {
    const input = createValidInput();

    await service.create(input);

    expect(mockIdGenerator.next).toHaveBeenCalledOnce();
  });

  it("notifies group members when amount >= 100 (SPY)", async () => {
    const input = createValidInput({ amount: 150, description: "Hotel" });

    await service.create(input);

    expect(spyNotifier.calls).toHaveLength(1);
    expect(spyNotifier.calls[0].groupId).toBe("group-1");
    expect(spyNotifier.calls[0].message).toContain("Hotel");
    expect(spyNotifier.calls[0].message).toContain("150");
  });

  it("does NOT notify group members when amount < 100 (SPY)", async () => {
    const input = createValidInput({ amount: 50 });

    await service.create(input);

    expect(spyNotifier.calls).toHaveLength(0);
  });
});
