// src/domain/simplify.ts — simplification des dettes
//
// EXERCICE 2 — À COMPLÉTER EN TDD STRICT
//
// Spec : voir SUJET.md, exercice 2
//
// Le but : transformer un dictionnaire de soldes en LISTE MINIMALE
// de règlements pour solder le groupe.

import type { Balances, Settlement } from './types';

type BalanceEntry = { memberId: string; amount: number };

function roundToCents(value: number): number {
  return Math.round(value * 100) / 100;
}

function separateCreditorsAndDebtors(balances: Balances): {
  creditors: BalanceEntry[];
  debtors: BalanceEntry[];
} {
  const creditors: BalanceEntry[] = [];
  const debtors: BalanceEntry[] = [];

  for (const [memberId, amount] of Object.entries(balances)) {
    if (amount > 0) {
      creditors.push({ memberId, amount });
    } else if (amount < 0) {
      debtors.push({ memberId, amount: -amount });
    }
  }

  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => b.amount - a.amount);

  return { creditors, debtors };
}

export function simplifyDebts(balances: Balances): Settlement[] {
  const settlements: Settlement[] = [];
  const { creditors, debtors } = separateCreditorsAndDebtors(balances);

  let creditorIndex = 0;
  let debtorIndex = 0;

  while (creditorIndex < creditors.length && debtorIndex < debtors.length) {
    const creditor = creditors[creditorIndex];
    const debtor = debtors[debtorIndex];
    const transferAmount = roundToCents(Math.min(creditor.amount, debtor.amount));

    settlements.push({
      from: debtor.memberId,
      to: creditor.memberId,
      amount: transferAmount,
    });

    creditor.amount = roundToCents(creditor.amount - transferAmount);
    debtor.amount = roundToCents(debtor.amount - transferAmount);

    if (creditor.amount === 0) creditorIndex++;
    if (debtor.amount === 0) debtorIndex++;
  }

  return settlements;
}
