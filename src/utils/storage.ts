import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  SERVER_URL: '@l2sacs:server_url',
  AUTH: '@l2sacs:auth',
  ACCESS: '@l2sacs:access',
  CREDENTIALS: '@l2sacs:credentials',
};

export type AuthSession = {
  username: string;
  token: string;
};

export type AccessCatalogAction = {
  key: string;
  bit?: number;
  [key: string]: unknown;
};

export type AccessCatalogItem = {
  key: string;
  actions?: AccessCatalogAction[];
  [key: string]: unknown;
};

export type AccessInfo = {
  mode?: string;
  setup_done?: boolean;
  superadmin?: boolean;
  support?: boolean;
  poll_history?: boolean;
  perms?: Record<string, number>;
  catalog?: AccessCatalogItem[];
  [key: string]: unknown;
};

export async function getServerUrl(): Promise<string | null> {
  try {
    const value = await AsyncStorage.getItem(KEYS.SERVER_URL);
    return value?.trim() || null;
  } catch (error) {
    console.error('Error reading server URL:', error);
    return null;
  }
}

export async function saveServerUrl(url: string): Promise<void> {
  const normalized = url.trim().replace(/\/$/, '');
  await AsyncStorage.setItem(KEYS.SERVER_URL, normalized);
}

export async function clearServerUrl(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.SERVER_URL);
}

export async function getAuthSession(): Promise<AuthSession | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.AUTH);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.token || !parsed?.username) {
      return null;
    }
    return parsed;
  } catch (error) {
    console.error('Error reading auth session:', error);
    return null;
  }
}

export async function saveAuthSession(
  username: string,
  token: string,
): Promise<void> {
  const session: AuthSession = {
    username: username.trim(),
    token,
  };
  await AsyncStorage.setItem(KEYS.AUTH, JSON.stringify(session));
}

export async function updateAuthToken(token: string): Promise<void> {
  const current = await getAuthSession();
  if (!current) {
    return;
  }
  await saveAuthSession(current.username, token);
}

export async function clearAuthSession(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.AUTH);
  await AsyncStorage.removeItem(KEYS.ACCESS);
}

export type SavedCredentials = {
  username: string;
  password: string;
};

/** Kept for silent re-login on the phone when the ACS token expires. */
export async function getSavedCredentials(): Promise<SavedCredentials | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.CREDENTIALS);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as SavedCredentials;
    if (!parsed?.username || !parsed?.password) {
      return null;
    }
    return {
      username: String(parsed.username),
      password: String(parsed.password),
    };
  } catch (error) {
    console.error('Error reading saved credentials:', error);
    return null;
  }
}

export async function saveCredentials(
  username: string,
  password: string,
): Promise<void> {
  const payload: SavedCredentials = {
    username: username.trim(),
    password,
  };
  await AsyncStorage.setItem(KEYS.CREDENTIALS, JSON.stringify(payload));
}

export async function clearSavedCredentials(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.CREDENTIALS);
}

export async function getAccessInfo(): Promise<AccessInfo | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.ACCESS);
    return raw ? (JSON.parse(raw) as AccessInfo) : null;
  } catch (error) {
    console.error('Error reading access info:', error);
    return null;
  }
}

export async function saveAccessInfo(access: AccessInfo): Promise<void> {
  await AsyncStorage.setItem(KEYS.ACCESS, JSON.stringify(access));
}

export async function clearAccessInfo(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.ACCESS);
}
