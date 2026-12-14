import { apiGet, assertOk } from './client';
import { formatUplinkBps } from './olts';

export type SwitchListRow = {
  id?: string | number;
  ip_address?: string;
  description?: string;
  switch_name?: string;
  vendor?: string;
  model?: string;
  firmware?: string;
  mac_addr?: string;
  sys_descr?: string;
  sys_location?: string;
  sys_contact?: string;
  uptime?: string | null;
  port_count?: string | number | null;
  cpu_usage?: string | number | null;
  mem_usage?: string | number | null;
  temperature?: string | number | null;
  device_status?: string;
  last_ping_ts?: string | null;
  ping_ms?: string | number | null;
  last_polled_ts?: string | null;
  entry_date?: string;
  ports_up?: string | number | null;
  ports_total?: string | number | null;
  rx_bps?: string | number | null;
  tx_bps?: string | number | null;
  sfp_count?: string | number | null;
  mac_count?: string | number | null;
};

export type SwitchListResult = {
  rows: SwitchListRow[];
  total: number;
};

function asRows(data: unknown): SwitchListRow[] {
  if (Array.isArray(data)) {
    return data as SwitchListRow[];
  }
  if (data && typeof data === 'object') {
    const obj = data as {
      rows?: unknown;
      devices?: unknown;
      switches?: unknown;
    };
    if (Array.isArray(obj.rows)) {
      return obj.rows as SwitchListRow[];
    }
    if (Array.isArray(obj.devices)) {
      return obj.devices as SwitchListRow[];
    }
    if (Array.isArray(obj.switches)) {
      return obj.switches as SwitchListRow[];
    }
  }
  return [];
}

/** GET /l2s/api/getSwitchDevices */
export async function getSwitchDevices(): Promise<SwitchListResult> {
  const response = await apiGet<SwitchListRow[] | Record<string, unknown>>(
    '/getSwitchDevices',
  );
  assertOk(response, response.message || 'Could not load switches.');
  const rows = asRows(response.data);
  return {
    rows,
    total: Number(response.rec_count ?? rows.length) || rows.length,
  };
}

export function switchRowKey(row: SwitchListRow, index: number) {
  return String(row.id ?? row.mac_addr ?? row.switch_name ?? index);
}

export function isSwitchOnline(row: SwitchListRow) {
  return String(row.device_status || '').toLowerCase() === 'online';
}

export function countSwitchStatus(rows: SwitchListRow[]) {
  let online = 0;
  let offline = 0;
  rows.forEach(row => {
    if (isSwitchOnline(row)) {
      online += 1;
    } else {
      offline += 1;
    }
  });
  return { total: rows.length, online, offline };
}

export { formatUplinkBps as formatSwitchBps };

export type SwitchPort = {
  id?: string | number;
  if_index?: string | number;
  port_name?: string;
  port_alias?: string | null;
  if_type?: string | number;
  port_kind?: 'port' | 'lag' | 'logical' | string;
  lag_port_id?: string | number | null;
  pvid?: string | number | null;
  note?: string | null;
  admin_status?: string;
  oper_status?: string;
  speed_mbps?: string | number | null;
  rx_bps?: string | number | null;
  tx_bps?: string | number | null;
  in_octets?: string | number | null;
  out_octets?: string | number | null;
  in_errors?: string | number | null;
  out_errors?: string | number | null;
  in_discards?: string | number | null;
  out_discards?: string | number | null;
  in_ucast?: string | number | null;
  out_ucast?: string | number | null;
  in_mcast?: string | number | null;
  out_mcast?: string | number | null;
  in_bcast?: string | number | null;
  out_bcast?: string | number | null;
  errors_delta?: string | number | null;
  fcs_errors?: string | number | null;
  align_errors?: string | number | null;
  sfp_present?: string | number | null;
  sfp_vendor?: string | null;
  sfp_part?: string | null;
  sfp_serial?: string | null;
  sfp_temp?: string | number | null;
  sfp_voltage?: string | number | null;
  sfp_bias?: string | number | null;
  sfp_tx?: string | number | null;
  sfp_rx?: string | number | null;
  sfp_ts?: string | null;
  mac_count?: string | number | null;
  last_update?: string | null;
  alerts?: string[];
};

export type SwitchPortVlanMember = {
  vlan_id: string;
  vlan_name?: string;
  mode: 't' | 'u' | string;
};

export type SwitchVlan = {
  vlan_id?: string | number;
  vlan_name?: string;
  last_seen?: string;
  members?: string;
};

