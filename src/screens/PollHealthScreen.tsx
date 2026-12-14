import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ApiError } from '../api/client';
import {
  formatEveryLabel,
  getPollHealth,
  pollDeviceHasProblem,
  pollDeviceTitle,
  pollPingLabel,
  pollProblemMessage,
  pollSwitchTitle,
  pollTaskTone,
  type PollHealthData,
  type PollHealthOlt,
  type PollHealthSwitch,
  type PollTaskDef,
  type PollTaskTone,
} from '../api/pollHealth';
import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { useAppState } from '../state';
import { colors } from '../theme';

type Tab = 'polls' | 'traps';
type ViewFilter = 'all' | 'problems';

const TONE_COLOR: Record<PollTaskTone, string> = {
  ok: colors.good,
  late: colors.warn,
  failed: colors.bad,
  none: '#c5ccc8',
};

export function PollHealthScreen() {
  const { toast } = useAppState();
  const [data, setData] = useState<PollHealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('polls');
  const [view, setView] = useState<ViewFilter>('all');

  const load = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');
      try {
        const next = await getPollHealth();
        setData(next);
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not load poll health.';
        setError(message);
        if (silent) {
          toast(message);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [toast],
  );

  useEffect(() => {
    load();
    const timer = setInterval(() => load(true), 30_000);
    return () => clearInterval(timer);
  }, [load]);

  const stats = useMemo(() => {
    const olts = data?.olts || [];
    const switches = data?.switches || [];
    const up =
      olts.filter(row => String(row.device_status).toLowerCase() === 'online')
        .length +
      switches.filter(
        row => String(row.device_status).toLowerCase() === 'online',
      ).length;
    const problems =
      olts.filter(pollDeviceHasProblem).length +
      switches.filter(pollDeviceHasProblem).length;
    return {
      olts: olts.length,
      switches: switches.length,
      up,
      problems,
      running: data?.running ?? 0,
      workers: data?.max_workers ?? 0,
    };
  }, [data]);

  const oltRows = useMemo(() => {
    const rows = data?.olts || [];
    if (view === 'problems') {
      return rows.filter(pollDeviceHasProblem);
    }
    return rows;
  }, [data?.olts, view]);

  const switchRows = useMemo(() => {
    const rows = data?.switches || [];
    if (view === 'problems') {
      return rows.filter(pollDeviceHasProblem);
    }
    return rows;
  }, [data?.switches, view]);

  return (
    <Screen
      title="Poll Health"
      subtitle="Each OLT's and switch's poll tasks: how long ago each last succeeded and what is failing.">
      <View style={styles.toolbar}>
        <Pressable
          onPress={() => load(true)}
          disabled={loading || refreshing}
          style={styles.refresh}>
          {refreshing ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Icon name="refresh" size={18} color={colors.primary} />
          )}
          <Text style={styles.refreshText}>Refresh</Text>
        </Pressable>
      </View>

      <View style={styles.tabs}>
        {(
          [
            ['polls', 'Polls'],
            ['traps', 'Traps'],
          ] as const
        ).map(([id, label]) => (
          <Pressable
            key={id}
            onPress={() => setTab(id)}
            style={[styles.tab, tab === id && styles.tabOn]}>
            <Text style={[styles.tabText, tab === id && styles.tabTextOn]}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      {loading && !data ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.centerText}>Loading poll health…</Text>
        </View>
      ) : error && !data ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => load()} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : data ? (
        tab === 'traps' ? (
          <Text style={styles.empty}>
            Trap feed is not included in this poll response yet.
          </Text>
        ) : (
          <>
            <View style={styles.summaryRow}>
              <SummaryCard label="OLTs" value={String(stats.olts)} />
              <SummaryCard label="Switches" value={String(stats.switches)} />
              <SummaryCard
                label="Up by ping"
                value={String(stats.up)}
                color={colors.good}
              />
              <SummaryCard
                label="With a problem"
                value={String(stats.problems)}
                color={colors.bad}
              />
              <SummaryCard
                label="Workers busy"
                value={`${stats.running} / ${stats.workers || '—'}`}
              />
            </View>

            <View style={styles.filterRow}>
              {(
                [
                  ['all', 'All'],
                  ['problems', 'Problems only'],
                ] as const
              ).map(([id, label]) => (
                <Pressable
                  key={id}
                  onPress={() => setView(id)}
                  style={[styles.chip, view === id && styles.chipOn]}>
                  <Text
                    style={[styles.chipText, view === id && styles.chipTextOn]}>
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.legend}>
              <LegendDot color={TONE_COLOR.ok} label="ran on time" />
              <LegendDot color={TONE_COLOR.late} label="late / skipped" />
              <LegendDot color={TONE_COLOR.failed} label="failed" />
              <LegendDot color={TONE_COLOR.none} label="not run yet" />
            </View>

            <Text style={styles.section}>OLTs · {oltRows.length}</Text>
            {oltRows.length === 0 ? (
              <Text style={styles.empty}>No OLTs match.</Text>
            ) : (
              oltRows.map((row, index) => (
                <OltCard
                  key={String(row.config_id ?? index)}
                  row={row}
                  index={index + 1}
                  defs={data.tasks}
                />
              ))
            )}

            <Text style={styles.section}>Switches · {switchRows.length}</Text>
            {switchRows.length === 0 ? (
              <Text style={styles.empty}>No switches match.</Text>
            ) : (
              switchRows.map((row, index) => (
                <SwitchCard
                  key={String(row.id ?? index)}
                  row={row}
                  index={index + 1}
                  defs={data.switch_tasks}
                />
              ))
            )}
          </>
        )
      ) : null}
    </Screen>
  );
}

function OltCard({
  row,
  index,
  defs,
}: {
  row: PollHealthOlt;
  index: number;
  defs: PollTaskDef[];
}) {
  const online = String(row.device_status).toLowerCase() === 'online';
  const problem = pollDeviceHasProblem(row);
  return (
    <View style={[styles.card, problem && styles.cardProblem]}>
      <View style={styles.cardTop}>
        <Text style={styles.index}>#{index}</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{pollDeviceTitle(row)}</Text>
          <Text style={styles.meta}>
            {[row.olt_ip_address, row.olt_type, row.poll_mode]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
        <View style={styles.pingWrap}>
          <View
            style={[
              styles.pingDot,
              {
                backgroundColor: online
                  ? colors.good
                  : row.device_status
                    ? colors.bad
                    : '#c5ccc8',
              },
            ]}
          />
          <Text style={styles.pingText}>{pollPingLabel(row)}</Text>
        </View>
      </View>
      <TaskDots defs={defs} tasks={row.tasks || {}} />
      {problem ? (
        <Text style={styles.problemMsg} numberOfLines={3}>
          {pollProblemMessage(row) || 'Has a problem'}
        </Text>
      ) : null}
    </View>
  );
}

function SwitchCard({
  row,
  index,
  defs,
}: {
  row: PollHealthSwitch;
  index: number;
  defs: PollTaskDef[];
}) {
  const online = String(row.device_status).toLowerCase() === 'online';
  const problem = pollDeviceHasProblem(row);
  return (
    <View style={[styles.card, problem && styles.cardProblem]}>
      <View style={styles.cardTop}>
        <Text style={styles.index}>#{index}</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{pollSwitchTitle(row)}</Text>
          <Text style={styles.meta}>
            {[row.ip_address, row.model].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <View style={styles.pingWrap}>
          <View
            style={[
              styles.pingDot,
              {
                backgroundColor: online
                  ? colors.good
                  : row.device_status
                    ? colors.bad
                    : '#c5ccc8',
              },
            ]}
          />
          <Text style={styles.pingText}>{pollPingLabel(row)}</Text>
        </View>
      </View>
      <TaskDots defs={defs} tasks={row.tasks || {}} />
      {problem ? (
        <Text style={styles.problemMsg} numberOfLines={3}>
          {pollProblemMessage(row) || 'Has a problem'}
        </Text>
      ) : null}
      {row.sync_message ? (
        <Text style={styles.syncMsg} numberOfLines={3}>
          {row.sync_message}
        </Text>
      ) : null}
    </View>
  );
}

function TaskDots({
  defs,
  tasks,
}: {
  defs: PollTaskDef[];
  tasks: Record<string, import('../api/pollHealth').PollTaskState>;
}) {
  const list =
    defs.length > 0
      ? defs
      : Object.keys(tasks).map(task => ({ task, label: task }));
  return (
    <View style={styles.taskGrid}>
      {list.map(def => {
        const key = String(def.task || '');
        const state = tasks[key];
        const tone = pollTaskTone(state);
        const every =
          state?.every != null
            ? formatEveryLabel(state.every)
            : formatEveryLabel(def.gentle ?? def.every);
        return (
          <View key={key || def.label} style={styles.taskItem}>
            <View
              style={[styles.taskDot, { backgroundColor: TONE_COLOR[tone] }]}
            />
            <Text style={styles.taskLabel} numberOfLines={2}>
              {def.label || key}
            </Text>
            <Text style={styles.taskEvery}>{every}</Text>
          </View>
        );
      })}
    </View>
  );
}

function SummaryCard({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <View style={styles.summaryCard}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={[styles.summaryValue, color ? { color } : null]}>
        {value}
      </Text>
    </View>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 4,
  },
  refresh: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  refreshText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  tabs: {
    flexDirection: 'row',
    gap: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    marginBottom: 12,
  },
  tab: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabOn: { borderBottomColor: colors.primary },
  tabText: { color: colors.muted, fontWeight: '700', fontSize: 14 },
  tabTextOn: { color: colors.primary },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 12,
  },
  centerText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  errorText: {
    color: colors.bad,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    paddingHorizontal: 24,
  },
  retry: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  retryText: { color: colors.white, fontWeight: '700' },
  empty: {
    color: colors.muted,
    textAlign: 'center',
    paddingVertical: 20,
    fontWeight: '600',
  },
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  summaryCard: {
    width: '31%',
    flexGrow: 1,
    minWidth: 100,
    backgroundColor: colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 10,
  },
  summaryLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
  },
  summaryValue: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 2,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  chipOn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  chipTextOn: { color: colors.white },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 12,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 99 },
  legendText: { color: colors.muted, fontSize: 11, fontWeight: '600' },
  section: {
    color: colors.text,
    fontWeight: '800',
    fontSize: 15,
    marginTop: 6,
    marginBottom: 8,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    marginBottom: 10,
  },
  cardProblem: {
    borderColor: '#f0c4c2',
    backgroundColor: '#fffafa',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 10,
  },
  index: { color: colors.muted, fontSize: 12, fontWeight: '700', marginTop: 2 },
  name: { color: colors.text, fontSize: 15, fontWeight: '800' },
  meta: { color: colors.muted, fontSize: 12, fontWeight: '600', marginTop: 2 },
  pingWrap: { alignItems: 'flex-end', gap: 4 },
  pingDot: { width: 8, height: 8, borderRadius: 99 },
  pingText: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  taskGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  taskItem: {
    width: '47%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f7f9f8',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  taskDot: { width: 10, height: 10, borderRadius: 99 },
  taskLabel: {
    flex: 1,
    color: colors.text,
    fontSize: 11,
    fontWeight: '700',
  },
  taskEvery: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
  },
  syncMsg: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 8,
  },
  problemMsg: {
    color: colors.bad,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
    marginTop: 8,
  },
});
