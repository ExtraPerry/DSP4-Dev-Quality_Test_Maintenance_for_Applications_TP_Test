// src/domain/simplify.ts — simplification des dettes
//
// EXERCICE 2 — À COMPLÉTER EN TDD STRICT
//
// Spec : voir SUJET.md, exercice 2
//
// Le but : transformer un dictionnaire de soldes en LISTE MINIMALE
// de règlements pour solder le groupe.

import type { Balances, Settlement } from './types';

export function simplifyDebts(balances: Balances): Settlement[] {
  const settlements: Settlement[] = [];
  const entries = Object.entries(balances);

  const creditors = entries.filter(([, balance]) => balance > 0);
  const debtors = entries.filter(([, balance]) => balance < 0);

  if (creditors.length === 1 && debtors.length === 1) {
    const [creditorId, creditorBalance] = creditors[0];
    const [debtorId] = debtors[0];
    settlements.push({ from: debtorId, to: creditorId, amount: creditorBalance });
  }

  return settlements;
}
