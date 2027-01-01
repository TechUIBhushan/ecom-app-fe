import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('browse the seeded catalog, change variants and navigate stores', async ({ page }) => {
  test.skip(!process.env['LIVE_API'], 'Requires storefront seed');
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.setViewportSize({ width: 1440, height: 980 });
  const response = await page.goto('/');
  expect(await response?.text()).toContain('Speckled mug');
  await expect(page.locator('article')).toHaveCount(4);
  await page.screenshot({ path: test.info().outputPath('catalog-home.png'), fullPage: true });
  async function check() {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      page.viewportSize()!.width,
    );
  }
  await check();
  await page.setViewportSize({ width: 320, height: 900 });
  await check();
  await page.getByText('Shop all products').click();
  await expect(page.locator('article')).toHaveCount(8);
  await check();
  await page.getByText('Next page').click();
  await expect(page.getByText('First page')).toBeVisible();
  await page.getByText('First page').click();
  await page.getByLabel('Category').selectOption({ label: 'Ceramics' });
  await expect(page.locator('article')).toHaveCount(2);
  await page.getByLabel('Sort by').selectOption('-name');
  await expect(page.locator('article').first()).toContainText('Terracotta');
  await page.reload();
  await expect(page.getByLabel('Sort by')).toHaveValue('-name');
  await page.getByText('Speckled mug', { exact: true }).click();
  await page.getByText(/Set of two/).click();
  await expect(page.locator('strong')).toHaveText('₹1,298');
  await check();
  await page.getByText('Visit store').click();
  await expect(page.locator('article')).toHaveCount(4);
  await check();
  const search = page.getByRole('searchbox');
  await search.fill('flask');
  await search.press('Enter');
  await expect(page.locator('article')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('article')).toContainText('Trail flask');
  await search.fill('nonexistenttestproduct');
  await search.press('Enter');
  await expect(page.getByText('No products found')).toBeVisible();
  expect(errors).toEqual([]);
});

test('catalog retries transient failures and handles empty results', async ({ page }) => {
  await page.route('**/api/v1/*', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/products'))
      return route.fulfill({ status: 503, json: { error: { code: 'UNAVAILABLE' } } });
    return route.fulfill({ json: { data: [], meta: {} } });
  });
  await page.goto('/status');
  await page.getByRole('link', { name: 'Shop all', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Unable to load');
  await page.route('**/api/v1/products*', (route) =>
    route.fulfill({ json: { data: [], meta: {} } }),
  );
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('No products found')).toBeVisible();
});
