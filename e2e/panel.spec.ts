import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { panelLogin, checkPanel } from './panel';

test('store owners can manage a draft store, products, stock, coupons and staff access', async ({
  page,
  browser,
  request,
}) => {
  const password = process.env['OWNER_PASSWORD'];
  const clerkPassword = process.env['CUSTOMER_PASSWORD'];
  const dir = process.env['ECOM_API_DIR'];
  test.skip(
    !process.env['LIVE_API'] || !password || !clerkPassword || !dir,
    'Requires live storefront seed and backend media',
  );
  test.setTimeout(120000);
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  const nav = page.getByRole('navigation', { name: 'Store panel' });
  const link = (name: string) => nav.getByRole('link', { name, exact: true }).click();
  const fill = (name: string, value: string) => page.getByLabel(name, { exact: true }).fill(value);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await panelLogin(page, 'owner@example.test', password!);
  await expect(page.getByRole('heading', { name: 'Store panel' })).toBeVisible();
  await checkPanel(page);
  await page.getByText('New store', { exact: true }).click();
  const slug = 'shop-' + randomUUID();
  await fill('Store name', 'Field Workshop');
  await fill('Store slug', slug);
  await fill('Shipping fee (₹)', '19.50');
  await click('Create store');
  await expect(page.getByText('Net sales')).toBeVisible();
  const path = new URL(page.url()).pathname.replace('/dashboard', '');
  await checkPanel(page, 'dashboard-mobile');
  await page.setViewportSize({ width: 1440, height: 900 });
  await checkPanel(page, 'dashboard');
  await page.setViewportSize({ width: 320, height: 920 });
  await link('Warehouses');
  for (const name of ['Main', 'Annex']) {
    await click('Add warehouse');
    await fill('Warehouse name', name);
    for (const [id, value] of Object.entries({
      recipient: 'Dispatch',
      phone: '9999999999',
      line1: '42 Market Road',
      city: 'Pune',
      region: 'Maharashtra',
      postalCode: '411001',
    }))
      await page.locator('#' + id).fill(value);
    await click('Save address');
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  }
  await page.reload();
  await expect(page.getByRole('article')).toHaveCount(2);
  await checkPanel(page);
  await link('Products');
  await click('New product');
  await fill('Product name', 'Travel mug');
  await fill('Description', 'Insulated steel mug');
  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption({ index: 1 });
  await page.getByRole('combobox', { name: 'Brand', exact: true }).selectOption({ index: 1 });
  await checkPanel(page);
  await click('Save product');
  await click('Add variant');
  await fill('SKU', 'MUG-1');
  await fill('Variant label', 'Steel');
  await fill('Price (₹)', '299.50');
  await click('Save variant');
  await expect(page.getByText('Steel · MUG-1')).toBeVisible();
  await page.getByText('Add image', { exact: true }).click();
  await page.getByLabel('Product image').setInputFiles(join(dir!, 'media/item-1.webp'));
  await fill('Image description', 'Steel mug');
  await click('Upload image');
  await expect(page.getByText('Steel mug', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Steel mug', { exact: true })).toBeVisible();
  await click('Remove image 1');
  await expect(page.getByText('Image removed.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Steel · MUG-1')).toBeVisible();
  await expect(page.getByText('Steel mug', { exact: true })).toHaveCount(0);
  await click('Manage stock');
  await page
    .getByRole('combobox', { name: 'Warehouse', exact: true })
    .selectOption({ label: 'Main' });
  await fill('Units', '6');
  await fill('Reason', 'Opening count');
  await click('Save adjustment');
  await expect(page.getByText('In stock', { exact: true })).toBeVisible();
  await click('Archive product');
  await expect(page.getByRole('alert')).toContainText('Check for remaining products');
  await checkPanel(page);
  await link('Inventory');
  await page.getByText('Edit reorder point').click();
  await fill('Reorder point', '4');
  await click('Save threshold');
  await expect(page.getByText('Reorder point updated.')).toBeVisible();
  await page.getByText('Transfer stock', { exact: true }).click();
  await page.getByLabel('Destination').selectOption({ label: 'Annex' });
  await fill('Units', '2');
  await click('Transfer units');
  await expect(page.getByRole('article')).toHaveCount(2);
  await page.reload();
  const balance = (name: string) =>
    page
      .getByRole('article')
      .filter({ has: page.getByRole('paragraph').filter({ hasText: name }) });
  await expect(balance('Main').getByRole('definition').first()).toHaveText('4');
  await expect(balance('Annex').getByRole('definition').first()).toHaveText('2');
  await checkPanel(page, 'inventory-mobile');
  await page.getByRole('combobox', { name: 'Stock level' }).selectOption('low');
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(balance('Main').getByText('Low stock')).toBeVisible();
  await click('Stock movements');
  await expect(page.getByText('TRANSFER_IN')).toBeVisible();
  await link('Coupons');
  await click('New coupon');
  await fill('Code', 'TEST10');
  await fill('Discount (%)', '10');
  await fill('Starts (UTC)', '2026-01-01T12:00');
  await fill('Ends (UTC)', '2029-01-01T12:00');
  await checkPanel(page);
  await click('Save coupon');
  await expect(page.getByText('TEST10')).toBeVisible();
  await page.reload();
  await click('Edit coupon');
  await fill('Discount (%)', '15');
  await click('Save coupon');
  await expect(page.getByText('15% off')).toBeVisible();
  await page.reload();
  await expect(page.getByText('15% off')).toBeVisible();
  await click('Delete coupon');
  await expect(page.getByText('No coupons found.')).toBeVisible();
  const customer = await request.post('/api/v1/auth/login', {
    data: { email: 'customer@example.test', password: clerkPassword },
  });
  expect(customer.status()).toBe(200);
  const userId = (await customer.json()).data.user.id;
  await link('Staff');
  await fill('User ID', userId);
  await click('Add staff');
  await expect(page.getByText(userId)).toBeVisible();
  await checkPanel(page);
  const clerk = await browser.newPage({ reducedMotion: 'reduce' });
  await panelLogin(clerk, 'customer@example.test', clerkPassword!, path + '/orders');
  await expect(clerk.getByRole('heading', { name: 'Store orders' })).toBeVisible();
  await expect(clerk.getByRole('link', { name: 'Staff' })).toHaveCount(0);
  await clerk.goto(path + '/products');
  await expect(clerk.getByText('Travel mug')).toBeVisible();
  await expect(clerk.getByRole('button', { name: 'New product' })).toHaveCount(0);
  await clerk.goto(path + '/staff');
  await expect(clerk).toHaveURL(/forbidden$/);
  await click('Make manager');
  await expect(page.getByRole('button', { name: 'Make clerk' })).toBeVisible();
  await clerk.goto(path + '/dashboard');
  await expect(clerk.getByText('Net sales')).toBeVisible();
  await click('Remove staff');
  await expect(page.getByText(userId)).toHaveCount(0);
  await clerk.reload();
  await expect(clerk).toHaveURL(/forbidden$/);
  await clerk.close();
  await link('Inventory');
  for (const [name, units] of [
    ['Main', '4'],
    ['Annex', '2'],
  ]) {
    const item = balance(name);
    await item.getByRole('button', { name: 'Adjust stock' }).click();
    await item.getByRole('combobox', { name: 'Action' }).selectOption('remove');
    await item.getByRole('spinbutton', { name: 'Units' }).fill(units);
    await item.getByLabel('Reason').fill('Close test store');
    await item.getByRole('button', { name: 'Save adjustment' }).click();
    await expect(item.getByRole('definition').first()).toHaveText('0');
  }
  await link('Products');
  await click('Archive variant');
  await expect(page.getByText('No variants yet.')).toBeVisible();
  await click('Archive product');
  await expect(page.getByText('No products found.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('No products found.')).toBeVisible();
  await link('Warehouses');
  await page.getByRole('button', { name: 'Delete warehouse' }).first().click();
  await expect(page.getByRole('article')).toHaveCount(1);
  await click('Delete warehouse');
  await expect(page.getByText('No warehouses yet.')).toBeVisible();
  await link('Settings');
  await fill('Store name', 'Workshop archive');
  await click('Save store');
  await expect(page.getByRole('heading', { name: 'Workshop archive' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Workshop archive' })).toBeVisible();
  await link('Settings');
  await click('Delete store');
  await expect(page).toHaveURL('/panel');
  await page.goto(path + '/dashboard');
  await expect(page).toHaveURL(/forbidden$/);
  expect(errors).toEqual([]);
});
