import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { ApiError } from '../api/client';
import { formatRelativeAgo } from '../api/devices';
import {
  countInterfaces,
  formatInOut,
  formatSpeedLabel,
  formatSwitchUptime,
  formatUseInOut,
  getSwitchDetail,
  isSwitchOnline,
  logicalPorts,
  portsAndLag,
  portsUpCount,
  portTypeLabel,
  sfpPorts,
  switchLinkState,
  type SwitchDetail,
  type SwitchLinkState,
  type SwitchNeighbor,
  type SwitchPort,
  type SwitchVlan,
} from '../api/switches';
import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { SwitchPortDetailModal } from '../components/SwitchPortDetailModal';
import { SearchField } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useAppState } from '../state';
import { colors } from '../theme';

type DetailTab =
  | 'ports'
  | 'logical'
  | 'vlans'
  | 'neighbors'
  | 'traffic'
  | 'sfp'
  | 'poll';

const TABS: { id: DetailTab; label: string }[] = [
  { id: 'ports', label: 'Ports & LAG' },
  { id: 'logical', label: 'Logical' },
  { id: 'vlans', label: 'VLANs' },
  { id: 'neighbors', label: 'Neighbours' },
  { id: 'traffic', label: 'Traffic' },
  { id: 'sfp', label: 'SFP optics' },
  { id: 'poll', label: 'Poll history' },
];

type StatusFilter = '' | 'up' | 'down' | 'shut';
type TypeFilter = '' | 'Ethernet' | 'SFP' | 'LAG';

