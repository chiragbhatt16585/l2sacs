import { apiGet, assertOk } from './client';

export type SetupSettings = {
  billing_mode?: string;
  l2s_api_url?: string;
  [key: string]: unknown;
};

export type SetupInfo = {
  setup_done?: boolean;
  mode?: string;
  settings?: SetupSettings;
  acs_servers?: number;
  needs_admin?: boolean;
  accounts?: unknown[];
};

export type RetentionSetting = {
  name: string;
  label?: string;
  help?: string;
  unit?: string;
  default?: number;
  max?: number;
  value?: number;
  tables?: string[];
};

export type RetentionTableStat = {
  rows?: number;
  mb?: number;
};

export type RetentionInfo = {
  settings: RetentionSetting[];
  tables: Record<string, RetentionTableStat>;
  last_run?: string | null;
  last_msg?: string | null;
};

/** GET /l2s/api/getSetup */
export async function getSetup(): Promise<SetupInfo> {
  const response = await apiGet<SetupInfo>('/getSetup');
  assertOk(response, response.message || 'Could not load setup.');
  return response.data || {};
}

export type TestSetupL2sQuery = {
  billing_mode?: string;
  l2s_api_url?: string;
};

/** GET /l2s/api/testSetupL2s — checks L2S Radius API reachability. */
export async function testSetupL2s(
  query: TestSetupL2sQuery = {},
): Promise<string> {
  const params: Record<string, string> = {};
  if (query.billing_mode) {
    params.billing_mode = query.billing_mode;
  }
  if (query.l2s_api_url) {
    params.l2s_api_url = query.l2s_api_url;
  }
  const response = await apiGet<unknown>('/testSetupL2s', params);
  assertOk(response, response.message || 'L2S API test failed.');
  return response.message || 'L2S API reachable';
}

export type AcsServerRow = {
  id?: string | number;
  name?: string;
  nbi_url?: string;
  nbi_username?: string | null;
  timeout_secs?: string | number | null;
  inform_interval?: string | number | null;
  collect_hosts?: string | number | null;
  status?: string | null;
  last_sync?: string | null;
  last_sync_msg?: string | null;
  devices?: string | number | null;
};

export type AcsServerResult = {
  rows: AcsServerRow[];
  total: number;
};

/** GET /l2s/api/getACSServers */
export async function getACSServers(): Promise<AcsServerResult> {
  const response = await apiGet<AcsServerRow[] | Record<string, unknown>>(
    '/getACSServers',
  );
  assertOk(response, response.message || 'Could not load ACS servers.');
  const data = response.data;
  const rows = Array.isArray(data)
    ? data
    : data &&
        typeof data === 'object' &&
        Array.isArray((data as { rows?: unknown }).rows)
      ? ((data as { rows: AcsServerRow[] }).rows)
      : [];
  return {
    rows,
    total: Number(response.rec_count ?? rows.length) || rows.length,
  };
}

/** GET /l2s/api/testACSServer?id=1 */
export async function testACSServer(id: string | number): Promise<string> {
  const response = await apiGet<{ ms?: number }>('/testACSServer', {
    id: String(id),
  });
  assertOk(response, response.message || 'ACS server test failed.');
  return response.message || 'ACS reachable';
}

/** GET /l2s/api/getRetention */
export async function getRetention(): Promise<RetentionInfo> {
  const response = await apiGet<{
    settings?: RetentionSetting[];
    tables?: Record<string, RetentionTableStat>;
    last_run?: string | null;
    last_msg?: string | null;
  }>('/getRetention');
  assertOk(response, response.message || 'Could not load retention settings.');
  const data = response.data || {};
  return {
    settings: Array.isArray(data.settings) ? data.settings : [],
    tables: data.tables && typeof data.tables === 'object' ? data.tables : {},
    last_run: data.last_run ?? null,
    last_msg: data.last_msg ?? null,
  };
}

export function isL2sMode(setup: SetupInfo | null | undefined) {
  const mode = String(setup?.mode || setup?.settings?.billing_mode || '')
    .toLowerCase()
    .trim();
  return mode === 'l2s';
}

export function formatRetentionRows(value?: number | null) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) {
    return '0';
  }
  try {
    return n.toLocaleString('en-IN');
  } catch {
    return String(Math.round(n));
  }
}

export function formatRetentionMb(value?: number | null) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) {
    return '0 MB';
  }
  if (n === 0) {
    return '0 MB';
  }
  return `${n.toFixed(1)} MB`;
}

/** Default + live table size line under each retention row. */
export function retentionMetaLine(
  setting: RetentionSetting,
  tables: Record<string, RetentionTableStat>,
) {
  const unit = setting.unit || 'days';
  const parts = [`Default ${setting.default ?? '—'} ${unit}`];
  const names = setting.tables || [];
  if (names.length) {
    let rows = 0;
    let mb = 0;
    names.forEach(name => {
      const stat = tables[name];
      if (!stat) {
        return;
      }
      rows += Number(stat.rows) || 0;
      mb += Number(stat.mb) || 0;
    });
    parts.push(`now ${formatRetentionRows(rows)} rows`);
    parts.push(formatRetentionMb(mb));
  }
  return parts.join(' · ');
}

export function retentionValuesMap(settings: RetentionSetting[]) {
  const out: Record<string, string> = {};
  settings.forEach(item => {
    if (item.name) {
      out[item.name] = String(item.value ?? item.default ?? 0);
    }
  });
  return out;
}
