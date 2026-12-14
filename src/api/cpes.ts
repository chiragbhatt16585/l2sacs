import { apiGet, apiPost, assertOk } from './client';
import { num } from './dashboard';
import type { CpePreset } from '../data/mock';

export type CpeListRow = {
  id?: string | number;
  server_id?: string | number;
  device_id?: string;
  serial_number?: string;
  manufacturer?: string;
  product_class?: string;
  software_version?: string;
  pppoe_username?: string;
  wan_ip?: string | null;
  wan_ipv6?: string | null;
  wan_mac?: string | null;
  wan_state?: string | null;
  rx_power?: string | number | null;
  tx_power?: string | number | null;
  cpu_pct?: string | number | null;
  mem_pct?: string | number | null;
  temperature?: string | number | null;
  ssids?: string | null;
  clients?: string | number | null;
  uptime_secs?: string | number | null;
  last_inform?: string | null;
  registered?: string | null;
  customer_name?: string | null;
  customer_mobile?: string | null;
  customer_city?: string | null;
  customer_zone?: string | null;
  franchisee?: string | null;
  account_status?: string | null;
  customer_source?: string | null;
  onu_id?: string | number | null;
  onu_link_method?: string | null;
  state?: string | null;
  olt_rx_power?: string | number | null;
  onu_status?: string | null;
};

export type CpeListCounts = {
  total?: number;
  online?: number;
  offline?: number;
};

export type CpeListQuery = {
  page?: number;
  limit?: number;
  search?: string;
  username?: string;
  state?: string;
  manufacturer?: string;
  product_class?: string;
  software_version?: string;
  franchisee?: string;
  zone?: string;
  city?: string;
  account_status?: string;
  rx?: string;
  wan?: string;
  ipv6?: string;
  cpu?: string;
  mem?: string;
  temp?: string;
  added?: string;
  linked?: string;
};

export type CpeListResult = {
  rows: CpeListRow[];
  total: number;
  counts: CpeListCounts;
  scope_error?: string | null;
};

export type CpeFacetValue = {
  v?: string;
  n?: string | number;
};

export type CpeFacets = {
  franchisee?: CpeFacetValue[];
  zone?: CpeFacetValue[];
  city?: CpeFacetValue[];
  account_status?: CpeFacetValue[];
};

export type CpeModelRow = {
  manufacturer?: string;
  oui?: string;
  product_class?: string;
  software_version?: string;
  data_model?: string;
  devices?: string | number;
  with_rx?: string | number;
  with_pppoe?: string | number;
};

export type CpeModelOption = {
  key: string;
  label: string;
  devices: number;
  manufacturer: string;
  product_class: string;
};

function cleanQuery(
  query: Record<string, string | number | boolean | undefined | null>,
) {
  const out: Record<string, string | number | boolean> = {};
  Object.entries(query).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') {
      return;
    }
    out[key] = value;
  });
  return out;
}

export async function getCPEList(
  query: CpeListQuery = {},
): Promise<CpeListResult> {
  // Exact query shape expected by ACS, e.g.
  // state=online&software_version=...&franchisee=...&zone=...&city=...&
  // account_status=...&rx=good&manufacturer=Realtek&product_class=...&page=1&limit=50
  const response = await apiGet<{
    rows?: CpeListRow[];
    counts?: CpeListCounts;
    scope_error?: string | null;
  }>(
    '/getCPEList',
    cleanQuery({
      page: query.page ?? 1,
      limit: query.limit ?? 50,
      search: query.search,
      username: query.username,
      state: query.state,
      manufacturer: query.manufacturer,
      product_class: query.product_class,
      software_version: query.software_version,
      franchisee: query.franchisee,
      zone: query.zone,
      city: query.city,
      account_status: query.account_status,
      rx: query.rx,
      wan: query.wan,
      ipv6: query.ipv6,
      cpu: query.cpu,
      mem: query.mem,
      temp: query.temp,
      added: query.added,
      linked: query.linked,
    }),
  );
  assertOk(response, response.message || 'Could not load CPE list.');
  const data = response.data || {};
  return {
    rows: data.rows || [],
    total: Number(response.rec_count) || 0,
    counts: {
      total: num(data.counts?.total),
      online: num(data.counts?.online),
      offline: num(data.counts?.offline),
    },
    scope_error: data.scope_error ?? null,
  };
}

export async function getCPEFacets(): Promise<CpeFacets> {
  const response = await apiGet<CpeFacets>('/getCPEFacets');
  assertOk(response, response.message || 'Could not load CPE filters.');
  return response.data || {};
}

export async function getCPEModels(): Promise<CpeModelRow[]> {
  const response = await apiGet<CpeModelRow[]>('/getCPEModels');
  assertOk(response, response.message || 'Could not load CPE models.');
  return response.data || [];
}

