import { apiGet, assertOk } from './client';

export type EventDefinition = {
  id?: string | number;
  event_key?: string;
  name?: string;
  description?: string;
  severity?: string;
  device_type?: string;
  resolve_alert?: string;
  enabled?: string | number;
  open_count?: string | number;
  channels?: string[];
  threshold?: unknown;
  options?: Record<string, unknown>;
};

export type EventLog = {
  id?: string | number;
  event_key?: string;
  event_name?: string;
  severity?: string;
  device_type?: string;
  device_name?: string;
  reason?: string | null;
  metric_name?: string | null;
  metric_current?: string | number | null;
  metric_threshold?: string | number | null;
  state?: string;
  notified?: string | number;
  triggered_on?: string | null;
  resolved_on?: string | null;
  olt_id?: string | number | null;
  port_id?: string | number | null;
  onu_id?: string | number | null;
  escalation_level?: string | number;
  acked_by?: string | null;
  acked_on?: string | null;
  duration_sec?: string | number | null;
};

export type EventLogQuery = {
  state?: 'open' | 'cleared' | 'all' | '';
  severity?: 'critical' | 'warning' | 'info' | '';
  hours?: number;
  page?: number;
  per_page?: number;
  device_type?: string;
  search?: string;
};

export type EventLogResult = {
  rows: EventLog[];
  total: number;
  page: number;
  perPage: number;
};

export type EventSummaryCounts = {
  open?: number;
  cleared?: number;
  all?: number;
  open_by_severity?: {
    critical?: number;
    warning?: number;
    info?: number;
  };
};

export type EventSummaryBucket = {
  t?: string;
  critical?: string | number;
  warning?: string | number;
  info?: string | number;
};

export type EventNoisyDevice = {
  device_name?: string;
  device_type?: string;
  c?: string | number;
  open_now?: string | number;
};

export type EventSummary = {
  hours?: number;
  counts?: EventSummaryCounts;
  open_by_type?: Record<string, number>;
  buckets?: EventSummaryBucket[];
  slot_seconds?: number;
  noisy?: EventNoisyDevice[];
};

export type EventDetailAlert = EventLog & {
  ref_key?: string | null;
  escalated_on?: string | null;
  event_description?: string | null;
};

export type EventDetailPeriod = {
  id?: string | number;
  event_key?: string;
  event_name?: string;
  severity?: string;
  reason?: string | null;
  metric_current?: string | number | null;
  triggered_on?: string | null;
  resolved_on?: string | null;
  duration_sec?: string | number | null;
};

export type EventDetailService = {
  clear_pct?: number;
  in_alert_sec?: number | null;
  times?: number;
  mean_clear_sec?: number | null;
  longest_sec?: number | null;
};

export type EventDetail = {
  alert: EventDetailAlert;
  is_outage?: boolean;
  window?: {
    hours?: number;
    from?: string;
    to?: string;
  };
  service?: EventDetailService;
  periods?: EventDetailPeriod[];
};

export async function getEventDefinitions(): Promise<EventDefinition[]> {
  const response = await apiGet<EventDefinition[]>('/getEventDefinitions');
  assertOk(response, response.message || 'Could not load event definitions.');
  return response.data || [];
}

/** GET /l2s/api/getEventLogs?state=&severity=&hours=&page=&per_page= */
export async function getEventLogs(
  query: EventLogQuery = {},
): Promise<EventLogResult> {
  const page = query.page ?? 1;
  const perPage = query.per_page ?? 25;
  const params: Record<string, string | number> = {
    hours: query.hours ?? 24,
    page,
    per_page: perPage,
  };
  if (query.state && query.state !== 'all') {
    params.state = query.state;
  }
  if (query.severity) {
    params.severity = query.severity;
  }
  if (query.device_type) {
    params.device_type = query.device_type;
  }
  if (query.search) {
    params.search = query.search;
  }

  const response = await apiGet<EventLog[] | Record<string, unknown>>(
    '/getEventLogs',
    params,
  );
  assertOk(response, response.message || 'Could not load alerts.');
  const data = response.data;
  const rows = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && Array.isArray((data as { rows?: unknown }).rows)
      ? ((data as { rows: EventLog[] }).rows)
      : [];
  return {
    rows,
    total: Number(response.rec_count ?? rows.length) || rows.length,
    page,
    perPage,
  };
}

/** GET /l2s/api/getEventDetail?id=&hours= */
export async function getEventDetail(
  id: string | number,
  hours = 24,
): Promise<EventDetail> {
  const response = await apiGet<EventDetail>('/getEventDetail', { id, hours });
  assertOk(response, response.message || 'Could not load alert detail.');
  const data = response.data;
  if (!data?.alert) {
    throw new Error(response.message || 'Alert not found.');
  }
  return {
    alert: data.alert,
    is_outage: data.is_outage,
    window: data.window,
    service: data.service,
    periods: Array.isArray(data.periods) ? data.periods : [],
  };
}

export function alertTypeName(type?: string | null) {
  if (!type) {
    return 'Device';
  }
  return type === 'ONT' ? 'ONU' : type;
}

export type TimelineSeg = {
  left: number;
  width: number;
  open: boolean;
  severity?: string;
  title: string;
};

