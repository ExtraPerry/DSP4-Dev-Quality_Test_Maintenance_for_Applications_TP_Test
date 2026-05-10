import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import pg from 'pg';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { PgExpenseRepository } from '../../src/infrastructure/pg-expense.repository';
import type { Expense } from '../../src/domain/types';

const { Pool } = pg;

describe('PgExpenseRepository (integration)', () => {
  let container: StartedPostgreSqlContainer;
  let pool: InstanceType<typeof Pool>;
  let repository: PgExpenseRepository;

  beforeAll(async () => {
    container = await new PostgreSqlContainer('postgres:16-alpine').start();

    pool = new Pool({
      connectionString: container.getConnectionUri(),
    });

    const migrationSql = readFileSync(
      resolve(__dirname, '../../migrations/001-initial.sql'),
      'utf-8',
    );
    await pool.query(migrationSql);

    repository = new PgExpenseRepository(pool);
  }, 60_000);

  beforeEach(async () => {
    await pool.query('TRUNCATE expenses CASCADE');

    await pool.query(`
      INSERT INTO groups (id, name, currency)
      VALUES ('group-1', 'Trip Paris', 'EUR'),
             ('group-2', 'Flat share', 'EUR')
      ON CONFLICT (id) DO NOTHING
    `);

    await pool.query(`
      INSERT INTO members (id, group_id, name, email)
      VALUES ('member-1', 'group-1', 'Alice', 'alice@test.com'),
             ('member-2', 'group-1', 'Bob', 'bob@test.com'),
             ('member-3', 'group-1', 'Charlie', 'charlie@test.com'),
             ('member-4', 'group-2', 'Dave', 'dave@test.com'),
             ('member-5', 'group-2', 'Eve', 'eve@test.com')
      ON CONFLICT (id) DO NOTHING
    `);
  });

  afterAll(async () => {
    await pool.end();
    await container.stop();
  });

  function createExpense(overrides: Partial<Expense> = {}): Expense {
    return {
      id: 'expense-1',
      groupId: 'group-1',
      description: 'Restaurant dinner',
      amount: 90,
      currency: 'EUR',
      paidBy: 'member-1',
      paidAt: new Date('2024-03-15T19:00:00.000Z'),
      split: { mode: 'equal', beneficiaries: ['member-1', 'member-2', 'member-3'] },
      createdAt: new Date('2024-03-15T19:30:00.000Z'),
      ...overrides,
    };
  }

//?---------------------------------
//? TEST 1: save() then findById()
//?---------------------------------

  it('save() then findById() returns the identical expense', async () => {
    const expense = createExpense();

    await repository.save(expense);
    const found = await repository.findById('expense-1');

    expect(found).not.toBeNull();
    expect(found!.id).toBe(expense.id);
    expect(found!.groupId).toBe(expense.groupId);
    expect(found!.description).toBe(expense.description);
    expect(found!.amount).toBe(expense.amount);
    expect(found!.currency).toBe(expense.currency);
    expect(found!.paidBy).toBe(expense.paidBy);
    expect(found!.paidAt).toEqual(expense.paidAt);
    expect(found!.split).toEqual(expense.split);
    expect(found!.createdAt).toEqual(expense.createdAt);
    expect(found!.category).toBeUndefined();
  });

  it('findById() returns null for non-existent id', async () => {
    const found = await repository.findById('non-existent');
    expect(found).toBeNull();
  });

//?---------------------------------
//? TEST 2: findByGroupId()
//?---------------------------------

  it('findByGroupId() returns only expenses of the requested group', async () => {
    const expenseGroup1 = createExpense({ id: 'expense-g1', groupId: 'group-1' });
    const expenseGroup2 = createExpense({
      id: 'expense-g2',
      groupId: 'group-2',
      paidBy: 'member-4',
      split: { mode: 'equal', beneficiaries: ['member-4', 'member-5'] },
    });

    await repository.save(expenseGroup1);
    await repository.save(expenseGroup2);

    const group1Expenses = await repository.findByGroupId('group-1');
    const group2Expenses = await repository.findByGroupId('group-2');

    expect(group1Expenses).toHaveLength(1);
    expect(group1Expenses[0].id).toBe('expense-g1');

    expect(group2Expenses).toHaveLength(1);
    expect(group2Expenses[0].id).toBe('expense-g2');
  });

//?---------------------------------
//? TEST 3: findInDateRange()
//?---------------------------------

  it('findInDateRange() filters correctly with inclusive bounds', async () => {
    const earlyExpense = createExpense({
      id: 'expense-early',
      paidAt: new Date('2024-03-01T10:00:00.000Z'),
    });
    const middleExpense = createExpense({
      id: 'expense-middle',
      paidAt: new Date('2024-03-15T12:00:00.000Z'),
    });
    const lateExpense = createExpense({
      id: 'expense-late',
      paidAt: new Date('2024-03-31T23:59:59.000Z'),
    });
    const outsideExpense = createExpense({
      id: 'expense-outside',
      paidAt: new Date('2024-04-05T10:00:00.000Z'),
    });

    await repository.save(earlyExpense);
    await repository.save(middleExpense);
    await repository.save(lateExpense);
    await repository.save(outsideExpense);

    const rangeFrom = new Date('2024-03-01T10:00:00.000Z');
    const rangeTo = new Date('2024-03-31T23:59:59.000Z');

    const results = await repository.findInDateRange('group-1', rangeFrom, rangeTo);

    expect(results).toHaveLength(3);
    const resultIds = results.map((r) => r.id);
    expect(resultIds).toContain('expense-early');
    expect(resultIds).toContain('expense-middle');
    expect(resultIds).toContain('expense-late');
    expect(resultIds).not.toContain('expense-outside');
  });

//?---------------------------------
//? TEST 4: UNIQUE constraint
//?---------------------------------

  it('rejects a duplicate expense with UNIQUE(group_id, paid_at, amount, paid_by)', async () => {
    const expense = createExpense();
    await repository.save(expense);

    const duplicate = createExpense({
      id: 'expense-duplicate',
      description: 'Different description but same key fields',
    });

    await expect(repository.save(duplicate)).rejects.toThrow();
  });

//?---------------------------------
//? TEST 5: Transaction rollback
//?---------------------------------

  it('a failed transaction rolls back and persists nothing', async () => {
    const validExpense = createExpense({ id: 'expense-valid' });
    const invalidExpense = createExpense({
      id: 'expense-invalid',
      paidBy: 'non-existent-member',
    });

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await repository.saveWithClient(validExpense, client);
      await repository.saveWithClient(invalidExpense, client);
      await client.query('COMMIT');
    } catch {
      await client.query('ROLLBACK');
    } finally {
      client.release();
    }

    const found = await repository.findById('expense-valid');
    expect(found).toBeNull();
  });
});
