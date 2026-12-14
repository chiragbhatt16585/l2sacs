import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '../api/client';
import { formatRelativeAgo } from '../api/devices';
import {
  alertTypeName,
  buildTimelineSegs,
  deviceDisplayName,
  formatAlertDuration,
  formatSeverityLabel,
  getEventDetail,
  isAlertOpen,
  severityTone,
  windowLabel,
  type EventDetail,
} from '../api/alerts';
import { useNav } from '../navigation/useNav';
import { colors } from '../theme';
import { Icon } from './Icon';
import { Pill } from './ui';

const DETAIL_HOURS: { hours: number; label: string }[] = [
  { hours: 24, label: '24 h' },
  { hours: 168, label: '7 d' },
  { hours: 720, label: '30 d' },
];

export function AlertDetailModal({
  alertId,
  initialHours = 24,
  onClose,
}: {
  alertId: string | number | null;
  initialHours?: number;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const navigation = useNav();
  const visible = alertId != null;
  const [hours, setHours] = useState(initialHours);
  const [detail, setDetail] = useState<EventDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [view, setView] = useState<'timeline' | 'list'>('timeline');

  useEffect(() => {
    if (visible) {
      setHours(initialHours);
      setView('timeline');
    } else {
      setDetail(null);
      setError('');
    }
  }, [visible, initialHours, alertId]);

  const load = useCallback(async () => {
    if (alertId == null) {
      return;
    }
    setLoading(true);
    setError('');
    try {
      const next = await getEventDetail(alertId, hours);
      setDetail(next);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Could not load alert detail.';
      setError(message);
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [alertId, hours]);

  useEffect(() => {
    if (visible) {
      load();
    }
  }, [visible, load]);

  const alert = detail?.alert;
  const open = alert ? isAlertOpen(alert) : false;
  const service = detail?.service;
  const isOutage = !!detail?.is_outage;
  const segs = useMemo(
    () => (detail ? buildTimelineSegs(detail) : []),
    [detail],
  );
  const win = windowLabel(detail?.window?.hours || hours);

  const openOlt = () => {
    if (!alert?.olt_id) {
      return;
    }
    onClose();
    navigation.navigate('OltDetail', { id: String(alert.olt_id) });
  };

  const openOnu = () => {
    if (!alert?.onu_id) {
      return;
    }
    onClose();
    navigation.navigate('OnuDetail', { id: String(alert.onu_id) });
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 16) },
          ]}>
          <View style={styles.handle} />

          {loading && !detail ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.centerText}>Loading alert…</Text>
            </View>
          ) : null}

          {error && !detail ? (
            <View style={styles.center}>
              <Text style={styles.error}>{error}</Text>
              <Pressable onPress={load} style={styles.retry}>
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          ) : null}

          {alert ? (
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.body}>
              <View style={styles.header}>
                <View style={styles.headerMain}>
                  <View style={styles.headerTop}>
                    <Pill
                      label={formatSeverityLabel(alert.severity)}
                      tone={severityTone(alert.severity)}
                    />
                    <Text style={styles.eventName} numberOfLines={2}>
                      {alert.event_name || alert.event_key || 'Alert'}
                    </Text>
                  </View>
                  <Text style={styles.deviceLine} numberOfLines={2}>
                    {deviceDisplayName(alert.device_name)} ·{' '}
                    {alertTypeName(alert.device_type)}
                  </Text>
                </View>
                <View style={styles.headerRight}>
                  <View
                    style={[
                      styles.openPill,
                      open ? styles.openPillBad : styles.openPillGood,
                    ]}>
                    <Text
                      style={[
                        styles.openPillText,
                        { color: open ? colors.bad : colors.good },
                      ]}>
                      {open
                        ? `Open for ${formatAlertDuration(alert.duration_sec)}`
                        : `Cleared after ${formatAlertDuration(alert.duration_sec)}`}
                    </Text>
                  </View>
                  <Pressable onPress={onClose} hitSlop={10} style={styles.close}>
                    <Icon name="close" size={20} color={colors.muted} />
                  </Pressable>
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.whatLabel}>
                  {alert.metric_name
                    ? `${alert.metric_name} now`
                    : 'What happened'}
                </Text>
                <Text style={styles.whatValue}>
                  {alert.metric_current || alert.reason || '—'}
                </Text>

                <View style={styles.grid}>
                  <Fact
                    label="Raised"
                    value={alert.triggered_on || '—'}
                    sub={formatRelativeAgo(alert.triggered_on)}
                  />
                  <Fact
                    label="Cleared"
                    value={alert.resolved_on || 'Not yet'}
                  />
                  <Fact
                    label="Device"
                    value={`${alertTypeName(alert.device_type)} · ${deviceDisplayName(alert.device_name)}`}
                  />
                  <Fact label="Reason" value={alert.reason || '—'} />
                </View>

                <View style={styles.actions}>
                  {alert.olt_id ? (
                    <Pressable onPress={openOlt} style={styles.actionBtn}>
                      <Icon name="olt" size={16} color={colors.primary} />
                      <Text style={styles.actionText}>Open OLT</Text>
                    </Pressable>
                  ) : null}
                  {alert.onu_id ? (
                    <Pressable onPress={openOnu} style={styles.actionBtn}>
                      <Icon name="onu" size={16} color={colors.primary} />
                      <Text style={styles.actionText}>Open ONU</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>

              <View style={styles.card}>
                <View style={styles.sectionHead}>
                  <Text style={styles.sectionTitle}>
                    This device, last {win}
                  </Text>
                  <View style={styles.segGroup}>
                    {DETAIL_HOURS.map(item => {
                      const on = hours === item.hours;
                      return (
                        <Pressable
                          key={item.hours}
                          onPress={() => setHours(item.hours)}
                          style={[styles.segBtn, on && styles.segBtnOn]}>
                          <Text
                            style={[styles.segText, on && styles.segTextOn]}>
                            {item.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {loading ? (
                  <ActivityIndicator
                    color={colors.primary}
                    style={{ marginVertical: 12 }}
                  />
                ) : null}

                <View style={styles.metrics}>
                  <Metric
                    label={isOutage ? 'Availability' : 'Within limits'}
                    value={
                      service?.clear_pct != null
                        ? `${Number(service.clear_pct).toFixed(2)}%`
                        : '—'
                    }
                    sub={`of ${win}`}
                    bad={
                      service?.clear_pct != null &&
                      Number(service.clear_pct) < 99
                    }
                  />
                  <Metric
                    label={isOutage ? 'Downtime' : 'Time out of limits'}
                    value={
                      service?.in_alert_sec
                        ? formatAlertDuration(service.in_alert_sec)
                        : 'none'
                    }
                    sub={open ? 'still counting' : undefined}
                  />
                  <Metric
                    label={isOutage ? 'Outages' : 'Times raised'}
                    value={String(service?.times ?? 0)}
                    sub="in this period"
                  />
                  <Metric
                    label={
                      isOutage
                        ? 'Mean time to recover'
                        : 'Average time to clear'
                    }
                    value={
                      service?.mean_clear_sec == null
                        ? '—'
                        : formatAlertDuration(service.mean_clear_sec)
                    }
                    sub={
                      service?.mean_clear_sec == null
                        ? 'nothing cleared yet'
                        : 'cleared ones only'
                    }
                  />
                  <Metric
                    label="Longest"
                    value={
                      service?.longest_sec
                        ? formatAlertDuration(service.longest_sec)
                        : '—'
                    }
                  />
                </View>

                <View style={styles.sectionHead}>
                  <Text style={styles.timelineTitle}>Alert timeline</Text>
                  <View style={styles.segGroup}>
                    {(['timeline', 'list'] as const).map(item => {
                      const on = view === item;
                      return (
                        <Pressable
                          key={item}
                          onPress={() => setView(item)}
                          style={[styles.segBtn, on && styles.segBtnOn]}>
                          <Text
                            style={[styles.segText, on && styles.segTextOn]}>
                            {item === 'timeline' ? 'Timeline' : 'List'}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {view === 'timeline' ? (
                  <>
                    <View style={styles.timelineTrack}>
                      <View style={styles.timelineClear} />
                      {segs.map((seg, index) => (
                        <View
                          key={`${seg.left}-${index}`}
                          style={[
                            styles.timelineSeg,
                            {
                              left: `${seg.left}%`,
                              width: `${seg.width}%`,
                              backgroundColor: seg.open
                                ? colors.bad
                                : colors.primary,
                            },
                            seg.open && styles.timelineOpen,
                          ]}
                        />
                      ))}
                    </View>
                    <View style={styles.legend}>
                      <LegendSwatch color="#d9efe0" label="No alert" />
                      <LegendSwatch color={colors.primary} label="Alert raised" />
                      <LegendSwatch
                        color={colors.bad}
                        label="Still open"
                        striped
                      />
                    </View>
                  </>
                ) : (
                  <View style={styles.periodList}>
                    {(detail?.periods || []).length === 0 ? (
                      <Text style={styles.empty}>No alerts in this period.</Text>
                    ) : (
                      (detail?.periods || []).map((period, index) => (
                        <View
                          key={String(period.id ?? index)}
                          style={styles.periodRow}>
                          <Text style={styles.periodIdx}>#{index + 1}</Text>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.periodName}>
                              {period.event_name || period.event_key}
                            </Text>
                            <Text style={styles.periodSub}>
                              {period.triggered_on} →{' '}
                              {period.resolved_on || 'still open'}
                            </Text>
                          </View>
                          <Text style={styles.periodDur}>
                            {formatAlertDuration(period.duration_sec)}
                          </Text>
                        </View>
                      ))
                    )}
                  </View>
                )}
              </View>
            </ScrollView>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

function Fact({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
      {sub ? <Text style={styles.factSub}>{sub}</Text> : null}
    </View>
  );
}

function Metric({
  label,
  value,
  sub,
  bad,
}: {
  label: string;
  value: string;
  sub?: string;
  bad?: boolean;
}) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, bad && { color: colors.bad }]}>
        {value}
      </Text>
      {sub ? <Text style={styles.metricSub}>{sub}</Text> : null}
    </View>
  );
}

function LegendSwatch({
  color,
  label,
  striped,
}: {
  color: string;
  label: string;
  striped?: boolean;
}) {
  return (
    <View style={styles.legendItem}>
      <View
        style={[
          styles.legendSwatch,
          { backgroundColor: color },
          striped && styles.timelineOpen,
        ]}
      />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20,24,22,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '92%',
    minHeight: '55%',
    paddingTop: 8,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.line,
    marginBottom: 8,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    gap: 12,
  },
  centerText: { color: colors.muted, fontWeight: '600' },
  error: { color: colors.bad, textAlign: 'center', fontWeight: '700' },
  retry: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
  },
  retryText: { color: colors.primary, fontWeight: '800' },
  body: { paddingHorizontal: 14, paddingBottom: 24, gap: 12 },
  header: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  headerMain: { flex: 1, gap: 4 },
  headerTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  eventName: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
    flexShrink: 1,
  },
  deviceLine: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
  },
  headerRight: {
    alignItems: 'flex-end',
    gap: 8,
  },
  openPill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  openPillBad: { backgroundColor: colors.badSoft },
  openPillGood: { backgroundColor: colors.goodSoft },
  openPillText: { fontSize: 12, fontWeight: '800' },
  close: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
  },
  whatLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  whatValue: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 4,
    marginBottom: 12,
    lineHeight: 24,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  fact: { width: '47%' },
  factLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  factValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  factSub: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 2,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
  },
  actionText: {
    color: colors.primary,
    fontWeight: '800',
    fontSize: 13,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    flex: 1,
  },
  segGroup: {
    flexDirection: 'row',
    backgroundColor: '#eef1f0',
    borderRadius: 10,
    overflow: 'hidden',
  },
  segBtn: { paddingHorizontal: 10, paddingVertical: 6 },
  segBtnOn: { backgroundColor: colors.primary },
  segText: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  segTextOn: { color: colors.white },
  metrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  metric: {
    width: '30%',
    minWidth: 96,
  },
  metricLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
  },
  metricValue: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 2,
  },
  metricSub: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  timelineTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
    flex: 1,
  },
  timelineTrack: {
    height: 28,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#d9efe0',
    position: 'relative',
    marginBottom: 10,
  },
  timelineClear: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#d9efe0',
  },
  timelineSeg: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: 2,
  },
  timelineOpen: {
    // striped look approximated with opacity stripes via border
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: '#7a1f1c',
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendSwatch: {
    width: 12,
    height: 12,
    borderRadius: 3,
  },
  legendText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  periodList: { gap: 8 },
  periodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  periodIdx: {
    color: colors.muted,
    fontWeight: '800',
    fontSize: 12,
    minWidth: 28,
  },
  periodName: {
    color: colors.text,
    fontWeight: '800',
    fontSize: 13,
  },
  periodSub: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 2,
    fontWeight: '600',
  },
  periodDur: {
    color: colors.text,
    fontWeight: '800',
    fontSize: 12,
  },
  empty: {
    color: colors.muted,
    fontWeight: '600',
    paddingVertical: 8,
  },
});