export function groupCpeModels(rows: CpeModelRow[]): CpeModelOption[] {
  const map = new Map<string, CpeModelOption>();
  for (const row of rows) {
    const manufacturer = row.manufacturer || '';
    const productClass = row.product_class || '';
    const key = `${manufacturer}|${productClass}`;
    const current = map.get(key) || {
      key,
      label: [manufacturer, productClass].filter(Boolean).join(' · ') || 'Unknown',
      devices: 0,
      manufacturer,
      product_class: productClass,
    };
    current.devices += num(row.devices);
    map.set(key, current);
  }
  return [...map.values()].sort((a, b) => b.devices - a.devices);
}

export function firmwaresForModel(
  rows: CpeModelRow[],
  modelKey: string,
): { version: string; devices: number }[] {
  return rows
    .filter(
      row =>
        `${row.manufacturer || ''}|${row.product_class || ''}` === modelKey &&
        !!row.software_version,
    )
    .map(row => ({
      version: row.software_version || '',
      devices: num(row.devices),
    }))
    .sort((a, b) => b.devices - a.devices);
}

export function filtersFromPreset(preset: CpePreset): Partial<CpeListQuery> {
  switch (preset) {
    case 'online':
      return { state: 'online' };
    case 'recent':
      return { state: 'offline_recent' };
    case 'stale':
      return { state: 'offline_long' };
    case 'weak':
      return { rx: 'weak' };
    case 'hot':
      return { cpu: 'high' };
    case 'wan':
      return { wan: 'down' };
    default:
      return {};
  }
}

export function formatUptime(secs?: string | number | null): string {
  const total = num(secs);
  if (!total) {
    return '—';
  }
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const mins = Math.floor((total % 3600) / 60);
  if (days > 0) {
    return `${days} d ${hours} h`;
  }
  if (hours > 0) {
    return `${hours} h ${mins} m`;
  }
  return `${mins} m`;
}

export function formatInformAgo(
  value?: string | null,
  now = Date.now(),
): string {
  if (!value) {
    return '—';
  }
  const normalized = value.includes('T')
    ? value
    : value.replace(' ', 'T');
  const then = Date.parse(normalized);
  if (Number.isNaN(then)) {
    return value;
  }
  const diffSec = Math.max(0, Math.round((now - then) / 1000));
  if (diffSec < 45) {
    return 'just now';
  }
  if (diffSec < 3600) {
    const mins = Math.round(diffSec / 60);
    return mins === 1 ? '1 minute ago' : `${mins} minutes ago`;
  }
  if (diffSec < 86400) {
    const hours = Math.round(diffSec / 3600);
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  }
  const days = Math.round(diffSec / 86400);
  return days === 1 ? '1 day ago' : `${days} days ago`;
}

export function formatRx(value?: string | number | null): string {
  if (value == null || value === '') {
    return '—';
  }
  const n = num(value);
  return Number.isFinite(n) ? n.toFixed(2) : String(value);
}

export function cpeRowKey(row: CpeListRow, index: number): string {
  if (row.server_id != null && row.device_id) {
    return `${row.server_id}:${row.device_id}`;
  }
  if (row.id != null) {
    return String(row.id);
  }
  return `row-${index}`;
}

export type CpeParamValue = {
  value?: string | number | boolean | null;
  path?: string;
  writable?: boolean;
};

export type CpeCustomer = {
  name?: string | null;
  mobile?: string | null;
  city?: string | null;
  zone?: string | null;
  franchisee?: string | null;
  status?: string | null;
  source?: string | null;
  at?: string | null;
  l2s?: boolean;
};

export type CpeSummary = {
  device_id?: string;
  oui?: string;
  product_class?: string;
  serial_number?: string;
  manufacturer?: string;
  software_version?: string;
  hardware_version?: string;
  data_model?: string;
  pppoe_username?: string;
  wan_ip?: string | null;
  wan_ipv6?: string | null;
  wan_mac?: string | null;
  wan_state?: string | null;
  rx_power?: string | number | null;
  tx_power?: string | number | null;
  uptime_secs?: string | number | null;
  cpu_pct?: string | number | null;
  mem_pct?: string | number | null;
  temperature?: string | number | null;
  ssids?: string | null;
  clients?: string | number | null;
  last_inform?: string | null;
  last_boot?: string | null;
  registered?: string | null;
};

export type CpeWan = {
  path?: string;
  type?: string;
  name?: string;
  username?: string | null;
  ip?: string | null;
  conn?: string | null;
  status?: string | null;
  uptime?: string | number | null;
  state?: string | null;
  internet?: boolean;
  params?: Record<string, CpeParamValue | null>;
};

export type CpeWlan = {
  index?: number;
  path?: string;
  ssid?: string | null;
  enable?: boolean;
  band?: string | null;
  channel?: string | number | null;
  in_use?: string | number | null;
  auto_channel?: boolean | null;
  standard?: string | null;
  security?: string | null;
  hidden?: boolean | null;
  bssid?: string | null;
  tx_power?: string | number | null;
  clients?: string | number | null;
  bytes_sent?: string | number | null;
  bytes_recv?: string | number | null;
  password?: CpeParamValue | null;
};

