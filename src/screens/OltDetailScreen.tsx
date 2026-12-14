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
import { useRoute, type RouteProp } from '@react-navigation/native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { ApiError } from '../api/client';
import { formatRelativeAgo } from '../api/devices';
import {
  formatOptic,
  formatOpticTs,
  formatPollTook,
  formatPortMbpsPair,
  formatShortUptime,
  getOLTDetail,
  getPollHistory,
  getPortOpticalHistory,
  isOltOnline,
  isPollOk,
  isPortUp,
  isTempOutOfRange,
  isTxOutOfRange,
  opticNum,
  parseSpeedMbps,
  pollTaskLabel,
  portUtilizationPct,
  sortPorts,
  type OltDetail,
  type OltOpticalSample,
  type OltPollEvent,
  type OltPort,
} from '../api/olts';
import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import type { RootStackParamList } from '../navigation/types';
import { useAppState } from '../state';
import { colors } from '../theme';

type DetailTab = 'pon' | 'uplink' | 'optics' | 'poll';
type OpticsView = 'chart' | 'table';

const TABS: { id: DetailTab; label: string }[] = [
  { id: 'pon', label: 'PON ports' },
  { id: 'uplink', label: 'Uplinks' },
  { id: 'optics', label: 'Optics trend' },
  { id: 'poll', label: 'Poll history' },
];

const OPTIC_HOURS: { hours: number; label: string }[] = [
  { hours: 6, label: '6 hours' },
  { hours: 24, label: '24 hours' },
  { hours: 168, label: '7 days' },
];

