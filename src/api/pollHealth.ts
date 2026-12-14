import { apiGet, assertOk } from './client';

export type PollTaskDef = {
  task?: string;
  label?: string;
  every?: number;
  gentle?: number;
};

export type PollTaskState = {
  config_id?: string | number;
  switch_id?: string | number;
  task?: string;
  next_run?: string | null;
  running?: string | null;
  last_start?: string | null;
  last_end?: string | null;
  last_secs?: string | number | null;
  last_status?: string | null;
  last_message?: string | null;
  last_ok?: string | null;
  fail_count?: string | number | null;
  ok_age?: string | number | null;
  overdue?: string | number | null;
  poll_mode?: string | null;
  late?: boolean;
  every?: number;
};

export type PollHealthOlt = {
  config_id?: string | number;
  olt_id?: string | number | null;
  olt_ip_address?: string | null;
  olt_type?: string | null;
  poll_mode?: string | null;
  olt_name?: string | null;
  device_status?: string | null;
  last_ping_ts?: string | null;
  ping_ms?: string | number | null;
  tasks?: Record<string, PollTaskState>;
};

export type PollHealthSwitch = {
  id?: string | number;
  ip_address?: string | null;
  switch_name?: string | null;
  model?: string | null;
  description?: string | null;
  device_status?: string | null;
  last_ping_ts?: string | null;
  ping_ms?: string | number | null;
  sync_status?: string | null;
  sync_message?: string | null;
  tasks?: Record<string, PollTaskState>;
};

export type PollHealthJob = {
  at?: string | null;
  ok?: boolean;
  kind?: string | null;
  message?: string | null;
};

export type PollHealthData = {
  olts: PollHealthOlt[];
  switches: PollHealthSwitch[];
  tasks: PollTaskDef[];
  switch_tasks: PollTaskDef[];
  running: number;
  max_workers: number;
  traps: unknown;
  last_task_start?: string | null;
  jobs?: Record<string, PollHealthJob>;
};

export type PollTaskTone = 'ok' | 'late' | 'failed' | 'none';

/** GET /l2s/api/getPollHealth */
export async function getPollHealth(): Promise<PollHealthData> {
  const response = await apiGet<Partial<PollHealthData>>('/getPollHealth');
  assertOk(response, response.message || 'Could not load poll health.');
  const data = response.data || {};
  return {
    olts: Array.isArray(data.olts) ? data.olts : [],
    switches: Array.isArray(data.switches) ? data.switches : [],
    tasks: Array.isArray(data.tasks) ? data.tasks : [],
    switch_tasks: Array.isArray(data.switch_tasks) ? data.switch_tasks : [],
    running: Number(data.running) || 0,
    max_workers: Number(data.max_workers) || 0,
    traps: data.traps ?? null,
    last_task_start: data.last_task_start ?? null,
    jobs: data.jobs && typeof data.jobs === 'object' ? data.jobs : {},
  };
}

export function pollTaskTone(task?: PollTaskState | null): PollTaskTone {
  if (!task) {
    return 'none';
  }
  const status = String(task.last_status || '').toLowerCase();
  if (task.late || status === 'skipped') {
    return 'late';
  }
  if (status === 'ok') {
    return 'ok';
  }
  if (
    status === 'failed' ||
    status === 'error' ||
    status === 'fail' ||
    Number(task.fail_count) > 0
  ) {
    return 'failed';
  }
  if (!task.last_ok && !status) {
    return 'none';
  }
  if (status) {
    return 'late';
  }
  return 'none';
}

export function pollDeviceHasProblem(
  row: PollHealthOlt | PollHealthSwitch,
): boolean {
  const status = String(row.device_status || '').toLowerCase();
  if (status === 'offline') {
    return true;
  }
  const tasks = row.tasks || {};
  return Object.values(tasks).some(task => {
    const last = String(task.last_status || '').toLowerCase();
    if (task.late === true) {
      return true;
    }
    return (
      last === 'failed' ||
      last === 'error' ||
      last === 'fail' ||
      Number(task.fail_count) > 0
    );
  });
}

export function pollPingLabel(row: {
  device_status?: string | null;
  ping_ms?: string | number | null;
}) {
  const status = String(row.device_status || '').toLowerCase();
  if (!status) {
    return 'never';
  }
  if (status === 'offline') {
    return 'down';
  }
  if (row.ping_ms == null || row.ping_ms === '') {
    return status;
  }
  return `${row.ping_ms} ms`;
}

export function pollProblemMessage(
  row: PollHealthOlt | PollHealthSwitch,
): string | null {
  const status = String(row.device_status || '').toLowerCase();
  if (status === 'offline') {
    const tasks = Object.values(row.tasks || {});
    const pingSkip = tasks.find(task =>
      /does not answer ping/i.test(String(task.last_message || '')),
    );
    return pingSkip?.last_message || 'Device offline';
  }
  for (const task of Object.values(row.tasks || {})) {
    const last = String(task.last_status || '').toLowerCase();
    if (
      task.late === true ||
      last === 'failed' ||
      last === 'error' ||
      last === 'fail' ||
      Number(task.fail_count) > 0
    ) {
      if (task.last_message) {
        return String(task.last_message);
      }
    }
  }
  return null;
}

export function pollDeviceTitle(row: PollHealthOlt) {
  return row.olt_name || row.olt_ip_address || 'OLT';
}

export function pollSwitchTitle(row: PollHealthSwitch) {
  return row.switch_name || row.ip_address || 'Switch';
}

export function formatEveryLabel(seconds?: number | null) {
  const n = Number(seconds);
  if (!Number.isFinite(n) || n <= 0) {
    return 'off';
  }
  if (n < 60) {
    return `${n}s`;
  }
  if (n < 3600) {
    return `${Math.round(n / 60)} min`;
  }
  if (n < 86400) {
    const h = n / 3600;
    return Number.isInteger(h) ? `${h} h` : `${h.toFixed(1)} h`;
  }
  const d = n / 86400;
  return Number.isInteger(d) ? `${d} d` : `${d.toFixed(1)} d`;
}
