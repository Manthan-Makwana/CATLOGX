export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

let inMemoryAccessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(message: string, status: number, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) {
        inMemoryAccessToken = null;
        return null;
      }
      const json = await res.json();
      const token = json?.data?.accessToken ?? null;
      inMemoryAccessToken = token;
      return token;
    } catch {
      inMemoryAccessToken = null;
      return null;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  isFormData?: boolean;
  skipAuthRefresh?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<{ data: T; meta?: Record<string, any>; message?: string }> {
  const { method = 'GET', body, signal, isFormData = false, skipAuthRefresh = false } = options;

  const makeFetch = async (token: string | null) => {
    const headers: Record<string, string> = {};
    if (!isFormData && body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    return fetch(`${API_BASE_URL}${path}`, {
      method,
      credentials: 'include',
      signal,
      headers,
      body:
        body === undefined
          ? undefined
          : isFormData
            ? (body as FormData)
            : JSON.stringify(body),
    });
  };

  let res = await makeFetch(inMemoryAccessToken);

  if (res.status === 401 && !skipAuthRefresh && !path.startsWith('/auth/login')) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      res = await makeFetch(newToken);
    }
  }

  const contentType = res.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const errMsg =
      payload?.error?.message || `Request failed with status ${res.status}`;
    const errCode = payload?.error?.code || 'REQUEST_FAILED';
    throw new ApiError(errMsg, res.status, errCode, payload?.error?.details);
  }

  return {
    data: payload?.data as T,
    meta: payload?.meta,
    message: payload?.message,
  };
}
