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
  const sheet = page.getByRole('dialog', { name: '快速計數' });
  // 五一、半辣上、全銃（預設），3 番出銃：出銃者付 HK$16
  await sheet.getByRole('button', { name: '3', exact: true }).click();
  const result = sheet.locator('.game-result');
  await expect(result).toContainText('出銃者付');
  await expect(result).toContainText('16');
  // 番數格：一行四格，最後一格「10+」= 爆棚
  await sheet.getByRole('button', { name: '10+', exact: true }).click();
  await expect(result).toContainText('已爆棚，以 10 番計');
  await sheet.getByRole('button', { name: '3', exact: true }).click();
  // 規則預設收合；展開後改半銃：其他兩家各付 HK$4
  await sheet.getByText('更改').click();
  // 預設玩法：一二蚊 半辣上 → 3 番出銃 HK$32（撳後收合）
  await sheet.getByRole('button', { name: /^一二蚊 半辣上/ }).click();
  await expect(result).toContainText('32');
  await sheet.getByText('更改').click();
  await sheet.getByRole('button', { name: /^五一 半辣上/ }).click();
  await sheet.getByText('更改').click();
  await sheet.getByRole('button', { name: '自訂玩法' }).click();
  await sheet.getByRole('button', { name: '半銃' }).click();
  await expect(result).toContainText('其他兩家各付');
  // 台灣（港式）：底 10、每番 2，10 番放槍 = 10 + 10 × 2 = 30
  await sheet.getByRole('button', { name: '台灣麻將' }).click();
  await sheet.getByRole('spinbutton', { name: '番' }).fill('10');
  await expect(result).toContainText('放槍者付');
  await expect(result).toContainText('30');
});

