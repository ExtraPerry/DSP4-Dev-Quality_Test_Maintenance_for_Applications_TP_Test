import { type Page, type Locator } from '@playwright/test';

export class GroupPage {
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async addExpense(description: string, amount: number, paidByName: string) {
    await this.page.getByRole('button', { name: 'Ajouter une dépense' }).click();

    const dialog = this.page.getByRole('dialog', { name: 'Ajouter une dépense' });
    await dialog.getByLabel('Description').fill(description);
    await dialog.getByLabel('Montant').fill(amount.toString());
    await dialog.getByLabel('Payé par').selectOption({ label: paidByName });
    await dialog.getByRole('button', { name: 'Ajouter' }).click();
  }

  getExpenseTable(): Locator {
    return this.page.getByRole('table', { name: 'Liste des dépenses' });
  }

  getExpenseRow(description: string): Locator {
    return this.getExpenseTable().getByRole('row').filter({ hasText: description });
  }

  getBalanceTable(): Locator {
    return this.page.getByRole('table', { name: 'Soldes des membres' });
  }

  getMemberBalanceRow(memberName: string): Locator {
    return this.getBalanceTable().getByRole('row').filter({ hasText: memberName });
  }

  getSettlementTable(): Locator {
    return this.page.getByRole('table', { name: 'Règlements' });
  }

  getSettleButtons(): Locator {
    return this.getSettlementTable().getByRole('button', { name: 'Régler' });
  }

  async settleFirst() {
    await this.getSettleButtons().first().click();
  }
}
