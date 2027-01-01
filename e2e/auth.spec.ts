import { test, expect, APIRequestContext } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';

test('sign-in validation, recovery navigation and keyboard access', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/account');
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByLabel('Email address')).toBeFocused();
  await expect(page.getByText('This field is required.')).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations.map((v) => v.id)).toEqual([]);
  await page.getByText('Forgot password?').click();
  await expect(page.getByRole('heading', { name: 'Forgot password?' })).toBeVisible();
});

test('second factor challenge uses the login challenge and a six digit code', async ({ page }) => {
  await page.route('**/api/v1/auth/login', (route) =>
    route.fulfill({ status: 202, json: { data: { challengeToken: 'test-challenge' } } }),
  );
  await page.route('**/api/v1/auth/2fa/verify', (route) => {
    expect(route.request().postDataJSON()).toEqual({
      challengeToken: 'test-challenge',
      code: '012345',
    });
    return route.fulfill({ status: 401, json: { error: { code: 'INVALID_CODE' } } });
  });
  await page.goto('/login');
  if (process.env['LIVE_API'])
    await page.screenshot({ path: test.info().outputPath('login.png'), fullPage: true });
  await page.locator('#email').fill('test@example.test');
  await page.locator('#password').fill(randomUUID());
  await page.locator('[type=submit]').click();
  await page.locator('#code').fill('012345');
  await page.locator('[type=submit]').click();
  await expect(page.getByRole('alert')).toContainText('Check the code');
});

async function mailCode(request: APIRequestContext, email: string, subject: string) {
  const base = 'http://localhost:8025/api/v1';
  let code = '';
  await expect
    .poll(
      async () => {
        const response = await request.get(base + '/search', { params: { query: 'to:' + email } });
        const { messages } = await response.json();
        const message = messages.find((item: { Subject: string }) => item.Subject === subject);
        if (!message) return false;
        const body = await (await request.get(base + '/message/' + message.ID)).json();
        code = body.Text.match(/[a-f0-9]{64}/)?.[0] ?? '';
        return !!code;
      },
      { timeout: 10000 },
    )
    .toBe(true);
  return code;
}

test('live verification, reload, logout and password reset', async ({ page, request, context }) => {
  test.skip(!process.env['LIVE_API'], 'Requires local ecom-api, worker and Mailpit');
  const email = randomUUID() + '@example.test';
  const password = randomUUID();
  const submit = () => page.locator('[type=submit]').click();
  const signIn = async (value: string) => {
    await page.goto('/login');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(value);
    await submit();
    await expect(page.getByText(email)).toBeVisible();
  };
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => {
    if (msg.location().url.endsWith('/auth/reset-password') && msg.text().includes('status of 422'))
      return;
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.goto('/register');
  await page.locator('#name').fill('Browser check');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await submit();
  await expect(page).toHaveURL(/verify-email$/);
  await page.locator('#token').fill(await mailCode(request, email, 'Verify your email'));
  await page.locator('#password').fill(password);
  await submit();
  await expect(page.getByRole('status')).toContainText('Email verified');
  await signIn(password);
  const cookies = await context.cookies();
  const refresh = cookies.find((c) => c.name === '__Host-refresh');
  expect(!!refresh?.httpOnly && refresh.secure && refresh.sameSite === 'Strict').toBe(true);
  await page.reload();
  await expect(page.getByText(email)).toBeVisible();
  const rotated = (await context.cookies()).find((c) => c.name === '__Host-refresh');
  expect(!!rotated && rotated.value !== refresh?.value).toBe(true);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/login$/);
  expect((await context.cookies()).some((c) => c.name === '__Host-refresh')).toBe(false);
  await page.goto('/forgot-password');
  await page.locator('#email').fill(email);
  await submit();
  await expect(page.getByRole('status')).toContainText('reset code');
  await page.getByText('Enter reset code').click();
  const code = await mailCode(request, email, 'Reset your password');
  await page.locator('#token').fill('0'.repeat(code.length));
  const next = randomUUID();
  await page.locator('#password').fill(next);
  await submit();
  await expect(page.getByText('This code is invalid or expired. Request a new one.')).toBeVisible();
  await page.locator('#token').fill(code);
  await submit();
  await expect(page.getByRole('status')).toContainText('Password reset');
  await signIn(next);
  expect(errors).toEqual([]);
});
