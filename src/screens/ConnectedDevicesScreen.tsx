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
  bandLabel,
  connectedDeviceKey,
  formatRelativeAgo,
  getConnectedDevices,
  signalTone,
  type ConnectedDeviceCounts,
  type ConnectedDeviceFilter,
  type ConnectedDeviceRow,
} from '../api/devices';
import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Card, SearchField } from '../components/ui';
import { useNav } from '../navigation/useNav';
import { useAppState } from '../state';
import { colors, toneColor } from '../theme';

const PAGE_SIZE = 50;

const FILTERS: { id: ConnectedDeviceFilter; label: string }[] = [
  { id: '', label: 'All' },
  { id: 'wifi', label: 'Wi-Fi' },
  { id: 'lan', label: 'LAN' },
  { id: '2.4g', label: '2.4 GHz' },
  { id: '5g', label: '5 GHz' },
  { id: 'weak', label: 'Weak signal' },
];

export function ConnectedDevicesScreen() {
  const navigation = useNav();
  const { toast } = useAppState();

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filter, setFilter] = useState<ConnectedDeviceFilter>('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<ConnectedDeviceRow[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<ConnectedDeviceCounts>({
    total: 0,
    wifi: 0,
    lan: 0,
    b24: 0,
    b5: 0,
    weak: 0,
    routers: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filter]);

  const load = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');
      try {
        const data = await getConnectedDevices({
          page,
          limit: PAGE_SIZE,
          search: debouncedSearch || undefined,
          show: filter,
        });
        setRows(data.rows);
        setTotal(data.total);
        setCounts(data.counts);
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not load connected devices.';
        setError(message);
        if (silent) {
          toast(message);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [page, debouncedSearch, filter, toast],
  );

  useEffect(() => {
    load();
  }, [load]);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);

  function countFor(id: ConnectedDeviceFilter) {
    if (id === 'wifi') {
      return counts.wifi;
    }
    if (id === 'lan') {
      return counts.lan;
    }
    if (id === '2.4g') {
      return counts.b24;
    }
    if (id === '5g') {
      return counts.b5;
    }
    if (id === 'weak') {
      return counts.weak;
    }
    return counts.total || total;
  }

  function openDevice(row: ConnectedDeviceRow) {
    if (row.server_id == null || !row.device_id) {
      return;
    }
    navigation.navigate('CpeDetail', {
      serverId: String(row.server_id),
      deviceId: row.device_id,
    });
  }

  return (
    <Screen
      title="Connected devices"
      subtitle={`Phones, laptops and TVs on online routers · ${counts.routers.toLocaleString()} routers`}>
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

      <SearchField
        value={search}
        onChangeText={setSearch}
        placeholder="Device name, MAC, IP, PPPoE user, customer, mobile or router IP"
      />

      <View style={styles.filters}>
        {FILTERS.map(item => {
          const on = filter === item.id;
          return (
            <Pressable
              key={item.id || 'all'}
              onPress={() => setFilter(item.id)}
              style={[styles.chip, on && styles.chipOn]}>
              <Text style={[styles.chipText, on && styles.chipTextOn]}>
                {item.label} {countFor(item.id)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.count}>
        {total.toLocaleString()} devices · showing {from}–{to}
      </Text>

      {loading && rows.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.centerText}>Loading devices…</Text>
        </View>
      ) : error && rows.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => load()} style={styles.retry}>
            <Text style={styles.refreshText}>Try again</Text>
          </Pressable>
        </View>
      ) : rows.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.centerText}>
            {counts.total
              ? 'No device matches.'
              : 'No connected devices yet. Turn on “Collect connected devices in every sync” in Support › ACS Setup.'}
          </Text>
        </View>
      ) : (
        rows.map((row, index) => {
          const tone = signalTone(row.signal_last);
          const via =
            row.via || (row.conn_type === 'lan' ? 'LAN' : '—');
          const viaSub =
            row.conn_type === 'lan'
              ? 'cable'
              : row.band
                ? bandLabel(row.band)
                : 'Wi-Fi';
          const routerTitle =
            row.customer_name ||
            row.pppoe_username ||
            row.serial_number ||
            'Unknown router';
          const userMeta = [
            row.customer_name ? row.pppoe_username : null,
            row.customer_mobile,
          ]
            .filter(Boolean)
            .join(' · ');
          const hardware = [row.manufacturer, row.product_class]
            .filter(Boolean)
            .join(' ');
          const hardwareLine = [hardware, row.serial_number]
            .filter(Boolean)
            .join(' · ');
          const rxText =
            row.rx_power != null && row.rx_power !== ''
              ? `RX ${row.rx_power} dBm`
              : 'no fiber reading';

          return (
            <Pressable
              key={connectedDeviceKey(row, index)}
              onPress={() => openDevice(row)}>
              <Card>
                <View style={styles.rowTop}>
                  <Text style={styles.index}>
                    {(page - 1) * PAGE_SIZE + index + 1}
                  </Text>
                  <View style={styles.deviceCol}>
                    <View style={styles.deviceHead}>
                      <Icon
                        name={row.conn_type === 'lan' ? 'router' : 'devices'}
                        size={16}
                        color={colors.muted}
                      />
                      <Text style={styles.deviceName} numberOfLines={1}>
                        {row.host_name || '(no name)'}
                      </Text>
                    </View>
                    <Text style={styles.meta}>{row.mac || '—'}</Text>
                  </View>
                  <View style={styles.ipCol}>
                    <Text style={styles.ip}>{row.ip || '–'}</Text>
                  </View>
                </View>

                <View style={styles.grid}>
                  <Meta
                    label="Connected via"
                    value={via}
                    sub={viaSub}
                  />
                  <Meta
                    label="Signal"
                    value={
                      row.signal_last != null && row.signal_last !== ''
                        ? String(row.signal_last)
                        : '–'
                    }
                    sub={`${row.signal_min ?? '–'} / ${row.signal_max ?? '–'}`}
                    valueColor={toneColor[tone]}
                  />
                  <Meta
                    label="Connected"
                    value={formatRelativeAgo(row.first_seen)}
                  />
                  <Meta
                    label="Last seen"
                    value={formatRelativeAgo(row.last_seen)}
                  />
                </View>

                <View style={styles.routerBlock}>
                  <Text style={styles.routerTitle} numberOfLines={1}>
                    {routerTitle}
                  </Text>
                  {userMeta ? (
                    <Text style={styles.meta} numberOfLines={1}>
                      {userMeta}
                    </Text>
                  ) : null}
                  {hardwareLine ? (
                    <Text style={styles.meta} numberOfLines={1}>
                      {hardwareLine}
                    </Text>
                  ) : null}
                  <Text style={styles.wanLine} numberOfLines={1}>
                    {row.wan_ip || 'no IP'}
                    {' · '}
                    <Text style={styles.rxText}>{rxText}</Text>
                  </Text>
                </View>
              </Card>
            </Pressable>
          );
        })
      )}

      {total > 0 ? (
        <View style={styles.pager}>
          <Pressable
            onPress={() => setPage(value => Math.max(1, value - 1))}
            disabled={page <= 1 || loading}
            style={[styles.pageBtn, page <= 1 && styles.pageBtnDisabled]}>
            <Text style={styles.pageBtnText}>Previous</Text>
          </Pressable>
          <Text style={styles.pageInfo}>
            Page {page} / {pageCount}
          </Text>
          <Pressable
            onPress={() => setPage(value => Math.min(pageCount, value + 1))}
            disabled={page >= pageCount || loading}
            style={[
              styles.pageBtn,
              page >= pageCount && styles.pageBtnDisabled,
            ]}>
            <Text style={styles.pageBtnText}>Next</Text>
          </Pressable>
        </View>
      ) : null}
    </Screen>
  );
}