test('four-player game: score, draw, undo, autosave, settle and finish', async ({ page }) => {
  page.on('dialog', (d) => d.accept());
  await skipCheckIn(page);
  await page.getByRole('link', { name: '牌局' }).click();
  await page.getByRole('button', { name: '邊位係我？D' }).click();
  await page.getByRole('button', { name: '開始牌局' }).click();
  await expect(page.getByRole('button', { name: '流局' })).toBeVisible();
  // 本場紀錄收埋喺功能面板
  const logHas = async (text: string, present = true) => {
    await page.getByRole('button', { name: '本場紀錄' }).click();
    const log = page.getByRole('dialog', { name: '本場紀錄' });
    await log.getByRole('button', { name: '事件', exact: true }).click();
    if (present) await expect(log).toContainText(text);
    else await expect(log).not.toContainText(text);
    await log.getByRole('button', { name: '關閉' }).click();
  };
  // 座位掣：「風位 名稱」開頭
  const seat = (name: string) =>
    page.getByRole('button', { name: new RegExp(`^[東南西北] ${name}`) });

  // 香港預設：五一、半辣上、全銃；B 食 C 3 番 → C 付 HK$16
  await seat('B').click();
  const sheet = page.getByRole('dialog');
  // 計番助手：自摸已計入槓上開花；帶入 3 番（門前清 1 + 槓上開花 2）
  await sheet.getByRole('button', { name: '計番', exact: true }).click();
  const helper = page.getByRole('dialog', { name: '計番' });
  await helper.getByRole('button', { name: /^門前清/ }).click();
  await helper.getByRole('button', { name: /^槓上開花/ }).click();
  await expect(helper.getByRole('button', { name: /^自摸/ })).toBeDisabled();
  await expect(helper).toContainText('合計 3 番');
  // 參考表：唯讀，主要牌型有牌型圖
  await helper.getByRole('button', { name: '參考表' }).click();
  await expect(helper.getByRole('img', { name: '清一色例子' })).toBeVisible();
  await helper.getByRole('button', { name: '計算' }).click();
  await helper.getByRole('button', { name: '帶入' }).click();
  await expect(sheet.getByRole('button', { name: '3', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await sheet.getByRole('button', { name: 'C', exact: true }).click();
  await expect(sheet).toContainText('加總 = 0');
  await sheet.getByRole('button', { name: '確認本局' }).click();
  await expect(seat('B')).toContainText('+16');
  await expect(seat('C')).toContainText('−16');

  await page.getByRole('button', { name: '流局' }).click();
  await logHas('流局');
  await page.getByRole('button', { name: '更多' }).click();
  await page.getByRole('button', { name: '撤銷上一局' }).click();
  await logHas('流局', false);

  await page.reload();
  await expect(seat('B')).toContainText('+16');

  // 換位：A ⇄ B，累計輸贏跟玩家
  await page.getByRole('button', { name: '更多' }).click();
  await page.getByRole('button', { name: '換位／改名' }).click();
  const swap = page.getByRole('dialog');
  await swap.getByRole('button', { name: /^[東南西北] A$/ }).click();
  await swap.getByRole('button', { name: /^[東南西北] B$/ }).click();
  await swap.getByRole('button', { name: '交換座位' }).click();
  await logHas('換位：A ⇄ B');
  await expect(seat('B')).toContainText('+16');

  // 改名：B → Ben，累計不變
  await page.getByRole('button', { name: '更多' }).click();
  await page.getByRole('button', { name: '換位／改名' }).click();
  await swap.getByLabel('B嘅新名稱').fill('Ben');
  await swap.getByRole('button', { name: '儲存名稱' }).click();
  await expect(swap).toContainText('已儲存');
  await swap.getByRole('button', { name: '關閉' }).click();
  await expect(seat('Ben')).toContainText('+16');

  await page.getByRole('link', { name: '找數' }).click();
  await expect(page.getByRole('heading', { name: '機艙結算' })).toBeVisible();
  await expect(page.getByText('C → Ben')).toBeVisible();
  // 牌桌及找數頁：375–430px 無橫向捲動
  for (const width of [375, 430]) {
    await page.setViewportSize({ width, height: 844 });
    for (const hash of ['#/game', '#/game/settle']) {
      await page.goto(`/${hash}`);
      await expect(page.getByRole('heading').first()).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `${hash} @ ${width}px`).toBeLessThanOrEqual(0);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });

  // 寫入飛行紀錄並結束（我 = D，本場打和）→ 過往牌局顯示已寫入
  await expect(page.getByText('我本場 HK$0')).toBeVisible();
  await page.getByRole('button', { name: '寫入飛行紀錄並結束牌局' }).click();
  await expect(page.getByRole('button', { name: '開始牌局' })).toBeVisible();
  await page.getByRole('button', { name: '過往牌局' }).click();
  const history = page.getByRole('dialog', { name: '過往牌局' });
  await expect(history).toContainText('已寫入飛行紀錄 ✓');
  await expect(history).toContainText('Ben +16');
  await history.getByRole('button', { name: '關閉' }).click();

  // 番數表一撳直達參考表（含牌型圖），跟隨目前揀選的玩法
  await page.getByRole('button', { name: '番數表' }).click();
  await expect(
    page.getByRole('dialog', { name: '計番' }).getByRole('img', { name: '清一色例子' }),
  ).toBeVisible();
  // 賠付表喺番數表入面（五一、半辣上、全銃：3 番出銃 HK$16）
  await page.getByRole('dialog', { name: '計番' }).getByRole('button', { name: '賠付表' }).click();
  await expect(page.getByRole('dialog', { name: '計番' }).getByRole('table')).toContainText(
    'HK$16',
  );
  await page.getByRole('dialog', { name: '計番' }).getByRole('button', { name: '關閉' }).click();

  // 牌桌「開新牌局」：每次都彈出開局視窗；沿用玩家 → 名稱預填；唔沿用玩家 → 預設 A–D
  const names = page.getByRole('dialog', { name: '四人牌局 · 開局' }).getByRole('textbox');
  const nameValues = () =>
    names.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
  await names.first().fill('Ken');
  await page.getByRole('button', { name: '開始牌局' }).click();
  await page.getByRole('button', { name: '更多' }).click();
  await page.getByRole('button', { name: '開新牌局' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '開新牌局' }).click();
  await expect(names).toHaveCount(4);
  expect(await nameValues()).toContain('Ken');
  await page.getByRole('button', { name: '開始牌局' }).click();
  await expect(page.getByRole('button', { name: '流局' })).toBeVisible();
  await page.getByRole('button', { name: '更多' }).click();
  await page.getByRole('button', { name: '開新牌局' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '沿用現有玩家' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '開新牌局' }).click();
  await expect(page.getByRole('button', { name: '開始牌局' })).toBeVisible();
  expect(await nameValues()).toEqual(['A', 'B', 'C', 'D']);

  // 未開局：揀台灣麻將 → 番數表顯示台灣（港式）番種
  await page.getByText('更改').click();
  await page.getByRole('button', { name: '台灣麻將' }).click();
  await page.getByRole('button', { name: '番數表' }).click();
  await expect(
    page.getByRole('dialog', { name: '計番' }).getByRole('img', { name: '間間胡例子' }),
  ).toBeVisible();
  await page.getByRole('dialog', { name: '計番' }).getByRole('button', { name: '關閉' }).click();
  // 台灣詐胡：預設 30 番，可以自己改
  await page.getByText('自訂玩法').click();
  await expect(page.getByText('預設 30 番（有番數上限就跟上限）。')).toBeVisible();
  await page.getByRole('button', { name: '詐胡番數加一' }).click();
  await expect(page.getByText('預設 30 番（有番數上限就跟上限）。')).toBeHidden();
});

test('擲骰定莊、牌桌擲骰、香港詐糊（賠三家爆棚）及撤銷', async ({ page }) => {
  page.on('dialog', (d) => d.accept());
  await skipCheckIn(page);
  await page.getByRole('link', { name: '牌局' }).click();

  // 開局擲骰：顯示三粒骰同總數，並揀好一位莊家
  await page.getByRole('button', { name: '擲骰定莊' }).click();
  await expect(page.getByRole('img', { name: /^骰：/ })).toBeVisible();
  await expect(page.getByText(/由東位數起 → [ABCD] 做莊/)).toBeVisible();
  await expect(page.locator('[aria-label^="起始莊家"][aria-pressed="true"]')).toHaveCount(1);
  await page.getByRole('button', { name: '開始牌局' }).click();

  // 牌桌擲骰：由莊家數起，只顯示結果
  await page.getByRole('button', { name: '擲骰' }).click();
  const dice = page.getByRole('dialog', { name: '擲骰' });
  await expect(dice).toContainText('由莊家數起');
  await dice.getByRole('button', { name: '關閉' }).click();

  // 詐糊：五一、半辣上、10 番爆棚 → C 賠每家 HK$128
  await page.getByRole('button', { name: '詐糊' }).click();
  const sheet = page.getByRole('dialog', { name: '詐糊' });
  await sheet.getByRole('button', { name: 'C', exact: true }).click();
  await expect(sheet).toContainText('−HK$384');
  await expect(sheet).toContainText('+HK$128');
  await sheet.getByRole('button', { name: '確認詐糊' }).click();
  await expect(page.getByRole('button', { name: /^[東南西北] C.* −384$/ })).toBeVisible();
  // 預設「莊不變」：局數不變
  await expect(page.getByText('第 1 局')).toBeVisible();
  await page.getByRole('button', { name: '本場紀錄' }).click();
  const logSheet = page.getByRole('dialog', { name: '本場紀錄' });
  // 預設分數表：每位玩家一欄、按圈分段
  await expect(logSheet.getByRole('table')).toContainText('東圈');
  await expect(logSheet.getByRole('table')).toContainText('−384');
  await logSheet.getByRole('button', { name: '完整', exact: true }).click();
  await expect(logSheet).toContainText('C 詐糊');
  await page.getByRole('dialog').getByRole('button', { name: '關閉' }).click();

  // 撤銷還原
  await page.getByRole('button', { name: '更多' }).click();
  await page.getByRole('button', { name: '撤銷上一局' }).click();
  await expect(page.getByRole('button', { name: /^[東南西北] C.* 0$/ })).toBeVisible();

  // 牌桌加咗掣之後 375／430px 仍然無橫向捲動
  for (const width of [375, 430]) {
    await page.setViewportSize({ width, height: 844 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, `#/game @ ${width}px`).toBeLessThanOrEqual(0);
  }
});
