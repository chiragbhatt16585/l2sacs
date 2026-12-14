import {
  clearAuthSession,
  getAuthSession,
  getServerUrl,
  updateAuthToken,
} from '../utils/storage';

export type ApiEnvelope<T = unknown> = {
  program?: string;
  version?: number;
  release?: number;
  datetime?: string;
  timestamp?: number;
  status?: string;
  code?: number;
  message?: string;
  rec_count?: number;
  data?: T;
};

export class ApiError extends Error {
  code?: number;
  sessionExpired?: boolean;

  constructor(message: string, code?: number, sessionExpired = false) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.sessionExpired = sessionExpired;
  }
}

type SessionExpiredHandler = () => void;
type SessionRestoredHandler = (session: {
  username: string;
  token: string;
  access: import('../utils/storage').AccessInfo;
}) => void;

let sessionExpiredHandler: SessionExpiredHandler | null = null;
let sessionRestoredHandler: SessionRestoredHandler | null = null;
let handlingSessionExpired = false;
let reloginPromise: Promise<boolean> | null = null;
/** Bumped on login/logout so late 401s from old requests cannot wipe a new session. */
let authEpoch = 0;

export function setSessionExpiredHandler(
  handler: SessionExpiredHandler | null,
) {
  sessionExpiredHandler = handler;
}

export function setSessionRestoredHandler(
  handler: SessionRestoredHandler | null,
) {
  sessionRestoredHandler = handler;
}

export function bumpAuthEpoch() {
  authEpoch += 1;
  return authEpoch;
}

export function isSessionExpiredMessage(
  message?: string | null,
  code?: number | null,
) {
  if (code === 401) {
    return true;
  }
  const text = String(message || '').toLowerCase();
  return (
    text.includes('session expired') ||
    text.includes('please log in again') ||
    text.includes('not authenticated') ||
    text.includes('invalid token') ||
    text.includes('token expired')
  );
}

/** Force logout only after silent re-login failed (or no saved password). */
function triggerForceLogout(requestEpoch: number) {
  // Ignore stale failures from requests started before the latest login/logout.
  if (requestEpoch !== authEpoch) {
    return;
  }
  if (handlingSessionExpired) {
    return;
  }
  handlingSessionExpired = true;
  authEpoch += 1;
  clearAuthSession()
    .catch(() => undefined)
    .finally(() => {
      try {
        sessionExpiredHandler?.();
      } catch {
        /* ignore */
      }
      setTimeout(() => {
        handlingSessionExpired = false;
      }, 1500);
    });
}

/** One in-flight silent login shared by parallel 401 responses. */
async function attemptSilentRelogin(): Promise<boolean> {
  if (reloginPromise) {
    return reloginPromise;
  }
  reloginPromise = (async () => {
    try {
      const { tryAutoLogin } = await import('./auth');
      const result = await tryAutoLogin();
      if (!result) {
        return false;
      }
      try {
        sessionRestoredHandler?.({
          username: result.username,
          token: result.token,
          access: result.access,
        });
      } catch {
        /* ignore UI hook errors */
      }
      return true;
    } catch {
      return false;
    }
  })();
  try {
    return await reloginPromise;
  } finally {
    reloginPromise = null;
  }
}

function fail(
  message: string,
  code?: number,
  options?: {
    auth?: boolean;
    requestEpoch?: number;
    /** When true, session already failed silent re-login — force logout. */
    forceLogout?: boolean;
  },
): never {
  const auth = options?.auth !== false;
  const sessionExpired = auth && isSessionExpiredMessage(message, code);
  if (sessionExpired && options?.forceLogout) {
    triggerForceLogout(options?.requestEpoch ?? authEpoch);
  }
  throw new ApiError(message, code, sessionExpired);
}

export async function getApiBaseUrl(): Promise<string> {
  const serverUrl = await getServerUrl();
  if (!serverUrl) {
    throw new ApiError('ACS server URL is not set. Enter the server address first.');
  }
  return `${serverUrl.replace(/\/$/, '')}/l2s/api`;
}

function toFormBody(params: Record<string, string | number | boolean | undefined | null>) {
  // application/x-www-form-urlencoded: encodeURIComponent then spaces as '+'.
  // Avoid URLSearchParams — more reliable across Hermes/JSC on Android.
  const parts: string[] = [];
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null) {
      return;
    }
    const encKey = encodeURIComponent(String(key)).replace(/%20/g, '+');
    const encVal = encodeURIComponent(String(value)).replace(/%20/g, '+');
    parts.push(`${encKey}=${encVal}`);
  });
  return parts.join('&');
}

const DEFAULT_TIMEOUT_MS = 20000;

type RequestOptions = {
  auth?: boolean;
  /** Use this token instead of reading AsyncStorage (e.g. right after login). */
  token?: string;
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: Record<string, string | number | boolean | undefined | null>;
  signal?: AbortSignal;
  /** Override default request timeout (ms). Pass 0 to disable. */
  timeoutMs?: number;
  /** Internal: already retried once after silent re-login. */
  _retriedAfterAuth?: boolean;
};

