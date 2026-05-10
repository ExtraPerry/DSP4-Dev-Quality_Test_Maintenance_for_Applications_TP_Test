# Analyse des mutations

## Score initial
- balances.ts : 85.71% (36 killed / 42 total — 3 survived, 3 no coverage)
- simplify.ts : 70.83% (28 killed, 6 timeout / 50 total — 14 survived, 2 errors)
- **Global : 77.78%**

## Score final
- balances.ts : **100.00%** (42 killed / 42 total — 0 survived)
- simplify.ts : **93.75%** (39 killed, 6 timeout / 50 total — 3 survived, 2 errors)
- **Global : 96.67%**

## Tests ajoutés pour tuer les mutants

### balances.test.ts (+3 tests)
1. **Payer not in group** — exercice du guard `if (balances[expense.paidBy] === undefined)` (ligne 20) avec un payeur absent de `group.members`. Tue les 2 mutants (BlockStatement vide + ConditionalExpression `if(false)`) et les 3 NoCoverage associés.
2. **Weighted split with non-group beneficiary** — exercice du guard ligne 45 dans le case `weighted`. Tue les 2 mutants correspondants.
3. **Percentage split with non-group beneficiary** — exercice du guard ligne 57 dans le case `percentage`. Tue les 2 mutants correspondants.

### simplify.test.ts (+3 tests)
1. **Sort order determines pairing** (`{ c: 5, b: 15, a: 25, d: -10, e: -15, f: -20 }`) — les clés sont en ordre croissant d'insertion, ce qui diverge du tri descendant. Sans tri, l'algorithme produit 4 settlements au lieu de 5. Tue les 6 mutants de sort (remove sort, `() => undefined`, `b + a` pour creditors et debtors).
2. **Rounding dust — creditor residue** (`{ a: 100/3, b: -50/3, c: -50/3 }`) — les décimales répétitives créent une asymétrie d'arrondi : après processing, un créditeur conserve 0.01 de résidu alors que les débiteurs sont soldés. Tue les mutants `creditorIndex <= creditors.length`, `true && debtors...`, et `||`.
3. **Rounding dust — debtor residue** (`{ a: 50/3, b: 50/3, c: -100/3 }`) — cas miroir : un débiteur conserve 0.01 de résidu. Tue les mutants `debtorIndex <= debtors.length`, `creditors... && true`, et `||`.

## Mutants survivants après amélioration

### Mutant 1 : EqualityOperator `> 0` → `>= 0`
- Fichier : simplify.ts:26
- Mutation : `if (amount > 0)` → `if (amount >= 0)`
- Pourquoi il survit : **Mutant équivalent.** Avec `>= 0`, les membres à solde nul sont ajoutés aux créditeurs avec un montant de 0. Dans l'algorithme greedy, ces créditeurs à montant nul ne sont jamais atteints dans la boucle `while` (les débiteurs sont entièrement soldés par les créditeurs non-nuls avant), ou bien ils produiraient un settlement de montant 0 via `Math.min(0, x) = 0`. Le résultat final est identique pour toute entrée valide (soldes équilibrés).
- Décision : **Accepté** — mutant équivalent, impossible à tuer.

### Mutant 2 : ConditionalExpression `amount < 0` → `true`
- Fichier : simplify.ts:28
- Mutation : `else if (amount < 0)` → `else if (true)`
- Pourquoi il survit : **Mutant équivalent.** Avec `true`, tout montant non positif (y compris 0) est ajouté aux débiteurs avec `amount: -amount`. Pour les membres à solde 0, cela donne `amount: 0`, qui ne génère aucun settlement significatif. La branche `else if` n'est atteinte que si `amount > 0` est faux, donc seuls les montants `<= 0` y entrent. Les montants 0 ajoutés aux débiteurs sont inoffensifs (jamais traités ou produisant des transfers de montant 0).
- Décision : **Accepté** — mutant équivalent, impossible à tuer.

### Mutant 3 : EqualityOperator `< 0` → `<= 0`
- Fichier : simplify.ts:28
- Mutation : `else if (amount < 0)` → `else if (amount <= 0)`
- Pourquoi il survit : **Mutant équivalent.** Même raisonnement que le mutant 2 : les membres à solde 0 ajoutés aux débiteurs avec `amount: 0` ne modifient jamais le résultat. Ils sont triés en fin de liste (plus petit montant) et la boucle se termine avant de les atteindre, car tous les créditeurs sont déjà soldés.
- Décision : **Accepté** — mutant équivalent, impossible à tuer.