export type CpeLanPort = {
  index?: number;
  path?: string;
  name?: string | null;
  status?: string | null;
  speed?: string | number | null;
  duplex?: string | null;
  mac?: string | null;
};

export type CpeHost = {
  name?: string | null;
  mac?: string | null;
  ip?: string | null;
  interface?: string | null;
  active?: boolean;
};

export type CpeEditField = {
  key: string;
  type?: 'bool' | 'enum' | 'password' | 'int' | 'string' | string;
  value?: string | number | boolean | null;
  writable?: boolean;
  min?: number | null;
  max?: number | null;
  options?: string[];
};

export type CpeEditBinding = {
  path: string;
  name?: string;
  value?: boolean;
  writable?: boolean;
};

export type CpeEditTarget = {
  fields?: CpeEditField[];
  binding?: CpeEditBinding[];
};

export type CpeDetail = {
  customer?: CpeCustomer | null;
  inform_interval?: number;
  summary?: CpeSummary | null;
  device?: Record<string, CpeParamValue | null>;
  optical?: Record<string, CpeParamValue | null>;
  wans?: CpeWan[];
  wlans?: CpeWlan[];
  lan?: Record<string, CpeParamValue | null>;
  lan_ports?: CpeLanPort[];
  hosts?: CpeHost[];
  neighbours?: unknown[];
  management?: Record<string, unknown>;
  tasks?: unknown[];
  faults?: unknown[];
  edit?: {
    wan?: Record<string, CpeEditTarget>;
    wifi?: Record<string, CpeEditTarget>;
    lan?: CpeEditTarget;
  };
  olt?: {
    olt_name?: string;
    olt_ip_address?: string;
    port_name?: string;
    onu_id?: string | number;
    onu_index?: string | number;
    status?: string;
    olt_rx_power?: string | number | null;
  } | null;
  diag?: {
    ping?: boolean;
    trace?: boolean;
    speed?: boolean;
  };
};

export async function getCPEDetail(
  serverId: string | number,
  deviceId: string,
): Promise<CpeDetail> {
  const response = await apiGet<CpeDetail>('/getCPEDetail', {
    server_id: serverId,
    device_id: deviceId,
  });
  assertOk(response, response.message || 'Could not load CPE detail.');
  return response.data || {};
}

export async function setCPEConfig(input: {
  serverId: string | number;
  deviceId: string;
  section: string;
  target?: string;
  values: Record<string, string | number | boolean>;
}): Promise<string> {
  const response = await apiPost<unknown>('/setCPEConfig', {
    server_id: input.serverId,
    device_id: input.deviceId,
    section: input.section,
    target: input.target ?? '',
    values: JSON.stringify(input.values),
  });
  assertOk(response, response.message || 'Could not apply settings.');
  return response.message || 'Sent';
}

export const CPE_EDIT_LABELS: Record<string, string> = {
  'wan.username': 'PPPoE username',
  'wan.password': 'PPPoE password',
  'wan.service_name': 'Service name',
  'wan.conn_type': 'Mode',
  'wan.ip_mode': 'IP version',
  'wan.vlan_enable': 'VLAN tagging',
  'wan.vlan_id': 'VLAN ID',
  'wan.nat': 'NAT',
  'wan.mtu': 'MTU',
  'wan.ipv6_addr_origin': 'IPv6 address from',
  'wan.ipv6_pd_enable': 'IPv6 prefix delegation',
  'wan.ipv6_prefix_type': 'IPv6 prefix from',
  'wan.ipv6_dns_type': 'IPv6 DNS from',
};

export const CPE_EDIT_ENUM_LABELS: Record<string, string> = {
  IP_Routed: 'Route',
  IP_Bridged: 'Bridge',
  IPv4: 'IPv4 only',
  IPv6: 'IPv6 only',
  IPv4_IPv6: 'IPv4 + IPv6',
  AutoConfigured: 'Stateless (SLAAC)',
  DHCPv6: 'DHCPv6',
  Static: 'Static',
  DHCP: 'DHCP',
  None: 'None',
};

export const WAN_EDIT_GROUPS: { title: string; keys: string[] }[] = [
  {
    title: 'Login',
    keys: ['wan.username', 'wan.password', 'wan.service_name'],
  },
  {
    title: 'Connection',
    keys: ['wan.conn_type', 'wan.ip_mode', 'wan.nat', 'wan.mtu'],
  },
  {
    title: 'VLAN',
    keys: ['wan.vlan_enable', 'wan.vlan_id'],
  },
  {
    title: 'IPv6',
    keys: [
      'wan.ipv6_addr_origin',
      'wan.ipv6_pd_enable',
      'wan.ipv6_prefix_type',
      'wan.ipv6_dns_type',
    ],
  },
];

export function paramValue(
  params: Record<string, CpeParamValue | null> | undefined,
  key: string,
): string {
  const raw = params?.[key]?.value;
  if (raw == null || raw === '') {
    return '—';
  }
  if (typeof raw === 'boolean') {
    return raw ? 'yes' : 'no';
  }
  return String(raw);
}
