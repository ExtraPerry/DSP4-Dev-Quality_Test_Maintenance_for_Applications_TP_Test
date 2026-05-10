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
});
