import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  formatDayLabel,
  getACSOverview,
  getNetworkOverview,
  num,
  slotStatus,
  type AcsAttentionDevice,
  type AcsOverview,
  type NetworkOverview,
} from '../api/dashboard';
import { ApiError } from '../api/client';
import { formatInformAgo, type CpeListQuery } from '../api/cpes';
import { Icon, type IconName } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Card, Section, StackedBar } from '../components/ui';
import { type CpePreset } from '../data/mock';
import { useNav } from '../navigation/useNav';
import { useAppState } from '../state';
import { colors } from '../theme';

const ATTENTION_PREVIEW = 8;

export function DashboardScreen() {
  const [section, setSection] = useState<'acs' | 'olt'>('acs');
  const [overview, setOverview] = useState<AcsOverview | null>(null);
  const [network, setNetwork] = useState<NetworkOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [networkLoading, setNetworkLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [networkError, setNetworkError] = useState('');
  const navigation = useNav();
  const { openCpeFilters, setCpePreset, toast } = useAppState();

  const loadOverview = useCallback(async (silent = false) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError('');
    try {
      const data = await getACSOverview();
      setOverview(data);
      if (silent) {
        toast('Dashboard refreshed');
      }
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Could not load dashboard.';
      setError(message);
      if (silent) {
        toast(message);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [toast]);

  const loadNetwork = useCallback(async (silent = false) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setNetworkLoading(true);
    }
    setNetworkError('');
    try {
      const data = await getNetworkOverview();
      setNetwork(data);
      if (silent) {
        toast('OLT network refreshed');
      }
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Could not load OLT network.';
      setNetworkError(message);
      if (silent) {
        toast(message);
      }
    } finally {
      setNetworkLoading(false);
      setRefreshing(false);
    }
  }, [toast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (section === 'olt' && !network && !networkLoading && !networkError) {
      loadNetwork();
    }
  }, [section, network, networkLoading, networkError, loadNetwork]);

  function openCpes(
    target: CpePreset | Partial<CpeListQuery>,
    preset: CpePreset = 'all',
  ) {
    if (typeof target === 'string') {
      setCpePreset(target);
    } else {
      openCpeFilters(target, preset);
    }
    navigation.navigate('Cpes');
  }

  function refreshActive() {
    if (section === 'olt') {
      loadNetwork(true);
    } else {
      loadOverview(true);
    }
  }

  const busy = loading || networkLoading || refreshing;

  return (
    <Screen title="Dashboard" tab="Dashboard">
      <View style={styles.toolbar}>
        <View style={styles.segment}>
          <Seg
            label="ACS · customer routers"
            on={section === 'acs'}
            onPress={() => setSection('acs')}
          />
          <Seg
            label="OLT network"
            on={section === 'olt'}
            onPress={() => setSection('olt')}
          />
        </View>
        <Pressable
          onPress={refreshActive}
          disabled={busy}
          style={styles.refresh}>
          {refreshing ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Icon name="refresh" size={18} color={colors.primary} />
          )}
          <Text style={styles.refreshText}>Refresh</Text>
        </Pressable>
      </View>

      {section === 'acs' ? (
        loading && !overview ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.centerText}>Loading ACS overview…</Text>
          </View>
        ) : error && !overview ? (
          <View style={styles.center}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={() => loadOverview()} style={styles.retry}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : overview ? (
          <AcsPane
            data={overview}
            onOpen={openCpes}
            onOpenCpe={(serverId, deviceId) =>
              navigation.navigate('CpeDetail', { serverId, deviceId })
            }
            onDevices={() => navigation.navigate('ConnectedDevices')}
          />
        ) : null
      ) : networkLoading && !network ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.centerText}>Loading OLT network…</Text>
        </View>
      ) : networkError && !network ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{networkError}</Text>
          <Pressable onPress={() => loadNetwork()} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : network ? (
        <OltPane
          data={network}
          onOpen={id => navigation.navigate('OltDetail', { id })}
        />
      ) : null}
    </Screen>
  );
}

const FIRMWARE_PREVIEW = 5;