export type SwitchNeighbor = {
  id?: string;
  port_id?: string | number;
  local_port?: string | null;
  chassis_id?: string | null;
  remote_port?: string | null;
  remote_port_desc?: string | null;
  remote_name?: string | null;
  remote_descr?: string | null;
  remote_ip?: string | null;
  first_seen?: string;
  last_seen?: string;
  our_switch_id?: string | number | null;
  our_olt_id?: string | number | null;
  source?: string;
};

export type SwitchPollEvent = {
  task?: string;
  action?: string;
  message?: string;
  poll_seconds?: string | number;
  created_at?: string;
};

export type SwitchTask = {
  task?: string;
  last_ok?: string;
  last_status?: string;
  last_message?: string;
  next_run?: string;
};

export type SwitchDetailRow = SwitchListRow & {
  sync_status?: string;
  sync_message?: string;
};

export type SwitchDetail = {
  switch: SwitchDetailRow;
  ports: SwitchPort[];
  vlans: SwitchVlan[];
  neighbors: SwitchNeighbor[];
  tasks: SwitchTask[];
  task_every?: Record<string, number>;
  alerts: unknown[];
  last_poll?: SwitchPollEvent | null;
  last_error?: SwitchPollEvent | null;
  polls: SwitchPollEvent[];
};

/** GET /l2s/api/getSwitchDetail?switch_id=… */
export async function getSwitchDetail(
  switchId: string | number,
): Promise<SwitchDetail> {
  const response = await apiGet<{
    switch?: SwitchDetailRow;
    ports?: SwitchPort[];
    vlans?: SwitchVlan[];
    neighbors?: SwitchNeighbor[];
    tasks?: SwitchTask[];
    task_every?: Record<string, number>;
    alerts?: unknown[];
    last_poll?: SwitchPollEvent | null;
    last_error?: SwitchPollEvent | null;
    polls?: SwitchPollEvent[];
  }>('/getSwitchDetail', { switch_id: switchId });
  assertOk(response, response.message || 'Could not load switch detail.');
  const data = response.data || {};
  return {
    switch: data.switch || {},
    ports: Array.isArray(data.ports) ? data.ports : [],
    vlans: Array.isArray(data.vlans) ? data.vlans : [],
    neighbors: Array.isArray(data.neighbors) ? data.neighbors : [],
    tasks: Array.isArray(data.tasks) ? data.tasks : [],
    task_every: data.task_every,
    alerts: Array.isArray(data.alerts) ? data.alerts : [],
    last_poll: data.last_poll ?? null,
    last_error: data.last_error ?? null,
    polls: Array.isArray(data.polls) ? data.polls : [],
  };
}

export type SwitchLinkState = 'up' | 'down' | 'shut';

export function switchLinkState(port: SwitchPort): SwitchLinkState {
  const admin = String(port.admin_status || '').toLowerCase();
  const oper = String(port.oper_status || '').toLowerCase();
  if (admin === 'down') {
    return 'shut';
  }
  if (oper === 'up') {
    return 'up';
  }
  return 'down';
}

export function isSfpPort(port: SwitchPort) {
  return Number(port.sfp_present) === 1;
}

export function portTypeLabel(port: SwitchPort) {
  const kind = String(port.port_kind || '').toLowerCase();
  if (kind === 'lag') {
    return 'LAG';
  }
  if (kind === 'logical') {
    return 'Logical';
  }
  if (isSfpPort(port)) {
    return 'SFP';
  }
  return 'Ethernet';
}

export function formatSpeedLabel(speedMbps?: string | number | null) {
  const n = Number(speedMbps);
  if (!Number.isFinite(n) || n <= 0) {
    return '—';
  }
  if (n >= 1000) {
    const g = n / 1000;
    return Number.isInteger(g) ? `${g}G` : `${g.toFixed(1)}G`;
  }
  return `${n}M`;
}

/** Compact rate for port tables (Kbps / Mbps / Gbps). */
export function formatRateBps(bps: string | number | null | undefined) {
  const n = Number(bps);
  if (!Number.isFinite(n) || n < 0) {
    return '—';
  }
  if (n < 1000) {
    return `${n.toFixed(0)} bps`;
  }
  const kbps = n / 1000;
  if (kbps < 1000) {
    return `${kbps.toFixed(1)} Kbps`;
  }
  const mbps = kbps / 1000;
  if (mbps < 1000) {
    return `${mbps.toFixed(1)} Mbps`;
  }
  return `${(mbps / 1000).toFixed(2)} Gbps`;
}

export function formatInOut(port: SwitchPort) {
  return `${formatRateBps(port.rx_bps)} · ${formatRateBps(port.tx_bps)}`;
}

