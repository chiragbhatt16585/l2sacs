import { apiGet, assertOk } from './client';

export type OltListRow = {
  id?: string | number;
  olt_name?: string;
  olt_brand?: string;
  serial_number?: string;
  device_model?: string;
  hw_version?: string;
  sw_version?: string;
  mac_addr?: string;
  license_limit?: string;
  license_time?: string;
  pon_port_count?: string | number | null;
  sys_location?: string;
  sys_contact?: string;
  sys_descr?: string;
  sys_name?: string;
  card_name?: string;
  uptime?: string | null;
  cpu_usage?: string | number | null;
  mem_usage?: string | number | null;
  temperature?: string | number | null;
  device_status?: string;
  last_polled_ts?: string | null;
  last_ping_ts?: string | null;
  ping_ms?: string | number | null;
  status?: string;
  entry_date?: string;
  config_id?: string | number;
  olt_ip_address?: string;
  snmp_ip_address?: string;
  snmp_port?: string | number;
  olt_type?: string;
  config_description?: string;
  online_onu?: string | number;
  offline_onu?: string | number;
  uplink_rx_bps?: string | number | null;
  uplink_tx_bps?: string | number | null;
};

export type OltListResult = {
  rows: OltListRow[];
  total: number;
};

function asRows(data: unknown): OltListRow[] {
  if (Array.isArray(data)) {
    return data as OltListRow[];
  }
  if (data && typeof data === 'object') {
    const obj = data as { rows?: unknown; devices?: unknown; olts?: unknown };
    if (Array.isArray(obj.rows)) {
      return obj.rows as OltListRow[];
    }
    if (Array.isArray(obj.devices)) {
      return obj.devices as OltListRow[];
    }
    if (Array.isArray(obj.olts)) {
      return obj.olts as OltListRow[];
    }
  }
  return [];
}

/** GET /l2s/api/getOLTDevices */
export async function getOLTDevices(): Promise<OltListResult> {
  const response = await apiGet<OltListRow[] | Record<string, unknown>>(
    '/getOLTDevices',
  );
  assertOk(response, response.message || 'Could not load OLTs.');
  const rows = asRows(response.data);
  return {
    rows,
    total: Number(response.rec_count ?? rows.length) || rows.length,
  };
}

export function oltRowKey(row: OltListRow, index: number) {
  return String(row.id ?? row.serial_number ?? row.olt_name ?? index);
}

export function isOltOnline(row: OltListRow) {
  return String(row.device_status || '').toLowerCase() === 'online';
}

/** Format raw bits/sec like the web OLT table (Mbps / Gbps). */
export function formatUplinkBps(bps: string | number | null | undefined) {
  const n = Number(bps);
  if (!Number.isFinite(n) || n < 0) {
    return '—';
  }
  const mbps = n / 1_000_000;
  if (mbps >= 1000) {
    return `${(mbps / 1000).toFixed(2)} Gbps`;
  }
  return `${mbps.toFixed(2)} Mbps`;
}

export function countOltStatus(rows: OltListRow[]) {
  let online = 0;
  let offline = 0;
  rows.forEach(row => {
    if (isOltOnline(row)) {
      online += 1;
    } else {
      offline += 1;
    }
  });
  return { total: rows.length, online, offline };
}

export type OltPort = {
  id?: string | number;
  olt_id?: string | number;
  olt_name?: string;
  port_type?: 'pon' | 'uplink' | string;
  port_index?: string | number;
  port_name?: string;
  port_description?: string;
  port_admin_status?: string;
  port_status?: string;
  online_onu?: string | number;
  inactive_onu?: string | number;
  speed?: string | null;
  rx_bps?: string | number | null;
  tx_bps?: string | number | null;
  errors?: string | number | null;
  in_errors?: string | number | null;
  out_errors?: string | number | null;
  last_update?: string | null;
  temp?: string | number | null;
  voltage?: string | number | null;
  bias_current?: string | number | null;
  transmit_power?: string | number | null;
  received_power?: string | number | null;
  optical_updated?: string | null;
  /** Optional slot map when API includes per-ONU status */
  slots?: unknown[];
};

export type OltPollEvent = {
  task?: string;
  action?: string;
  message?: string;
  poll_seconds?: string | number;
  created_at?: string;
};

export type OltPollHistoryResult = {
  rows: OltPollEvent[];
  total: number;
};

const POLL_TASK_LABELS: Record<string, string> = {
  onu_optics: 'ONU RX / TX',
  system: 'OLT CPU / memory / temp',
  ports: 'Ports & traffic',
  port_optics: 'PON / uplink optics',
  status: 'ONU status',
  ping: 'Ping',
  static: 'Names / MAC / VLANs',
  optics: 'Optics',
};

/** Friendly label for poll task codes (matches web Poll history). */
export function pollTaskLabel(task?: string | null) {
  if (!task) {
    return 'Poll';
  }
  const key = String(task).toLowerCase();
  return POLL_TASK_LABELS[key] || String(task).replace(/_/g, ' ');
}

export function isPollOk(action?: string | null) {
  const a = String(action || '').toLowerCase();
  return a.includes('ok') || a.includes('updated') || a.includes('data');
}

export function formatPollTook(seconds?: string | number | null) {
  if (seconds == null || seconds === '') {
    return '—';
  }
  const n = Number(seconds);
  if (!Number.isFinite(n)) {
    return String(seconds);
  }
  return `${n} s`;
}