/** Build % timeline segments for the alert window (matches web lanes). */
export function buildTimelineSegs(
  detail: EventDetail,
): TimelineSeg[] {
  const from = parseAlertTime(detail.window?.from);
  const to = parseAlertTime(detail.window?.to);
  if (!from || !to || to <= from) {
    return [];
  }
  const span = to - from;
  const periods = detail.periods?.length
    ? detail.periods
    : detail.alert
      ? [
          {
            event_name: detail.alert.event_name,
            event_key: detail.alert.event_key,
            severity: detail.alert.severity,
            triggered_on: detail.alert.triggered_on,
            resolved_on: detail.alert.resolved_on,
            duration_sec: detail.alert.duration_sec,
            metric_current: detail.alert.metric_current,
          },
        ]
      : [];
  const segs: TimelineSeg[] = [];
  for (const period of periods) {
    const start = Math.max(from, parseAlertTime(period.triggered_on) || from);
    const end = Math.min(
      to,
      period.resolved_on ? parseAlertTime(period.resolved_on) || to : to,
    );
    if (end <= start && period.resolved_on) {
      continue;
    }
    const left = ((start - from) / span) * 100;
    const width = Math.max(0.3, ((end - start) / span) * 100);
    segs.push({
      left,
      width,
      open: !period.resolved_on,
      severity: period.severity,
      title: `${period.event_name || period.event_key}: ${period.triggered_on} → ${period.resolved_on || 'still open'} (${formatAlertDuration(period.duration_sec)})`,
    });
  }
  return segs;
}

export function parseAlertTime(value?: string | null) {
  if (!value) {
    return null;
  }
  const normalized = value.includes('T') ? value : value.replace(' ', 'T');
  const ms = Date.parse(normalized);
  return Number.isNaN(ms) ? null : ms;
}

/** GET /l2s/api/getEventSummary?hours=&device_type=&search= */
export async function getEventSummary(query: {
  hours?: number;
  device_type?: string;
  search?: string;
} = {}): Promise<EventSummary> {
  const params: Record<string, string | number> = {
    hours: query.hours ?? 24,
  };
  if (query.device_type) {
    params.device_type = query.device_type;
  }
  if (query.search) {
    params.search = query.search;
  }
  const response = await apiGet<EventSummary>('/getEventSummary', params);
  assertOk(response, response.message || 'Could not load alert summary.');
  return response.data || {};
}

/** Web device filter keys: ONU → ONT, Switch → SWITCH. */
export function alertDeviceApiType(filter: string) {
  if (filter === 'ONU') {
    return 'ONT';
  }
  if (filter === 'Switch') {
    return 'SWITCH';
  }
  return filter;
}

export function windowLabel(hours: number) {
  if (hours >= 720) {
    return '30 d';
  }
  if (hours >= 168) {
    return '7 d';
  }
  return '24 h';
}

export function slotLabel(slotSeconds?: number) {
  const n = Number(slotSeconds) || 3600;
  if (n >= 86400) {
    return 'day';
  }
  if (n >= 21600) {
    return '6 hours';
  }
  return 'hour';
}

export function bucketTotal(bucket: EventSummaryBucket) {
  return (
    (Number(bucket.critical) || 0) +
    (Number(bucket.warning) || 0) +
    (Number(bucket.info) || 0)
  );
}

export function formatBucketTime(value?: string | null) {
  if (!value) {
    return '';
  }
  const match = String(value).match(/(\d{2}):(\d{2})/);
  if (match) {
    return `${match[1]}:${match[2]}`;
  }
  return String(value);
}

export function deviceDisplayName(name?: string | null) {
  if (!name) {
    return '—';
  }
  const idx = name.indexOf(' (');
  return idx > 0 ? name.slice(0, idx) : name;
}

export function devicePlace(name?: string | null, type?: string | null) {
  if (!name) {
    return type === 'ONT' ? 'ONU' : type || '—';
  }
  const idx = name.indexOf(' (');
  if (idx > 0) {
    return name.slice(idx + 2, -1);
  }
  return type === 'ONT' ? 'ONU' : type || '—';
}

export function eventLogKey(row: EventLog, index: number) {
  return String(row.id ?? `${row.event_key}-${row.triggered_on}-${index}`);
}

export function severityTone(
  severity?: string | null,
): 'bad' | 'warn' | 'info' | 'muted' {
  const s = String(severity || '').toLowerCase();
  if (s === 'critical') {
    return 'bad';
  }
  if (s === 'warning') {
    return 'warn';
  }
  if (s === 'info') {
    return 'info';
  }
  return 'muted';
}

export function formatSeverityLabel(severity?: string | null) {
  const s = String(severity || '').trim();
  if (!s) {
    return '—';
  }
  return s.toUpperCase();
}

/** duration_sec → "20 m" / "1 h 6 m" / "3 d 4 h" */
export function formatAlertDuration(seconds?: string | number | null) {
  const n = Number(seconds);
  if (!Number.isFinite(n) || n < 0) {
    return '—';
  }
  const total = Math.floor(n);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const mins = Math.floor((total % 3600) / 60);
  if (days > 0) {
    return hours > 0 ? `${days} d ${hours} h` : `${days} d`;
  }
  if (hours > 0) {
    return mins > 0 ? `${hours} h ${mins} m` : `${hours} h`;
  }
  return `${Math.max(mins, 0)} m`;
}

export function formatAlertValue(row: EventLog) {
  if (row.metric_current == null || row.metric_current === '') {
    return '—';
  }
  const value = String(row.metric_current);
  if (row.metric_name) {
    return `${value}`;
  }
  return value;
}

/** Parenthetical location from device_name, else device_type. */
export function formatAlertWhere(row: EventLog) {
  const name = String(row.device_name || '');
  const match = name.match(/\(([^)]+)\)\s*$/);
  if (match?.[1]) {
    return match[1];
  }
  return row.device_type || '—';
}

export function isAlertOpen(row: EventLog) {
  const state = String(row.state || '').toLowerCase();
  return state === 'triggered' || state === 'open' || !row.resolved_on;
}
