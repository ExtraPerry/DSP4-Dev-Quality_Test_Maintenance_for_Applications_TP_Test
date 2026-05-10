import { describe, it, expect } from 'vitest';
import { simplifyDebts } from '../../src/domain/simplify';

describe('simplifyDebts', () => {
  it('should return an empty array when balances are empty', () => {
    const settlements = simplifyDebts({});

    expect(settlements).toEqual([]);
  });
});
