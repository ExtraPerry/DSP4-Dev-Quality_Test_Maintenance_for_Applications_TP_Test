import { type Page, type Locator } from '@playwright/test';

export class HomePage {
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto('/');
  }

  async createGroup(name: string, currency: string, members: string[]) {
    await this.page.getByRole('button', { name: 'Nouveau groupe' }).click();

    const dialog = this.page.getByRole('dialog', { name: 'Créer un groupe' });
    await dialog.getByLabel('Nom du groupe').fill(name);
    await dialog.getByLabel('Devise').selectOption(currency);
    await dialog.getByLabel(/Membres/).fill(members.join('\n'));
    await dialog.getByRole('button', { name: 'Créer' }).click();
  }

  getGroupCard(groupName: string): Locator {
    return this.page.getByRole('listitem').filter({ hasText: groupName });
  }

  async openGroup(groupName: string) {
    await this.getGroupCard(groupName).click();
  }
}
