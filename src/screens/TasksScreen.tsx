import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ApiError } from '../api/client';
import {
  cpeTaskKey,
  cpeTaskRouterLine,
  cpeTaskStatusLabel,
  cpeTaskStatusTone,
  getCPETasks,
  taskDateDaysAgo,
  taskDateToday,
  type CpeTaskRow,
} from '../api/tasks';
import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Pill, SearchField } from '../components/ui';
import { useNav } from '../navigation/useNav';
import { useAppState } from '../state';
import { colors } from '../theme';

type SectionFilter = '' | 'wifi' | 'diag' | 'refresh';
type StatusFilter = '' | 'done' | 'waiting' | 'verified' | 'fault' | 'failed';
type RangePreset = 7 | 30;

const SECTIONS: { id: SectionFilter; label: string }[] = [
  { id: '', label: 'Every kind' },
  { id: 'wifi', label: 'Wi-Fi' },
  { id: 'diag', label: 'Diagnostics' },
  { id: 'refresh', label: 'Refresh' },
];

const STATUSES: { id: StatusFilter; label: string }[] = [
  { id: '', label: 'Any status' },
  { id: 'done', label: 'Done' },
  { id: 'waiting', label: 'Waiting' },
  { id: 'verified', label: 'Verified' },
  { id: 'fault', label: 'Fault' },
  { id: 'failed', label: 'Failed' },
];

const RANGES: { id: RangePreset; label: string }[] = [
  { id: 7, label: '7 days' },
  { id: 30, label: '30 days' },
];

const LIMIT = 50;

