const BASE_PATH = import.meta.env.BASE_URL.replace(/\/$/, '');
const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? `${BASE_PATH}/api`;
const TOKEN_KEY = 'docedoce.jwt';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // localStorage puede estar bloqueado; la sesión no persistirá.
  }
}

export function clearToken(): void {
  setToken(null);
}

const PUBLIC_PATHS = ['/auth/login', '/auth/forgot-password', '/auth/reset-password'];

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { json?: unknown } = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');

  const hasJson = options.json !== undefined;
  if (hasJson && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const { json, ...rest } = options;
  const response = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers,
    body: hasJson ? JSON.stringify(json) : rest.body,
    credentials: 'same-origin',
  });

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  const isEnvelope = payload !== null && typeof payload === 'object' && 'ok' in payload;
  const errorEnvelope = isEnvelope && (payload as { ok: boolean }).ok === false
    ? (payload as { ok: false; error?: { code?: string; message?: string; details?: Record<string, unknown> } })
    : null;

  if (!response.ok || errorEnvelope) {
    if (response.status === 401 && !PUBLIC_PATHS.some((publicPath) => path.startsWith(publicPath))) {
      clearToken();
      window.dispatchEvent(new Event('docedoce:unauthorized'));
    }

    throw new ApiError(
      response.status,
      errorEnvelope?.error?.code ?? 'REQUEST_FAILED',
      errorEnvelope?.error?.message ?? 'No se pudo completar la petición.',
      errorEnvelope?.error?.details,
    );
  }

  if (response.status === 204) return undefined as T;
  if (isEnvelope && payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as { data: T }).data;
  }

  return payload as T;
}

export const api = {
  get: <T>(path: string) => apiRequest<T>(path, { method: 'GET' }),
  post: <T>(path: string, json?: unknown) => apiRequest<T>(path, { method: 'POST', json }),
  patch: <T>(path: string, json?: unknown) => apiRequest<T>(path, { method: 'PATCH', json }),
  delete: <T>(path: string) => apiRequest<T>(path, { method: 'DELETE' }),
};