export function portUsePct(port: SwitchPort, direction: 'in' | 'out') {
  const speed = Number(port.speed_mbps);
  if (!Number.isFinite(speed) || speed <= 0) {
    return 0;
  }
  const bps = Number(direction === 'in' ? port.rx_bps : port.tx_bps) || 0;
  return Math.min(100, (bps / (speed * 1_000_000)) * 100);
}

export function formatUseInOut(port: SwitchPort) {
  return `${portUsePct(port, 'in').toFixed(1)}% · ${portUsePct(port, 'out').toFixed(1)}%`;
}

/** Parse "(ticks) 24 days, 4:16:55.07" → "24 days 4 h". */
export function formatSwitchUptime(uptime?: string | null) {
  if (!uptime) {
    return '—';
  }
  const days = uptime.match(/(\d+)\s*days?/i);
  const time = uptime.match(/(\d+):(\d+):/);
  if (days || time) {
    const d = days ? Number(days[1]) : 0;
    const h = time ? Number(time[1]) : 0;
    return `${d} days ${h} h`;
  }
  return uptime.replace(/^\([^)]*\)\s*/, '').trim() || uptime;
}

export function physicalPorts(ports: SwitchPort[]) {
  return ports.filter(port => String(port.port_kind || '').toLowerCase() === 'port');
}

export function lagPorts(ports: SwitchPort[]) {
  return ports.filter(port => String(port.port_kind || '').toLowerCase() === 'lag');
}

export function logicalPorts(ports: SwitchPort[]) {
  return ports.filter(
    port => String(port.port_kind || '').toLowerCase() === 'logical',
  );
}

export function portsAndLag(ports: SwitchPort[]) {
  return ports.filter(port => {
    const kind = String(port.port_kind || '').toLowerCase();
    return kind === 'port' || kind === 'lag';
  });
}

export function sfpPorts(ports: SwitchPort[]) {
  return ports.filter(isSfpPort);
}

export function countInterfaces(ports: SwitchPort[]) {
  return {
    ports: physicalPorts(ports).length,
    lag: lagPorts(ports).length,
    logical: logicalPorts(ports).length,
  };
}

export function portsUpCount(ports: SwitchPort[]) {
  const physical = physicalPorts(ports);
  const up = physical.filter(port => switchLinkState(port) === 'up').length;
  return { up, total: physical.length };
}

/** Bytes → KB / MB / GB (matches web port detail). */
export function formatOctets(value?: string | number | null) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) {
    return '—';
  }
  if (n < 1000) {
    return `${Math.round(n)} B`;
  }
  const kb = n / 1000;
  if (kb < 1000) {
    return `${kb.toFixed(2)} KB`;
  }
  const mb = kb / 1000;
  if (mb < 1000) {
    return `${mb.toFixed(2)} MB`;
  }
  const gb = mb / 1000;
  if (gb < 1000) {
    return `${gb.toFixed(2)} GB`;
  }
  return `${(gb / 1000).toFixed(2)} TB`;
}

/** Large counters → 30.39 M / 708.48 K. */
export function formatPacketCount(value?: string | number | null) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) {
    return '—';
  }
  if (n < 1000) {
    return String(Math.round(n));
  }
  const k = n / 1000;
  if (k < 1000) {
    return `${k.toFixed(k >= 100 ? 0 : 2)} K`;
  }
  const m = k / 1000;
  if (m < 1000) {
    return `${m.toFixed(m >= 100 ? 0 : 2)} M`;
  }
  return `${(m / 1000).toFixed(2)} B`;
}

/** VLANs that include this port id in members ("12:t,5:u"). */
export function vlansForPort(
  vlans: SwitchVlan[],
  portId?: string | number | null,
): SwitchPortVlanMember[] {
  if (portId == null || portId === '') {
    return [];
  }
  const id = String(portId);
  const out: SwitchPortVlanMember[] = [];
  for (const vlan of vlans) {
    const members = String(vlan.members || '');
    if (!members) {
      continue;
    }
    for (const part of members.split(',')) {
      const [memberId, mode] = part.trim().split(':');
      if (memberId === id) {
        out.push({
          vlan_id: String(vlan.vlan_id ?? ''),
          vlan_name: vlan.vlan_name || undefined,
          mode: (mode || 't').toLowerCase(),
        });
        break;
      }
    }
  }
  return out.sort((a, b) => Number(a.vlan_id) - Number(b.vlan_id));
}

export function neighborsForPort(
  neighbors: SwitchNeighbor[],
  portId?: string | number | null,
) {
  if (portId == null || portId === '') {
    return [];
  }
  const id = String(portId);
  return neighbors.filter(row => String(row.port_id) === id);
}
