import { expect, test, type Page, type APIRequestContext } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { checkPanel, panelLogin } from './panel';

export async function verifyCustomerOrders(
  page: Page,
  request: APIRequestContext,
  ownerPassword: string,
) {
  page.setDefaultTimeout(10000);
  const signIn = await request.post('/api/v1/auth/login', {
    data: { email: 'owner@example.test', password: ownerPassword },
  });
  expect(signIn.status()).toBe(200);
  const headers = { Authorization: 'Bearer ' + (await signIn.json()).data.accessToken };
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  const link = (name: string) => page.getByRole('link', { name, exact: true }).click();
  const check = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
  };
  await link('View orders');
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('CONFIRMED');
  await expect(page.locator('article')).toHaveCount(2);
  await check();
  await page.getByRole('link', { name: 'View order' }).first().click();
  await link('View invoice');
  await expect(page.getByText(/Payment reference/)).toBeVisible();
  await check();
  await link('Back to order');
  await page.getByText('Cancel order', { exact: true }).click();
  await page.getByLabel('Reason').fill('Changed my mind');
  await click('Confirm cancellation');
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Cancellation reason/)).toBeVisible();
  await link('All orders');
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('CONFIRMED');
  await expect(page.locator('article')).toHaveCount(1);
  const orderResponse = page.waitForResponse((r) =>
    /\/api\/v1\/orders\/[a-f0-9]{24}$/.test(r.url()),
  );
  await link('View order');
  const { data: order } = await (await orderResponse).json();
  const base = '/api/v1/stores/' + order.store;
  const storePath = '/panel/' + order.store;
  const stock = async () => {
    const response = await request.get(base + '/inventory/' + order.lines[0].variant, { headers });
    expect(response.status()).toBe(200);
    const { data } = await response.json();
    return data.reduce(
      (total: number, row: { available: number; reserved: number }) =>
        total + row.available + row.reserved,
      0,
    );
  };
  const before = await stock();
  const sellerContext = await page
    .context()
    .browser()!
    .newContext({ baseURL: new URL(page.url()).origin, reducedMotion: 'reduce' });
  const seller = await sellerContext.newPage();
  await panelLogin(seller, 'owner@example.test', ownerPassword, storePath + '/orders');
  const action = (name: string) => seller.getByRole('button', { name, exact: true }).click();
  await seller.getByRole('combobox', { name: 'Status', exact: true }).selectOption('CONFIRMED');
  await seller.getByRole('link', { name: 'Order ' + order.id }).click();
  await action('Mark packed');
  await expect(seller.getByLabel('Carrier')).toBeVisible();
  await checkPanel(seller, 'pack-mobile');
  const tracking = randomUUID();
  await seller.getByLabel('Carrier').fill('Local');
  await seller.getByLabel('Tracking number').fill(tracking);
  await action('Dispatch order');
  await expect(seller.getByText(new RegExp(tracking))).toBeVisible();
  await seller.reload();
  for (const status of ['IN_TRANSIT', 'DELIVERED']) {
    await action(status === 'IN_TRANSIT' ? 'Mark in transit' : 'Mark delivered');
    await expect(
      seller.getByText(status === 'IN_TRANSIT' ? /In Transit ·/ : /Delivered ·/),
    ).toBeVisible();
    await click('Refresh status');
    await expect(
      page.getByText(new RegExp(status === 'IN_TRANSIT' ? 'In Transit' : 'Delivered ·')),
    ).toBeVisible();
  }
  expect(await stock()).toBe(before - order.lines[0].quantity);
  await page.reload();
  await expect(page.getByText(new RegExp(tracking))).toBeVisible();
  await check();
  await page.screenshot({ path: test.info().outputPath('order-mobile.png'), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({ path: test.info().outputPath('order.png'), fullPage: true });
  await page.setViewportSize({ width: 320, height: 920 });
  await page.getByText('Request a return', { exact: true }).click();
  await page.getByLabel('Reason').fill('Wrong size');
  await click('Submit return');
  await expect(page.getByText('Requested', { exact: true })).toBeVisible();
  await page.reload();
  await click('Refund details');
  await expect(page.getByText(/Refund · Not Requested/)).toBeVisible();
  await check();
  await seller.getByRole('link', { name: 'Returns', exact: true }).click();
  const row = seller.locator('article').filter({ hasText: order.id });
  const decide = (name: string) => row.getByRole('button', { name }).click();
  await decide('Approve return');
  await expect(row.getByText('Approved', { exact: true })).toBeVisible();
  await seller.reload();
  await decide('Receive for inspection');
  await expect(row.getByText('Received', { exact: true })).toBeVisible();
  await checkPanel(seller);
  await decide('Issue refund');
  await expect(row.getByText(/Refund · (Pending|Settled)/)).toBeVisible();
  await seller.reload();
  await expect(row.getByText(/Refund · (Pending|Settled)/)).toBeVisible();
  await sellerContext.close();
  await page.reload();
  await click('Refund details');
  await expect(page.getByText(/Refund · (Pending|Settled)/)).toBeVisible();
  await link('Order ' + order.id);
  await expect(page.getByText('View returns')).toBeVisible();
  await link(order.lines[0].name);
  await click('Write a review');
  await page.getByLabel('Rating').selectOption('4');
  await page.getByLabel('Your review').fill('A verified purchase ' + order.id);
  await click('Post review');
  await expect(page.getByText('A verified purchase ' + order.id)).toBeVisible();
  await link('My reviews');
  await click('Edit review');
  await page.getByLabel('Your review').fill('Edited review');
  await click('Save review');
  await expect(page.getByText('Edited review')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Edited review')).toBeVisible();
  await check();
  page.once('dialog', (dialog) => dialog.accept());
  await click('Delete review');
  await expect(page.getByText(/You can review products/)).toBeVisible();
  await link('Notifications');
  await page.getByRole('button', { name: 'Mark as read', exact: true }).first().click();
  await expect(page.getByText('Notification read.')).toBeVisible();
  await click('Mark all as read');
  await expect(page.getByText('All notifications read.')).toBeVisible();
  await page.reload();
  await page.getByLabel('Unread only').check();
  await expect(page.getByText('You’re all caught up.')).toBeVisible();
  await check();
  await page.goto('/account/orders/' + order.id);
  await click('Reorder into bag');
  await expect(page).toHaveURL(/\/cart$/);
  await page.reload();
  await expect(page.getByRole('spinbutton', { name: new RegExp(order.lines[0].name) })).toHaveValue(
    String(order.lines[0].quantity),
  );
}