function Meta({
  label,
  value,
  sub,
  valueColor,
}: {
  label: string;
  value: string;
  sub?: string;
  valueColor?: string;
}) {
  return (
    <View style={styles.metaCell}>
      <Text style={styles.metaLabel}>{label}</Text>
      <Text style={[styles.metaValue, valueColor ? { color: valueColor } : null]}>
        {value}
      </Text>
      {sub ? <Text style={styles.metaSub}>{sub}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginBottom: 6,
  },
  refresh: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  refreshText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#e3e8e6',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  chipOn: {
    backgroundColor: colors.white,
    borderColor: colors.primary,
  },
  chipText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  chipTextOn: { color: colors.primary },
  count: { color: colors.muted, fontWeight: '600', marginBottom: 8 },
  center: { alignItems: 'center', paddingVertical: 36, gap: 10 },
  centerText: {
    color: colors.muted,
    textAlign: 'center',
    paddingHorizontal: 16,
  },
  errorText: { color: colors.bad, textAlign: 'center', paddingHorizontal: 16 },
  retry: { paddingVertical: 6, paddingHorizontal: 10 },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  index: {
    width: 28,
    color: colors.muted,
    fontWeight: '700',
    fontSize: 13,
    paddingTop: 2,
  },
  deviceCol: { flex: 1, minWidth: 0 },
  deviceHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  deviceName: {
    color: colors.text,
    fontWeight: '700',
    fontSize: 15,
    flex: 1,
  },
  ipCol: { minWidth: 72, alignItems: 'flex-end' },
  ip: { color: colors.text, fontWeight: '600', fontSize: 13 },
  meta: { color: colors.muted, marginTop: 2, fontSize: 12 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 12,
    gap: 10,
  },
  metaCell: { width: '47%', minWidth: 120 },
  metaLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.2,
  },
  metaValue: {
    color: colors.text,
    fontWeight: '700',
    fontSize: 14,
    marginTop: 2,
  },
  metaSub: { color: colors.muted, fontSize: 12, marginTop: 1 },
  routerBlock: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  routerTitle: {
    color: colors.text,
    fontWeight: '700',
    fontSize: 14,
  },
  wanLine: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 3,
  },
  rxText: { color: colors.good, fontWeight: '700' },
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 16,
  },
  pageBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  pageBtnDisabled: { opacity: 0.45 },
  pageBtnText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  pageInfo: { color: colors.muted, fontWeight: '600', fontSize: 13 },
});
