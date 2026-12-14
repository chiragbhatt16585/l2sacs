import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { ApiError } from '../api/client';
import { formatRelativeAgo } from '../api/devices';
import {
  alertDeviceApiType,
  bucketTotal,
  deviceDisplayName,
  devicePlace,
  eventLogKey,
  formatAlertDuration,
  formatAlertValue,
  formatAlertWhere,
  formatBucketTime,
  formatSeverityLabel,
  getEventLogs,
  getEventSummary,
  isAlertOpen,
  severityTone,
  slotLabel,
  windowLabel,
  type EventLog,
  type EventNoisyDevice,
  type EventSummary,
  type EventSummaryBucket,
} from '../api/alerts';
import { AlertDetailModal } from '../components/AlertDetailModal';
import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Card, Pill, SearchField } from '../components/ui';
import { useAppState } from '../state';
import { colors } from '../theme';

type HoursFilter = 24 | 168 | 720;
type SeverityFilter = '' | 'critical' | 'warning' | 'info';
type DeviceFilter = '' | 'OLT' | 'PON' | 'ONU' | 'Switch';
type StateFilter = 'open' | 'cleared' | 'all';

const HOURS: { id: HoursFilter; label: string }[] = [
  { id: 24, label: '24h' },
  { id: 168, label: '7d' },
  { id: 720, label: '30d' },
];

const SEVERITIES: { id: SeverityFilter; label: string }[] = [
  { id: '', label: 'Any' },
  { id: 'critical', label: 'Critical' },
  { id: 'warning', label: 'Warning' },
  { id: 'info', label: 'Info' },
];

const DEVICES: { id: DeviceFilter; label: string; apiKey: string }[] = [
  { id: '', label: 'All devices', apiKey: '' },
  { id: 'OLT', label: 'OLT', apiKey: 'OLT' },
  { id: 'PON', label: 'PON', apiKey: 'PON' },
  { id: 'ONU', label: 'ONU', apiKey: 'ONT' },
  { id: 'Switch', label: 'Switch', apiKey: 'SWITCH' },
];

const SEV_COLORS = {
  critical: colors.bad,
  warning: colors.warn,
  info: colors.info,
} as const;

const PER_PAGE = 25;