export function TasksScreen() {
  const navigation = useNav();
  const { toast, setCpePreset } = useAppState();
  const [range, setRange] = useState<RangePreset>(7);
  const [from, setFrom] = useState(taskDateDaysAgo(7));
  const [to, setTo] = useState(taskDateToday());
  const [section, setSection] = useState<SectionFilter>('');
  const [status, setStatus] = useState<StatusFilter>('');
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [rows, setRows] = useState<CpeTaskRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(
    async (opts?: { page?: number; append?: boolean; silent?: boolean }) => {
      const nextPage = opts?.page ?? 1;
      const append = opts?.append ?? false;
      if (append) {
        setLoadingMore(true);
      } else if (opts?.silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');
      try {
        const data = await getCPETasks({
          from,
          to,
          page: nextPage,
          limit: LIMIT,
          search: appliedSearch || undefined,
          section: section || undefined,
          status: status || undefined,
        });
        setRows(prev => (append ? [...prev, ...data.rows] : data.rows));
        setTotal(data.total);
        setPage(data.page);
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not load CPE tasks.';
        setError(message);
        if (opts?.silent || append) {
          toast(message);
        }
        if (!append) {
          setRows([]);
          setTotal(0);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [from, to, appliedSearch, section, status, toast],
  );

  useEffect(() => {
    load({ page: 1 });
  }, [load]);

  function applyRange(days: RangePreset) {
    setRange(days);
    setFrom(taskDateDaysAgo(days));
    setTo(taskDateToday());
  }

  function runSearch() {
    setAppliedSearch(search.trim());
  }

  function openCpeList() {
    setCpePreset('all');
    navigation.reset({ index: 0, routes: [{ name: 'Cpes' }] });
  }

  function openTask(row: CpeTaskRow) {
    if (row.server_id == null || !row.device_id) {
      return;
    }
    navigation.navigate('CpeDetail', {
      serverId: String(row.server_id),
      deviceId: String(row.device_id),
    });
  }

  const canLoadMore = rows.length < total;

  return (
    <Screen
      title="CPE task log"
      subtitle="Changes and actions sent to routers">
      <View style={styles.toolbar}>
        <Pressable onPress={openCpeList} style={styles.cpeListBtn}>
          <Icon name="router" size={16} color={colors.primary} />
          <Text style={styles.cpeListText}>CPE list</Text>
        </Pressable>
        <Pressable
          onPress={() => load({ page: 1, silent: true })}
          disabled={loading || refreshing}
          style={styles.refresh}>
          {refreshing ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Icon name="refresh" size={18} color={colors.primary} />
          )}
        </Pressable>
      </View>

      <SearchField
        value={search}
        onChangeText={setSearch}
        placeholder="Username, serial, admin or what was changed"
      />

      <View style={styles.filterRow}>
        {RANGES.map(item => (
          <Chip
            key={item.id}
            label={item.label}
            on={range === item.id}
            onPress={() => applyRange(item.id)}
          />
        ))}
      </View>
      <Text style={styles.dateLine}>
        From {from} · To {to}
      </Text>

      <View style={styles.filterRow}>
        {SECTIONS.map(item => (
          <Chip
            key={item.id || 'all-kind'}
            label={item.label}
            on={section === item.id}
            onPress={() => setSection(item.id)}
          />
        ))}
      </View>
      <View style={styles.filterRow}>
        {STATUSES.map(item => (
          <Chip
            key={item.id || 'any-status'}
            label={item.label}
            on={status === item.id}
            onPress={() => setStatus(item.id)}
          />
        ))}
      </View>

      <Pressable onPress={runSearch} style={styles.searchBtn}>
        <Icon name="search" size={16} color={colors.white} />
        <Text style={styles.searchBtnText}>Search</Text>
      </Pressable>

      {loading && rows.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.centerText}>Loading tasks…</Text>
        </View>
      ) : error && rows.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => load({ page: 1 })} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <Text style={styles.countLine}>
            {rows.length} of {total} tasks
          </Text>
          {rows.length === 0 ? (
            <Text style={styles.empty}>No tasks in this window.</Text>
          ) : (
            rows.map((row, index) => (
              <TaskCard
                key={cpeTaskKey(row, index)}
                row={row}
                index={index + 1}
                onPress={() => openTask(row)}
              />
            ))
          )}
          {canLoadMore ? (
            <Pressable
              onPress={() => load({ page: page + 1, append: true })}
              disabled={loadingMore}
              style={styles.loadMore}>
              {loadingMore ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Text style={styles.loadMoreText}>
                  Load more · {rows.length} of {total}
                </Text>
              )}
            </Pressable>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function TaskCard({
  row,
  index,
  onPress,
}: {
  row: CpeTaskRow;
  index: number;
  onPress: () => void;
}) {
  const tone = cpeTaskStatusTone(row.status);
  const router = cpeTaskRouterLine(row);
  const result = [row.fault_code, row.fault_message].filter(Boolean).join(' · ');
  return (
    <Pressable onPress={onPress} style={styles.card}>
      <View style={styles.cardTop}>
        <Text style={styles.index}>#{index}</Text>
        <Text style={styles.when}>{row.created_at || '—'}</Text>
        <Pill label={cpeTaskStatusLabel(row.status)} tone={tone} />
      </View>
      <Text style={styles.customer} numberOfLines={2}>
        {row.customer_name || row.pppoe_username || 'Unknown customer'}
      </Text>
      {router ? (
        <Text style={styles.router} numberOfLines={2}>
          {router}
        </Text>
      ) : null}
      <Text style={styles.summary}>{row.summary || '—'}</Text>
      <Text style={styles.meta}>
        By {row.done_by || '—'}
        {row.section ? ` · ${row.section}` : ''}
      </Text>
      {result ? <Text style={styles.result}>{result}</Text> : null}
    </Pressable>
  );
}

function Chip({
  label,
  on,
  onPress,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  cpeListBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cpeListText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  refresh: {
    padding: 8,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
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
  dateLine: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  searchBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
  },
  searchBtnText: {
    color: colors.white,
    fontWeight: '800',
    fontSize: 13,
  },
  countLine: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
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
  empty: { color: colors.muted, textAlign: 'center', paddingVertical: 24 },
  card: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    marginBottom: 10,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  index: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  when: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  customer: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  router: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  summary: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
    marginTop: 8,
    lineHeight: 19,
  },
  meta: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 6,
  },
  result: {
    color: colors.warn,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
  loadMore: {
    alignItems: 'center',
    paddingVertical: 14,
    marginBottom: 12,
  },
  loadMoreText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 14,
  },
});
