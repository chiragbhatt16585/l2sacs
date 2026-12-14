import { apiGet, assertOk } from './client';
import { num } from './dashboard';

export type ConnectedDeviceRow = {
  mac?: string | null;
  host_name?: string | null;
  ip?: string | null;
  conn_type?: string | null;
  via?: string | null;
  band?: string | null;
  signal_last?: string | number | null;
  signal_min?: string | number | null;
  signal_max?: string | number | null;
  first_seen?: string | null;
  last_seen?: string | null;
  server_id?: string | number | null;
  device_id?: string | null;
  pppoe_username?: string | null;
  customer_name?: string | null;
  customer_mobile?: string | null;
  manufacturer?: string | null;
  product_class?: string | null;
  serial_number?: string | null;
  wan_ip?: string | null;
  rx_power?: string | number | null;
};

export type ConnectedDeviceCounts = {
  total: number;
  wifi: number;
  lan: number;
  b24: number;
  b5: number;
  weak: number;
  routers: number;
};

export type ConnectedDeviceFilter =
  | ''
  | 'wifi'
  | 'lan'
  | '2.4g'
  | '5g'
  | 'weak';

export type ConnectedDeviceQuery = {
  page?: number;
  limit?: number;
  search?: string;
  show?: ConnectedDeviceFilter;
};

export type ConnectedDeviceResult = {
  rows: ConnectedDeviceRow[];
  total: number;
  counts: ConnectedDeviceCounts;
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

export async function getConnectedDevices(
  query: ConnectedDeviceQuery = {},
): Promise<ConnectedDeviceResult> {
  const show = query.show || '';
  const response = await apiGet<{
    rows?: ConnectedDeviceRow[];
    counts?: Partial<ConnectedDeviceCounts>;
  }>(
    '/getConnectedDevices',
    cleanQuery({
      page: query.page ?? 1,
      limit: query.limit ?? 50,
      search: query.search,
      type: show === 'wifi' || show === 'lan' ? show : '',
      band: show === '2.4g' || show === '5g' ? show : '',
      signal: show === 'weak' ? 'weak' : '',
    }),
  );
  assertOk(response, response.message || 'Could not load connected devices.');
  const data = response.data || {};
  const counts = data.counts || {};
  return {
    rows: data.rows || [],
    total: Number(response.rec_count) || 0,
    counts: {
      total: num(counts.total),
      wifi: num(counts.wifi),
      lan: num(counts.lan),
      b24: num(counts.b24),
      b5: num(counts.b5),
      weak: num(counts.weak),
      routers: num(counts.routers),
    },
  };
}

export function connectedDeviceKey(
  row: ConnectedDeviceRow,
  index: number,
): string {
  if (row.server_id != null && row.device_id && row.mac) {
    return `${row.server_id}:${row.device_id}:${row.mac}`;
  }
  if (row.mac) {
    return String(row.mac);
  }
  return `device-${index}`;
}

export function bandLabel(band?: string | null): string {
  if (band === '5g') {
    return '5 GHz';
  }
  if (band === '2.4g') {
    return '2.4 GHz';
  }
  return '—';
}

export function signalTone(
  value?: string | number | null,
): 'good' | 'warn' | 'bad' | 'muted' {
  if (value == null || value === '') {
    return 'muted';
  }
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return 'muted';
  }
  if (n >= -65) {
    return 'good';
  }
  if (n >= -75) {
    return 'warn';
  }
  return 'bad';
}

export function formatRelativeAgo(
  value?: string | null,
  now = Date.now(),
): string {
  if (!value) {
    return '—';
  }
  const normalized = value.includes('T') ? value : value.replace(' ', 'T');
  const then = Date.parse(normalized);
  if (Number.isNaN(then)) {
    return value;
  }
  const diffSec = Math.max(0, Math.round((now - then) / 1000));
  if (diffSec < 60) {
    return 'just now';
  }
  if (diffSec < 3600) {
    const mins = Math.floor(diffSec / 60);
    return mins === 1 ? '1 minute ago' : `${mins} minutes ago`;
  }
  if (diffSec < 86400) {
    const hours = Math.floor(diffSec / 3600);
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  }
  const days = Math.floor(diffSec / 86400);
  return days === 1 ? '1 day ago' : `${days} days ago`;
}
