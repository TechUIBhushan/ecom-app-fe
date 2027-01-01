import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

for (const width of [320, 1440]) {
  test('status and theme at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    if (!process.env['LIVE_API']) {
      await page.route('**/api/v1/*', (route) =>
        route.fulfill({
          json: { data: { status: route.request().url().endsWith('/ready') ? 'READY' : 'UP' } },
        }),
      );
    }
    const response = await page.goto('/status');
    expect(response?.headers()['content-security-policy']).toContain("script-src 'self'");
    expect(await response?.text()).toContain('System status');
    await expect(page.getByRole('heading', { name: 'All systems operational' })).toBeVisible();
    for (const theme of ['light', 'dark']) {
      if (theme === 'dark') await page.getByRole('button', { name: 'Dark theme' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      if (process.env['LIVE_API']) {
        await page.screenshot({
          path: test.info().outputPath(theme + '-' + width + '.png'),
          fullPage: true,
          animations: 'disabled',
        });
      }
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(({ id, nodes }) => ({ id, nodes: nodes.map((n) => n.failureSummary) })),
      ).toEqual([]);
    }
    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect(page.getByRole('heading', { name: 'All systems operational' })).toBeVisible();
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(errors).toEqual([]);
  });
}
test('unknown routes return HTTP 404 with keyboard access to main', async ({ page }) => {
  const response = await page.goto('/missing');
  expect(response?.status()).toBe(404);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
});
