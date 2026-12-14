import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { ApiError } from '../api/client';
import {
  formatInformAgo,
  formatRx,
  formatUptime,
  getCPEDetail,
  paramValue,
  type CpeDetail,
} from '../api/cpes';
import { num } from '../api/dashboard';
import { Icon, type IconName } from '../components/Icon';
import { Screen } from '../components/Screen';
import { WanEditModal } from '../components/WanEditModal';
import { Card, Chips, Kv, Pill } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useAppState } from '../state';
import { colors } from '../theme';

const tabs = [
  { id: 'overview', label: 'Overview' },
  { id: 'internet', label: 'Internet' },
  { id: 'wifi', label: 'Wi-Fi' },
  { id: 'lan', label: 'LAN' },
  { id: 'customer', label: 'Customer' },
];

const OPTICAL_ROWS: [string, string, string][] = [
  ['optical.rx_power', 'RX power', 'dBm'],
  ['optical.tx_power', 'TX power', 'dBm'],
  ['optical.temperature', 'Temperature', '°C'],
  ['optical.voltage', 'Supply voltage', ''],
  ['optical.bias', 'Bias current', ''],
];

const WAN_ROWS: [string, string, string][] = [
  ['wan.username', 'PPPoE username', ''],
  ['wan.service_name', 'PPPoE service', ''],
  ['wan.auth', 'Auth', ''],
  ['wan.ip', 'IPv4 address', ''],
  ['wan.gateway', 'Gateway', ''],
  ['wan.dns', 'DNS', ''],
  ['wan.ipv6_ip', 'IPv6 address', ''],
  ['wan.ipv6_prefix', 'IPv6 prefix', ''],
  ['wan.ip_mode', 'IP mode', ''],
  ['wan.vlan_id', 'VLAN', ''],
  ['wan.conn_type', 'Mode', ''],
  ['wan.service_list', 'Services', ''],
  ['wan.trigger', 'Trigger', ''],
  ['wan.mtu', 'MTU', ''],
  ['wan.mac', 'MAC', ''],
  ['wan.last_error', 'Last error', ''],
];

const IP_MODE_LABELS: Record<string, string> = {
  IP_Routed: 'Route',
  IP_Bridged: 'Bridge',
  IPv4: 'IPv4 only',
  IPv6: 'IPv6 only',
  IPv4_IPv6: 'IPv4 + IPv6',
};

function formatOpticalParam(
  param?: { value?: string | number | boolean | null } | null,
  unit = '',
): string {
  if (!param) {
    return 'not supported';
  }
  if (param.value == null || param.value === '') {
    return '—';
  }
  const text = String(param.value);
  return unit ? `${text} ${unit}` : text;
}

function formatYesNo(value?: string | number | boolean | null): string {
  if (value == null || value === '') {
    return '—';
  }
  if (value === true || value === 'true' || value === '1' || value === 1) {
    return 'Yes';
  }
  if (value === false || value === 'false' || value === '0' || value === 0) {
    return 'No';
  }
  return String(value);
}

function formatBytes(value?: string | number | boolean | null): string {
  if (value == null || value === '') {
    return '—';
  }
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return '—';
  }
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let amount = n;
  let idx = 0;
  while (amount >= 1024 && idx < units.length - 1) {
    amount /= 1024;
    idx += 1;
  }
  return `${amount.toFixed(idx ? 1 : 0)} ${units[idx]}`;
}

function formatIpMode(
  param?: { value?: string | number | boolean | null } | null,
): string {
  if (!param) {
    return 'not supported';
  }
  if (param.value == null || param.value === '') {
    return '—';
  }
  const raw = String(param.value);
  return IP_MODE_LABELS[raw] || raw;
}

function rxTone(value?: string | number | null): 'good' | 'warn' | 'bad' | 'muted' {
  if (value == null || value === '') {
    return 'muted';
  }
  const n = num(value);
  if (n >= -24) {
    return 'good';
  }
  if (n >= -27) {
    return 'warn';
  }
  return 'bad';
}

function rxLabel(value?: string | number | null): string {
  if (value == null || value === '') {
    return 'No RX';
  }
  const n = num(value);
  if (n >= -24) {
    return 'good signal';
  }
  if (n >= -27) {
    return 'weak signal';
  }
  return 'poor signal';
}

