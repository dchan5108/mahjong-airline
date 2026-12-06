import { expect, type Page, test } from '@playwright/test';

async function addRecord(page: Page, amount: string) {
  await page.getByRole('link', { name: '記帳' }).click();
  await page.getByRole('button', { name: '輸', exact: true }).click();
  await page.getByLabel('金額（HK$）').fill(amount);
  await page.getByRole('button', { name: '儲存' }).click();
  await expect(page.getByTestId('record-list')).toContainText(amount);
}

test('add, edit and delete a record keeps dashboard in sync', async ({ page }) => {
  await page.goto('/');
  await addRecord(page, '16,000');

  await page.getByRole('link', { name: '首頁' }).click();
  await expect(page.getByTestId('pass-amount')).toHaveText('HK$16,000');
  await expect(page.getByTestId('pass-trips')).toHaveText('2 次'); // 東京 HK$8,000
  await expect(page.getByTestId('pass-status')).toHaveText('CANCELLED');

  // 修改為贏：淨損失歸零，不顯示負數旅行
  await page.getByRole('link', { name: '記帳' }).click();
  await page.getByTestId('record-list').getByRole('button').first().click();
  await page.getByRole('button', { name: '贏', exact: true }).click();
  await page.getByRole('button', { name: '更新' }).click();
  await page.getByRole('link', { name: '首頁' }).click();
  await expect(page.getByTestId('pass-amount')).toHaveText('HK$0');
  await expect(page.getByTestId('pass-trips')).toHaveText('0 次');

  // 刪除需確認
  await page.getByRole('link', { name: '記帳' }).click();
  await page.getByTestId('record-list').getByRole('button').first().click();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: '刪除' }).click();
  await expect(page.getByText('未有紀錄。')).toBeVisible();
});

test('works offline after first load and keeps data after reload', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // 由 Service Worker 接管
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await addRecord(page, '350');

  await page.reload();
  await page.getByRole('link', { name: '記帳' }).click();
  await expect(page.getByTestId('record-list')).toContainText('350');
  await context.setOffline(false);
});
