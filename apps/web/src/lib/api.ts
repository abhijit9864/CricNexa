import type { ApiResponse } from '@cricnexa/shared';

export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const isLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    // When accessed from a phone via HTTPS tunnel or public domain, use same-origin proxy (/api/v1)
    if (!isLocalhost) return '/api/v1';
  }
  return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1';
}

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1';

export class ApiError extends Error {
  status: number;
  data?: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<ApiResponse<T>> {
  const { token, headers, ...rest } = options;
  const authToken =
    token !== undefined
      ? token
      : typeof window !== 'undefined'
        ? localStorage.getItem('cn_access_token')
        : null;

  const res = await fetch(`${getApiBaseUrl()}${path}`, {
    ...rest,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...headers,
    },
  });

  let payload: ApiResponse<T>;
  try {
    payload = await res.json();
  } catch {
    throw new ApiError('Unable to parse server response. Ensure the backend API is running on port 3001.', res.status);
  }

  if (!res.ok || !payload.success) {
    throw new ApiError(payload.message || 'Request failed.', res.status, payload.data);
  }

  return payload;
}
