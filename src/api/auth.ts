import { getMyAccess } from './access';
import { apiPost, ApiError, bumpAuthEpoch, type ApiEnvelope } from './client';
import {
  getSavedCredentials,
  saveAuthSession,
  saveCredentials,
  type AccessInfo,
} from '../utils/storage';

export type LoginData = {
  token?: string;
  admin_login_id?: string;
  admin_name?: string;
  [key: string]: unknown;
};

export type LoginResult = {
  token: string;
  username: string;
  access: AccessInfo;
  raw: ApiEnvelope<LoginData>;
};

export async function login(
  username: string,
  password: string,
): Promise<LoginResult> {
  const trimmedUser = username.trim();
  if (!trimmedUser || !password) {
    throw new ApiError('Enter your username and password.');
  }

  // Invalidate in-flight authenticated requests from a previous session so a
  // late "Session expired" cannot clear the token we are about to save.
  bumpAuthEpoch();

  const response = await apiPost<LoginData>(
    '/l2sLogin',
    {
      username: trimmedUser,
      password,
    },
    { auth: false },
  );

  if (response.status !== 'ok' && response.code !== 200) {
    throw new ApiError(
      response.message || 'Invalid username or password.',
      response.code,
    );
  }

  const token = response.data?.token;
  if (!token) {
    throw new ApiError(
      response.message || 'Invalid username or password.',
      response.code,
    );
  }

  await saveAuthSession(trimmedUser, token);
  await saveCredentials(trimmedUser, password);
  // Use the fresh token directly — do not rely only on AsyncStorage timing.
  // If access lookup fails transiently, still treat login as successful so the
  // user is not stuck on Sign in after a valid token was issued.
  let access;
  try {
    access = await getMyAccess(token);
  } catch (error) {
    console.warn('getMyAccess after login failed:', error);
    access = {
      mode: 'l2s',
      perms: {},
    };
  }

  bumpAuthEpoch();

  return {
    token,
    username: trimmedUser,
    access,
    raw: response,
  };
}

/** Silent re-login using credentials saved on this device. */
export async function tryAutoLogin(): Promise<LoginResult | null> {
  const creds = await getSavedCredentials();
  if (!creds?.username || !creds?.password) {
    return null;
  }
  try {
    return await login(creds.username, creds.password);
  } catch (error) {
    console.warn('Auto-login failed:', error);
    return null;
  }
}
