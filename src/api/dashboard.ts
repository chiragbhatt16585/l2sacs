import { apiGet, assertOk } from './client';

export type AcsBucket = {
  high?: number;
  mid?: number;
  low?: number;
  none?: number;
  good?: number;
  poor?: number;
  weak?: number;
  up?: number;
  down?: number;
  unknown?: number;
  offline_long?: number;
  offline_recent?: number;
  online?: number;
};

export type AcsKpi = {
  total?: number;
  online?: number;
  new_month?: number;
  new_7d?: number;
  clients?: number;
  poor_rx?: number;
  busy?: number;
  offline_day?: number;
  vendors?: number;
};

export type AcsModelRow = {
  manufacturer?: string;
  product_class?: string;
  n?: string | number;
  online?: string | number;
};

export type AcsFirmwareRow = {
  manufacturer?: string;
  product_class?: string;
  software_version?: string;
  n?: string | number;
};

export type AcsFranchiseeRow = {
  franchisee?: string;
  n?: string | number;
  online?: string | number;
  poor_rx?: string | number;
};

export type AcsNewDay = {
  day?: string;
  n?: string | number;
};

export type AcsAttentionDevice = {
  server_id?: string | number;
  device_id?: string;
  pppoe_username?: string;
  customer_name?: string;
  franchisee?: string;
  product_class?: string;
  rx_power?: string | number;
  wan_state?: string;
  cpu_pct?: string | number;
  mem_pct?: string | number;
  last_inform?: string;
};

export type AcsOverview = {
  kpi?: AcsKpi;
  status?: AcsBucket;
  rx?: AcsBucket;
  cpu?: AcsBucket;
  mem?: AcsBucket;
  temp?: AcsBucket;
  wan?: AcsBucket;
  models?: AcsModelRow[];
  firmware?: AcsFirmwareRow[];
  franchisees?: AcsFranchiseeRow[];
  new_days?: AcsNewDay[];
  attention?: {
    poor_rx?: AcsAttentionDevice[];
    busy?: AcsAttentionDevice[];
    went_offline?: AcsAttentionDevice[];
  };
  thresholds?: {
    rx_poor?: number;
    rx_weak?: number;
    rx_high?: number;
    high_pct?: number;
  };
  scope_error?: string | null;
};

export async function getACSOverview(): Promise<AcsOverview> {
  const response = await apiGet<AcsOverview>('/getACSOverview');
  assertOk(response, response.message || 'Could not load ACS overview.');
  return response.data || {};
}

/** Slot tuple from PON ports: [onu_id?, label?, status] — status 0=offline, 1=online good RX, 2=online weak RX */
export type NetworkOnuSlot = [
  string | number | null | undefined,
  string | number | null | undefined,
  number | string | null | undefined,
  ...unknown[],
];

export type OltDevice = {
  id?: string | number;
  olt_name?: string;
  olt_brand?: string;
  device_model?: string;
  olt_ip_address?: string;
  olt_type?: string;
  device_status?: string;
  online_onu?: string | number;
  offline_onu?: string | number;
  cpu_usage?: string | number | null;
  mem_usage?: string | number | null;
  temperature?: string | number | null;
  ping_ms?: string | number | null;
  uptime?: string | null;
  uplink_rx_bps?: string | number | null;
  uplink_tx_bps?: string | number | null;
  pon_port_count?: string | number | null;
  last_polled_ts?: string | null;
};

export type NetworkPort = {
  id?: string | number;
  olt_id?: string | number;
  olt_name?: string;
  port_type?: 'pon' | 'uplink' | string;
  port_name?: string;
  port_status?: 'up' | 'down' | string;
  port_admin_status?: string;
  online_onu?: string | number;
  inactive_onu?: string | number;
  speed?: string | number | null;
  rx_bps?: string | number | null;
  tx_bps?: string | number | null;
  temp?: string | number | null;
  voltage?: string | number | null;
  transmit_power?: string | number | null;
  received_power?: string | number | null;
  errors?: string | number | null;
  slots?: NetworkOnuSlot[];
};

export type NetworkAttention = {
  event_key?: string;
  severity?: string;
  device_name?: string;
  reason?: string;
  metric_current?: string;
  triggered_on?: string;
  olt_id?: string | number;
  port_id?: string | number | null;
  onu_id?: string | number | null;
};

export type NetworkOverview = {
  olts?: OltDevice[];
  ports?: NetworkPort[];
  attention?: NetworkAttention[];
  rx_limit?: number | string | null;
  rx_high?: number | string | null;
};

export async function getNetworkOverview(): Promise<NetworkOverview> {
  const response = await apiGet<NetworkOverview>('/getNetworkOverview');
  assertOk(response, response.message || 'Could not load network overview.');
  const data = response.data || {};
  return {
    ...data,
    olts: (data.olts || []).map(olt => ({
      ...olt,
      id: olt.id != null ? Number(olt.id) : olt.id,
    })),
    ports: (data.ports || []).map(port => ({
      ...port,
      id: port.id != null ? Number(port.id) : port.id,
      olt_id: port.olt_id != null ? Number(port.olt_id) : port.olt_id,
    })),
  };
}

export function slotStatus(slot: NetworkOnuSlot | undefined): number {
  if (!slot) {
    return 0;
  }
  return num(slot[2]);
}

export function num(value: string | number | null | undefined): number {
  if (value == null || value === '') {
    return 0;
  }
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function formatDayLabel(day?: string): string {
  if (!day) {
    return '';
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) {
    return day;
  }
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(date.getTime())) {
    return day;
  }
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
  });
}

export function decodeDeviceId(deviceId?: string): string {
  if (!deviceId) {
    return '';
  }
  try {
    return decodeURIComponent(deviceId);
  } catch {
    return deviceId;
  }
}