export function AlertsScreen() {
  const { toast, setOpenAlertCount, refreshOpenAlertCount } = useAppState();
  const [hours, setHours] = useState<HoursFilter>(24);
  const [severity, setSeverity] = useState<SeverityFilter>('critical');
  const [state, setState] = useState<StateFilter>('open');
  const [deviceType, setDeviceType] = useState<DeviceFilter>('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [rows, setRows] = useState<EventLog[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [summary, setSummary] = useState<EventSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [showInsights, setShowInsights] = useState(true);
  const [selectedId, setSelectedId] = useState<string | number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const apiDeviceType = deviceType ? alertDeviceApiType(deviceType) : '';

  const loadSummary = useCallback(async () => {
    try {
      const next = await getEventSummary({
        hours,
        device_type: apiDeviceType || undefined,
        search: debouncedSearch || undefined,
      });
      setSummary(next);
      // Tab badge uses unfiltered open count.
      if (!apiDeviceType && !debouncedSearch && hours === 24) {
        setOpenAlertCount(Number(next.counts?.open) || 0);
      } else {
        refreshOpenAlertCount();
      }
    } catch {
      // Keep previous summary; list errors surface separately.
    }
  }, [
    hours,
    apiDeviceType,
    debouncedSearch,
    setOpenAlertCount,
    refreshOpenAlertCount,
  ]);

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
        const data = await getEventLogs({
          state,
          severity,
          hours,
          page: nextPage,
          per_page: PER_PAGE,
          device_type: apiDeviceType || undefined,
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
              : 'Could not load alerts.';
        setError(message);
        if (!append) {
          setRows([]);
          setTotal(0);
        }
        if (opts?.silent || append) {
          toast(message);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [state, severity, hours, apiDeviceType, debouncedSearch, toast],
  );

  useEffect(() => {
    load({ page: 1 });
  }, [load]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const counts = summary?.counts || {
    open: 0,
    cleared: 0,
    all: 0,
    open_by_severity: { critical: 0, warning: 0, info: 0 },
  };
  const bySev = counts.open_by_severity || {};
  const byType = summary?.open_by_type || {};
  const buckets = summary?.buckets || [];
  const noisy = summary?.noisy || [];
  const win = windowLabel(summary?.hours || hours);
  const raisedTotal = useMemo(
    () => buckets.reduce((sum, bucket) => sum + bucketTotal(bucket), 0),
    [buckets],
  );
  const noisyMax = useMemo(
    () => Math.max(1, ...noisy.map(item => Number(item.c) || 0)),
    [noisy],
  );

  const hasMore = rows.length < total;

  const refreshAll = () => {
    load({ page: 1, silent: true });
    loadSummary();
  };

  return (
    <Screen
      title="Alerts"
      subtitle="Raised by traps and polls · clear when devices recover"
      tab="Alerts">
      <View style={styles.toolbar}>
        <Text style={styles.countLine}>
          {total.toLocaleString()} match{total === 1 ? '' : 'es'}
          {rows.length < total ? ` · loaded ${rows.length}` : ''}
        </Text>
        <Pressable
          onPress={refreshAll}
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

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}>
        {HOURS.map(item => {
          const on = hours === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => setHours(item.id)}
              style={[styles.chip, on && styles.chipOn]}>
              <Text style={[styles.chipText, on && styles.chipTextOn]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.summaryRow}>
        <SummaryCard
          title="Open now"
          value={Number(counts.open) || 0}
          active={state === 'open'}
          onPress={() => setState('open')}
          zero={!counts.open}>
          <View style={styles.sevLine}>
            <SevStat
              tone="critical"
              count={Number(bySev.critical) || 0}
              label="Critical"
            />
            <Text style={styles.sevSep}>·</Text>
            <SevStat
              tone="warning"
              count={Number(bySev.warning) || 0}
              label="Warning"
            />
            <Text style={styles.sevSep}>·</Text>
            <SevStat
              tone="info"
              count={Number(bySev.info) || 0}
              label="Info"
            />
          </View>
        </SummaryCard>
        <SummaryCard
          title={`Cleared · last ${win}`}
          value={Number(counts.cleared) || 0}
          active={state === 'cleared'}
          onPress={() => setState('cleared')}
        />
        <SummaryCard
          title={`Everything · last ${win}`}
          value={Number(counts.all) || 0}
          active={state === 'all'}
          onPress={() => setState('all')}
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}>
        {SEVERITIES.map(item => {
          const on = severity === item.id;
          const dotColor =
            item.id === 'critical'
              ? SEV_COLORS.critical
              : item.id === 'warning'
                ? SEV_COLORS.warning
                : item.id === 'info'
                  ? SEV_COLORS.info
                  : null;
          return (
            <Pressable
              key={item.id || 'any'}
              onPress={() => setSeverity(item.id)}
              style={[styles.chip, on && styles.chipOn]}>
              {dotColor ? (
                <View style={[styles.sevDot, { backgroundColor: dotColor }]} />
              ) : null}
              <Text style={[styles.chipText, on && styles.chipTextOn]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}>
        {DEVICES.map(item => {
          const on = deviceType === item.id;
          const count = item.apiKey
            ? Number(byType[item.apiKey]) || 0
            : undefined;
          return (
            <Pressable
              key={item.id || 'all'}
              onPress={() => setDeviceType(item.id)}
              style={[styles.chip, on && styles.chipOn]}>
              <Text style={[styles.chipText, on && styles.chipTextOn]}>
                {item.label}
                {count != null ? ` · ${count}` : ''}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <SearchField
        value={search}
        onChangeText={setSearch}
        placeholder="Device, alert, reason or value"
      />

      <Pressable
        onPress={() => setShowInsights(v => !v)}
        style={styles.insightsToggle}>
        <Text style={styles.insightsToggleText}>
          {showInsights ? 'Hide insights' : 'Show insights'}
        </Text>
        <Icon
          name={showInsights ? 'chevron' : 'chevron'}
          size={16}
          color={colors.primary}
        />
      </Pressable>

      {showInsights ? (
        <View style={styles.insights}>
          <Card>
            <Text style={styles.insightTitle}>
              Raised per {slotLabel(summary?.slot_seconds)}
            </Text>
            <Text style={styles.insightSub}>
              last {win} · {raisedTotal.toLocaleString()} alerts
            </Text>
            <RaisedBars
              buckets={buckets}
              slotSeconds={summary?.slot_seconds}
            />
          </Card>

          <Card>
            <Text style={styles.insightTitle}>Alerting most</Text>
            <Text style={styles.insightSub}>last {win}</Text>
            {noisy.length === 0 ? (
              <Text style={styles.emptyInline}>No alerts in this period.</Text>
            ) : (
              noisy.map((item, index) => (
                <NoisyRow
                  key={`${item.device_name}-${index}`}
                  item={item}
                  max={noisyMax}
                  onPress={() => {
                    const name = deviceDisplayName(item.device_name);
                    setSearch(name === '—' ? '' : name);
                    setState('all');
                  }}
                />
              ))
            )}
          </Card>
        </View>
      ) : null}

      {loading && rows.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.centerText}>Loading alerts…</Text>
        </View>
      ) : null}

      {!loading && error && rows.length === 0 ? (
        <Text style={styles.empty}>{error}</Text>
      ) : null}

      {!loading && !error && rows.length === 0 ? (
        <Text style={styles.empty}>No alerts match these filters.</Text>
      ) : null}

      {rows.map((row, index) => (
        <AlertCard
          key={eventLogKey(row, index)}
          row={row}
          index={index + 1}
          onPress={() => {
            if (row.id != null) {
              setSelectedId(row.id);
            }
          }}
        />
      ))}

      {hasMore ? (
        <Pressable
          onPress={() => load({ page: page + 1, append: true })}
          disabled={loadingMore}
          style={styles.moreBtn}>
          {loadingMore ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Text style={styles.moreText}>
              Load more · {rows.length} of {total}
            </Text>
          )}
        </Pressable>
      ) : null}

      <AlertDetailModal
        alertId={selectedId}
        initialHours={hours}
        onClose={() => setSelectedId(null)}
      />
    </Screen>
  );
}

function SevStat({
  tone,
  count,
  label,
}: {
  tone: keyof typeof SEV_COLORS;
  count: number;
  label: string;
}) {
  return (
    <View style={styles.sevStat}>
      <View style={[styles.sevDot, { backgroundColor: SEV_COLORS[tone] }]} />
      <Text style={[styles.sevStatText, { color: SEV_COLORS[tone] }]}>
        {count} {label}
      </Text>
    </View>
  );
}

function SummaryCard({
  title,
  value,
  active,
  zero,
  onPress,
  children,
}: {
  title: string;
  value: number;
  active?: boolean;
  zero?: boolean;
  onPress?: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.summaryCard,
        active && styles.summaryCardOn,
        zero && styles.summaryZero,
      ]}>
      <Text style={styles.summaryTitle}>{title}</Text>
      <Text style={styles.summaryValue}>{value.toLocaleString()}</Text>
      {children}
    </Pressable>
  );
}

function RaisedBars({
  buckets,
  slotSeconds,
}: {
  buckets: EventSummaryBucket[];
  slotSeconds?: number;
}) {
  const width = Math.min(Dimensions.get('window').width - 56, 420);
  const height = 160;
  const padL = 28;
  const padR = 8;
  const padT = 8;
  const padB = 24;
  const plotH = height - padT - padB;
  const data = buckets.length > 0 ? buckets : [];
  const max = Math.max(1, ...data.map(bucketTotal));
  const colW = data.length
    ? (width - padL - padR) / data.length
    : width - padL - padR;
  const barW = Math.max(2, Math.min(20, colW * 0.62));

  if (data.length === 0) {
    return <Text style={styles.emptyInline}>No raised samples.</Text>;
  }

  const labelEvery = Math.max(1, Math.ceil(data.length / 5));

  return (
    <Svg width={width} height={height} style={{ marginTop: 8 }}>
      {[0, 0.5, 1].map((frac, index) => {
        const y = padT + plotH * (1 - frac);
        return (
          <React.Fragment key={`g-${index}`}>
            <Rect
              x={padL}
              y={y}
              width={width - padL - padR}
              height={1}
              fill={colors.line}
            />
            <SvgText
              x={padL - 4}
              y={y + 3}
              fontSize={9}
              fill={colors.muted}
              textAnchor="end">
              {Math.round(max * frac)}
            </SvgText>
          </React.Fragment>
        );
      })}
      {data.map((bucket, index) => {
        const x = padL + colW * index + (colW - barW) / 2;
        let y = padT + plotH;
        const layers: { key: keyof typeof SEV_COLORS; n: number }[] = [
          { key: 'critical', n: Number(bucket.critical) || 0 },
          { key: 'warning', n: Number(bucket.warning) || 0 },
          { key: 'info', n: Number(bucket.info) || 0 },
        ];
        return (
          <React.Fragment key={`b-${index}`}>
            {layers.map(layer => {
              if (!layer.n) {
                return null;
              }
              const h = Math.max(2, (layer.n / max) * plotH);
              y -= h;
              const rect = (
                <Rect
                  key={layer.key}
                  x={x}
                  y={y}
                  width={barW}
                  height={h - 1}
                  fill={SEV_COLORS[layer.key]}
                  rx={1}
                />
              );
              return rect;
            })}
            {index % labelEvery === 0 ? (
              <SvgText
                x={x + barW / 2}
                y={height - 6}
                fontSize={9}
                fill={colors.muted}
                textAnchor="middle">
                {formatBucketTime(bucket.t)}
              </SvgText>
            ) : null}
          </React.Fragment>
        );
      })}
      <SvgText
        x={width - padR}
        y={14}
        fontSize={9}
        fill={colors.muted}
        textAnchor="end">
        per {slotLabel(slotSeconds)}
      </SvgText>
    </Svg>
  );
}

function NoisyRow({
  item,
  max,
  onPress,
}: {
  item: EventNoisyDevice;
  max: number;
  onPress: () => void;
}) {
  const count = Number(item.c) || 0;
  const openNow = Number(item.open_now) || 0;
  const pct = Math.max(4, (count / max) * 100);
  return (
    <Pressable onPress={onPress} style={styles.noisyRow}>
      <View style={styles.noisyText}>
        <Text style={styles.noisyName} numberOfLines={1}>
          {deviceDisplayName(item.device_name)}
        </Text>
        <Text style={styles.noisyPlace} numberOfLines={1}>
          {devicePlace(item.device_name, item.device_type)}
        </Text>
      </View>
      <View style={styles.noisyBarTrack}>
        <View style={[styles.noisyBarFill, { width: `${pct}%` }]} />
      </View>
      <Text style={styles.noisyCount}>{count}</Text>
      {openNow > 0 ? (
        <Text style={styles.noisyOpen}>{openNow} OPEN</Text>
      ) : null}
    </Pressable>
  );
}

function AlertCard({
  row,
  index,
  onPress,
}: {
  row: EventLog;
  index: number;
  onPress: () => void;
}) {
  const open = isAlertOpen(row);
  const tone = severityTone(row.severity);
  return (
    <Pressable onPress={onPress}>
      <Card>
        <View style={styles.cardTop}>
          <Text style={styles.index}>#{index}</Text>
          <Pill label={formatSeverityLabel(row.severity)} tone={tone} />
          <Text style={styles.when}>{formatRelativeAgo(row.triggered_on)}</Text>
          <Icon name="chevron" size={16} color={colors.muted} />
        </View>

        <Text style={styles.title}>
          {row.event_name || row.event_key || 'Alert'}
        </Text>
        {row.reason ? <Text style={styles.reason}>{row.reason}</Text> : null}

        <View style={styles.metaGrid}>
          <Meta
            label="Device"
            value={row.device_name || '—'}
            sub={row.device_type || undefined}
          />
          <Meta label="Where" value={formatAlertWhere(row)} />
          <Meta label="Value" value={formatAlertValue(row)} />
          <Meta
            label="Raised"
            value={row.triggered_on || '—'}
            sub={formatRelativeAgo(row.triggered_on)}
          />
        </View>

        <Text style={[styles.status, open && styles.statusOpen]}>
          {open
            ? `Open · ${formatAlertDuration(row.duration_sec)}`
            : row.resolved_on
              ? `Cleared · ${row.resolved_on}`
              : 'Cleared'}
        </Text>
      </Card>
    </Pressable>
  );
}

function Meta({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <View style={styles.meta}>
      <Text style={styles.metaLabel}>{label}</Text>
      <Text style={styles.metaValue} numberOfLines={2}>
        {value}
      </Text>
      {sub ? (
        <Text style={styles.metaSub} numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  countLine: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  refresh: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
  },
  refreshText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '800',
  },
  chips: {
    gap: 8,
    paddingBottom: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#e3e8e6',
  },
  chipOn: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  chipText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  chipTextOn: {
    color: colors.primary,
  },
  sevDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  sevStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  sevStatText: {
    fontSize: 12,
    fontWeight: '700',
  },
  sevSep: {
    color: colors.muted,
    fontWeight: '700',
    marginHorizontal: 2,
  },
  summaryRow: {
    gap: 8,
    marginBottom: 10,
  },
  summaryCard: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
  },
  summaryCardOn: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  summaryZero: {
    opacity: 0.75,
  },
  summaryTitle: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  summaryValue: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '800',
    marginTop: 2,
  },
  sevLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  insightsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingVertical: 4,
  },
  insightsToggleText: {
    color: colors.primary,
    fontWeight: '800',
    fontSize: 13,
  },
  insights: { gap: 10, marginBottom: 8 },
  insightTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  insightSub: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  emptyInline: {
    color: colors.muted,
    marginTop: 10,
    fontWeight: '600',
  },
  noisyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  noisyText: { flex: 1.2 },
  noisyName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
  },
  noisyPlace: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  noisyBarTrack: {
    flex: 1,
    height: 8,
    borderRadius: 999,
    backgroundColor: '#e8ecea',
    overflow: 'hidden',
  },
  noisyBarFill: {
    height: 8,
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  noisyCount: {
    minWidth: 28,
    textAlign: 'right',
    color: colors.text,
    fontWeight: '800',
    fontSize: 13,
  },
  noisyOpen: {
    color: colors.bad,
    fontSize: 11,
    fontWeight: '800',
  },
  center: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 10,
  },
  centerText: {
    color: colors.muted,
    fontWeight: '600',
  },
  empty: {
    color: colors.muted,
    textAlign: 'center',
    marginTop: 24,
    fontWeight: '600',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  index: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '800',
  },
  when: {
    marginLeft: 'auto',
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  title: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    marginTop: 8,
  },
  reason: {
    color: colors.muted,
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 12,
  },
  meta: {
    width: '47%',
  },
  metaLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  metaValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  metaSub: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 2,
    fontWeight: '600',
  },
  status: {
    marginTop: 12,
    color: colors.muted,
    fontSize: 13,
    fontWeight: '800',
  },
  statusOpen: {
    color: colors.bad,
  },
  moreBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    marginTop: 4,
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  moreText: {
    color: colors.primary,
    fontWeight: '800',
    fontSize: 13,
  },
});
