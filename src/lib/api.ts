export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
};

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method: options.method || 'GET',
    credentials: 'include',
    headers: options.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  });

  let data: unknown = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json().catch(() => null);
  }

  if (!response.ok) {
    const payload = data as { error?: string; code?: string } | null;
    throw new ApiError(
      payload?.error || 'Ямар нэг алдаа гарлаа. Дахин оролдоно уу.',
      response.status,
      payload?.code
    );
  }
  return data as T;
}

export const get = <T,>(path: string, signal?: AbortSignal) => api<T>(path, { signal });

export const post = <T,>(path: string, body?: unknown) => api<T>(path, { method: 'POST', body });

export const patch = <T,>(path: string, body?: unknown) => api<T>(path, { method: 'PATCH', body });

export const del = <T,>(path: string) => api<T>(path, { method: 'DELETE' });
