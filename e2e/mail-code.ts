import { expect, type APIRequestContext } from '@playwright/test';

export async function mailCode(request: APIRequestContext, email: string, subject: string) {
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
