import { expect, type Page, test } from '@playwright/test';

async function checkInTokyo(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '歡迎登機，或者取消登機。' })).toBeVisible();
  await page.getByLabel('贊助人稱呼（選填）').fill('測試乘客');
  await page.getByRole('button', { name: '東京', exact: true }).click();
  await page.getByRole('button', { name: '辦理登機' }).click();
  await expect(page.getByRole('heading', { name: '尊貴贊助人 · 測試乘客' })).toBeVisible();
}

async function skipCheckIn(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: '跳過，直接入閘' }).click();
  await expect(page.getByRole('heading', { name: '尊貴贊助人', exact: true })).toBeVisible();
}

async function addLoss(page: Page, amount: string) {
  await page.getByRole('link', { name: '飛行紀錄' }).click();
  await page.getByRole('button', { name: '＋ 記一筆' }).click();
  await page.getByRole('button', { name: '輸', exact: true }).click();
  await page.getByLabel('金額（HK$）').fill(amount);
  await page.getByRole('button', { name: '儲存' }).click();
  await expect(page.getByTestId('record-list')).toContainText(amount);
}

test('check-in, add, edit and delete a record keeps home in sync', async ({ page }) => {
  await checkInTokyo(page);
  await addLoss(page, '16,000');

  await page.getByRole('link', { name: '首頁' }).click();
  await expect(page.getByTestId('pass-amount')).toHaveText('HK$16,000');
  await expect(page.getByTestId('pass-trips')).toHaveText('2 次'); // 東京 HK$8,000
  await expect(page.getByTestId('pass-status')).toHaveText('CANCELLED');

  // 修改為贏：淨損失歸零，不顯示負數旅行
  await page.getByRole('link', { name: '飛行紀錄' }).click();
  await page.getByTestId('record-list').getByRole('button').first().click();
  await page.getByRole('button', { name: '贏', exact: true }).click();
  await page.getByRole('button', { name: '更新' }).click();
  await page.getByRole('link', { name: '首頁' }).click();
  await expect(page.getByTestId('pass-amount')).toHaveText('HK$0');
  await expect(page.getByTestId('pass-trips')).toHaveText('0 次');

  // 刪除需確認
  await page.getByRole('link', { name: '飛行紀錄' }).click();
  await page.getByTestId('record-list').getByRole('button').first().click();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: '刪除' }).click();
  await expect(page.getByText('呢段時間未有紀錄。')).toBeVisible();

  // 預測只顯示推算，不影響紀錄
  await page.getByRole('link', { name: '旅行' }).click();
  await page.getByLabel('假設每月淨輸贏（HK$）').fill('2000');
  await expect(page.getByTestId('forecast-total')).toHaveText('HK$24,000');
  await expect(page.getByTestId('forecast-summary')).toContainText(
    '第 1 程東京預計 4 個月後取消（而家已取消 0 程）',
  );
  await expect(page.getByTestId('forecast-schedule')).toContainText('第 3 程');

  // 淨贏：推算線跌穿零，賺返旅費
  await page.getByRole('button', { name: '淨贏', exact: true }).click();
  await expect(page.getByTestId('forecast-total')).toHaveText('HK$24,000');
  await expect(page.getByTestId('forecast-summary')).toContainText('4 個月後賺到第 1 程東京');
  await expect(page.getByTestId('forecast-schedule')).toContainText('賺第 3 程');
});

test('works offline after first load and keeps data after reload', async ({ page, context }) => {
  await skipCheckIn(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // 由 Service Worker 接管
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await addLoss(page, '350');

  await page.reload();
  await expect(page.getByTestId('record-list')).toContainText('350');
  await context.setOffline(false);
});

test('old URLs redirect to flight log and pages fit 375–430px without sideways scroll', async ({
  page,
}) => {
  await checkInTokyo(page);
  await addLoss(page, '1,234.50');
  await page.goto('/#/records');
  await expect(page.getByRole('heading', { name: '飛行紀錄' })).toBeVisible();

  for (const width of [375, 390, 402, 430]) {
    await page.setViewportSize({ width, height: 844 });
    for (const hash of ['#/', '#/trips', '#/game', '#/log', '#/settings']) {
      await page.goto(`/${hash}`);
      await page.waitForLoadState('networkidle');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `${hash} @ ${width}px`).toBeLessThanOrEqual(0);
    }
  }
});

