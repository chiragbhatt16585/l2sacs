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
  deliveryChannelLabel,
  deliveryStatusLabel,
  deliveryStatusTone,
  formatChannelBreakdown,
  getDeliveryLogs,
  getDeliverySummary,
  type DeliveryHours,
  type DeliveryLog,
  type DeliverySummary,
} from '../api/delivery';
import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Pill, SearchField } from '../components/ui';
import { useAppState } from '../state';
import { colors } from '../theme';

type StatusFilter = '' | 'sent' | 'failed' | 'skipped' | 'pending';
type ChannelFilter = '' | 'email' | 'telegram';

const HOURS: { id: DeliveryHours; label: string }[] = [
  { id: 24, label: '24 h' },
  { id: 168, label: '7 d' },
  { id: 720, label: '30 d' },
];

const CHANNELS: { id: ChannelFilter; label: string }[] = [
  { id: '', label: 'All channels' },
  { id: 'telegram', label: 'Telegram' },
  { id: 'email', label: 'Email' },
];

const PER_PAGE = 25;

export function DeliveryScreen() {
  const { toast } = useAppState();
  const [hours, setHours] = useState<DeliveryHours>(24);
  const [channel, setChannel] = useState<ChannelFilter>('');
  const [status, setStatus] = useState<StatusFilter>('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [summary, setSummary] = useState<DeliverySummary | null>(null);
  const [rows, setRows] = useState<DeliveryLog[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const loadSummary = useCallback(async () => {
    try {
      const next = await getDeliverySummary(hours);
      setSummary(next);
    } catch {
      // List errors surface separately.
    }
  }, [hours]);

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
        const data = await getDeliveryLogs({
          hours,
          page: nextPage,
          per_page: PER_PAGE,
          channel: channel || undefined,
          status: status || undefined,
          search: debouncedSearch || undefined,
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
              : 'Could not load delivery logs.';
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
    [hours, channel, status, debouncedSearch, toast],
  );

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    load({ page: 1 });
  }, [load]);

  const totals = summary?.total;
  const canLoadMore = rows.length < total;

  async function refresh() {
    await Promise.all([loadSummary(), load({ page: 1, silent: true })]);
  }

  return (
    <Screen
      title="Alert Delivery"
      subtitle="Every message an alert sent, per channel and recipient.">
      <View style={styles.toolbar}>
        <Pressable
          onPress={refresh}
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

      <View style={styles.filterRow}>
        {HOURS.map(item => (
          <Chip
            key={item.id}
            label={item.label}
            on={hours === item.id}
            onPress={() => {
              setHours(item.id);
              setStatus('');
            }}
          />
        ))}
      </View>
      <View style={styles.filterRow}>
        {CHANNELS.map(item => (
          <Chip
            key={item.id || 'all'}
            label={item.label}
            on={channel === item.id}
            onPress={() => setChannel(item.id)}
          />
        ))}
      </View>

      <SearchField
        value={search}
        onChangeText={setSearch}
        placeholder="Device, recipient or error"
      />

      <View style={styles.summaryGrid}>
        <SummaryCard
          label="All"
          value={totals?.total ?? 0}
          hint="every delivery"
          active={status === ''}
          onPress={() => setStatus('')}
        />
        <SummaryCard
          label="Sent"
          value={totals?.sent ?? 0}
          hint="reached the channel"
          valueColor={colors.good}
          active={status === 'sent'}
          onPress={() => setStatus('sent')}
        />
        <SummaryCard
          label="Failed"
          value={totals?.failed ?? 0}
          hint="the channel refused it"
          valueColor={colors.bad}
          active={status === 'failed'}
          onPress={() => setStatus('failed')}
        />
        <SummaryCard
          label="Skipped"
          value={totals?.skipped ?? 0}
          hint="channel on but not set up"
          active={status === 'skipped'}
          onPress={() => setStatus('skipped')}
        />
        <SummaryCard
          label="Pending"
          value={totals?.pending ?? 0}
          hint="waiting to be sent"
          valueColor={colors.warn}
          active={status === 'pending'}
          onPress={() => setStatus('pending')}
        />
      </View>

      {summary?.channels?.length ? (
        <Text style={styles.channelBreak}>
          {formatChannelBreakdown(summary.channels)}
        </Text>
      ) : null}

      {loading && rows.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.centerText}>Loading deliveries…</Text>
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
            {rows.length} of {total} deliveries
          </Text>
          {rows.length === 0 ? (
            <Text style={styles.empty}>No deliveries in this window.</Text>
          ) : (
            rows.map((row, index) => (
              <DeliveryCard
                key={String(row.id ?? `${row.created_at}-${index}`)}
                row={row}
                index={index + 1}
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

function DeliveryCard({
  row,
  index,
}: {
  row: DeliveryLog;
  index: number;
}) {
  const tone = deliveryStatusTone(row.delivery_status);
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <Text style={styles.index}>#{index}</Text>
        <Text style={styles.when}>{row.created_at || '—'}</Text>
      </View>
      <View style={styles.badgeRow}>
        <Pill label={deliveryStatusLabel(row.delivery_status)} tone={tone} />
        <Text style={styles.channel}>
          {deliveryChannelLabel(row.channel)}
        </Text>
        <Text style={styles.tries}>tries {row.attempts ?? 0}</Text>
      </View>
      <Text style={styles.subject} numberOfLines={3}>
        {row.subject || '—'}
      </Text>
      <Text style={styles.meta}>
        Recipient {row.recipient || '—'}
      </Text>
      {row.error_msg ? (
        <Text style={styles.note} numberOfLines={3}>
          {row.error_msg}
        </Text>
      ) : null}
    </View>
  );
}

function SummaryCard({
  label,
  value,
  hint,
  valueColor,
  active,
  onPress,
}: {
  label: string;
  value: number;
  hint: string;
  valueColor?: string;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.summaryCard, active && styles.summaryCardOn]}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={[styles.summaryValue, valueColor ? { color: valueColor } : null]}>
        {value}
      </Text>
      <Text style={styles.summaryHint}>{hint}</Text>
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
    justifyContent: 'flex-end',
    marginBottom: 4,
  },
  refresh: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  refreshText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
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
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
    marginBottom: 8,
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
  summaryCardOn: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
  summaryLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  summaryValue: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    marginTop: 2,
  },
  summaryHint: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 2,
    lineHeight: 14,
  },
  channelBreak: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 18,
    marginBottom: 10,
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
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  index: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  when: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
    flexWrap: 'wrap',
  },
  channel: { color: colors.text, fontSize: 13, fontWeight: '700' },
  tries: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  subject: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 19,
  },
  meta: { color: colors.muted, fontSize: 12, marginTop: 4, fontWeight: '600' },
  note: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 6,
    lineHeight: 17,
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
