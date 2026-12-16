export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly requestId?: string;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: unknown,
    requestId?: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

interface EnvelopeResponse<T, TMeta = undefined> {
  data: T;
  meta?: TMeta;
}

interface ErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
    requestId?: string;
  };
}

const SKIP_REFRESH_PATHS = new Set([
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/demo',
  '/auth/logout',
]);

let refreshInFlight: Promise<boolean> | null = null;
let onSessionExpired: (() => void) | null = null;

export function registerSessionExpiredHandler(handler: () => void): void {
  onSessionExpired = handler;
}

async function performSilentRefresh(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = fetch('/api/v1/auth/refresh', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

async function rawRequest(path: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  if (init?.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  return fetch(`/api/v1${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });
}

async function parseError(res: Response): Promise<ApiClientError> {
  try {
    const payload = (await res.json()) as ErrorEnvelope;
    if (payload.error) {
      return new ApiClientError(
        res.status,
        payload.error.code ?? 'API_ERROR',
        payload.error.message ?? `Request failed (${res.status})`,
        payload.error.details,
        payload.error.requestId,
      );
    }
  } catch {
    // Non-JSON error body
  }
  return new ApiClientError(res.status, 'HTTP_ERROR', `Request failed (${res.status})`);
}

async function requestWithRefresh<T, TMeta = undefined>(
  path: string,
  init?: RequestInit,
): Promise<EnvelopeResponse<T, TMeta>> {
  let res = await rawRequest(path, init);

  const normalizedPath = path.split('?')[0] ?? path;
  if (res.status === 401 && !SKIP_REFRESH_PATHS.has(normalizedPath)) {
    const refreshed = await performSilentRefresh();
    if (refreshed) {
      res = await rawRequest(path, init);
    } else {
      onSessionExpired?.();
    }
  }

  if (!res.ok) {
    throw await parseError(res);
  }

  return (await res.json()) as EnvelopeResponse<T, TMeta>;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const envelope = await requestWithRefresh<T>(path, init);
  return envelope.data;
}

export async function apiFetchWithMeta<T, TMeta>(
  path: string,
  init?: RequestInit,
): Promise<{ data: T; meta: TMeta }> {
  const envelope = await requestWithRefresh<T, TMeta>(path, init);
  return {
    data: envelope.data,
    meta: envelope.meta as TMeta,
  };
}
