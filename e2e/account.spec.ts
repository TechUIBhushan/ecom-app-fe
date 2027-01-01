import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { mailCode } from './mail-code';

async function check(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
}

test('customer edits persist, other sessions can be revoked, and wishlist items can be removed', async ({
  page,
  request,
}) => {
  test.skip(!process.env['LIVE_API'], 'Requires the seeded API and Mailpit');
  test.setTimeout(70000);
  page.setDefaultTimeout(10000);
  const email = randomUUID() + '@example.test',
    password = randomUUID();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  const link = (name: string) => page.getByRole('link', { name, exact: true }).click();
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/register');
  await page.locator('#name').fill('Account customer');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.locator('[type=submit]').click();
  await expect(page).toHaveURL(/verify-email$/);
  await page.locator('#token').fill(await mailCode(request, email, 'Verify your email'));
  await page.locator('#password').fill(password);
  await page.locator('[type=submit]').click();
  await expect(page.getByRole('status')).toContainText('Email verified');
  const other = await request.post('/api/v1/auth/login', { data: { email, password } });
  expect(other.status()).toBe(200);
  await page.goto('/account/sessions');
  await expect(page).toHaveURL(/login\?next=/);
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.locator('[type=submit]').click();
  await expect(page.getByText('This session')).toBeVisible();
  await check(page);
  page.on('dialog', (dialog) => dialog.accept());
  await click('Revoke session');
  await expect(page.getByText('Session revoked.')).toBeVisible();
  await page.reload();
  await expect(page.locator('article')).toHaveCount(1);
  await link('Profile');
  const name = page.getByLabel('Display name');
  await name.fill('   ');
  await click('Save profile');
  await expect(name).toBeFocused();
  await name.fill('Updated customer');
  await click('Save profile');
  await expect(page.getByText('Profile saved.')).toBeVisible();
  await page.reload();
  await expect(name).toHaveValue('Updated customer');
  await check(page);
  await link('Addresses');
  await click('Add address');
  await check(page);
  for (const [id, value] of Object.entries({
    recipient: 'Test buyer',
    phone: '9999999999',
    line1: 'Market Road',
    line2: 'Unit 4',
    city: 'Pune',
    region: 'MH',
    postalCode: '411001',
  })) {
    await page.locator('#' + id).fill(value);
  }
  await click('Save address');
  await expect(page.getByText(/Unit 4/)).toBeVisible();
  await click('Edit address');
  await page.locator('#line2').clear();
  await page.locator('#line1').fill('Station Road');
  await click('Save address');
  await expect(page.getByText(/Station Road/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Station Road/)).toBeVisible();
  await expect(page.getByText(/Unit 4/)).toHaveCount(0);
  await click('Delete address');
  await expect(page.getByText('Address deleted.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('You have no saved addresses.')).toBeVisible();
  const {
    data: [product],
  } = await (await request.get('/api/v1/products?limit=1')).json();
  await page.goto('/products/' + product.id);
  await click('Save to wishlist');
  await link('View wishlist');
  await expect(page).toHaveURL(/account\/wishlist$/);
  await expect(page.getByRole('heading', { name: product.name })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: product.name })).toBeVisible();
  await check(page);
  await click('Remove ' + product.name + ' from wishlist');
  await expect(page.getByText('Your wishlist is empty.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Your wishlist is empty.')).toBeVisible();
  await link('My reviews');
  await expect(page.getByText(/You can review products/)).toBeVisible();
  await check(page);
  expect(errors).toEqual([]);
});
