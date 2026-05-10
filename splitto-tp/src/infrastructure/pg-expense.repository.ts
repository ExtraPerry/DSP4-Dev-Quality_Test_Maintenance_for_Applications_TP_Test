import type { Pool, PoolClient } from 'pg';
import type { Expense, ExpenseSplit } from '../domain/types';
import type { ExpenseRepository } from '../ports/expense.repository';

export class PgExpenseRepository implements ExpenseRepository {
  constructor(private readonly pool: Pool) {}

  async save(expense: Expense): Promise<void> {
    const { splitMode, splitData } = this.serializeSplit(expense.split);

    await this.pool.query(
      `INSERT INTO expenses (id, group_id, description, amount, currency, paid_by, paid_at, split_mode, split_data, category, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        expense.id,
        expense.groupId,
        expense.description,
        expense.amount,
        expense.currency,
        expense.paidBy,
        expense.paidAt,
        splitMode,
        splitData,
        expense.category ?? null,
        expense.createdAt,
      ],
    );
  }

  async findById(id: string): Promise<Expense | null> {
    const result = await this.pool.query(
      `SELECT * FROM expenses WHERE id = $1`,
      [id],
    );

    if (result.rows.length === 0) return null;
    return this.mapRowToExpense(result.rows[0]);
  }

  async findByGroupId(groupId: string): Promise<Expense[]> {
    const result = await this.pool.query(
      `SELECT * FROM expenses WHERE group_id = $1 ORDER BY paid_at DESC`,
      [groupId],
    );

    return result.rows.map((row) => this.mapRowToExpense(row));
  }

  async findInDateRange(
    groupId: string,
    from: Date,
    to: Date,
  ): Promise<Expense[]> {
    const result = await this.pool.query(
      `SELECT * FROM expenses WHERE group_id = $1 AND paid_at >= $2 AND paid_at <= $3 ORDER BY paid_at DESC`,
      [groupId, from, to],
    );

    return result.rows.map((row) => this.mapRowToExpense(row));
  }

  async saveWithClient(expense: Expense, client: PoolClient): Promise<void> {
    const { splitMode, splitData } = this.serializeSplit(expense.split);

    await client.query(
      `INSERT INTO expenses (id, group_id, description, amount, currency, paid_by, paid_at, split_mode, split_data, category, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        expense.id,
        expense.groupId,
        expense.description,
        expense.amount,
        expense.currency,
        expense.paidBy,
        expense.paidAt,
        splitMode,
        splitData,
        expense.category ?? null,
        expense.createdAt,
      ],
    );
  }

  private serializeSplit(split: ExpenseSplit): { splitMode: string; splitData: string } {
    switch (split.mode) {
      case 'equal':
        return { splitMode: 'equal', splitData: JSON.stringify({ beneficiaries: split.beneficiaries }) };
      case 'weighted':
        return { splitMode: 'weighted', splitData: JSON.stringify({ weights: split.weights }) };
      case 'percentage':
        return { splitMode: 'percentage', splitData: JSON.stringify({ percentages: split.percentages }) };
    }
  }

  private mapRowToExpense(row: Record<string, unknown>): Expense {
    return {
      id: row.id as string,
      groupId: row.group_id as string,
      description: row.description as string,
      amount: parseFloat(row.amount as string),
      currency: row.currency as Expense['currency'],
      paidBy: row.paid_by as string,
      paidAt: new Date(row.paid_at as string),
      split: this.deserializeSplit(row.split_mode as string, row.split_data as Record<string, unknown>),
      createdAt: new Date(row.created_at as string),
      category: (row.category as string) ?? undefined,
    };
  }

  private deserializeSplit(splitMode: string, splitData: Record<string, unknown>): ExpenseSplit {
    switch (splitMode) {
      case 'equal':
        return { mode: 'equal', beneficiaries: splitData.beneficiaries as string[] };
      case 'weighted':
        return { mode: 'weighted', weights: splitData.weights as Record<string, number> };
      case 'percentage':
        return { mode: 'percentage', percentages: splitData.percentages as Record<string, number> };
      default:
        throw new Error(`Unknown split mode: ${splitMode}`);
    }
  }
}