test('quick calculator shows Hong Kong and Taiwan payouts', async ({ page }) => {
  await skipCheckIn(page);
  await page.getByRole('link', { name: '牌局' }).click();
  await page.getByRole('button', { name: '快速計數' }).click();
  const sheet = page.getByRole('dialog');
  // 五一、半辣上、全銃（預設），3 番出銃：出銃者付 HK$16
  await sheet.getByRole('button', { name: '3', exact: true }).click();
  const result = sheet.locator('.game-result');
  await expect(result).toContainText('出銃者付');
  await expect(result).toContainText('16');
  // 超過爆棚：以 10 番計
  await sheet.getByRole('button', { name: '10', exact: true }).click();
  await sheet.getByRole('button', { name: '番加一' }).click();
  await expect(result).toContainText('已爆棚，以 10 番計');
  await sheet.getByRole('button', { name: '3', exact: true }).click();
  // 規則預設收合；展開後改半銃：其他兩家各付 HK$4
  await sheet.getByText('更改').click();
  await sheet.getByRole('button', { name: '半銃' }).click();
  await expect(result).toContainText('其他兩家各付');
  // 台灣：100/20，3 台放槍 = NT$160
  await sheet.getByRole('button', { name: '台灣麻將' }).click();
  await expect(result).toContainText('放槍者付');
  await expect(result).toContainText('160');
});

test('four-player game: score, draw, undo, autosave, settle and finish', async ({ page }) => {
  page.on('dialog', (d) => d.accept());
  await skipCheckIn(page);
  await page.getByRole('link', { name: '牌局' }).click();
  await page.getByRole('button', { name: '邊位係我？丁' }).click();
  await page.getByRole('button', { name: '開始牌局' }).click();
  await expect(page.getByText(/點食糊玩家記分/)).toBeVisible();

  // 香港預設：五一、半辣上、全銃；乙食丙 3 番 → 丙付 HK$16
  await page.getByRole('button', { name: /乙/ }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: '丙' }).click();
  await expect(sheet).toContainText('加總 = 0');
  await sheet.getByRole('button', { name: '確認本局' }).click();
  await expect(page.getByRole('button', { name: /乙/ })).toContainText('+16');
  await expect(page.getByRole('button', { name: /丙/ })).toContainText('−16');

  await page.getByRole('button', { name: '流局' }).click();
  await expect(page.locator('.game-log')).toContainText('流局');
  await page.getByRole('button', { name: '撤銷上一局' }).click();
  await expect(page.locator('.game-log')).not.toContainText('流局');

  await page.reload();
  await expect(page.getByRole('button', { name: /乙/ })).toContainText('+16');

  // 換位：甲 ⇄ 乙，累計輸贏跟玩家
  await page.getByRole('button', { name: '換位' }).click();
  const swap = page.getByRole('dialog');
  await swap.getByRole('button', { name: /甲/ }).click();
  await swap.getByRole('button', { name: /乙/ }).click();
  await swap.getByRole('button', { name: '交換座位' }).click();
  await expect(page.locator('.game-log')).toContainText('換位：甲 ⇄ 乙');
  await expect(page.getByRole('button', { name: /乙/ })).toContainText('+16');

  await page.getByRole('link', { name: '找數' }).click();
  await expect(page.getByRole('heading', { name: '機艙結算' })).toBeVisible();
  await expect(page.getByText('丙 → 乙')).toBeVisible();
  await page.getByRole('button', { name: '結束牌局' }).click();
  // 結束後牌局分頁回到開局
  await expect(page.getByRole('button', { name: '開始牌局' })).toBeVisible();
});
