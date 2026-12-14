import { apiGet, assertOk } from './client';

export type CpeTaskRow = {
  id?: string | number;
  server_id?: string | number;
  device_id?: string;
  task_name?: string;
  section?: string | null;
  summary?: string | null;
  status?: string | null;
  fault_code?: string | null;
  fault_message?: string | null;
  done_by?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  pppoe_username?: string | null;
  serial_number?: string | null;
  product_class?: string | null;
  manufacturer?: string | null;
  customer_name?: string | null;
};

export type CpeTaskQuery = {
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
  search?: string;
  section?: string;
  status?: string;
};

export type CpeTaskResult = {
  rows: CpeTaskRow[];
  total: number;
  page: number;
  limit: number;
};

function pad(n: number) {
  return String(n).padStart(2, '0');
}

/** YYYY-MM-DD for getCPETasks. */
export function formatTaskDate(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function taskDateDaysAgo(days: number) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - days);
  return formatTaskDate(d);
}

export function taskDateToday() {
  return formatTaskDate(new Date());
}

/** GET /l2s/api/getCPETasks?from=&to=&page=1&limit=50 */
export async function getCPETasks(
  query: CpeTaskQuery = {},
): Promise<CpeTaskResult> {
  const page = query.page ?? 1;
  const limit = query.limit ?? 50;
  const params: Record<string, string | number> = {
    from: query.from || taskDateDaysAgo(7),
    to: query.to || taskDateToday(),
    page,
    limit,
  };
  if (query.search) {
    params.search = query.search;
  }
  if (query.section) {
    params.section = query.section;
  }
  if (query.status) {
    params.status = query.status;
  }

  const response = await apiGet<CpeTaskRow[] | Record<string, unknown>>(
    '/getCPETasks',
    params,
  );
  assertOk(response, response.message || 'Could not load CPE tasks.');
  const data = response.data;
  const rows = Array.isArray(data)
    ? data
    : data &&
        typeof data === 'object' &&
        Array.isArray((data as { rows?: unknown }).rows)
      ? ((data as { rows: CpeTaskRow[] }).rows)
      : [];
  return {
    rows,
    total: Number(response.rec_count ?? rows.length) || rows.length,
    page,
    limit,
  };
}

export function cpeTaskKey(row: CpeTaskRow, index: number) {
  return String(row.id ?? `${row.device_id}-${row.created_at}-${index}`);
}

export function cpeTaskStatusLabel(status?: string | null) {
  const raw = String(status || '').trim();
  if (!raw) {
    return '—';
  }
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
}

export function cpeTaskStatusTone(
  status?: string | null,
): 'good' | 'bad' | 'warn' | 'muted' | 'info' {
  switch (String(status || '').toLowerCase()) {
    case 'done':
    case 'verified':
      return 'good';
    case 'waiting':
    case 'queued':
    case 'pending':
      return 'info';
    case 'fault':
      return 'warn';
    case 'failed':
    case 'error':
      return 'bad';
    default:
      return 'muted';
  }
}

export function cpeTaskRouterLine(row: CpeTaskRow) {
  return [row.manufacturer, row.product_class, row.serial_number]
    .filter(Boolean)
    .join(' ');
}

export function cpeTaskSectionLabel(section?: string | null) {
  const key = String(section || '').toLowerCase();
  if (!key) {
    return 'Every kind';
  }
  if (key === 'wifi') {
    return 'Wi-Fi';
  }
  if (key === 'diag') {
    return 'Diagnostics';
  }
  if (key === 'refresh') {
    return 'Refresh';
  }
  return key.charAt(0).toUpperCase() + key.slice(1);
}