export function CpeDetailScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'CpeDetail'>>();
  const { serverId, deviceId } = route.params;
  const { toast } = useAppState();
  const [tab, setTab] = useState('overview');
  const [detail, setDetail] = useState<CpeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [showOfflineDevices, setShowOfflineDevices] = useState(false);
  const [showOffSsids, setShowOffSsids] = useState(false);
  const [wanPick, setWanPick] = useState(0);
  const [wanEditOpen, setWanEditOpen] = useState(false);

  const load = useCallback(
    async (silent = false) => {
      if (!serverId || !deviceId) {
        setError('Missing CPE server or device id.');
        setLoading(false);
        return;
      }
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');
      try {
        const data = await getCPEDetail(serverId, deviceId);
        setDetail(data);
        if (silent) {
          toast('CPE detail refreshed');
        }
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not load CPE detail.';
        setError(message);
        if (silent) {
          toast(message);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [serverId, deviceId, toast],
  );

  useEffect(() => {
    load();
  }, [load]);

  const summary = detail?.summary || {};
  const customer = detail?.customer || {};
  const wlans = detail?.wlans || [];
  const wans = detail?.wans || [];
  const lanPorts = detail?.lan_ports || [];
  const hosts = detail?.hosts || [];
  const optical = detail?.optical || {};
  const deviceParams = detail?.device || {};
  const selectedWan =
    wans[Math.min(wanPick, Math.max(0, wans.length - 1))] || null;
  const enabledWifi = wlans.filter(item => item.enable);

  useEffect(() => {
    if (wanPick >= wans.length) {
      setWanPick(0);
    }
  }, [wans.length, wanPick]);
  const wifiOnCount = enabledWifi.length;
  const wifiClients = enabledWifi.reduce(
    (sum, item) => sum + num(item.clients),
    0,
  );
  const online =
    !!summary.last_inform &&
    Date.now() - Date.parse(String(summary.last_inform).replace(' ', 'T')) <
      (detail?.inform_interval || 300) * 2000;

  const problem = useMemo(() => {
    const wanDown = summary.wan_state === 'down';
    const rxBad = rxTone(summary.rx_power) === 'bad';
    if (!online) {
      return {
        ok: false,
        title: 'Router looks offline',
        detail: 'No recent inform from this CPE.',
      };
    }
    if (wanDown && rxBad) {
      return {
        ok: false,
        title: 'Internet and fiber need attention',
        detail: 'WAN is down and RX is poor.',
      };
    }
    if (wanDown) {
      return {
        ok: false,
        title: 'Internet is down',
        detail: 'Router is online but WAN is not up.',
      };
    }
    if (rxBad) {
      return {
        ok: false,
        title: 'Fiber signal is poor',
        detail: `RX ${formatRx(summary.rx_power)} dBm.`,
      };
    }
    return {
      ok: true,
      title: 'Everything looks fine',
      detail: 'Router online, fiber good, internet up.',
    };
  }, [online, summary.wan_state, summary.rx_power]);

  const title =
    customer.name?.trim() ||
    summary.pppoe_username ||
    summary.serial_number ||
    'CPE';
  const subtitle = [
    [summary.manufacturer, summary.product_class].filter(Boolean).join(' '),
    summary.serial_number,
    summary.pppoe_username,
    summary.wan_ip,
    customer.mobile,
  ]
    .filter(Boolean)
    .join(' · ');

  if (loading && !detail) {
    return (
      <Screen title="CPE">
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.centerText}>Loading CPE detail…</Text>
        </View>
      </Screen>
    );
  }

  if (error && !detail) {
    return (
      <Screen title="CPE">
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => load()} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  return (
    <Screen title={title} subtitle={subtitle}>
      <View style={styles.top}>
        <Pill
          label={online ? 'Online' : 'Offline'}
          tone={online ? 'good' : 'bad'}
        />
        <Pill
          label={`RX ${formatRx(summary.rx_power)} dBm`}
          tone={rxTone(summary.rx_power)}
        />
        <Pill
          label={
            summary.wan_state === 'up'
              ? 'Internet up'
              : summary.wan_state === 'down'
                ? 'Internet down'
                : 'Internet ?'
          }
          tone={
            summary.wan_state === 'up'
              ? 'good'
              : summary.wan_state === 'down'
                ? 'bad'
                : 'muted'
          }
        />
        {summary.wan_ipv6 ? <Pill label="v6" tone="info" /> : null}
      </View>

      <Text style={styles.inform}>
        Last inform {formatInformAgo(summary.last_inform)}
      </Text>

      <View style={styles.actions}>
        <Pressable
          onPress={() => load(true)}
          disabled={refreshing}
          style={styles.reloadBtn}>
          {refreshing ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Icon name="refresh" size={16} color={colors.primary} />
          )}
          <Text style={styles.reloadText}>Reload</Text>
        </Pressable>
      </View>

      <Chips options={tabs} value={tab} onChange={setTab} />

      {tab === 'overview' ? (
        <View>
          <View style={styles.kpiGrid}>
            <StatusKpi
              label="Router"
              value={online ? 'Online' : 'Offline'}
              hint={`last inform ${formatInformAgo(summary.last_inform)}`}
              tone={online ? 'good' : 'bad'}
            />
            <StatusKpi
              label="Internet"
              value={
                summary.wan_state === 'up'
                  ? 'Up'
                  : summary.wan_state === 'down'
                    ? 'Down'
                    : '—'
              }
              hint={summary.wan_ip || 'no IP'}
              tone={
                summary.wan_state === 'up'
                  ? 'good'
                  : summary.wan_state === 'down'
                    ? 'bad'
                    : 'muted'
              }
            />
            <StatusKpi
              label="Fiber RX"
              value={`${formatRx(summary.rx_power)} dBm`}
              hint={rxLabel(summary.rx_power)}
              tone={rxTone(summary.rx_power)}
            />
            <StatusKpi
              label="Wi-Fi"
              value={`${wifiOnCount} on`}
              hint={`${wifiClients} devices connected`}
              tone="info"
            />
            <StatusKpi
              label="CPU / memory"
              value={`${summary.cpu_pct ?? '—'}% · ${summary.mem_pct ?? '—'}%`}
              hint={formatUptime(summary.uptime_secs)}
              tone="muted"
            />
          </View>

          <Card>
            <View style={styles.cardHead}>
              <Icon name="activity" size={18} color={colors.primary} />
              <Text style={styles.cardTitle}>Where is the problem?</Text>
            </View>
            <View
              style={[
                styles.problemBox,
                {
                  backgroundColor: problem.ok
                    ? colors.goodSoft
                    : colors.warnSoft,
                },
              ]}>
              <Text
                style={[
                  styles.problemTitle,
                  { color: problem.ok ? colors.good : colors.warn },
                ]}>
                {problem.title}
              </Text>
              <Text style={styles.problemDetail}>{problem.detail}</Text>
            </View>
          </Card>

          <Card>
            <View style={styles.cardHead}>
              <Icon name="users" size={18} color={colors.info} />
              <Text style={styles.cardTitle}>Customer</Text>
              {customer.l2s || customer.source === 'l2s' ? (
                <Pill label="from L2S" tone="info" />
              ) : null}
            </View>
            <Kv label="Name" value={customer.name || '—'} />
            <Kv label="Username" value={summary.pppoe_username || '—'} />
            <Kv label="Mobile" value={customer.mobile || '—'} />
            <View style={styles.inlineKv}>
              <Text style={styles.kvLabel}>Account</Text>
              {customer.status ? (
                <Pill
                  label={customer.status}
                  tone={customer.status === 'active' ? 'good' : 'muted'}
                />
              ) : (
                <Text style={styles.kvValue}>—</Text>
              )}
            </View>
            <Kv label="Franchisee" value={customer.franchisee || '—'} />
            <Kv
              label="City / zone"
              value={
                [customer.city, customer.zone].filter(Boolean).join(' / ') ||
                '—'
              }
            />
          </Card>

          <Card>
            <View style={styles.cardHead}>
              <Icon name="router" size={18} color={colors.primary} />
              <Text style={styles.cardTitle}>Identity</Text>
            </View>
            <Kv label="Vendor" value={summary.manufacturer || '—'} />
            <Kv label="Model" value={summary.product_class || '—'} />
            <Kv label="Serial" value={summary.serial_number || '—'} />
            <Kv label="Firmware" value={summary.software_version || '—'} />
            <Kv label="Hardware" value={summary.hardware_version || '—'} />
            <Kv label="PPPoE user" value={summary.pppoe_username || '—'} />
            <Kv label="WAN MAC" value={summary.wan_mac || '—'} />
            <Kv
              label="ONU on OLT"
              value={
                detail?.olt
                  ? [detail.olt.olt_name, detail.olt.port_name]
                      .filter(Boolean)
                      .join(' · ')
                  : 'not linked'
              }
            />
            <Kv label="First seen" value={summary.registered || '—'} />
            <Kv label="Last boot" value={summary.last_boot || '—'} />
          </Card>

          <Card>
            <View style={styles.cardHead}>
              <Icon name="devices" size={18} color={colors.primary} />
              <Text style={styles.cardTitle}>Network map</Text>
            </View>
            <View style={styles.mapHeadRow}>
              <Text style={styles.mapHint}>
                {wifiClients} devices online ·{' '}
                {lanPorts.filter(
                  port => port.status === 'Up' || port.status === 'up',
                ).length}{' '}
                of {lanPorts.length} ports up · {wifiOnCount} Wi-Fi on
              </Text>
              <Pressable
                onPress={() => setShowOfflineDevices(value => !value)}
                style={styles.offlineToggle}>
                <View
                  style={[
                    styles.checkbox,
                    showOfflineDevices && styles.checkboxOn,
                  ]}>
                  {showOfflineDevices ? (
                    <Icon name="check" size={12} color={colors.white} />
                  ) : null}
                </View>
                <Text style={styles.offlineToggleText}>Show offline</Text>
              </Pressable>
            </View>

            <View style={styles.mapTree}>
              <MapNode
                icon="activity"
                title="Internet"
                detail={[summary.wan_ip, summary.pppoe_username]
                  .filter(Boolean)
                  .join(' · ')}
                lineTone={summary.wan_state === 'up' ? 'good' : 'bad'}
              />
              <MapConnector
                tone={summary.wan_state === 'up' ? 'good' : 'bad'}
              />
              <MapNode
                icon="olt"
                title="OLT"
                detail={
                  detail?.olt
                    ? [detail.olt.olt_name, detail.olt.status]
                        .filter(Boolean)
                        .join(' · ')
                    : 'not linked to an ONU'
                }
                lineTone="muted"
              />
              <MapConnector
                tone={rxTone(summary.rx_power) === 'bad' ? 'bad' : 'good'}
                label={`fiber ${formatRx(summary.rx_power)} dBm`}
              />
              <MapNode
                icon="router"
                title={summary.product_class || 'Router'}
                detail={[summary.manufacturer, summary.software_version]
                  .filter(Boolean)
                  .join(' · ')}
                accent
                badge={
                  summary.wan_state === 'up'
                    ? 'Internet up'
                    : summary.wan_state || undefined
                }
                badgeTone={summary.wan_state === 'up' ? 'good' : 'bad'}
              />

              <View style={styles.branchStem}>
                <View
                  style={[
                    styles.branchLine,
                    {
                      backgroundColor:
                        summary.wan_state === 'up' ? colors.good : colors.line,
                    },
                  ]}
                />
              </View>

              <View style={styles.leafGrid}>
                {lanPorts.map(port => {
                  const up = port.status === 'Up' || port.status === 'up';
                  return (
                    <MapLeaf
                      key={port.path || String(port.index)}
                      icon="switch"
                      title={port.name || `LAN ${port.index}`}
                      detail={
                        up
                          ? `${port.speed || '—'} · ${port.duplex || ''}`
                          : port.status === 'NoLink'
                            ? 'No cable'
                            : port.status || '—'
                      }
                      count={0}
                      online={up}
                    />
                  );
                })}
                {(showOfflineDevices
                  ? wlans
                  : wlans.filter(item => item.enable)
                ).map(wifi => {
                  const band =
                    wifi.band === '5g'
                      ? '5 GHz'
                      : wifi.band === '2.4g'
                        ? '2.4 GHz'
                        : wifi.band;
                  const channel =
                    wifi.in_use != null
                      ? `ch ${wifi.in_use}`
                      : wifi.channel != null
                        ? `ch ${wifi.channel}`
                        : null;
                  return (
                    <MapLeaf
                      key={wifi.path || String(wifi.index)}
                      icon="wifi"
                      title={wifi.ssid || `Wi-Fi ${wifi.index}`}
                      detail={
                        [band, channel].filter(Boolean).join(' · ') || '—'
                      }
                      count={num(wifi.clients)}
                      online={!!wifi.enable}
                    />
                  );
                })}
              </View>
            </View>
          </Card>
        </View>
      ) : null}

      {tab === 'internet' ? (
        <View>
          <Card>
            <View style={styles.cardHead}>
              <Icon name="fiber" size={18} color={colors.good} />
              <Text style={styles.cardTitle}>Fiber</Text>
            </View>
            <View style={styles.fiberBadges}>
              <FiberBadge
                label="Router side"
                value={optical['optical.rx_power']?.value ?? summary.rx_power}
                tone={rxTone(
                  optical['optical.rx_power']?.value ?? summary.rx_power,
                )}
              />
              <FiberBadge
                label="OLT side (ONU)"
                value={detail?.olt?.olt_rx_power}
                tone={rxTone(detail?.olt?.olt_rx_power)}
              />
            </View>
            {OPTICAL_ROWS.map(([key, label, unit]) => (
              <Kv
                key={key}
                label={label}
                value={formatOpticalParam(optical[key], unit)}
              />
            ))}
            <Kv
              label="Access"
              value={formatOpticalParam(deviceParams['device.access_type'])}
            />
            {!detail?.olt ? (
              <Text style={styles.note}>
                Not linked to an ONU. Add this network's OLT under OLT Setup;
                linking uses serial, then WAN MAC.
              </Text>
            ) : null}
          </Card>

          <Card>
            <View style={styles.cardHead}>
              <Icon name="activity" size={18} color={colors.primary} />
              <Text style={styles.cardTitle}>Internet connections</Text>
              <Text style={styles.count}>{wans.length}</Text>
              {selectedWan?.path ? (
                <Pressable
                  onPress={() => {
                    const fields =
                      detail?.edit?.wan?.[selectedWan.path!]?.fields || [];
                    if (!fields.length) {
                      toast(
                        'This router reports no settings for this connection',
                      );
                      return;
                    }
                    setWanEditOpen(true);
                  }}
                  style={styles.editBtn}
                  hitSlop={8}>
                  <Icon name="edit" size={16} color={colors.primary} />
                  <Text style={styles.editBtnText}>Edit</Text>
                </Pressable>
              ) : null}
            </View>

            {wans.length === 0 ? (
              <Text style={styles.note}>No WAN connection on this router.</Text>
            ) : (
              <>
                <View style={styles.wanPicker}>
                  {wans.map((wan, index) => {
                    const on = index === wanPick;
                    return (
                      <Pressable
                        key={wan.path || `${wan.name}-${index}`}
                        onPress={() => setWanPick(index)}
                        style={[styles.wanChip, on && styles.wanChipOn]}>
                        <View
                          style={[
                            styles.wanDot,
                            {
                              backgroundColor:
                                wan.state === 'up'
                                  ? colors.good
                                  : wan.state === 'down'
                                    ? colors.bad
                                    : colors.muted,
                            },
                          ]}
                        />
                        <Text
                          style={[styles.wanChipText, on && styles.wanChipTextOn]}
                          numberOfLines={1}>
                          {wan.name ||
                            (wan.type === 'pppoe'
                              ? `PPPoE ${index + 1}`
                              : `IP ${index + 1}`)}
                        </Text>
                        {wan.internet ? (
                          <Text style={styles.internetTag}>internet</Text>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>

                {selectedWan ? (
                  <View>
                    <View style={styles.wanStatusRow}>
                      <Pill
                        label={
                          selectedWan.state === 'up'
                            ? 'Up'
                            : selectedWan.state === 'down'
                              ? 'Down'
                              : 'Unknown'
                        }
                        tone={
                          selectedWan.state === 'up'
                            ? 'good'
                            : selectedWan.state === 'down'
                              ? 'bad'
                              : 'muted'
                        }
                      />
                      <Pill
                        label={
                          selectedWan.type === 'pppoe'
                            ? 'PPPoE'
                            : 'IPoE / static'
                        }
                        tone="info"
                      />
                      <Pill
                        label={`NAT ${formatYesNo(
                          selectedWan.params?.['wan.nat']?.value,
                        )}`}
                        tone="muted"
                      />
                      <Text style={styles.wanMeta}>
                        up{' '}
                        {selectedWan.uptime
                          ? formatUptime(selectedWan.uptime)
                          : '—'}
                        {' · ↓ '}
                        {formatBytes(
                          selectedWan.params?.['wan.bytes_recv']?.value,
                        )}
                        {' ↑ '}
                        {formatBytes(
                          selectedWan.params?.['wan.bytes_sent']?.value,
                        )}
                      </Text>
                    </View>

                    {WAN_ROWS.map(([key, label, unit]) => (
                      <Kv
                        key={key}
                        label={label}
                        value={
                          key === 'wan.ip_mode'
                            ? formatIpMode(selectedWan.params?.[key])
                            : key === 'wan.ip' && selectedWan.ip
                              ? selectedWan.ip
                              : key === 'wan.username' && selectedWan.username
                                ? selectedWan.username
                                : formatOpticalParam(
                                    selectedWan.params?.[key],
                                    unit,
                                  )
                        }
                      />
                    ))}
                    {selectedWan.path ? (
                      <Text style={styles.wanPath} selectable>
                        {selectedWan.path}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </>
            )}
          </Card>
        </View>
      ) : null}

      {tab === 'wifi' ? (
        <View>
          <View style={styles.wifiHead}>
            <View style={styles.wifiHeadLeft}>
              <Text style={styles.cardTitle}>Networks (SSIDs)</Text>
              <Text style={styles.wifiCount}>
                {wifiOnCount} on · {wlans.length} total
              </Text>
            </View>
            {wlans.length > wifiOnCount ? (
              <Pressable onPress={() => setShowOffSsids(value => !value)}>
                <Text style={styles.linkToggle}>
                  {showOffSsids
                    ? 'Hide switched-off SSIDs'
                    : 'Show switched-off SSIDs'}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {wlans.length === 0 ? (
            <Text style={styles.note}>No WLAN interfaces reported.</Text>
          ) : (
            (showOffSsids ? wlans : enabledWifi).map((wifi, index) => (
              <Card key={wifi.path || String(wifi.index)}>
                <View style={styles.cardHead}>
                  <Text style={styles.indexMark}>{index + 1}</Text>
                  <View style={styles.wifiTitleBlock}>
                    <Text style={styles.cardTitle}>
                      {wifi.ssid || '(no name)'}
                    </Text>
                    <Text style={styles.wifiSub}>
                      {String(wifi.index ?? index + 1).padStart(2, '0')}
                      {wifi.password?.path
                        ? ` · key: ${wifi.password.path}`
                        : ''}
                    </Text>
                  </View>
                  <Pill
                    label={wifi.enable ? 'On' : 'Off'}
                    tone={wifi.enable ? 'good' : 'muted'}
                  />
                </View>
                <Kv
                  label="Band"
                  value={
                    wifi.band === '5g'
                      ? '5 GHz'
                      : wifi.band === '2.4g'
                        ? '2.4 GHz'
                        : wifi.band || '—'
                  }
                />
                <Kv
                  label="Channel"
                  value={
                    wifi.in_use != null && String(wifi.in_use) !== ''
                      ? String(wifi.in_use)
                      : wifi.channel != null
                        ? String(wifi.channel)
                        : '—'
                  }
                />
                <Kv label="Standard" value={wifi.standard || '—'} />
                <Kv
                  label="Power"
                  value={
                    wifi.tx_power != null && wifi.tx_power !== ''
                      ? `${wifi.tx_power}%`
                      : '—'
                  }
                />
                <Kv label="Security" value={wifi.security || '—'} />
                <Kv label="BSSID" value={wifi.bssid || '—'} />
                <Kv label="Clients" value={String(wifi.clients ?? 0)} />
                <Kv label="Hidden" value={wifi.hidden ? 'yes' : 'no'} />
              </Card>
            ))
          )}
        </View>
      ) : null}

      {tab === 'lan' ? (
        <View>
          <Card>
            <View style={styles.cardHead}>
              <Text style={styles.cardTitle}>LAN / DHCP</Text>
            </View>
            <Kv label="Router IP" value={paramValue(detail?.lan, 'lan.ip')} />
            <Kv label="Subnet mask" value={paramValue(detail?.lan, 'lan.mask')} />
            <Kv
              label="DHCP"
              value={paramValue(detail?.lan, 'lan.dhcp_enable')}
            />
            <Kv
              label="DHCP start"
              value={paramValue(detail?.lan, 'lan.dhcp_start')}
            />
            <Kv
              label="DHCP end"
              value={paramValue(detail?.lan, 'lan.dhcp_end')}
            />
            <Kv
              label="Lease"
              value={
                detail?.lan?.['lan.dhcp_lease']?.value != null
                  ? formatUptime(Number(detail.lan['lan.dhcp_lease']?.value))
                  : '—'
              }
            />
            <Kv label="DNS" value={paramValue(detail?.lan, 'lan.dns')} />
          </Card>
          {lanPorts.map(port => (
            <Card key={port.path || String(port.index)}>
              <View style={styles.cardHead}>
                <Text style={styles.cardTitle}>{port.name || `Port ${port.index}`}</Text>
                <Pill
                  label={port.status || '—'}
                  tone={
                    port.status === 'Up' || port.status === 'up'
                      ? 'good'
                      : 'muted'
                  }
                />
              </View>
              <Kv label="Speed" value={port.speed != null ? String(port.speed) : '—'} />
              <Kv label="Duplex" value={port.duplex || '—'} />
              <Kv label="MAC" value={port.mac || '—'} />
            </Card>
          ))}
          <Card>
            <View style={styles.cardHead}>
              <Text style={styles.cardTitle}>Connected hosts</Text>
              <Text style={styles.count}>{hosts.length}</Text>
            </View>
            {hosts.length === 0 ? (
              <Text style={styles.note}>No LAN hosts reported.</Text>
            ) : (
              hosts.map((host, index) => (
                <View
                  key={`${host.mac || host.ip || index}`}
                  style={styles.hostRow}>
                  <Text style={styles.hostName}>
                    {host.name || host.mac || `Host ${index + 1}`}
                  </Text>
                  <Text style={styles.hostMeta}>
                    {[host.ip, host.mac, host.interface]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
              ))
            )}
          </Card>
        </View>
      ) : null}

      {tab === 'customer' ? (
        <Card>
          {customer.l2s || customer.source === 'l2s' ? (
            <Text style={styles.note}>Fetched from L2S on the last sync.</Text>
          ) : null}
          <Kv label="Name" value={customer.name || '—'} />
          <Kv label="Username" value={summary.pppoe_username || '—'} />
          <Kv label="Mobile" value={customer.mobile || '—'} />
          <Kv label="Account" value={customer.status || '—'} />
          <Kv label="Franchisee" value={customer.franchisee || '—'} />
          <Kv label="Zone" value={customer.zone || '—'} />
          <Kv label="City" value={customer.city || '—'} />
          <Kv label="Synced at" value={customer.at || '—'} />
        </Card>
      ) : null}

      <WanEditModal
        visible={wanEditOpen}
        title={`Internet connection: ${
          selectedWan?.name ||
          selectedWan?.path?.split('.').slice(-2).join(' ') ||
          'WAN'
        }`}
        serverId={String(serverId)}
        deviceId={deviceId}
        target={selectedWan?.path || ''}
        edit={
          selectedWan?.path
            ? detail?.edit?.wan?.[selectedWan.path] || null
            : null
        }
        onClose={() => setWanEditOpen(false)}
        onSaved={message => {
          toast(message || 'Sent');
          load(true);
        }}
      />
    </Screen>
  );
}

function FiberBadge({
  label,
  value,
  tone,
}: {
  label: string;
  value?: string | number | null;
  tone: 'good' | 'warn' | 'bad' | 'muted';
}) {
  const color =
    tone === 'good'
      ? colors.good
      : tone === 'warn'
        ? colors.warn
        : tone === 'bad'
          ? colors.bad
          : colors.muted;
  return (
    <View style={styles.fiberBadge}>
      <Text style={styles.fiberBadgeLabel}>{label}</Text>
      <Text style={[styles.fiberBadgeValue, { color }]}>
        {value != null && value !== '' ? String(value) : '—'}
      </Text>
      <Text style={styles.fiberBadgeUnit}>dBm</Text>
    </View>
  );
}

function StatusKpi({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone: 'good' | 'warn' | 'bad' | 'info' | 'muted';
}) {
  const color =
    tone === 'good'
      ? colors.good
      : tone === 'warn'
        ? colors.warn
        : tone === 'bad'
          ? colors.bad
          : tone === 'info'
            ? colors.info
            : colors.text;
  return (
    <View style={styles.kpi}>
      <Text style={styles.kpiLabel}>{label}</Text>
      <Text style={[styles.kpiValue, { color }]}>{value}</Text>
      {hint ? <Text style={styles.kpiHint}>{hint}</Text> : null}
    </View>
  );
}

function MapNode({
  icon,
  title,
  detail,
  badge,
  badgeTone = 'good',
  accent,
  lineTone = 'good',
}: {
  icon: IconName;
  title: string;
  detail: string;
  badge?: string;
  badgeTone?: 'good' | 'bad' | 'muted' | 'info';
  accent?: boolean;
  lineTone?: 'good' | 'bad' | 'muted';
}) {
  const tint =
    lineTone === 'good'
      ? colors.good
      : lineTone === 'bad'
        ? colors.bad
        : colors.muted;
  return (
    <View
      style={[
        styles.mapNode,
        accent && styles.mapNodeAccent,
        { borderColor: accent ? colors.primary : colors.line },
      ]}>
      <View style={[styles.mapIcon, { backgroundColor: `${tint}18` }]}>
        <Icon name={icon} size={18} color={tint} />
      </View>
      <View style={styles.mapBody}>
        <View style={styles.mapTop}>
          <Text style={styles.mapTitle}>{title}</Text>
          {badge ? <Pill label={badge} tone={badgeTone} /> : null}
        </View>
        <Text style={styles.mapDetail}>{detail || '—'}</Text>
      </View>
    </View>
  );
}

function MapConnector({
  tone = 'good',
  label,
}: {
  tone?: 'good' | 'bad' | 'muted';
  label?: string;
}) {
  const color =
    tone === 'good'
      ? colors.good
      : tone === 'bad'
        ? colors.bad
        : colors.line;
  return (
    <View style={styles.connector}>
      <View style={[styles.connectorLine, { backgroundColor: color }]} />
      {label ? <Text style={[styles.connectorLabel, { color }]}>{label}</Text> : null}
      <View style={[styles.connectorLine, { backgroundColor: color }]} />
    </View>
  );
}

function MapLeaf({
  icon,
  title,
  detail,
  count,
  online,
}: {
  icon: IconName;
  title: string;
  detail: string;
  count: number;
  online: boolean;
}) {
  return (
    <View
      style={[
        styles.mapLeaf,
        online ? styles.mapLeafOnline : styles.mapLeafOffline,
      ]}>
      <View style={styles.mapLeafTop}>
        <View
          style={[
            styles.mapIconSm,
            {
              backgroundColor: online ? colors.goodSoft : '#eef1f0',
            },
          ]}>
          <Icon
            name={icon}
            size={14}
            color={online ? colors.good : colors.muted}
          />
        </View>
        <Text style={styles.mapLeafCount}>{count}</Text>
      </View>
      <Text style={styles.mapLeafTitle} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.mapLeafDetail} numberOfLines={2}>
        {detail}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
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
  top: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  inform: { color: colors.muted, fontSize: 12, fontWeight: '600', marginBottom: 10 },
  actions: { marginBottom: 10 },
  reloadBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  reloadText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  kpi: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
  },
  kpiLabel: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  kpiValue: { fontSize: 18, fontWeight: '800', marginTop: 6 },
  kpiHint: { color: colors.muted, fontSize: 12, marginTop: 2 },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  cardTitle: { color: colors.text, fontSize: 15, fontWeight: '800', flex: 1 },
  count: { color: colors.muted, fontWeight: '700' },
  wifiHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 10,
  },
  wifiHeadLeft: { flex: 1, minWidth: 0, gap: 2 },
  wifiCount: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  linkToggle: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  indexMark: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '700',
    minWidth: 18,
  },
  wifiTitleBlock: { flex: 1, minWidth: 0 },
  wifiSub: { color: colors.muted, fontSize: 11, marginTop: 2 },
  fiberBadges: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  fiberBadge: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#f7faf8',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  fiberBadgeLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  fiberBadgeValue: {
    fontSize: 22,
    fontWeight: '800',
    marginTop: 4,
  },
  fiberBadgeUnit: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  wanPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  wanChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#eef1f0',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  wanChipOn: {
    backgroundColor: colors.white,
    borderColor: colors.primary,
  },
  wanDot: {
    width: 8,
    height: 8,
    borderRadius: 99,
  },
  wanChipText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  wanChipTextOn: { color: colors.primary },
  internetTag: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  wanStatusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  wanMeta: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  wanPath: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 10,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  editBtnText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  problemBox: {
    borderRadius: 12,
    padding: 12,
  },
  problemTitle: { fontSize: 15, fontWeight: '800' },
  problemDetail: { color: colors.text, marginTop: 4, fontSize: 13 },
  inlineKv: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  kvLabel: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  kvValue: { color: colors.text, fontSize: 13, fontWeight: '700' },
  mapHeadRow: {
    gap: 8,
    marginBottom: 12,
  },
  mapHint: { color: colors.muted, fontSize: 12, marginBottom: 2 },
  offlineToggle: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  checkbox: {
    width: 16,
    height: 16,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  checkboxOn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  offlineToggleText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  mapTree: {
    alignItems: 'stretch',
  },
  mapNode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    backgroundColor: colors.white,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  mapNodeAccent: {
    borderWidth: 2,
    backgroundColor: '#f7faff',
  },
  mapIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapBody: { flex: 1, minWidth: 0 },
  mapTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  mapTitle: { color: colors.text, fontWeight: '800', fontSize: 14, flex: 1 },
  mapDetail: { color: colors.muted, fontSize: 12, marginTop: 2 },
  connector: {
    alignItems: 'center',
    paddingVertical: 2,
  },
  connectorLine: {
    width: 2,
    height: 10,
    borderRadius: 99,
  },
  connectorLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginVertical: 2,
  },
  branchStem: {
    alignItems: 'center',
    height: 14,
  },
  branchLine: {
    width: 2,
    flex: 1,
    borderRadius: 99,
  },
  leafGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  mapLeaf: {
    width: '48%',
    flexGrow: 1,
    minWidth: 140,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    padding: 10,
  },
  mapLeafOnline: {
    borderTopWidth: 3,
    borderTopColor: colors.good,
  },
  mapLeafOffline: {
    borderTopWidth: 3,
    borderTopColor: colors.line,
    opacity: 0.85,
  },
  mapLeafTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  mapIconSm: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapLeafCount: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '800',
  },
  mapLeafTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
  },
  mapLeafDetail: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 2,
  },
  note: { color: colors.muted, fontSize: 13, marginBottom: 8 },
  hostRow: {
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  hostName: { color: colors.text, fontWeight: '700', fontSize: 13 },
  hostMeta: { color: colors.muted, fontSize: 12, marginTop: 2 },
});
