// src/domain/balances.ts — calcul des soldes d'un groupe
//
// EXERCICE 1 — À COMPLÉTER
//
// Spec : voir SUJET.md, exercice 1
//
// Cette fonction est PURE : pas d'effets de bord, pas d'I/O.
// Elle prend un groupe et ses dépenses, retourne les soldes.

import type { Group, Expense, Balances } from './types';

export function computeBalances(group: Group, expenses: Expense[]): Balances {
  const balances: Balances = {};

  for (const member of group.members) {
    balances[member.id] = 0;
  }

  for (const expense of expenses) {
    if (balances[expense.paidBy] === undefined) {
      balances[expense.paidBy] = 0;
    }
    balances[expense.paidBy] += expense.amount;

    const { split } = expense;

    switch (split.mode) {
      case 'equal': {
        const sharePerBeneficiary = expense.amount / split.beneficiaries.length;
        for (const beneficiaryId of split.beneficiaries) {
          if (balances[beneficiaryId] === undefined) {
            balances[beneficiaryId] = 0;
          }
          balances[beneficiaryId] -= sharePerBeneficiary;
        }
        break;
      }

      case 'weighted': {
        const totalWeight = Object.values(split.weights).reduce(
          (sum, weight) => sum + weight,
          0,
        );
        for (const [beneficiaryId, weight] of Object.entries(split.weights)) {
          if (balances[beneficiaryId] === undefined) {
            balances[beneficiaryId] = 0;
          }
          balances[beneficiaryId] -= expense.amount * (weight / totalWeight);
        }
        break;
      }

      case 'percentage': {
        for (const [beneficiaryId, percentage] of Object.entries(
          split.percentages,
        )) {
          if (balances[beneficiaryId] === undefined) {
            balances[beneficiaryId] = 0;
          }
          balances[beneficiaryId] -= expense.amount * (percentage / 100);
        }
        break;
      }
    }
  }

  return balances;
}
