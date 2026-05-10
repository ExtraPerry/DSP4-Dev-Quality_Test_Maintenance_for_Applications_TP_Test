import { test, expect } from '@playwright/test';
import { HomePage } from './pages/home.page';
import { GroupPage } from './pages/group.page';

const TEST_MEMBERS = [
  'Alice <alice@test.com>',
  'Bob <bob@test.com>',
  'Charlie <charlie@test.com>',
];

test.describe('Splitto E2E', () => {
  let homePage: HomePage;
  let groupPage: GroupPage;

  test.beforeEach(async ({ page }) => {
    await page.request.post('/_test/reset');
    homePage = new HomePage(page);
    groupPage = new GroupPage(page);
    await homePage.goto();
  });

  test('create a group with 3 members', async () => {
    await homePage.createGroup('Vacances', 'EUR', TEST_MEMBERS);

    await expect(homePage.getGroupCard('Vacances')).toBeVisible();
    await expect(homePage.getGroupCard('Vacances')).toContainText('EUR');
  });

  test('add an expense to a group', async () => {
    await homePage.createGroup('Vacances', 'EUR', TEST_MEMBERS);
    await homePage.openGroup('Vacances');

    await groupPage.addExpense('Restaurant', 30, 'Alice');

    await expect(groupPage.getExpenseRow('Restaurant')).toBeVisible();
    await expect(groupPage.getExpenseRow('Restaurant')).toContainText('30.00');
    await expect(groupPage.getExpenseRow('Restaurant')).toContainText('Alice');
  });

  test('view updated balances after adding an expense', async () => {
    await homePage.createGroup('Vacances', 'EUR', TEST_MEMBERS);
    await homePage.openGroup('Vacances');

    await groupPage.addExpense('Restaurant', 30, 'Alice');

    await expect(groupPage.getMemberBalanceRow('Alice')).toContainText('20.00 EUR');
    await expect(groupPage.getMemberBalanceRow('Bob')).toContainText('-10.00 EUR');
    await expect(groupPage.getMemberBalanceRow('Charlie')).toContainText('-10.00 EUR');
  });

  test('mark a settlement as settled', async ({ page }) => {
    await homePage.createGroup('Vacances', 'EUR', TEST_MEMBERS);
    await homePage.openGroup('Vacances');

    await groupPage.addExpense('Restaurant', 30, 'Alice');

    await expect(groupPage.getSettleButtons()).toHaveCount(2);

    await groupPage.settleFirst();

    await expect(
      page.getByRole('alert').filter({ hasText: 'Règlement marqué comme effectué' }),
    ).toBeVisible();
    await expect(groupPage.getSettleButtons()).toHaveCount(1);
  });
});