function mergeAbortSignals(
  timeoutMs: number,
  external?: AbortSignal,
): { signal: AbortSignal | undefined; cleanup: () => void } {
  if (timeoutMs <= 0 && !external) {
    return { signal: undefined, cleanup: () => undefined };
  }

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const abortFromExternal = () => {
    controller.abort(external?.reason);
  };

  if (external) {
    if (external.aborted) {
      abortFromExternal();
    } else {
      external.addEventListener('abort', abortFromExternal);
    }
  }

  if (timeoutMs > 0) {
    timer = setTimeout(() => {
      controller.abort();
    }, timeoutMs);
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      if (timer) {
        clearTimeout(timer);
      }
      external?.removeEventListener('abort', abortFromExternal);
    },
  };
}

async function buildUrl(path: string, query?: RequestOptions['query']) {
  const base = await getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  // Avoid `new URL()` — Hermes/RN has had intermittent URL polyfill issues on Android.
  let url = `${base}${normalizedPath}`;
  if (query) {
    const params: string[] = [];
    Object.entries(query).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') {
        return;
      }
      params.push(
        `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`,
      );
    });
    if (params.length) {
      url += (url.includes('?') ? '&' : '?') + params.join('&');
    }
  }
  return url;
}

async function buildHeaders(auth: boolean, tokenOverride?: string) {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (auth) {
    const token =
      tokenOverride || (await getAuthSession())?.token || undefined;
    if (token) {
      headers.Authentication = token;
      headers['X-Token-Refresh'] = '1';
    }
  }

  return headers;
}

async function parseJson<T>(
  response: Response,
  auth: boolean,
): Promise<ApiEnvelope<T>> {
  const text = await response.text();
  if (!text) {
    fail('Empty response from server.', response.status, { auth });
  }
  try {
    return JSON.parse(text) as ApiEnvelope<T>;
  } catch {
    fail('Invalid server response.', response.status, { auth });
  }
}

function assertOk<T>(
  payload: ApiEnvelope<T>,
  fallback: string,
  options?: { auth?: boolean; requestEpoch?: number },
) {
  if (payload.status === 'ok' || payload.code === 200) {
    return payload;
  }
  fail(payload.message || fallback, payload.code, {
    auth: options?.auth !== false,
    requestEpoch: options?.requestEpoch,
  });
}

async function request<T>(
  method: 'GET' | 'POST',
  path: string,
  options: RequestOptions = {},
): Promise<ApiEnvelope<T>> {
  const auth = options.auth !== false;
  const requestEpoch = authEpoch;
  const url = await buildUrl(path, method === 'GET' ? options.query : undefined);
  const headers = await buildHeaders(auth, options.token);
  const timeoutMs =
    options.timeoutMs === undefined ? DEFAULT_TIMEOUT_MS : options.timeoutMs;
  const { signal, cleanup } = mergeAbortSignals(timeoutMs, options.signal);

  const init: RequestInit = {
    method,
    headers,
    signal,
  };

  if (method === 'POST') {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    init.body = toFormBody(options.body || {});
  }

  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (error: any) {
    cleanup();
    if (error?.name === 'AbortError' || signal?.aborted) {
      throw new ApiError(
        'Request timed out. Check the server address and your connection, then try again.',
      );
    }
    throw new ApiError(
      'Unable to reach the ACS server. Check the address and your connection.',
    );
  }
  cleanup();

  const refreshToken = response.headers.get('X-Refresh-Token');
  if (refreshToken) {
    await updateAuthToken(refreshToken);
  }

  const payload = await parseJson<T>(response, auth);

  const expiredCode =
    payload.code || (!response.ok ? response.status : undefined);
  const sessionLooksExpired =
    auth && isSessionExpiredMessage(payload.message, expiredCode);

  if (sessionLooksExpired) {
    if (!options._retriedAfterAuth) {
      const restored = await attemptSilentRelogin();
      if (restored) {
        return request<T>(method, path, {
          ...options,
          token: undefined,
          _retriedAfterAuth: true,
        });
      }
    }
    fail(
      payload.message || 'Session expired, please log in again.',
      payload.code || response.status || 401,
      { auth: true, requestEpoch, forceLogout: true },
    );
  }

  if (!response.ok && payload.status !== 'ok') {
    fail(
      payload.message || `Request failed (${response.status}).`,
      payload.code || response.status,
      { auth, requestEpoch },
    );
  }

  // Authenticated calls can still return HTTP 200 with status/error + code 401.
  if (
    auth &&
    payload.status !== 'ok' &&
    payload.code !== 200 &&
    isSessionExpiredMessage(payload.message, payload.code)
  ) {
    if (!options._retriedAfterAuth) {
      const restored = await attemptSilentRelogin();
      if (restored) {
        return request<T>(method, path, {
          ...options,
          token: undefined,
          _retriedAfterAuth: true,
        });
      }
    }
    fail(
      payload.message || 'Session expired, please log in again.',
      payload.code || 401,
      { auth: true, requestEpoch, forceLogout: true },
    );
  }

  return payload;
}

export async function apiGet<T = unknown>(
  path: string,
  query?: RequestOptions['query'],
  options?: Omit<RequestOptions, 'query' | 'body'>,
) {
  return request<T>('GET', path, { ...options, query });
}

export async function apiPost<T = unknown>(
  path: string,
  body?: RequestOptions['body'],
  options?: Omit<RequestOptions, 'body'>,
) {
  return request<T>('POST', path, { ...options, body });
}

export { assertOk, toFormBody };