/** GET /l2s/api/getPollHistory?olt_id=… */
export async function getPollHistory(
  oltId: string | number,
): Promise<OltPollHistoryResult> {
  const response = await apiGet<OltPollEvent[] | Record<string, unknown>>(
    '/getPollHistory',
    { olt_id: oltId },
  );
  assertOk(response, response.message || 'Could not load poll history.');
  const data = response.data;
  const rows = Array.isArray(data)
    ? (data as OltPollEvent[])
    : data && typeof data === 'object' && Array.isArray((data as { rows?: unknown }).rows)
      ? ((data as { rows: OltPollEvent[] }).rows)
      : [];
  return {
    rows,
    total: Number(response.rec_count ?? rows.length) || rows.length,
  };
}

export type OltErrorEvent = {
  message?: string;
  created_at?: string;
};

export type OltDetail = {
  olt: OltListRow;
  ports: OltPort[];
  onu_capacity?: number;
  last_poll?: OltPollEvent | null;
  last_error?: OltErrorEvent | null;
};

/** GET /l2s/api/getOLTDetail?olt_id=… */
export async function getOLTDetail(oltId: string | number): Promise<OltDetail> {
  const response = await apiGet<{
    olt?: OltListRow;
    ports?: OltPort[];
    onu_capacity?: number;
    last_poll?: OltPollEvent | null;
    last_error?: OltErrorEvent | null;
  }>('/getOLTDetail', { olt_id: oltId });
  assertOk(response, response.message || 'Could not load OLT detail.');
  const data = response.data || {};
  return {
    olt: data.olt || {},
    ports: Array.isArray(data.ports) ? data.ports : [],
    onu_capacity: data.onu_capacity,
    last_poll: data.last_poll ?? null,
    last_error: data.last_error ?? null,
  };
}

export function isPortUp(port: OltPort) {
  return String(port.port_status || '').toLowerCase() === 'up';
}

/** Bits/sec → Mbps number for charts and compact labels. */
export function bpsToMbps(bps: string | number | null | undefined) {
  const n = Number(bps);
  if (!Number.isFinite(n) || n < 0) {
    return 0;
  }
  return n / 1_000_000;
}

/** Web “Mbps down - up” uses OLT TX as down, RX as up. */
export function formatPortMbpsPair(port: OltPort) {
  const down = bpsToMbps(port.tx_bps);
  const up = bpsToMbps(port.rx_bps);
  return `${down.toFixed(1)} - ${up.toFixed(1)}`;
}

export function parseSpeedMbps(speed?: string | null) {
  if (!speed) {
    return 0;
  }
  const match = String(speed).match(/([\d.]+)\s*(G|M)?/i);
  if (!match) {
    return 0;
  }
  const value = Number(match[1]);
  if (!Number.isFinite(value)) {
    return 0;
  }
  const unit = (match[2] || 'M').toUpperCase();
  return unit === 'G' ? value * 1000 : value;
}

/** Downlink utilization vs port speed (matches web capacity bar). */
export function portUtilizationPct(port: OltPort) {
  const capacity = parseSpeedMbps(port.speed);
  if (!capacity) {
    return 0;
  }
  return Math.min(100, (bpsToMbps(port.tx_bps) / capacity) * 100);
}

export function formatShortUptime(uptime?: string | null) {
  if (!uptime) {
    return '—';
  }
  const days = uptime.match(/(\d+)\s*Days?/i);
  const hours = uptime.match(/(\d+)\s*Hours?/i);
  const d = days ? Number(days[1]) : 0;
  const h = hours ? Number(hours[1]) : 0;
  if (days || hours) {
    return `${d} days ${h} h`;
  }
  return uptime;
}

export function formatOptic(
  value: string | number | null | undefined,
  suffix = '',
) {
  if (value == null || value === '') {
    return '—';
  }
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return String(value);
  }
  return `${n.toFixed(2)}${suffix}`;
}

export function sortPorts(ports: OltPort[]) {
  return [...ports].sort((a, b) => {
    const ai = Number(a.port_index) || 0;
    const bi = Number(b.port_index) || 0;
    return ai - bi;
  });
}

export type OltOpticalSample = {
  ts?: string;
  rx_power?: string | number | null;
  tx_power?: string | number | null;
  temperature?: string | number | null;
};

export type OltOpticalHistory = {
  rows: OltOpticalSample[];
  bucket_seconds?: number;
};

/** GET /l2s/api/getPortOpticalHistory?port_id=…&hours=… */
export async function getPortOpticalHistory(
  portId: string | number,
  hours: number,
): Promise<OltOpticalHistory> {
  const response = await apiGet<{
    rows?: OltOpticalSample[];
    bucket_seconds?: number;
  }>('/getPortOpticalHistory', { port_id: portId, hours });
  assertOk(response, response.message || 'Could not load optics history.');
  const data = response.data || {};
  return {
    rows: Array.isArray(data.rows) ? data.rows : [],
    bucket_seconds: data.bucket_seconds,
  };
}

export function opticNum(value: string | number | null | undefined) {
  if (value == null || value === '') {
    return null;
  }
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Short axis label from sample timestamp. */
export function formatOpticTs(ts?: string | null) {
  if (!ts) {
    return '—';
  }
  const match = ts.match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/);
  if (!match) {
    return ts;
  }
  return `${match[4]}:${match[5]}`;
}

export const OPTIC_TX_RANGE = { min: 2, max: 10 } as const;
export const OPTIC_TEMP_RANGE = { min: 0, max: 70 } as const;

export function isTxOutOfRange(value: number | null) {
  if (value == null) {
    return false;
  }
  return value < OPTIC_TX_RANGE.min || value > OPTIC_TX_RANGE.max;
}

export function isTempOutOfRange(value: number | null) {
  if (value == null) {
    return false;
  }
  return value < OPTIC_TEMP_RANGE.min || value > OPTIC_TEMP_RANGE.max;
}
