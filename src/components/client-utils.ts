'use client';

export class ApiError extends Error {
  constructor(message: string, public code?: string, public status?: number, public issues?: { path: string; message: string }[]) {
    super(message);
  }
}

/** Same-origin JSON request. Errors carry the server's (already localized) message. */
export async function api<T = unknown>(url: string, method = 'GET', data?: unknown): Promise<T> {
  const isForm = typeof FormData !== 'undefined' && data instanceof FormData;
  const res = await fetch(url, {
    method,
    headers: data && !isForm ? { 'Content-Type': 'application/json' } : undefined,
    body: data ? (isForm ? (data as FormData) : JSON.stringify(data)) : undefined,
    credentials: 'same-origin',
  });
  const body = (await res.json().catch(() => ({}))) as T & { error?: string; code?: string; issues?: { path: string; message: string }[] };
  if (!res.ok) {
    const detail = body.issues?.length ? `${body.error}: ${body.issues.map((i) => i.message).join(', ')}` : body.error;
    throw new ApiError(detail || 'Chyba spojenia', body.code, res.status, body.issues);
  }
  return body;
}

export function toast(message: string) {
  window.dispatchEvent(new CustomEvent('app:toast', { detail: message }));
}
