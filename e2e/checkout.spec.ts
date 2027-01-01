import { verifyCustomerOrders } from './customer-orders';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mailCode } from './mail-code';

const simulate = promisify(execFile);
const apiDir = process.env['ECOM_API_DIR'];

test('persistent multi-store bag, address, order reservation and payment outcomes', async ({
  page,
  request,
}) => {
  test.skip(
    !process.env['LIVE_API'] || !apiDir,
    'Requires the local API checkout and payment simulator',
  );
  test.setTimeout(150000);
  await page.setViewportSize({ width: 320, height: 920 });
  const email = randomUUID() + '@example.test',
    password = randomUUID();
  await page.goto('/register');
  await page.locator('#name').fill('Checkout customer');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.locator('[type=submit]').click();
  await expect(page).toHaveURL(/verify-email$/);
  await page.locator('#token').fill(await mailCode(request, email, 'Verify your email'));
  await page.locator('#password').fill(password);
  await page.locator('[type=submit]').click();
  await expect(page.getByRole('status')).toContainText('Email verified');
  await page.goto('/cart');
  await expect(page).toHaveURL(/login\?next=/);
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.locator('[type=submit]').click();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.getByRole('heading', { name: 'Your bag is empty' })).toBeVisible();

  const { data: products } = await (await request.get('/api/v1/products?limit=15')).json();
  const first = products.find(
    (product: { variants: { inStock: boolean }[] }) => product.variants[0]?.inStock,
  );
  const second = products.find(
    (product: typeof first) => product.store !== first.store && product.variants[0]?.inStock,
  );
  async function add(id: string) {
    await page.goto('/products/' + id);
    await page.getByRole('button', { name: 'Add to bag', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Added to your bag.');
  }
  await add(first.id);
  await add(second.id);
  await page.getByRole('link', { name: 'Shopping bag, 2 items' }).click();
  const qty = (name: string) => page.getByRole('spinbutton', { name: new RegExp(name) });
  await qty(first.name).fill('2');
  await qty(first.name)
    .locator('xpath=ancestor::form')
    .getByRole('button', { name: 'Update' })
    .click();
  await expect(page.getByRole('status')).toContainText('Quantity updated');
  const coupon = page.getByRole('textbox', { name: /Coupon for/ }).first();
  await coupon.fill('WELCOME10');
  await coupon.locator('xpath=ancestor::form').getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByText('WELCOME10 applied')).toBeVisible();
  await page.reload();
  await expect(qty(first.name)).toHaveValue('2');
  await expect(qty(second.name)).toHaveValue('1');
  await expect(page.getByText('WELCOME10 applied')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Shopping bag, 3 items' })).toBeVisible();
  const accessibility = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    expect((await new AxeBuilder({ page }).analyze()).violations.map((issue) => issue.id)).toEqual(
      [],
    );
  };
  await accessibility();
  await page.getByRole('button', { name: 'Remove coupon' }).click();
  await expect(page.getByText('WELCOME10 applied')).toHaveCount(0);
  await page.getByRole('button', { name: new RegExp('Remove ' + second.name) }).click();
  await expect(qty(second.name)).toHaveCount(0);
  await add(second.id);
  await page.goto('/checkout');
  await page.getByRole('button', { name: 'Save address' }).click();
  await expect(page.getByText('Enter full name.')).toBeVisible();
  for (const [id, value] of Object.entries({
    recipient: 'Checkout customer',
    phone: '9999999999',
    line1: '42 Market Road',
    city: 'Pune',
    region: 'Maharashtra',
    postalCode: '411001',
  })) {
    await page.locator('#' + id).fill(value);
  }
  await page.getByRole('button', { name: 'Save address' }).click();
  await expect(page.getByRole('radio', { name: /42 Market Road/ })).toBeChecked();
  await page.reload();
  await expect(page.getByRole('radio', { name: /42 Market Road/ })).toBeChecked();
  await accessibility();

  async function place(outcome: 'CAPTURED' | 'FAILED') {
    const ordersRoute = '**/api/v1/orders';
    let committed: { checkoutId: string; orderIds: string[] } | undefined;
    let orderKey: string | undefined;

    await page.getByRole('button', { name: 'Review delivery' }).click();
    await expect(page.getByRole('heading', { name: 'Delivery and totals' })).toBeFocused();
    await page.getByRole('button', { name: 'Continue to payment' }).click();
    if (outcome === 'CAPTURED') {
      await page.route(
        ordersRoute,
        async (route) => {
          orderKey = route.request().headers()['idempotency-key'];
          const response = await route.fetch();
          expect(response.status()).toBe(201);
          committed = (await response.json()).data;
          await route.abort('connectionreset');
        },
        { times: 1 },
      );
      await page.getByRole('button', { name: 'Place order' }).click();
      await expect(page.getByRole('alert')).toContainText('Retry to resume');
      await page.reload();
      await expect(page.getByRole('heading', { name: 'Resume checkout' })).toBeVisible();
    }
    const [placement] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().endsWith('/api/v1/orders') && res.request().method() === 'POST',
      ),
      page.getByRole('button', { name: committed ? 'Resume checkout' : 'Place order' }).click(),
    ]);
    expect(placement.status()).toBe(201);
    const order = (await placement.json()).data;
    if (committed) {
      expect(order.checkoutId).toBe(committed.checkoutId);
      expect(order.orderIds).toEqual(committed.orderIds);
      expect(placement.request().headers()['idempotency-key']).toBe(orderKey);
    }
    await expect(
      page.getByRole('heading', { name: 'Awaiting payment confirmation' }),
    ).toBeVisible();
    const ref = await page.locator('#merchant-ref').innerText();
    await expect
      .poll(
        async () => {
          try {
            await simulate('npm', ['run', 'payments:simulate', '--', ref, outcome], {
              cwd: apiDir,
              env: { ...process.env, PORT: process.env['PAYMENT_SIMULATOR_PORT'] ?? '3000' },
              timeout: 15000,
            });
            return true;
          } catch {
            return false;
          }
        },
        { timeout: 20000 },
      )
      .toBe(true);
    const heading = outcome === 'CAPTURED' ? 'Payment received' : 'Payment failed';
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    if (outcome === 'CAPTURED') {
      await expect(page.locator('app-payment-success-animation canvas')).toBeVisible();
      await expect(page.getByText('Payment reference', { exact: true })).toHaveCSS(
        'writing-mode',
        'horizontal-tb',
      );
      expect(
        await page
          .locator('dt')
          .first()
          .evaluate((label) => label.clientHeight),
      ).toBeLessThan(40);
      await page.screenshot({
        path: test.info().outputPath('payment-confirmed.png'),
        fullPage: true,
      });
    }
    await page.reload();
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Shopping bag, 0 items' })).toBeVisible();
    return order;
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const paid = await place('CAPTURED');
  expect(paid.orderIds).toHaveLength(2);
  await accessibility();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await add(first.id);
  await page.goto('/checkout');
  const failed = await place('FAILED');
  expect(failed.orderIds).toHaveLength(1);
  if (process.env['OWNER_PASSWORD'])
    await verifyCustomerOrders(page, request, process.env['OWNER_PASSWORD']);
});
