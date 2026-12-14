import { apiGet, assertOk } from './client';

export type DeliveryHours = 24 | 168 | 720;

export type DeliveryStatus =
  | 'pending'
  | 'sent'
  | 'failed'
  | 'skipped'
  | string;

export type DeliveryChannelTotals = {
  channel?: string;
  pending?: number;
  sent?: number;
  failed?: number;
  skipped?: number;
  total?: number;
};

export type DeliveryTotals = {
  pending?: number;
  sent?: number;
  failed?: number;
  skipped?: number;
  total?: number;
};

export type DeliverySummary = {
  hours: number;
  total: DeliveryTotals;
  channels: DeliveryChannelTotals[];
};

export type DeliveryLog = {
  id?: string | number;
  channel?: string;
  recipient?: string | null;
  subject?: string | null;
  payload?: string | null;
  delivery_status?: DeliveryStatus;
  error_msg?: string | null;
  attempts?: string | number | null;
  created_at?: string | null;
  sent_at?: string | null;
  event_key?: string | null;
  severity?: string | null;
  state?: string | null;
};

export type DeliveryLogQuery = {
  hours?: DeliveryHours | number;
  page?: number;
  per_page?: number;
  channel?: string;
  status?: string;
  search?: string;
};

export type DeliveryLogResult = {
  rows: DeliveryLog[];
  total: number;
  page: number;
  perPage: number;
};

function asTotals(raw: unknown): DeliveryTotals {
  if (!raw || typeof raw !== 'object') {
    return {};
  }
  const obj = raw as Record<string, unknown>;
  return {
    pending: Number(obj.pending) || 0,
    sent: Number(obj.sent) || 0,
    failed: Number(obj.failed) || 0,
    skipped: Number(obj.skipped) || 0,
    total: Number(obj.total) || 0,
  };
}

/** GET /l2s/api/getDeliverySummary?hours=24 */
export async function getDeliverySummary(
  hours: DeliveryHours | number = 24,
): Promise<DeliverySummary> {
  const response = await apiGet<{
    hours?: number;
    total?: DeliveryTotals;
    channels?: DeliveryChannelTotals[];
  }>('/getDeliverySummary', { hours });
  assertOk(response, response.message || 'Could not load delivery summary.');
  const data = response.data || {};
  const channels = Array.isArray(data.channels)
    ? data.channels.map(row => ({
        channel: String(row.channel || ''),
        pending: Number(row.pending) || 0,
        sent: Number(row.sent) || 0,
        failed: Number(row.failed) || 0,
        skipped: Number(row.skipped) || 0,
        total: Number(row.total) || 0,
      }))
    : [];
  return {
    hours: Number(data.hours ?? hours) || hours,
    total: asTotals(data.total),
    channels,
  };
}

/** GET /l2s/api/getDeliveryLogs?hours=24&page=1&per_page=25 */
export async function getDeliveryLogs(
  query: DeliveryLogQuery = {},
): Promise<DeliveryLogResult> {
  const page = query.page ?? 1;
  const perPage = query.per_page ?? 25;
  const params: Record<string, string | number> = {
    hours: query.hours ?? 24,
    page,
    per_page: perPage,
  };
  if (query.channel) {
    params.channel = query.channel;
  }
  if (query.status) {
    params.status = query.status;
  }
  if (query.search) {
    params.search = query.search;
  }

  const response = await apiGet<DeliveryLog[] | Record<string, unknown>>(
    '/getDeliveryLogs',
    params,
  );
  assertOk(response, response.message || 'Could not load delivery logs.');
  const data = response.data;
  const rows = Array.isArray(data)
    ? data
    : data &&
        typeof data === 'object' &&
        Array.isArray((data as { rows?: unknown }).rows)
      ? ((data as { rows: DeliveryLog[] }).rows)
      : [];
  return {
    rows,
    total: Number(response.rec_count ?? rows.length) || rows.length,
    page,
    perPage,
  };
}

export function deliveryChannelLabel(channel?: string | null) {
  const key = String(channel || '').toLowerCase();
  if (key === 'email') {
    return 'Email';
  }
  if (key === 'telegram') {
    return 'Telegram';
  }
  if (!key) {
    return '—';
  }
  return key.charAt(0).toUpperCase() + key.slice(1);
}

export function deliveryStatusLabel(status?: string | null) {
  const key = String(status || '').toLowerCase();
  if (!key) {
    return '—';
  }
  return key.toUpperCase();
}

export function deliveryStatusTone(
  status?: string | null,
): 'good' | 'bad' | 'warn' | 'muted' | 'info' {
  switch (String(status || '').toLowerCase()) {
    case 'sent':
      return 'good';
    case 'failed':
      return 'bad';
    case 'pending':
      return 'warn';
    case 'skipped':
      return 'muted';
    default:
      return 'info';
  }
}

export function formatChannelBreakdown(channels: DeliveryChannelTotals[]) {
  return channels
    .map(row => {
      const name = deliveryChannelLabel(row.channel);
      return `${name} ${row.total ?? 0} · sent ${row.sent ?? 0} · failed ${row.failed ?? 0} · skipped ${row.skipped ?? 0}`;
    })
    .join('\n');
}
