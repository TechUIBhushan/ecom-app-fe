import { HttpErrorResponse } from '@angular/common/http';

export function apiErrorCode(error: unknown): string | undefined {
  if (!(error instanceof HttpErrorResponse)) return;
  // Operations with a 204 success response use text even for JSON errors.
  let body = error.error;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return;
    }
  }
  return body?.error?.code;
}