function AcsPane({
  data,
  onOpen,
  onOpenCpe,
  onDevices,
}: {
  data: AcsOverview;
  onOpen: (
    target: CpePreset | Partial<CpeListQuery>,
    preset?: CpePreset,
  ) => void;
  onOpenCpe: (serverId: string, deviceId: string) => void;
  onDevices: () => void;
}) {
  const [firmwareExpanded, setFirmwareExpanded] = useState(false);
  const kpi = data.kpi || {};
  const status = data.status || {};
  const rx = data.rx || {};
  const wan = data.wan || {};
  const cpu = data.cpu || {};
  const mem = data.mem || {};
  const temp = data.temp || {};
  const attention = data.attention || {};

  const total = num(kpi.total);
  const online = num(kpi.online ?? status.online);
  const offlineRecent = num(status.offline_recent);
  const offlineLong = num(status.offline_long ?? kpi.offline_day);
  const onlinePct = total ? Math.round((online / total) * 100) : 0;

  const models = (data.models || []).map(item => ({
    label: [item.manufacturer, item.product_class].filter(Boolean).join(' - ') || 'Unknown',
    manufacturer: item.manufacturer || '',
    productClass: item.product_class || '',
    value: num(item.n),
    online: num(item.online),
  }));
  const maxModel = Math.max(1, ...models.map(item => item.value));

  const franchisees = (data.franchisees || []).map(item => ({
    name: item.franchisee || '—',
    cpes: num(item.n),
    online: num(item.online),
    poorRx: num(item.poor_rx),
  }));

  const firmware = (data.firmware || []).map(item => ({
    model: [item.manufacturer, item.product_class].filter(Boolean).join(' · '),
    manufacturer: item.manufacturer || '',
    productClass: item.product_class || '',
    version: item.software_version || '—',
    count: num(item.n),
  }));

  const newDays = (data.new_days || []).map(item => ({
    day: formatDayLabel(item.day),
    value: num(item.n),
  }));
  const maxDay = Math.max(1, ...newDays.map(item => item.value));

  const poorFiber = attention.poor_rx || [];
  const busy = attention.busy || [];
  const wentOffline = attention.went_offline || [];

  return (
    <View>
      <Text style={styles.lead}>
        All customer routers (CPEs) on every ACS server
      </Text>
      {data.scope_error ? (
        <Text style={styles.warn}>{String(data.scope_error)}</Text>
      ) : null}

      <View style={styles.kpiGrid}>
        <Kpi
          icon="router"
          label="CPEs"
          value={total.toLocaleString()}
          hint={`${num(kpi.vendors)} vendors`}
          onPress={() => onOpen('all')}
        />
        <Kpi
          icon="check"
          label="Online"
          value={online.toLocaleString()}
          hint={`${onlinePct}% of all`}
          tone="good"
          onPress={() => onOpen('online')}
        />
        <Kpi
          icon="activity"
          label="Offline"
          value={offlineRecent.toLocaleString()}
          hint="no inform for 2 intervals"
          tone="warn"
          onPress={() => onOpen('recent')}
        />
        <Kpi
          icon="power"
          label="Offline over 24 h"
          value={offlineLong.toLocaleString()}
          hint="no inform for a day"
          tone="bad"
          onPress={() => onOpen('stale')}
        />
        <Kpi
          icon="chart"
          label="New this month"
          value={String(num(kpi.new_month))}
          hint={`${num(kpi.new_7d)} in the last 7 days`}
          onPress={() => onOpen({ added: '30d' })}
        />
        <Kpi
          icon="devices"
          label="Devices connected"
          value={num(kpi.clients).toLocaleString()}
          hint="on online routers"
          onPress={onDevices}
        />
      </View>

      <Card>
        <CardHead icon="router" title="Router status" tint={colors.primary} />
        <Text style={styles.muted}>Tap a segment to open the CPE list</Text>
        <View style={styles.gap} />
        <StackedBar
          parts={[
            {
              label: 'Online',
              value: online,
              color: colors.good,
              onPress: () => onOpen('online'),
            },
            {
              label: 'Offline < 24 h',
              value: offlineRecent,
              color: colors.warn,
              onPress: () => onOpen('recent'),
            },
            {
              label: 'Offline > 24 h',
              value: offlineLong,
              color: colors.bad,
              onPress: () => onOpen('stale'),
            },
          ]}
        />
      </Card>

      <Card>
        <CardHead icon="fiber" title="Fiber RX" tint={colors.good} />
        <Text style={styles.muted}>Tap a segment to open matching CPEs</Text>
        <View style={styles.gap} />
        <StackedBar
          parts={[
            {
              label: 'Good',
              value: num(rx.good),
              color: colors.good,
              onPress: () => onOpen({ rx: 'good' }),
            },
            {
              label: 'Weak',
              value: num(rx.weak),
              color: colors.warn,
              onPress: () => onOpen({ rx: 'weak' }, 'weak'),
            },
            {
              label: 'Poor / out of range',
              value: num(rx.poor),
              color: colors.bad,
              onPress: () => onOpen({ rx: 'poor' }, 'weak'),
            },
            {
              label: 'No reading',
              value: num(rx.none),
              color: '#9aa59f',
              onPress: () => onOpen({ rx: 'none' }),
            },
          ]}
        />
      </Card>

      <Card>
        <CardHead icon="wifi" title="Internet (WAN)" tint={colors.info} />
        <Text style={styles.muted}>Tap a segment to open matching CPEs</Text>
        <View style={styles.gap} />
        <StackedBar
          parts={[
            {
              label: 'Up',
              value: num(wan.up),
              color: colors.good,
              onPress: () => onOpen({ wan: 'up' }),
            },
            {
              label: 'Down',
              value: num(wan.down),
              color: colors.bad,
              onPress: () => onOpen({ wan: 'down' }, 'wan'),
            },
            {
              label: 'Unknown',
              value: num(wan.unknown),
              color: '#9aa59f',
              onPress: () => onOpen({ wan: 'unknown' }),
            },
          ]}
        />
      </Card>

      <Card>
        <CardHead icon="cpu" title="CPU" tint={colors.primary} />
        <Text style={styles.muted}>Tap a segment to open matching CPEs</Text>
        <View style={styles.gap} />
        <StackedBar
          parts={[
            {
              label: 'Under 50%',
              value: num(cpu.low),
              color: colors.good,
              onPress: () => onOpen({ cpu: 'low' }),
            },
            {
              label: '50–80%',
              value: num(cpu.mid),
              color: colors.warn,
              onPress: () => onOpen({ cpu: 'mid' }),
            },
            {
              label: '80% and more',
              value: num(cpu.high),
              color: colors.bad,
              onPress: () => onOpen({ cpu: 'high' }, 'hot'),
            },
            {
              label: 'Not reported',
              value: num(cpu.none),
              color: '#9aa59f',
              onPress: () => onOpen({ cpu: 'none' }),
            },
          ]}
        />
      </Card>

      <Card>
        <CardHead icon="memory" title="Memory" tint={colors.warn} />
        <Text style={styles.muted}>Tap a segment to open matching CPEs</Text>
        <View style={styles.gap} />
        <StackedBar
          parts={[
            {
              label: 'Under 50%',
              value: num(mem.low),
              color: colors.good,
              onPress: () => onOpen({ mem: 'low' }),
            },
            {
              label: '50–80%',
              value: num(mem.mid),
              color: colors.warn,
              onPress: () => onOpen({ mem: 'mid' }),
            },
            {
              label: '80% and more',
              value: num(mem.high),
              color: colors.bad,
              onPress: () => onOpen({ mem: 'high' }, 'hot'),
            },
            {
              label: 'Not reported',
              value: num(mem.none),
              color: '#9aa59f',
              onPress: () => onOpen({ mem: 'none' }),
            },
          ]}
        />
      </Card>

      <Card>
        <CardHead icon="temp" title="Optical temperature" tint={colors.bad} />
        <Text style={styles.muted}>Tap a segment to open matching CPEs</Text>
        <View style={styles.gap} />
        <StackedBar
          parts={[
            {
              label: 'Under 50 °C',
              value: num(temp.low),
              color: colors.good,
              onPress: () => onOpen({ temp: 'low' }),
            },
            {
              label: '50–65 °C',
              value: num(temp.mid),
              color: colors.warn,
              onPress: () => onOpen({ temp: 'mid' }),
            },
            {
              label: '65 °C and more',
              value: num(temp.high),
              color: colors.bad,
              onPress: () => onOpen({ temp: 'high' }),
            },
            {
              label: 'Not reported',
              value: num(temp.none),
              color: '#9aa59f',
              onPress: () => onOpen({ temp: 'none' }),
            },
          ]}
        />
      </Card>

      <Card>
        <CardHead
          icon="onu"
          title="Models"
          tint={colors.primary}
          count={models.length}
        />
        <View style={styles.tableHead}>
          <Text style={[styles.th, styles.colIndex]}>#</Text>
          <Text style={[styles.th, styles.colModelGrow]}>MODEL</Text>
          <Text style={[styles.th, styles.colCpes]}>CPES</Text>
        </View>
        <Text style={styles.muted}>Tap a model to open matching CPEs</Text>
        {models.map((item, index) => (
          <Pressable
            key={item.label}
            onPress={() =>
              onOpen({
                manufacturer: item.manufacturer || undefined,
                product_class: item.productClass || undefined,
              })
            }>
            <View style={styles.barRow}>
              <Text style={[styles.td, styles.colIndex]}>{index + 1}</Text>
              <Text
                style={[styles.barLabel, styles.colModelGrow]}
                numberOfLines={2}>
                {item.label}
              </Text>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    { width: `${(item.value / maxModel) * 100}%` },
                  ]}
                />
              </View>
              <Text style={[styles.barValue, styles.colCpes]}>{item.value}</Text>
            </View>
          </Pressable>
        ))}
      </Card>

      <Card>
        <CardHead
          icon="users"
          title="Franchisees"
          tint={colors.info}
          count={franchisees.length}
        />
        <Text style={styles.muted}>Tap a franchisee to open matching CPEs</Text>
        <View style={styles.tableHead}>
          <Text style={[styles.th, styles.colIndex]}>#</Text>
          <Text style={[styles.th, styles.colName]}>NAME</Text>
          <Text style={[styles.th, styles.colNum]}>CPES</Text>
          <Text style={[styles.th, styles.colNum]}>ONLINE</Text>
          <Text style={[styles.th, styles.colNum]}>POOR RX</Text>
        </View>
        {franchisees.map((row, index) => (
          <Pressable
            key={row.name}
            onPress={() =>
              onOpen({
                franchisee: row.name === '—' ? undefined : row.name,
              })
            }>
            <View style={styles.tableRow}>
              <Text style={[styles.td, styles.colIndex]}>{index + 1}</Text>
              <Text style={[styles.td, styles.colName]} numberOfLines={1}>
                {row.name}
              </Text>
              <Text style={[styles.td, styles.colNum]}>{row.cpes}</Text>
              <Text style={[styles.td, styles.colNum]}>{row.online}</Text>
              <Text style={[styles.td, styles.colNum, styles.poor]}>
                {row.poorRx}
              </Text>
            </View>
          </Pressable>
        ))}
      </Card>

      <Card>
        <CardHead
          icon="firmware"
          title="Firmware in use"
          tint={colors.primary}
          count={firmware.length}
        />
        <Text style={styles.muted}>Tap a row to open matching CPEs</Text>
        <View style={styles.tableHead}>
          <Text style={[styles.th, styles.colIndex]}>#</Text>
          <Text style={[styles.th, styles.colModel]}>MODEL</Text>
          <Text style={[styles.th, styles.colFirmware]}>FIRMWARE</Text>
          <Text style={[styles.th, styles.colCpes]}>CPES</Text>
        </View>
        {(firmwareExpanded
          ? firmware
          : firmware.slice(0, FIRMWARE_PREVIEW)
        ).map((row, index) => (
          <Pressable
            key={`${row.model}-${row.version}`}
            onPress={() =>
              onOpen({
                manufacturer: row.manufacturer || undefined,
                product_class: row.productClass || undefined,
                software_version:
                  row.version === '—' ? undefined : row.version,
              })
            }>
            <View style={styles.fwRow}>
              <Text style={[styles.td, styles.colIndex]}>{index + 1}</Text>
              <Text style={[styles.td, styles.colModel]} numberOfLines={1}>
                {row.model}
              </Text>
              <Text style={[styles.td, styles.colFirmware]} numberOfLines={1}>
                {row.version}
              </Text>
              <Text style={[styles.td, styles.colCpes, styles.fwCount]}>
                {row.count}
              </Text>
            </View>
          </Pressable>
        ))}
        {firmware.length > FIRMWARE_PREVIEW ? (
          <Pressable
            onPress={() => setFirmwareExpanded(value => !value)}
            style={styles.moreLink}>
            <Text style={styles.moreText}>
              {firmwareExpanded
                ? 'Show less'
                : `More (${firmware.length - FIRMWARE_PREVIEW})`}
            </Text>
          </Pressable>
        ) : null}
      </Card>

      <Card>
        <CardHead icon="chart" title="New CPEs, last 7 days" tint={colors.good} />
        <View style={styles.dayChart}>
          {newDays.map(day => (
            <View key={day.day} style={styles.dayCol}>
              <View style={styles.dayTrack}>
                <View
                  style={[
                    styles.dayFill,
                    { height: `${(day.value / maxDay) * 100}%` },
                  ]}
                />
              </View>
              <Text style={styles.dayValue}>{day.value}</Text>
              <Text style={styles.dayLabel}>{day.day}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Section title="Needs attention" />
      <AttentionCard
        icon="fiber"
        title="Poor fiber signal"
        tint={colors.bad}
        count={num(kpi.poor_rx) || poorFiber.length}
        rows={poorFiber}
        valueFor={item =>
          item.rx_power != null && item.rx_power !== ''
            ? `${item.rx_power} dBm`
            : '—'
        }
        valueTone="poor"
        onSeeAll={() => onOpen({ state: 'online', rx: 'poor' }, 'weak')}
        onOpenCpe={onOpenCpe}
      />
      <AttentionCard
        icon="cpu"
        title="CPU or memory 80%+"
        tint={colors.warn}
        count={num(kpi.busy) || busy.length}
        rows={busy}
        valueFor={item =>
          `CPU ${item.cpu_pct ?? '–'}% · mem ${item.mem_pct ?? '–'}%`
        }
        valueTone="hot"
        onSeeAll={() => onOpen({ state: 'online', cpu: 'high' }, 'hot')}
        onOpenCpe={onOpenCpe}
      />
      <AttentionCard
        icon="power"
        title="Went offline in the last 24 h"
        tint={colors.warn}
        count={offlineRecent || wentOffline.length}
        rows={wentOffline}
        valueFor={item => formatInformAgo(item.last_inform)}
        valueTone="when"
        onSeeAll={() => onOpen({ state: 'offline_recent' }, 'recent')}
        onOpenCpe={onOpenCpe}
      />
    </View>
  );
}

function OltPane({
  data,
  onOpen,
}: {
  data: NetworkOverview;
  onOpen: (id: string) => void;
}) {
  const [attentionExpanded, setAttentionExpanded] = useState(false);
  const olts = data.olts || [];
  const ports = data.ports || [];
  const ponPorts = ports.filter(port => port.port_type === 'pon');
  const slots = ponPorts.flatMap(port => port.slots || []);
  const onusTotal = slots.length;
  const onusOnline = slots.filter(slot => slotStatus(slot) !== 0).length;
  const rxIssues = slots.filter(slot => slotStatus(slot) === 2).length;
  const onusOffline = onusTotal - onusOnline;
  const onlinePct = onusTotal ? Math.round((onusOnline / onusTotal) * 100) : 0;
  const ponsUp = ponPorts.filter(port => port.port_status === 'up').length;
  const oltsUp = olts.filter(olt => olt.device_status === 'online').length;
  const unreachable = olts.length - oltsUp;
  const attention = data.attention || [];
  const critical = attention.filter(item => item.severity === 'critical').length;

  const cards = olts.map(olt => {
    const oltId = Number(olt.id);
    const oltPons = ponPorts.filter(port => Number(port.olt_id) === oltId);
    const oltSlots = oltPons.flatMap(port => port.slots || []);
    const online = oltSlots.filter(slot => slotStatus(slot) !== 0).length;
    const weak = oltSlots.filter(slot => slotStatus(slot) === 2).length;
    const brandModel = [olt.olt_brand, olt.device_model].filter(Boolean).join(' ');
    return {
      id: String(olt.id ?? ''),
      name: olt.olt_name || 'OLT',
      ip: olt.olt_ip_address || '—',
      brandModel: brandModel || olt.olt_type || '—',
      up: olt.device_status === 'online',
      pons: oltPons.length,
      ponsUp: oltPons.filter(port => port.port_status === 'up').length,
      onus: oltSlots.length,
      online,
      weak,
      cpu: olt.cpu_usage != null && olt.cpu_usage !== '' ? num(olt.cpu_usage) : null,
      temp:
        olt.temperature != null && olt.temperature !== ''
          ? num(olt.temperature)
          : null,
    };
  });

  const shownAttention = attentionExpanded
    ? attention
    : attention.slice(0, ATTENTION_PREVIEW);

  return (
    <View>
      <Text style={styles.lead}>All OLTs, PON ports and ONUs</Text>
      <View style={styles.kpiGrid}>
        <Kpi
          icon="onu"
          label="ONUs"
          value={onusTotal.toLocaleString()}
          hint={`on ${ponPorts.length.toLocaleString()} PON ports`}
        />
        <Kpi
          icon="check"
          label="Online"
          value={onusOnline.toLocaleString()}
          hint={`${onlinePct}% of all`}
          tone="good"
        />
        <Kpi
          icon="power"
          label="Offline"
          value={onusOffline.toLocaleString()}
          hint="not on the PON now"
          tone={onusOffline ? 'bad' : 'good'}
        />
        <Kpi
          icon="fiber"
          label="RX out of range"
          value={rxIssues.toLocaleString()}
          hint="online, weak fiber"
          tone={rxIssues ? 'warn' : 'good'}
        />
        <Kpi
          icon="olt"
          label="OLTs reachable"
          value={`${oltsUp} / ${olts.length}`}
          hint={unreachable ? `${unreachable} unreachable` : 'all answering'}
          tone={unreachable ? 'bad' : 'good'}
        />
        <Kpi
          icon="olt"
          label="PON ports up"
          value={`${ponsUp} / ${ponPorts.length}`}
          hint={
            ponPorts.length > ponsUp
              ? `${ponPorts.length - ponsUp} down or unknown`
              : 'all up'
          }
          tone={ponPorts.length > ponsUp ? 'warn' : undefined}
        />
        <Kpi
          icon="activity"
          label="Open alerts"
          value={String(attention.length)}
          hint={`${critical} critical`}
          tone={critical ? 'bad' : attention.length ? 'warn' : 'good'}
        />
      </View>

      <Card>
        <CardHead icon="onu" title="ONU status" tint={colors.primary} />
        <Text style={styles.muted}>
          RX out of range = online, but outside {data.rx_limit ?? '–'} to{' '}
          {data.rx_high ?? '–'} dBm
        </Text>
        <View style={styles.gap} />
        <StackedBar
          parts={[
            {
              label: 'Online, RX good',
              value: slots.filter(slot => slotStatus(slot) === 1).length,
              color: colors.good,
            },
            {
              label: 'Online, RX out of range',
              value: rxIssues,
              color: colors.warn,
            },
            {
              label: 'Offline',
              value: onusOffline,
              color: colors.bad,
            },
          ]}
        />
      </Card>

      <View style={styles.oltSectionHead}>
        <Text style={styles.oltSectionTitle}>OLTs</Text>
        <Text style={styles.oltSectionCount}>{cards.length}</Text>
      </View>
      {cards.length === 0 ? (
        <Text style={styles.muted}>No OLTs in this network overview.</Text>
      ) : (
        cards.map(olt => {
          const onuPct = olt.onus ? (olt.online / olt.onus) * 100 : 0;
          const cpuTemp = [
            olt.cpu != null ? `${olt.cpu.toFixed(2)}%` : null,
            olt.temp != null ? `${olt.temp.toFixed(2)}°` : null,
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <Pressable key={olt.id} onPress={() => onOpen(olt.id)}>
              <View
                style={[
                  styles.oltCard,
                  { borderTopColor: olt.up ? colors.good : colors.bad },
                ]}>
                <View style={styles.oltCardTop}>
                  <View style={styles.oltStatus}>
                    <View
                      style={[
                        styles.oltDot,
                        {
                          backgroundColor: olt.up ? colors.good : colors.bad,
                        },
                      ]}
                    />
                    <Text
                      style={[
                        styles.oltStatusText,
                        { color: olt.up ? colors.good : colors.bad },
                      ]}>
                      {olt.up ? 'Online' : 'Unreachable'}
                    </Text>
                  </View>
                  <Text style={styles.oltName} numberOfLines={1}>
                    {olt.name}
                  </Text>
                  <Text style={styles.oltIp} numberOfLines={1}>
                    {olt.ip}
                  </Text>
                </View>
                <View style={styles.oltMetrics}>
                  <View style={styles.oltMetricWide}>
                    <Text style={styles.oltMetricLabel}>ONUs online</Text>
                    <Text style={styles.oltMetricValue}>
                      {olt.online} / {olt.onus}
                    </Text>
                    <View style={styles.oltOnuTrack}>
                      <View
                        style={[
                          styles.oltOnuFill,
                          {
                            width: `${Math.min(100, Math.max(0, onuPct))}%`,
                            backgroundColor: olt.up ? colors.good : colors.bad,
                          },
                        ]}
                      />
                    </View>
                  </View>
                  <View style={styles.oltMetric}>
                    <Text style={styles.oltMetricLabel}>PON up</Text>
                    <Text style={styles.oltMetricValue}>
                      {olt.ponsUp} / {olt.pons}
                    </Text>
                  </View>
                  <View style={styles.oltMetric}>
                    <Text style={styles.oltMetricLabel}>RX issues</Text>
                    <Text
                      style={[
                        styles.oltMetricValue,
                        olt.weak > 0 && styles.oltRxWarn,
                      ]}>
                      {olt.weak}
                    </Text>
                  </View>
                  <View style={styles.oltMetric}>
                    <Text style={styles.oltMetricLabel}>CPU · temp</Text>
                    <Text style={styles.oltMetricValue} numberOfLines={1}>
                      {cpuTemp || '—'}
                    </Text>
                  </View>
                </View>
              </View>
            </Pressable>
          );
        })
      )}

      <Section title="Needs attention" />
      <Card>
        <CardHead
          icon="activity"
          title="Open alerts"
          tint={attention.length ? colors.warn : colors.good}
          count={attention.length}
        />
        {attention.length === 0 ? (
          <Text style={styles.muted}>Nothing needs attention right now.</Text>
        ) : (
          <>
            {shownAttention.map((item, index) => (
              <Pressable
                key={`${item.event_key}-${item.olt_id}-${item.port_id}-${item.onu_id}-${index}`}
                onPress={() => {
                  if (item.olt_id != null) {
                    onOpen(String(item.olt_id));
                  }
                }}>
                <View style={styles.attnRow}>
                  <Text style={[styles.td, styles.colIndex]}>{index + 1}</Text>
                  <View style={styles.fwBody}>
                    <Text style={styles.fwModel} numberOfLines={1}>
                      {item.device_name || item.event_key || 'Alert'}
                    </Text>
                    <Text style={styles.fwVersion} numberOfLines={2}>
                      {[item.reason, item.triggered_on].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                  <Text
                    style={
                      item.severity === 'critical' ? styles.poor : styles.hot
                    }>
                    {(item.metric_current || item.severity || '—').replace(
                      ' dBm',
                      '',
                    )}
                  </Text>
                </View>
              </Pressable>
            ))}
            {attention.length > ATTENTION_PREVIEW ? (
              <Pressable
                onPress={() => setAttentionExpanded(value => !value)}
                style={styles.moreLink}>
                <Text style={styles.moreText}>
                  {attentionExpanded
                    ? 'Show less'
                    : `More (${attention.length - ATTENTION_PREVIEW})`}
                </Text>
              </Pressable>
            ) : null}
          </>
        )}
      </Card>
    </View>
  );
}

function AttentionCard({
  icon,
  title,
  tint,
  count,
  rows,
  valueFor,
  valueTone,
  onSeeAll,
  onOpenCpe,
}: {
  icon: IconName;
  title: string;
  tint: string;
  count: number;
  rows: AcsAttentionDevice[];
  valueFor: (item: AcsAttentionDevice) => string;
  valueTone: 'poor' | 'hot' | 'when';
  onSeeAll: () => void;
  onOpenCpe: (serverId: string, deviceId: string) => void;
}) {
  const shown = rows.slice(0, ATTENTION_PREVIEW);
  return (
    <Card>
      <View style={styles.attnHead}>
        <View style={[styles.cardIcon, { backgroundColor: `${tint}22` }]}>
          <Icon name={icon} size={18} color={tint} />
        </View>
        <Text style={[styles.attnTitle, { color: colors.primary }]}>{title}</Text>
        <Text style={[styles.attnCount, count > 0 && styles.attnCountHot]}>
          {count}
        </Text>
        <Pressable onPress={onSeeAll} hitSlop={8}>
          <Text style={styles.seeAll}>See all</Text>
        </Pressable>
      </View>

      {shown.length === 0 ? (
        <Text style={styles.attnEmpty}>None. Good.</Text>
      ) : (
        shown.map((item, index) => {
          const serverId =
            item.server_id != null ? String(item.server_id) : '';
          const deviceId = item.device_id || '';
          const subtitle = [item.franchisee, item.product_class]
            .filter(Boolean)
            .join(' ');
          return (
            <Pressable
              key={`${serverId}-${deviceId}-${index}`}
              onPress={() => {
                if (!serverId || !deviceId) {
                  return;
                }
                onOpenCpe(serverId, deviceId);
              }}
              disabled={!serverId || !deviceId}>
              <View style={styles.attnRow}>
                <Text style={[styles.td, styles.colIndex]}>{index + 1}</Text>
                <View style={styles.fwBody}>
                  <Text style={styles.fwModel} numberOfLines={1}>
                    {item.customer_name || item.pppoe_username || '—'}
                  </Text>
                  {subtitle ? (
                    <Text style={styles.fwVersion} numberOfLines={1}>
                      {subtitle}
                    </Text>
                  ) : null}
                </View>
                <Text
                  style={[
                    styles.attnValue,
                    valueTone === 'poor'
                      ? styles.poor
                      : valueTone === 'hot'
                        ? styles.hot
                        : styles.when,
                  ]}
                  numberOfLines={2}>
                  {valueFor(item)}
                </Text>
              </View>
            </Pressable>
          );
        })
      )}
    </Card>
  );
}

function CardHead({
  icon,
  title,
  tint,
  count,
}: {
  icon: IconName;
  title: string;
  tint: string;
  count?: number;
}) {
  return (
    <View style={styles.cardHead}>
      <View style={[styles.cardIcon, { backgroundColor: `${tint}22` }]}>
        <Icon name={icon} size={18} color={tint} />
      </View>
      <Text style={styles.cardTitle}>{title}</Text>
      {count != null ? <Text style={styles.cardCount}>{count}</Text> : null}
    </View>
  );
}

function Kpi({
  icon,
  label,
  value,
  hint,
  tone,
  onPress,
}: {
  icon: IconName;
  label: string;
  value: string;
  hint?: string;
  tone?: 'good' | 'warn' | 'bad';
  onPress?: () => void;
}) {
  const border =
    tone === 'good'
      ? colors.good
      : tone === 'warn'
        ? colors.warn
        : tone === 'bad'
          ? colors.bad
          : colors.line;
  const tint =
    tone === 'good'
      ? colors.good
      : tone === 'warn'
        ? colors.warn
        : tone === 'bad'
          ? colors.bad
          : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      style={[styles.kpi, { borderLeftColor: border }]}>
      <View style={styles.kpiTop}>
        <View style={[styles.cardIcon, { backgroundColor: `${tint}22` }]}>
          <Icon name={icon} size={16} color={tint} />
        </View>
        <Text style={styles.kpiLabel}>{label}</Text>
      </View>
      <Text style={styles.kpiValue}>{value}</Text>
      {hint ? <Text style={styles.kpiHint}>{hint}</Text> : null}
    </Pressable>
  );
}

function Seg({
  label,
  on,
  onPress,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.seg, on && styles.segOn]}>
      <Text style={[styles.segText, on && styles.segTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  toolbar: { marginBottom: 10 },
  segment: {
    flexDirection: 'row',
    backgroundColor: '#e3e8e6',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  seg: { flex: 1, borderRadius: 9, paddingVertical: 8, paddingHorizontal: 6 },
  segOn: { backgroundColor: colors.white },
  segText: {
    textAlign: 'center',
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  segTextOn: { color: colors.primary },
  refresh: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    paddingVertical: 4,
  },
  refreshText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  lead: { color: colors.muted, fontSize: 13, marginBottom: 12 },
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
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  kpi: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    borderLeftWidth: 4,
    padding: 12,
  },
  kpiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  kpiLabel: { color: colors.muted, fontSize: 12, fontWeight: '700', flex: 1 },
  kpiValue: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '700',
    marginTop: 8,
  },
  kpiHint: { color: colors.muted, fontSize: 12, marginTop: 2 },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 2,
  },
  cardIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  attnHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  attnTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
  },
  attnCount: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: '800',
  },
  attnCountHot: {
    color: colors.bad,
  },
  seeAll: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  attnEmpty: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
    paddingVertical: 8,
  },
  attnValue: {
    maxWidth: '36%',
    textAlign: 'right',
    fontSize: 12,
    fontWeight: '700',
  },
  cardCount: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 6,
  },
  muted: { color: colors.muted, fontSize: 13, marginTop: 4 },
  gap: { height: 10 },
  barRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginBottom: 8,
  },
  barLabel: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 14,
  },
  colModelGrow: { flex: 1.2, paddingHorizontal: 4 },
  barTrack: {
    flex: 1,
    height: 10,
    borderRadius: 99,
    backgroundColor: '#e6ece9',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 99,
  },
  barValue: { width: 36, textAlign: 'right', color: colors.primary, fontWeight: '700' },
  tableHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 10,
    marginBottom: 4,
    paddingBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
    gap: 6,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
    gap: 6,
  },
  th: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  td: { color: colors.text, fontSize: 12, fontWeight: '600' },
  colName: { flex: 1.3 },
  colNum: { flex: 0.8, textAlign: 'right' },
  colIndex: {
    width: 28,
    marginRight: 10,
    textAlign: 'right',
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 16,
  },
  colModel: { flex: 1.2, paddingHorizontal: 4 },
  colFirmware: { flex: 1.15, paddingHorizontal: 4 },
  colCpes: { width: 44, textAlign: 'right' },
  poor: { color: colors.bad, fontWeight: '700', fontSize: 12 },
  hot: { color: colors.warn, fontWeight: '700', fontSize: 11, maxWidth: 120, textAlign: 'right' },
  fwRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
    gap: 6,
  },
  fwBody: { flex: 1.3, paddingRight: 12 },
  fwModel: { color: colors.text, fontWeight: '700', fontSize: 13 },
  fwVersion: { color: colors.muted, fontSize: 12, marginTop: 2 },
  fwCount: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  moreLink: {
    alignSelf: 'flex-start',
    paddingTop: 10,
    paddingBottom: 2,
  },
  moreText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  dayChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
    marginTop: 12,
    height: 140,
  },
  dayCol: { flex: 1, alignItems: 'center' },
  dayTrack: {
    width: '100%',
    height: 90,
    justifyContent: 'flex-end',
    backgroundColor: '#eef2f0',
    borderRadius: 8,
    overflow: 'hidden',
  },
  dayFill: { width: '100%', backgroundColor: colors.primary, borderRadius: 8 },
  dayValue: { marginTop: 4, color: colors.text, fontSize: 11, fontWeight: '700' },
  dayLabel: { color: colors.muted, fontSize: 9, marginTop: 2 },
  attnRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  when: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  oltSectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 4,
    marginBottom: 10,
  },
  oltSectionTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  oltSectionCount: {
    color: colors.muted,
    fontSize: 16,
    fontWeight: '700',
  },
  oltCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    borderTopWidth: 4,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 14,
    marginBottom: 10,
  },
  oltCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  oltStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  oltDot: {
    width: 8,
    height: 8,
    borderRadius: 99,
  },
  oltStatusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  oltName: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  oltIp: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
    maxWidth: '28%',
  },
  oltMetrics: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  oltMetricWide: {
    flex: 1.35,
    minWidth: 0,
  },
  oltMetric: {
    flex: 1,
    minWidth: 0,
  },
  oltMetricLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.2,
    marginBottom: 4,
  },
  oltMetricValue: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  oltRxWarn: {
    color: colors.warn,
  },
  oltOnuTrack: {
    marginTop: 6,
    height: 5,
    borderRadius: 99,
    backgroundColor: '#e6ece9',
    overflow: 'hidden',
  },
  oltOnuFill: {
    height: '100%',
    borderRadius: 99,
  },
  meta: { color: colors.text, marginTop: 8, fontSize: 13, fontWeight: '600' },
  warn: { color: colors.warn, marginTop: 6, fontSize: 13, fontWeight: '600' },
});
