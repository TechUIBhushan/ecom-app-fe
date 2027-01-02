import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

export async function panelLogin(page: Page, email: string, password: string, path = '/panel') {
  page.setDefaultTimeout(10000);
  page.on('dialog', (dialog) => dialog.accept());
  await page.setViewportSize({ width: 320, height: 920 });
  await page.goto(path);
  await expect(page).toHaveURL(/login\?next=/);
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.locator('[type=submit]').click();
  await expect(page).toHaveURL(path);
}

export async function checkPanel(page: Page, name?: string) {
  await expect(page.getByText('Loading…', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
  if (name) await page.screenshot({ path: test.info().outputPath(name + '.png'), fullPage: true });
}