export function SwitchDetailScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'SwitchDetail'>>();
  const switchId = route.params.id;
  const { toast } = useAppState();
  const [tab, setTab] = useState<DetailTab>('ports');
  const [data, setData] = useState<SwitchDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [portSearch, setPortSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('');
  const [vlanSearch, setVlanSearch] = useState('');
  const [neighborSearch, setNeighborSearch] = useState('');
  const [selectedPort, setSelectedPort] = useState<SwitchPort | null>(null);

  const load = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');
      try {
        const next = await getSwitchDetail(switchId);
        setData(next);
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not load switch detail.';
        setError(message);
        if (silent) {
          toast(message);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [switchId, toast],
  );

  useEffect(() => {
    load();
  }, [load]);

  const sw = data?.switch;
  const title = sw?.switch_name || 'Switch';
  const reachable = sw ? isSwitchOnline(sw) : false;
  const brandLine = [sw?.vendor, sw?.model].filter(Boolean).join(' ');
  const iface = useMemo(
    () => countInterfaces(data?.ports || []),
    [data?.ports],
  );
  const portStats = useMemo(
    () => portsUpCount(data?.ports || []),
    [data?.ports],
  );
  const mapPorts = useMemo(
    () =>
      portsAndLag(data?.ports || []).filter(
        port => String(port.port_kind || '').toLowerCase() === 'port',
      ),
    [data?.ports],
  );

  const filteredPorts = useMemo(() => {
    const source =
      tab === 'logical'
        ? logicalPorts(data?.ports || [])
        : tab === 'sfp'
          ? sfpPorts(data?.ports || [])
          : tab === 'traffic'
            ? portsAndLag(data?.ports || [])
            : portsAndLag(data?.ports || []);
    const q = portSearch.trim().toLowerCase();
    let rows = source.filter(port => {
      if (statusFilter && switchLinkState(port) !== statusFilter) {
        return false;
      }
      if (typeFilter && portTypeLabel(port) !== typeFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      const hay = [port.port_name, port.port_alias, port.note]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
    if (tab === 'traffic') {
      rows = [...rows].sort(
        (a, b) =>
          Number(b.rx_bps || 0) +
          Number(b.tx_bps || 0) -
          (Number(a.rx_bps || 0) + Number(a.tx_bps || 0)),
      );
    }
    return rows;
  }, [data?.ports, tab, portSearch, statusFilter, typeFilter]);

  const filteredVlans = useMemo(() => {
    const q = vlanSearch.trim().toLowerCase();
    const rows = data?.vlans || [];
    if (!q) {
      return rows;
    }
    return rows.filter(vlan =>
      [vlan.vlan_id, vlan.vlan_name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [data?.vlans, vlanSearch]);

  const filteredNeighbors = useMemo(() => {
    const q = neighborSearch.trim().toLowerCase();
    const rows = data?.neighbors || [];
    if (!q) {
      return rows;
    }
    return rows.filter(row =>
      [row.remote_name, row.remote_ip, row.chassis_id, row.port_id]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [data?.neighbors, neighborSearch]);

  const portById = useMemo(() => {
    const map = new Map<string, SwitchPort>();
    (data?.ports || []).forEach(port => {
      if (port.id != null) {
        map.set(String(port.id), port);
      }
    });
    return map;
  }, [data?.ports]);

  return (
    <Screen title={title} hideTitle>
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

      {loading && !data ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.centerText}>Loading switch…</Text>
        </View>
      ) : error && !data ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => load()} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : sw ? (
        <>
          <View style={styles.hero}>
            <View style={styles.heroTop}>
              <View style={styles.heroLeft}>
                <View style={styles.titleRow}>
                  <Icon name="switch" size={22} color={colors.primary} />
                  <Text style={styles.heroName}>{title}</Text>
                </View>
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
                    · {sw.ip_address || '—'}
                  </Text>
                </View>
                <Text style={styles.heroSub} numberOfLines={2}>
                  {[
                    brandLine || null,
                    `polled ${formatRelativeAgo(sw.last_polled_ts)}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
            </View>

            <View style={styles.gaugeRow}>
              <Gauge label="CPU" value={numPct(sw.cpu_usage)} suffix="%" />
              <Gauge label="Memory" value={numPct(sw.mem_usage)} suffix="%" />
              <Gauge
                label="Temp"
                value={
                  sw.temperature != null && sw.temperature !== ''
                    ? Math.round(Number(sw.temperature))
                    : null
                }
                suffix="°"
                tone="good"
              />
            </View>

            <View style={styles.statGrid}>
              <Stat label="Model" value={sw.model || '—'} />
              <Stat label="Firmware" value={shortFirmware(sw.firmware)} />
              <Stat label="MAC" value={sw.mac_addr || '—'} />
              <Stat label="Up for" value={formatSwitchUptime(sw.uptime)} />
              <Stat
                label="Ports up"
                value={`${portStats.up} / ${portStats.total || sw.port_count || '—'}`}
              />
              <Stat label="Location" value={sw.sys_location || '—'} />
              <Stat label="Contact" value={sw.sys_contact || '—'} />
              <Stat
                label="Interfaces"
                value={`${iface.ports} ports · ${iface.lag} LAG · ${iface.logical} logical`}
              />
              <Stat
                label="Last polled"
                value={formatRelativeAgo(sw.last_polled_ts)}
              />
              <Stat label="Added" value={sw.entry_date || '—'} />
            </View>

            {sw.sys_descr ? (
              <View style={styles.sysDescr}>
                <Text style={styles.statLabel}>System description</Text>
                <Text style={styles.sysDescrText}>
                  {String(sw.sys_descr).replace(/\r\n/g, '\n').trim()}
                </Text>
              </View>
            ) : null}
          </View>

          {mapPorts.length > 0 ? (
            <View style={styles.mapCard}>
              <Text style={styles.mapTitle}>Port map</Text>
              <View style={styles.portMap}>
                {mapPorts.map((port, index) => {
                  const link = switchLinkState(port);
                  const alert = (port.alerts || []).length > 0;
                  return (
                    <Pressable
                      key={String(port.id ?? index)}
                      style={styles.mapCell}
                      onPress={() => setSelectedPort(port)}>
                      {isSfpLabel(port) ? (
                        <Text style={styles.sfpTag}>SFP</Text>
                      ) : (
                        <View style={styles.sfpTagSpacer} />
                      )}
                      <View
                        style={[
                          styles.mapPort,
                          link === 'up' && styles.mapPortUp,
                          link === 'down' && styles.mapPortDown,
                          link === 'shut' && styles.mapPortShut,
                          alert && styles.mapPortAlert,
                        ]}>
                        <Text
                          style={[
                            styles.mapPortText,
                            link === 'up' && styles.mapPortTextOn,
                          ]}>
                          {index + 1}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
              <View style={styles.legend}>
                <LegendSwatch color={colors.good} label="up" />
                <LegendSwatch color="#c5ccc8" label="down" />
                <LegendSwatch color="#3a3f3d" label="shut" />
                <LegendSwatch
                  color={colors.white}
                  label="alert"
                  border={colors.bad}
                />
              </View>
            </View>
          ) : null}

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

          {tab === 'ports' ||
          tab === 'logical' ||
          tab === 'traffic' ||
          tab === 'sfp' ? (
            <>
              {(tab === 'ports' || tab === 'logical') && (
                <View style={styles.filterRow}>
                  {(
                    [
                      ['', 'Any status'],
                      ['up', 'Up'],
                      ['down', 'down'],
                      ['shut', 'Shut'],
                    ] as const
                  ).map(([id, label]) => (
                    <Chip
                      key={id || 'any'}
                      label={label}
                      on={statusFilter === id}
                      onPress={() => setStatusFilter(id)}
                    />
                  ))}
                </View>
              )}
              {tab === 'ports' ? (
                <View style={styles.filterRow}>
                  {(
                    [
                      ['', 'Any type'],
                      ['Ethernet', 'Ethernet'],
                      ['SFP', 'SFP'],
                      ['LAG', 'LAG'],
                    ] as const
                  ).map(([id, label]) => (
                    <Chip
                      key={id || 'any-type'}
                      label={label}
                      on={typeFilter === id}
                      onPress={() => setTypeFilter(id)}
                    />
                  ))}
                </View>
              ) : null}
              <SearchField
                value={portSearch}
                onChangeText={setPortSearch}
                placeholder="Search name, description or note"
              />
              <Text style={styles.countLine}>
                {filteredPorts.length} of{' '}
                {(tab === 'logical'
                  ? logicalPorts(data?.ports || [])
                  : tab === 'sfp'
                    ? sfpPorts(data?.ports || [])
                    : portsAndLag(data?.ports || [])
                ).length}
              </Text>
              {filteredPorts.length === 0 ? (
                <Text style={styles.empty}>No ports match.</Text>
              ) : (
                filteredPorts.map((port, index) => (
                  <PortCard
                    key={String(port.id ?? index)}
                    port={port}
                    index={index}
                    onPress={() => setSelectedPort(port)}
                  />
                ))
              )}
            </>
          ) : null}

          {tab === 'vlans' ? (
            <>
              <SearchField
                value={vlanSearch}
                onChangeText={setVlanSearch}
                placeholder="Search VLAN id or name"
              />
              <Text style={styles.countLine}>
                {filteredVlans.length} of {(data?.vlans || []).length} VLANs
              </Text>
              {filteredVlans.length === 0 ? (
                <Text style={styles.empty}>No VLANs.</Text>
              ) : (
                filteredVlans.slice(0, 200).map(vlan => (
                  <VlanCard key={String(vlan.vlan_id)} vlan={vlan} />
                ))
              )}
              {filteredVlans.length > 200 ? (
                <Text style={styles.empty}>
                  Showing first 200. Refine search to narrow.
                </Text>
              ) : null}
            </>
          ) : null}

          {tab === 'neighbors' ? (
            <>
              <SearchField
                value={neighborSearch}
                onChangeText={setNeighborSearch}
                placeholder="Search neighbour name / IP / MAC"
              />
              <Text style={styles.countLine}>
                {filteredNeighbors.length} of {(data?.neighbors || []).length}{' '}
                neighbours
              </Text>
              {filteredNeighbors.length === 0 ? (
                <Text style={styles.empty}>No neighbours found.</Text>
              ) : (
                filteredNeighbors.map(row => (
                  <NeighborCard
                    key={row.id || `${row.port_id}-${row.chassis_id}`}
                    row={row}
                    localPort={
                      row.port_id != null
                        ? portById.get(String(row.port_id))
                        : undefined
                    }
                  />
                ))
              )}
            </>
          ) : null}

          {tab === 'poll' ? (
            <View style={styles.pollWrap}>
              {data?.last_poll ? (
                <PollCard title="Last poll" event={data.last_poll} />
              ) : null}
              {data?.last_error ? (
                <PollCard title="Last error" event={data.last_error} danger />
              ) : null}
              {(data?.polls || []).map((event, index) => (
                <PollCard
                  key={`${event.created_at}-${index}`}
                  title={event.task || event.action || 'Poll'}
                  event={event}
                />
              ))}
              {(data?.polls || []).length === 0 ? (
                <Text style={styles.empty}>No poll history.</Text>
              ) : null}
            </View>
          ) : null}

          <SwitchPortDetailModal
            port={selectedPort}
            vlans={data?.vlans || []}
            neighbors={data?.neighbors || []}
            onClose={() => setSelectedPort(null)}
          />
        </>
      ) : null}
    </Screen>
  );
}

function isSfpLabel(port: SwitchPort) {
  return Number(port.sfp_present) === 1;
}

function numPct(value: string | number | null | undefined) {
  if (value == null || value === '') {
    return null;
  }
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : null;
}

function shortFirmware(value?: string) {
  if (!value) {
    return '—';
  }
  return value.replace(/^Version\s+/i, '');
}

function linkColor(state: SwitchLinkState) {
  if (state === 'up') {
    return colors.good;
  }
  if (state === 'shut') {
    return colors.text;
  }
  return colors.muted;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue} numberOfLines={3}>
        {value}
      </Text>
    </View>
  );
}

const GAUGE_SIZE = 84;
const GAUGE_STROKE = 9;
const GAUGE_RADIUS = (GAUGE_SIZE - GAUGE_STROKE) / 2;
const GAUGE_CIRCUMFERENCE = 2 * Math.PI * GAUGE_RADIUS;
const GAUGE_TRACK = '#e4e9e6';

function Gauge({
  label,
  value,
  suffix,
  tone,
}: {
  label: string;
  value: number | null;
  suffix: string;
  tone?: 'good';
}) {
  const pct = value == null ? 0 : Math.min(100, Math.max(0, value));
  const color =
    tone === 'good'
      ? colors.good
      : pct >= 80
        ? colors.bad
        : pct >= 60
          ? colors.warn
          : colors.primary;
  const offset = GAUGE_CIRCUMFERENCE * (1 - pct / 100);

  return (
    <View style={styles.gauge}>
      <View style={styles.gaugeCircleWrap}>
        <Svg width={GAUGE_SIZE} height={GAUGE_SIZE}>
          <Circle
            cx={GAUGE_SIZE / 2}
            cy={GAUGE_SIZE / 2}
            r={GAUGE_RADIUS}
            stroke={GAUGE_TRACK}
            strokeWidth={GAUGE_STROKE}
            fill="none"
          />
          <Circle
            cx={GAUGE_SIZE / 2}
            cy={GAUGE_SIZE / 2}
            r={GAUGE_RADIUS}
            stroke={color}
            strokeWidth={GAUGE_STROKE}
            fill="none"
            strokeDasharray={`${GAUGE_CIRCUMFERENCE} ${GAUGE_CIRCUMFERENCE}`}
            strokeDashoffset={offset}
            strokeLinecap="round"
            transform={`rotate(-90 ${GAUGE_SIZE / 2} ${GAUGE_SIZE / 2})`}
          />
        </Svg>
        <Text style={styles.gaugeValue}>
          {value == null ? '—' : `${value}${suffix}`}
        </Text>
      </View>
      <Text style={styles.gaugeLabel}>{label}</Text>
    </View>
  );
}

function LegendSwatch({
  color,
  label,
  border,
}: {
  color: string;
  label: string;
  border?: string;
}) {
  return (
    <View style={styles.legendItem}>
      <View
        style={[
          styles.legendSwatch,
          { backgroundColor: color, borderColor: border || color },
          border ? { borderWidth: 2 } : null,
        ]}
      />
      <Text style={styles.legendText}>{label}</Text>
    </View>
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
    <Pressable
      onPress={onPress}
      style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

function PortCard({
  port,
  index,
  onPress,
}: {
  port: SwitchPort;
  index: number;
  onPress: () => void;
}) {
  const link = switchLinkState(port);
  const alerts = port.alerts || [];
  return (
    <Pressable onPress={onPress} style={styles.portCard}>
      <View style={styles.portHead}>
        <Text style={styles.portIndex}>#{index + 1}</Text>
        <Text style={styles.portName} numberOfLines={1}>
          {port.port_name || '—'}
        </Text>
        <View style={styles.linkRow}>
          <View
            style={[styles.reachDot, { backgroundColor: linkColor(link) }]}
          />
          <Text style={{ color: linkColor(link), fontWeight: '700' }}>
            {link === 'up' ? 'Up' : link}
          </Text>
        </View>
      </View>
      {port.port_alias ? (
        <Text style={styles.portAlias}>{port.port_alias}</Text>
      ) : null}
      {alerts.map(alert => (
        <Text key={alert} style={styles.portAlert}>
          ● {alert}
        </Text>
      ))}
      <View style={styles.portGrid}>
        <Mini label="Type" value={portTypeLabel(port)} />
        <Mini label="Speed" value={formatSpeedLabel(port.speed_mbps)} />
        <Mini label="In · Out" value={formatInOut(port)} />
        <Mini label="Use in · out" value={formatUseInOut(port)} />
        <Mini
          label="Errors"
          value={`${port.errors_delta ?? 0} · ${(Number(port.in_errors) || 0) + (Number(port.out_errors) || 0)}`}
        />
        <Mini label="CRC" value={String(port.fcs_errors ?? '0')} />
        <Mini
          label="SFP RX · TX"
          value={
            port.sfp_rx != null || port.sfp_tx != null
              ? `${port.sfp_rx ?? '—'} · ${port.sfp_tx ?? '—'} dBm`
              : '—'
          }
        />
        <Mini label="MACs" value={String(port.mac_count ?? '0')} />
      </View>
    </Pressable>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.mini}>
      <Text style={styles.miniLabel}>{label}</Text>
      <Text style={styles.miniValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

function VlanCard({ vlan }: { vlan: SwitchVlan }) {
  const members = String(vlan.members || '')
    .split(',')
    .filter(Boolean).length;
  return (
    <View style={styles.portCard}>
      <Text style={styles.portName}>
        VLAN {vlan.vlan_id}
        {vlan.vlan_name ? ` · ${vlan.vlan_name}` : ''}
      </Text>
      <Text style={styles.metaLine}>
        {members} memberships · last seen {formatRelativeAgo(vlan.last_seen)}
      </Text>
    </View>
  );
}

function NeighborCard({
  row,
  localPort,
}: {
  row: SwitchNeighbor;
  localPort?: SwitchPort;
}) {
  return (
    <View style={styles.portCard}>
      <Text style={styles.portName}>{row.remote_name || 'Unknown device'}</Text>
      <Text style={styles.metaLine}>
        {[row.remote_ip, row.chassis_id].filter(Boolean).join(' · ') || '—'}
      </Text>
      <Text style={styles.metaLine}>
        Local{' '}
        {localPort?.port_name ||
          (row.port_id != null ? `port ${row.port_id}` : '—')}
        {row.source ? ` · via ${row.source}` : ''}
      </Text>
      <Text style={styles.metaLine}>
        Seen {formatRelativeAgo(row.last_seen)}
      </Text>
    </View>
  );
}

function PollCard({
  title,
  event,
  danger,
}: {
  title: string;
  event: {
    task?: string;
    action?: string;
    message?: string;
    poll_seconds?: string | number;
    created_at?: string;
  };
  danger?: boolean;
}) {
  return (
    <View style={[styles.portCard, danger && styles.pollDanger]}>
      <Text style={styles.miniLabel}>{title}</Text>
      <Text style={styles.portName}>
        {[event.task, event.action].filter(Boolean).join(' · ') || 'Poll'}
      </Text>
      <Text style={[styles.metaLine, danger && { color: colors.bad }]}>
        {event.message || '—'}
      </Text>
      <Text style={styles.metaLine}>
        {formatRelativeAgo(event.created_at)}
        {event.poll_seconds != null ? ` · ${event.poll_seconds}s` : ''}
        {event.created_at ? ` · ${event.created_at}` : ''}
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
  empty: { color: colors.muted, textAlign: 'center', paddingVertical: 24 },
  hero: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    marginBottom: 12,
  },
  heroTop: { marginBottom: 12 },
  heroLeft: { flex: 1 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  heroName: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
    flex: 1,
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
  gaugeRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    gap: 8,
    marginBottom: 14,
    paddingVertical: 4,
  },
  gauge: {
    flex: 1,
    alignItems: 'center',
  },
  gaugeCircleWrap: {
    width: GAUGE_SIZE,
    height: GAUGE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaugeValue: {
    position: 'absolute',
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  gaugeLabel: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 8,
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  stat: {
    width: '47%',
    flexGrow: 1,
    minWidth: 140,
  },
  statLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 2,
  },
  statValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  sysDescr: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  sysDescrText: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
  },
  mapCard: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    marginBottom: 12,
  },
  mapTitle: {
    color: colors.text,
    fontWeight: '800',
    marginBottom: 8,
  },
  portMap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    backgroundColor: '#2f3432',
    borderRadius: 10,
    padding: 10,
  },
  mapCell: { alignItems: 'center', width: 28 },
  sfpTag: {
    color: '#d7ddd9',
    fontSize: 8,
    fontWeight: '800',
    marginBottom: 2,
  },
  sfpTagSpacer: { height: 11 },
  mapPort: {
    width: 26,
    height: 26,
    borderRadius: 6,
    backgroundColor: '#c5ccc8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapPortUp: { backgroundColor: colors.good },
  mapPortDown: { backgroundColor: '#c5ccc8' },
  mapPortShut: { backgroundColor: '#1b1f1e' },
  mapPortAlert: {
    borderWidth: 2,
    borderColor: colors.bad,
  },
  mapPortText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '800',
  },
  mapPortTextOn: { color: colors.white },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 10,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendSwatch: {
    width: 12,
    height: 12,
    borderRadius: 3,
  },
  legendText: { color: colors.muted, fontSize: 11, fontWeight: '600' },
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
  tabOn: { borderBottomColor: colors.primary },
  tabText: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  tabTextOn: { color: colors.primary },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipOn: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  chipText: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  chipTextOn: { color: colors.primary },
  countLine: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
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
    gap: 8,
    marginBottom: 4,
  },
  portIndex: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  portName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
    flex: 1,
  },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  portAlias: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
  portAlert: {
    color: colors.bad,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
  },
  portGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  mini: {
    width: '47%',
    flexGrow: 1,
  },
  miniLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  miniValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 1,
  },
  metaLine: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 3,
    fontWeight: '600',
  },
  pollWrap: { gap: 0 },
  pollDanger: {
    backgroundColor: colors.badSoft,
    borderColor: '#f0c4c2',
  },
});