export function OltDetailScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'OltDetail'>>();
  const oltId = route.params.id;
  const { toast } = useAppState();
  const [tab, setTab] = useState<DetailTab>('pon');
  const [data, setData] = useState<OltDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [polls, setPolls] = useState<OltPollEvent[]>([]);
  const [pollsLoading, setPollsLoading] = useState(false);
  const [pollsError, setPollsError] = useState('');
  const [pollsLoaded, setPollsLoaded] = useState(false);
  const [opticPortId, setOpticPortId] = useState<string | null>(null);
  const [opticHours, setOpticHours] = useState(24);
  const [opticView, setOpticView] = useState<OpticsView>('chart');
  const [opticRows, setOpticRows] = useState<OltOpticalSample[]>([]);
  const [opticsLoading, setOpticsLoading] = useState(false);
  const [opticsError, setOpticsError] = useState('');

  const load = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');
      try {
        const next = await getOLTDetail(oltId);
        setData(next);
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not load OLT detail.';
        setError(message);
        if (silent) {
          toast(message);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [oltId, toast],
  );

  const loadPolls = useCallback(
    async (force = false) => {
      if (pollsLoaded && !force) {
        return;
      }
      setPollsLoading(true);
      setPollsError('');
      try {
        const next = await getPollHistory(oltId);
        setPolls(next.rows);
        setPollsLoaded(true);
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not load poll history.';
        setPollsError(message);
        toast(message);
      } finally {
        setPollsLoading(false);
      }
    },
    [oltId, pollsLoaded, toast],
  );

  const loadOptics = useCallback(
    async (portId: string, hours: number) => {
      setOpticsLoading(true);
      setOpticsError('');
      try {
        const next = await getPortOpticalHistory(portId, hours);
        setOpticRows(next.rows);
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not load optics history.';
        setOpticsError(message);
        setOpticRows([]);
        toast(message);
      } finally {
        setOpticsLoading(false);
      }
    },
    [toast],
  );

  useEffect(() => {
    setPolls([]);
    setPollsLoaded(false);
    setPollsError('');
    setOpticPortId(null);
    setOpticRows([]);
    setOpticsError('');
    load();
  }, [load]);

  useEffect(() => {
    if (tab === 'poll') {
      loadPolls();
    }
  }, [tab, loadPolls]);

  const olt = data?.olt;
  const title = olt?.olt_name || olt?.sys_name || 'OLT';
  const reachable = olt ? isOltOnline(olt) : false;
  const onuTotal =
    (Number(olt?.online_onu) || 0) + (Number(olt?.offline_onu) || 0);
  const brandLine = [
    olt?.olt_brand,
    olt?.olt_type,
    olt?.card_name || olt?.sys_descr || olt?.device_model,
  ]
    .filter(Boolean)
    .join(' ');

  const ponPorts = useMemo(
    () =>
      sortPorts(
        (data?.ports || []).filter(
          port => String(port.port_type || '').toLowerCase() === 'pon',
        ),
      ),
    [data],
  );
  const uplinkPorts = useMemo(
    () =>
      sortPorts(
        (data?.ports || []).filter(
          port => String(port.port_type || '').toLowerCase() === 'uplink',
        ),
      ),
    [data],
  );
  const opticPorts = useMemo(
    () => (ponPorts.length > 0 ? ponPorts : uplinkPorts),
    [ponPorts, uplinkPorts],
  );

  useEffect(() => {
    if (!opticPortId && opticPorts.length > 0) {
      const first = opticPorts.find(port => port.id != null);
      if (first?.id != null) {
        setOpticPortId(String(first.id));
      }
    }
  }, [opticPorts, opticPortId]);

  useEffect(() => {
    if (tab === 'optics' && opticPortId) {
      loadOptics(opticPortId, opticHours);
    }
  }, [tab, opticPortId, opticHours, loadOptics]);

  return (
    <Screen title={title} hideTitle>
      <View style={styles.toolbar}>
        <Pressable
          onPress={() => {
            load(true);
            if (tab === 'poll') {
              loadPolls(true);
            }
            if (tab === 'optics' && opticPortId) {
              loadOptics(opticPortId, opticHours);
            }
          }}
          disabled={loading || refreshing || pollsLoading || opticsLoading}
          style={styles.refresh}>
          {refreshing || opticsLoading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Icon name="refresh" size={18} color={colors.primary} />
          )}
          <Text style={styles.refreshText}>Refresh</Text>
        </Pressable>
      </View>

      {loading && !data ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.centerText}>Loading OLT…</Text>
        </View>
      ) : error && !data ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => load()} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : olt ? (
        <>
          <View style={styles.hero}>
            <View style={styles.heroTop}>
              <View style={styles.heroLeft}>
                <Text style={styles.heroName}>{title}</Text>
                <View style={styles.reachRow}>
                  <View
                    style={[
                      styles.reachDot,
                      {
                        backgroundColor: reachable ? colors.good : colors.bad,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.reachText,
                      { color: reachable ? colors.good : colors.bad },
                    ]}>
                    {reachable ? 'Reachable' : 'Unreachable'}
                  </Text>
                  <Text style={styles.heroMeta}>
                    · {olt.olt_ip_address || '—'}
                  </Text>
                </View>
                <Text style={styles.heroSub} numberOfLines={2}>
                  {[brandLine || null, `polled ${formatRelativeAgo(olt.last_polled_ts)}`]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              <View style={styles.onuBadge}>
                <Text style={styles.onuBadgeText}>
                  {onuTotal.toLocaleString()} ONUs
                </Text>
              </View>
            </View>

            <View style={styles.statGrid}>
              <Stat label="Firmware" value={olt.sw_version || '—'} />
              <Stat label="Serial" value={olt.serial_number || '—'} />
              <Stat label="Up for" value={formatShortUptime(olt.uptime)} />
              <Stat
                label="CPU · memory"
                value={`${fmtPct(olt.cpu_usage)} · ${fmtPct(olt.mem_usage)}`}
              />
              <Stat
                label="Chassis temperature"
                value={
                  olt.temperature != null && olt.temperature !== ''
                    ? `${Number(olt.temperature).toFixed(2)} °C`
                    : '—'
                }
              />
              <Stat label="License" value={olt.license_limit || '—'} />
            </View>
          </View>

          <View style={styles.tabs}>
            {TABS.map(item => {
              const on = tab === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setTab(item.id)}
                  style={[styles.tab, on && styles.tabOn]}>
                  <Text style={[styles.tabText, on && styles.tabTextOn]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {tab === 'pon' ? (
            ponPorts.length === 0 ? (
              <Text style={styles.empty}>No PON ports.</Text>
            ) : (
              ponPorts.map(port => (
                <PonPortCard
                  key={String(port.id ?? port.port_name)}
                  port={port}
                  capacity={data?.onu_capacity}
                />
              ))
            )
          ) : null}

          {tab === 'uplink' ? (
            uplinkPorts.length === 0 ? (
              <Text style={styles.empty}>No uplink ports.</Text>
            ) : (
              uplinkPorts.map(port => (
                <UplinkPortCard
                  key={String(port.id ?? port.port_name)}
                  port={port}
                />
              ))
            )
          ) : null}

          {tab === 'optics' ? (
            opticPorts.length === 0 ? (
              <Text style={styles.empty}>No ports for optics trend.</Text>
            ) : (
              <OpticsTrendPanel
                ports={opticPorts}
                portId={opticPortId}
                onPortChange={setOpticPortId}
                hours={opticHours}
                onHoursChange={setOpticHours}
                view={opticView}
                onViewChange={setOpticView}
                rows={opticRows}
                loading={opticsLoading}
                error={opticsError}
              />
            )
          ) : null}

          {tab === 'poll' ? (
            <View style={styles.pollWrap}>
              {pollsLoading && polls.length === 0 ? (
                <ActivityIndicator
                  color={colors.primary}
                  style={{ marginTop: 16 }}
                />
              ) : null}
              {pollsError && polls.length === 0 ? (
                <Text style={styles.empty}>{pollsError}</Text>
              ) : null}
              {!pollsLoading && !pollsError && polls.length === 0 ? (
                <Text style={styles.empty}>No poll history.</Text>
              ) : null}
              {polls.map((event, index) => (
                <PollHistoryRow
                  key={`${event.created_at}-${event.task}-${index}`}
                  index={index + 1}
                  event={event}
                />
              ))}
            </View>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

function OpticsTrendPanel({
  ports,
  portId,
  onPortChange,
  hours,
  onHoursChange,
  view,
  onViewChange,
  rows,
  loading,
  error,
}: {
  ports: OltPort[];
  portId: string | null;
  onPortChange: (id: string) => void;
  hours: number;
  onHoursChange: (hours: number) => void;
  view: OpticsView;
  onViewChange: (view: OpticsView) => void;
  rows: OltOpticalSample[];
  loading: boolean;
  error: string;
}) {
  const chartWidth = Math.min(Dimensions.get('window').width - 48, 360);
  const txPoints = rows.map(row => ({
    ts: row.ts,
    value: opticNum(row.tx_power),
    bad: isTxOutOfRange(opticNum(row.tx_power)),
  }));
  const tempPoints = rows.map(row => ({
    ts: row.ts,
    value: opticNum(row.temperature),
    bad: isTempOutOfRange(opticNum(row.temperature)),
  }));
  const hasRx = rows.some(row => opticNum(row.rx_power) != null);
  const rxPoints = rows.map(row => ({
    ts: row.ts,
    value: opticNum(row.rx_power),
    bad: false,
  }));

  return (
    <View style={styles.opticsWrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.portChips}>
        {ports.map(port => {
          const id = port.id != null ? String(port.id) : '';
          const on = id !== '' && id === portId;
          const label = port.port_name || `PON ${port.port_index}`;
          return (
            <Pressable
              key={id || label}
              disabled={!id}
              onPress={() => id && onPortChange(id)}
              style={[styles.portChip, on && styles.portChipOn]}>
              <Text style={[styles.portChipText, on && styles.portChipTextOn]}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.opticsToolbar}>
        <View style={styles.segGroup}>
          {OPTIC_HOURS.map(item => {
            const on = hours === item.hours;
            return (
              <Pressable
                key={item.hours}
                onPress={() => onHoursChange(item.hours)}
                style={[styles.segBtn, on && styles.segBtnOn]}>
                <Text style={[styles.segText, on && styles.segTextOn]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.segGroup}>
          {(['chart', 'table'] as OpticsView[]).map(item => {
            const on = view === item;
            return (
              <Pressable
                key={item}
                onPress={() => onViewChange(item)}
                style={[styles.segBtn, on && styles.segBtnOn]}>
                <Text style={[styles.segText, on && styles.segTextOn]}>
                  {item === 'chart' ? 'Chart' : 'Table'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {loading && rows.length === 0 ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 16 }} />
      ) : null}
      {error && rows.length === 0 ? (
        <Text style={styles.empty}>{error}</Text>
      ) : null}
      {!loading && !error && rows.length === 0 ? (
        <Text style={styles.empty}>No optical samples in this range.</Text>
      ) : null}

      {rows.length > 0 && view === 'chart' ? (
        <View style={styles.chartStack}>
          <OpticLineChart
            title="TX Power (dBm)"
            unit="dBm"
            points={txPoints}
            width={chartWidth}
          />
          {hasRx ? (
            <OpticLineChart
              title="RX Power (dBm)"
              unit="dBm"
              points={rxPoints}
              width={chartWidth}
            />
          ) : null}
          <OpticLineChart
            title="Temperature (°C)"
            unit="°C"
            points={tempPoints}
            width={chartWidth}
          />
        </View>
      ) : null}

      {rows.length > 0 && view === 'table' ? (
        <View style={styles.opticTable}>
          <View style={[styles.opticTableRow, styles.opticTableHead]}>
            <Text style={[styles.opticCell, styles.opticCellWhen]}>When</Text>
            <Text style={styles.opticCell}>TX</Text>
            <Text style={styles.opticCell}>RX</Text>
            <Text style={styles.opticCell}>Temp</Text>
          </View>
          {[...rows].reverse().map((row, index) => {
            const tx = opticNum(row.tx_power);
            const rx = opticNum(row.rx_power);
            const temp = opticNum(row.temperature);
            return (
              <View
                key={`${row.ts}-${index}`}
                style={styles.opticTableRow}>
                <View style={styles.opticCellWhen}>
                  <Text style={styles.opticWhenAgo}>
                    {formatRelativeAgo(row.ts)}
                  </Text>
                  <Text style={styles.opticWhenTs}>{row.ts || '—'}</Text>
                </View>
                <Text
                  style={[
                    styles.opticCell,
                    isTxOutOfRange(tx) && styles.opticBad,
                  ]}>
                  {formatOptic(tx)}
                </Text>
                <Text style={styles.opticCell}>{formatOptic(rx)}</Text>
                <Text
                  style={[
                    styles.opticCell,
                    isTempOutOfRange(temp) && styles.opticBad,
                  ]}>
                  {formatOptic(temp)}
                </Text>
              </View>
            );
          })}
        </View>
      ) : null}

      {rows.length > 0 ? (
        <Text style={styles.sectionHint}>
          {rows.length} sample{rows.length === 1 ? '' : 's'}, one per poll. Red =
          outside TX 2 to 10 dBm, temp 0 to 70 °C.
        </Text>
      ) : null}
    </View>
  );
}

function OpticLineChart({
  title,
  unit,
  points,
  width,
}: {
  title: string;
  unit: string;
  points: { ts?: string; value: number | null; bad: boolean }[];
  width: number;
}) {
  const height = 160;
  const padL = 36;
  const padR = 12;
  const padT = 18;
  const padB = 28;
  const values = points
    .map(point => point.value)
    .filter((value): value is number => value != null);
  if (values.length === 0) {
    return (
      <View style={[styles.chartCard, { width }]}>
        <Text style={styles.chartTitle}>{title}</Text>
        <Text style={styles.empty}>No {unit} samples.</Text>
      </View>
    );
  }
  const minV = Math.min(...values);
  const maxV = Math.max(...values);
  const span = maxV - minV || 1;
  const lo = minV - span * 0.15;
  const hi = maxV + span * 0.15;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const coords = points.map((point, index) => {
    const x =
      points.length === 1
        ? padL + plotW / 2
        : padL + (index / (points.length - 1)) * plotW;
    const y =
      point.value == null
        ? null
        : padT + ((hi - point.value) / (hi - lo || 1)) * plotH;
    return { ...point, x, y };
  });
  const poly = coords
    .filter(point => point.y != null)
    .map(point => `${point.x},${point.y}`)
    .join(' ');
  const last = [...coords].reverse().find(point => point.y != null);
  const yTicks = [hi, (hi + lo) / 2, lo];
  const xLabels = [
    coords[0],
    coords[Math.floor(coords.length / 2)],
    coords[coords.length - 1],
  ].filter(Boolean);

  return (
    <View style={[styles.chartCard, { width }]}>
      <Text style={styles.chartTitle}>{title}</Text>
      <Svg width={width} height={height}>
        {yTicks.map((tick, index) => {
          const y = padT + ((hi - tick) / (hi - lo || 1)) * plotH;
          return (
            <React.Fragment key={`yt-${index}`}>
              <Line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke={colors.line}
                strokeWidth={1}
              />
              <SvgText
                x={padL - 6}
                y={y + 3}
                fontSize={9}
                fill={colors.muted}
                textAnchor="end">
                {tick.toFixed(tick >= 10 || tick <= -10 ? 1 : 2)}
              </SvgText>
            </React.Fragment>
          );
        })}
        {poly ? (
          <Polyline
            points={poly}
            fill="none"
            stroke={colors.primary}
            strokeWidth={2}
          />
        ) : null}
        {coords.map((point, index) =>
          point.y == null ? null : (
            <Circle
              key={`pt-${index}`}
              cx={point.x}
              cy={point.y}
              r={3.5}
              fill={point.bad ? colors.bad : colors.primary}
            />
          ),
        )}
        {last && last.y != null && last.value != null ? (
          <SvgText
            x={Math.min(last.x + 4, width - padR)}
            y={last.y - 6}
            fontSize={11}
            fontWeight="700"
            fill={colors.text}>
            {last.value.toFixed(2)}
          </SvgText>
        ) : null}
        {xLabels.map((point, index) => (
          <SvgText
            key={`xl-${index}`}
            x={point.x}
            y={height - 8}
            fontSize={9}
            fill={colors.muted}
            textAnchor="middle">
            {formatOpticTs(point.ts)}
          </SvgText>
        ))}
      </Svg>
    </View>
  );
}

function PollHistoryRow({
  index,
  event,
}: {
  index: number;
  event: OltPollEvent;
}) {
  const ok = isPollOk(event.action);
  return (
    <View style={[styles.pollCard, !ok && styles.pollError]}>
      <View style={styles.pollTop}>
        <Text style={styles.pollIndex}>#{index}</Text>
        <View style={styles.pollWhen}>
          <Text style={styles.pollAgo}>
            {formatRelativeAgo(event.created_at)}
          </Text>
          {event.created_at ? (
            <Text style={styles.pollStamp}>{event.created_at}</Text>
          ) : null}
        </View>
        <View style={styles.pollResult}>
          <View
            style={[
              styles.pollDot,
              { backgroundColor: ok ? colors.good : colors.bad },
            ]}
          />
          <Text
            style={[
              styles.pollResultText,
              { color: ok ? colors.good : colors.bad },
            ]}>
            {ok ? 'OK' : event.action || 'Error'}
          </Text>
        </View>
      </View>
      <Text style={styles.pollWhat}>{pollTaskLabel(event.task)}</Text>
      <Text style={styles.pollTook}>
        Took {formatPollTook(event.poll_seconds)}
      </Text>
      <Text style={styles.pollMessage}>{event.message || '—'}</Text>
    </View>
  );
}

function fmtPct(value: string | number | null | undefined) {
  if (value == null || value === '') {
    return '—';
  }
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return String(value);
  }
  return `${Math.round(n)}%`;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

function PortStatus({ up }: { up: boolean }) {
  return (
    <View style={styles.portStatus}>
      <View
        style={[
          styles.reachDot,
          { backgroundColor: up ? colors.good : colors.bad },
        ]}
      />
      <Text style={{ color: up ? colors.good : colors.bad, fontWeight: '700' }}>
        {up ? 'Up' : 'down'}
      </Text>
    </View>
  );
}

function OnuDotGrid({
  online,
  inactive,
}: {
  online: number;
  inactive: number;
}) {
  const total = Math.min(online + inactive, 128);
  if (total <= 0) {
    return <View style={styles.dotGridEmpty} />;
  }
  const dots = Array.from({ length: total }, (_, i) => i < online);
  return (
    <View style={styles.dotGrid}>
      {dots.map((isOnline, index) => (
        <View
          key={index}
          style={[
            styles.onuDot,
            {
              backgroundColor: isOnline ? colors.good : colors.warn,
            },
          ]}
        />
      ))}
    </View>
  );
}

function PonPortCard({
  port,
  capacity,
}: {
  port: OltPort;
  capacity?: number;
}) {
  const up = isPortUp(port);
  const online = Number(port.online_onu) || 0;
  const inactive = Number(port.inactive_onu) || 0;
  const total = online + inactive;
  const util = portUtilizationPct(port);
  const speedMbps = parseSpeedMbps(port.speed);
  const maxHint =
    capacity && total > 0 ? `${total} of ${capacity} slots` : null;

  return (
    <View style={styles.portCard}>
      <View style={styles.portHead}>
        <Text style={styles.portName}>
          {port.port_name || `PON ${port.port_index}`}
        </Text>
        <PortStatus up={up} />
      </View>

      <OnuDotGrid online={online} inactive={inactive} />
      {maxHint ? <Text style={styles.slotHint}>{maxHint}</Text> : null}

      <View style={styles.metricRow}>
        <Metric label="ONUs online" value={`${online}/${total}`} />
        <Metric label="Mbps down · up" value={formatPortMbpsPair(port)} />
        <Metric label="TX dBm" value={formatOptic(port.transmit_power)} />
        <Metric label="Temp °C" value={formatOptic(port.temp)} />
      </View>

      <View style={styles.capacityRow}>
        <View style={styles.capacityTrack}>
          <View
            style={[
              styles.capacityFill,
              { width: `${Math.max(util > 0 ? util : 0, util > 0 ? 2 : 0)}%` },
            ]}
          />
        </View>
        <Text style={styles.capacityText}>
          {util.toFixed(1)}% of {speedMbps || '—'} Mbps
        </Text>
        <Text style={styles.onuLink}>ONUs →</Text>
      </View>
    </View>
  );
}

function UplinkPortCard({ port }: { port: OltPort }) {
  const up = isPortUp(port);
  const util = portUtilizationPct(port);
  const speedMbps = parseSpeedMbps(port.speed);
  return (
    <View style={styles.portCard}>
      <View style={styles.portHead}>
        <Text style={styles.portName}>
          {port.port_name || `GE ${port.port_index}`}
        </Text>
        <PortStatus up={up} />
      </View>
      <View style={styles.metricRow}>
        <Metric label="Speed" value={port.speed || '—'} />
        <Metric label="Mbps down · up" value={formatPortMbpsPair(port)} />
        <Metric
          label="Errors"
          value={String(port.errors ?? port.in_errors ?? '0')}
        />
        <Metric label="Updated" value={formatRelativeAgo(port.last_update)} />
      </View>
      <View style={styles.capacityRow}>
        <View style={styles.capacityTrack}>
          <View
            style={[
              styles.capacityFill,
              { width: `${Math.max(util > 0 ? util : 0, util > 0 ? 2 : 0)}%` },
            ]}
          />
        </View>
        <Text style={styles.capacityText}>
          {util.toFixed(1)}% of {speedMbps || '—'} Mbps
        </Text>
      </View>
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 8,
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
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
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
  empty: { color: colors.muted, textAlign: 'center', paddingVertical: 28 },
  hero: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    marginBottom: 12,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 14,
  },
  heroLeft: { flex: 1, minWidth: 0 },
  heroName: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 4,
  },
  reachRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 4,
  },
  reachDot: { width: 8, height: 8, borderRadius: 99 },
  reachText: { fontSize: 13, fontWeight: '700' },
  heroMeta: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  heroSub: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  onuBadge: {
    backgroundColor: colors.primarySoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  onuBadgeText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '800',
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  stat: {
    width: '30%',
    flexGrow: 1,
    minWidth: 96,
  },
  statLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 2,
  },
  statValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  tabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    marginBottom: 12,
  },
  tab: {
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabOn: {
    borderBottomColor: colors.primary,
  },
  tabText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '700',
  },
  tabTextOn: {
    color: colors.primary,
  },
  portCard: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    marginBottom: 10,
  },
  portHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  portName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  portStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 3,
    minHeight: 28,
    marginBottom: 6,
  },
  dotGridEmpty: {
    minHeight: 28,
    marginBottom: 6,
  },
  onuDot: {
    width: 7,
    height: 7,
    borderRadius: 2,
  },
  slotHint: {
    color: colors.muted,
    fontSize: 11,
    marginBottom: 8,
  },
  metricRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  metric: {
    width: '47%',
    flexGrow: 1,
  },
  metricLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
  },
  metricValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 1,
  },
  capacityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  capacityTrack: {
    flex: 1,
    height: 6,
    borderRadius: 99,
    backgroundColor: '#e8ecea',
    overflow: 'hidden',
  },
  capacityFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 99,
  },
  capacityText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  onuLink: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '800',
  },
  sectionHint: {
    color: colors.muted,
    fontSize: 13,
    marginBottom: 10,
    marginTop: 8,
  },
  opticsWrap: { gap: 12 },
  portChips: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  portChip: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  portChipOn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  portChipText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  portChipTextOn: { color: colors.white },
  opticsToolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  segGroup: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  segBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  segBtnOn: { backgroundColor: '#e8ecf0' },
  segText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  segTextOn: { color: colors.text },
  chartStack: { gap: 12 },
  chartCard: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingTop: 12,
    paddingHorizontal: 4,
    paddingBottom: 8,
    alignSelf: 'stretch',
  },
  chartTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
    paddingHorizontal: 10,
    marginBottom: 4,
  },
  opticTable: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  opticTableHead: { backgroundColor: '#f4f6f5' },
  opticTableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 6,
  },
  opticCellWhen: { flex: 1.4 },
  opticWhenAgo: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
  },
  opticWhenTs: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  opticCell: {
    flex: 0.7,
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'right',
  },
  opticBad: { color: colors.bad },
  pollWrap: { gap: 10 },
  pollCard: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
  },
  pollError: {
    borderColor: '#f0c4c2',
    backgroundColor: colors.badSoft,
  },
  pollTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 8,
  },
  pollIndex: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '800',
    minWidth: 28,
    marginTop: 2,
  },
  pollWhen: { flex: 1, gap: 2 },
  pollAgo: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  pollStamp: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  pollResult: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  pollDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pollResultText: {
    fontSize: 13,
    fontWeight: '800',
  },
  pollWhat: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 2,
  },
  pollTook: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  pollMessage: {
    color: colors.text,
    fontSize: 13,
    lineHeight: 18,
  },
});
