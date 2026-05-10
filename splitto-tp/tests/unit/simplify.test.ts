import { describe, it, expect } from 'vitest';
import { simplifyDebts } from '../../src/domain/simplify';

describe('simplifyDebts', () => {
  it('should return an empty array when balances are empty', () => {
    const settlements = simplifyDebts({});

    expect(settlements).toEqual([]);
  });

  it('should return one settlement for 2 people with opposite balances', () => {
    const settlements = simplifyDebts({ a: 10, b: -10 });

    expect(settlements).toEqual([{ from: 'b', to: 'a', amount: 10 }]);
  });

  it('should return no settlements when all balances are zero', () => {
    const settlements = simplifyDebts({ a: 0, b: 0, c: 0 });

    expect(settlements).toEqual([]);
  });
  
  it('should produce 1 settlement for 3 people triangle, skipping the zero-balance member', () => {
    const settlements = simplifyDebts({ a: 10, b: 0, c: -10 });

    expect(settlements).toHaveLength(1);
    expect(settlements).toEqual([{ from: 'c', to: 'a', amount: 10 }]);
  });

  it('should produce 2 settlements for 4 people with one creditor and two debtors', () => {
    const settlements = simplifyDebts({ a: 30, b: -20, c: -10, d: 0 });

    expect(settlements).toHaveLength(2);
    expect(settlements).toContainEqual({ from: 'b', to: 'a', amount: 20 });
    expect(settlements).toContainEqual({ from: 'c', to: 'a', amount: 10 });
  });

  it('should produce 3 settlements for multiple creditors and debtors', () => {
    const settlements = simplifyDebts({ a: 20, b: 10, c: -15, d: -15 });

    expect(settlements).toHaveLength(3);

    const totalTransferred = settlements.reduce((sum, s) => sum + s.amount, 0);
    expect(totalTransferred).toBeCloseTo(30);

    expect(settlements).toContainEqual({ from: 'c', to: 'a', amount: 15 });
    expect(settlements).toContainEqual({ from: 'd', to: 'a', amount: 5 });
    expect(settlements).toContainEqual({ from: 'd', to: 'b', amount: 10 });
  });

  it('should round settlement amounts to 2 decimal places to avoid floating point dust', () => {
    const settlements = simplifyDebts({ a: 33.34, b: -16.67, c: -16.67 });

    expect(settlements).toHaveLength(2);

    for (const settlement of settlements) {
      const decimalPlaces = settlement.amount.toString().split('.')[1]?.length ?? 0;
      expect(decimalPlaces).toBeLessThanOrEqual(2);
    }

    expect(settlements).toContainEqual({ from: 'b', to: 'a', amount: 16.67 });
    expect(settlements).toContainEqual({ from: 'c', to: 'a', amount: 16.67 });
  });

  it('should produce exact rounded amounts when floating point subtraction causes drift', () => {
    const settlements = simplifyDebts({ a: 10.1, b: -3.3, c: -3.4, d: -3.4 });

    expect(settlements).toHaveLength(3);
    expect(settlements).toContainEqual({ from: 'c', to: 'a', amount: 3.4 });
    expect(settlements).toContainEqual({ from: 'd', to: 'a', amount: 3.4 });
    expect(settlements).toContainEqual({ from: 'b', to: 'a', amount: 3.3 });
  });

  it('should produce correct settlements when descending sort order determines pairing', () => {
    // Keys are in ascending insertion order, but the algorithm must sort descending
    // to produce the correct 5-settlement pairing (ascending order gives only 4)
    const settlements = simplifyDebts({ c: 5, b: 15, a: 25, d: -10, e: -15, f: -20 });

    expect(settlements).toHaveLength(5);
    expect(settlements).toContainEqual({ from: 'f', to: 'a', amount: 20 });
    expect(settlements).toContainEqual({ from: 'e', to: 'a', amount: 5 });
    expect(settlements).toContainEqual({ from: 'e', to: 'b', amount: 10 });
    expect(settlements).toContainEqual({ from: 'd', to: 'b', amount: 5 });
    expect(settlements).toContainEqual({ from: 'd', to: 'c', amount: 5 });
  });

  it('should terminate cleanly when rounding dust leaves creditor residue after debtors are exhausted', () => {
    // 100/3 and 50/3 produce repeating decimals that create rounding asymmetry:
    // after processing, one creditor retains 0.01 dust while debtors are fully settled
    const settlements = simplifyDebts({ a: 100/3, b: -50/3, c: -50/3 });

    expect(settlements).toHaveLength(2);
    expect(settlements).toContainEqual({ from: 'b', to: 'a', amount: 16.67 });
    expect(settlements).toContainEqual({ from: 'c', to: 'a', amount: 16.66 });
  });

  it('should terminate cleanly when rounding dust leaves debtor residue after creditors are exhausted', () => {
    // Mirror case: after processing, one debtor retains 0.01 dust while creditors are fully settled
    const settlements = simplifyDebts({ a: 50/3, b: 50/3, c: -100/3 });

    expect(settlements).toHaveLength(2);
    expect(settlements).toContainEqual({ from: 'c', to: 'a', amount: 16.67 });
    expect(settlements).toContainEqual({ from: 'c', to: 'b', amount: 16.66 });
  });
});
