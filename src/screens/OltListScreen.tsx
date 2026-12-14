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
  countOltStatus,
  formatUplinkBps,
  getOLTDevices,
  isOltOnline,
  oltRowKey,
  type OltListRow,
} from '../api/olts';
import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { SearchField } from '../components/ui';
import { useNav } from '../navigation/useNav';
import { useAppState } from '../state';
import { colors } from '../theme';

type StatusFilter = '' | 'online' | 'offline';

export function OltListScreen() {
  const navigation = useNav();
  const { toast } = useAppState();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('');
  const [rows, setRows] = useState<OltListRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');
      try {
        const data = await getOLTDevices();
        setRows(data.rows);
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not load OLTs.';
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
  }, [load]);

  const counts = useMemo(() => countOltStatus(rows), [rows]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.toLowerCase();
    return rows.filter(row => {
      if (status === 'online' && !isOltOnline(row)) {
        return false;
      }
      if (status === 'offline' && isOltOnline(row)) {
        return false;
      }
      if (!q) {
        return true;
      }
      const hay = [
        row.olt_name,
        row.olt_ip_address,
        row.serial_number,
        row.mac_addr,
        row.olt_brand,
        row.device_model,
        row.olt_type,
        row.sys_name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [rows, debouncedSearch, status]);

  return (
    <Screen
      title="OLTs"
      subtitle="Optical line terminals on the network"
      tab="Olts">
      <View style={styles.toolbar}>
        <Text style={styles.countLine}>
          {counts.total.toLocaleString()} OLTs
          {filtered.length !== rows.length
            ? ` · showing ${filtered.length}`
            : ''}
        </Text>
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
        placeholder="Search (name / IP / serial)"
      />

      <View style={styles.statusRow}>
        <StatusChip
          label={`All ${counts.total}`}
          on={!status}
          tone="info"
          onPress={() => setStatus('')}
        />
        <StatusChip
          label={`Online ${counts.online}`}
          on={status === 'online'}
          tone="good"
          onPress={() => setStatus('online')}
        />
        <StatusChip
          label={`Offline ${counts.offline}`}
          on={status === 'offline'}
          tone="bad"
          onPress={() => setStatus('offline')}
        />
      </View>

      {loading && rows.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.centerText}>Loading OLTs…</Text>
        </View>
      ) : error && rows.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => load()} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : filtered.length === 0 ? (
        <Text style={styles.empty}>No OLT matches.</Text>
      ) : (
        filtered.map((row, index) => {
          const online = isOltOnline(row);
          const brandType = [row.olt_brand, row.olt_type]
            .filter(Boolean)
            .join(' ');
          const onlineOnu = Number(row.online_onu) || 0;
          const offlineOnu = Number(row.offline_onu) || 0;
          const id = row.id != null ? String(row.id) : '';
          return (
            <Pressable
              key={oltRowKey(row, index)}
              disabled={!id}
              onPress={() => {
                if (!id) {
                  return;
                }
                navigation.navigate('OltDetail', { id });
              }}
              style={({ pressed }) => [
                styles.card,
                pressed && id ? styles.cardPressed : null,
              ]}>
              <View style={styles.head}>
                <Text style={styles.index}>#{index + 1}</Text>
                <View
                  style={[
                    styles.dot,
                    {
                      backgroundColor: online ? colors.good : colors.bad,
                    },
                  ]}
                />
                <Text style={styles.name} numberOfLines={1}>
                  {row.olt_name || row.sys_name || 'OLT'}
                </Text>
                <Icon name="chevron" size={18} color={colors.line} />
              </View>

              <Text style={styles.ip}>{row.olt_ip_address || '—'}</Text>

              <View style={styles.metaBlock}>
                <Text style={styles.metaPrimary} numberOfLines={1}>
                  {brandType || '—'}
                </Text>
                <Text style={styles.metaSecondary} numberOfLines={1}>
                  {row.device_model || '—'}
                </Text>
              </View>

              <View style={styles.grid}>
                <MetaCell
                  label="Firmware"
                  primary={row.sw_version || '—'}
                  secondary={
                    row.hw_version ? `HW ${row.hw_version}` : undefined
                  }
                />
                <MetaCell
                  label="Serial / MAC"
                  primary={row.serial_number || '—'}
                  secondary={row.mac_addr || undefined}
                />
                <MetaCell
                  label="ONU"
                  primaryNode={
                    <Text style={styles.metaPrimary}>
                      <Text style={{ color: colors.good }}>
                        {onlineOnu} online
                      </Text>
                      <Text style={styles.metaMuted}> · </Text>
                      <Text style={{ color: colors.bad }}>
                        {offlineOnu} offline
                      </Text>
                    </Text>
                  }
                  secondary={
                    row.pon_port_count != null && row.pon_port_count !== ''
                      ? `${row.pon_port_count} PON`
                      : undefined
                  }
                />
                <MetaCell
                  label="Uplink"
                  primaryNode={
                    <View style={styles.traffic}>
                      <Text style={styles.rx}>
                        ↓ {formatUplinkBps(row.uplink_rx_bps)}
                      </Text>
                      <Text style={styles.tx}>
                        ↑ {formatUplinkBps(row.uplink_tx_bps)}
                      </Text>
                    </View>
                  }
                />
              </View>

              <Text style={styles.foot}>
                Last polled · {row.last_polled_ts || '—'}
              </Text>
            </Pressable>
          );
        })
      )}
    </Screen>
  );
}

function StatusChip({
  label,
  on,
  tone,
  onPress,
}: {
  label: string;
  on: boolean;
  tone: 'info' | 'good' | 'bad';
  onPress: () => void;
}) {
  const accent =
    tone === 'good' ? colors.good : tone === 'bad' ? colors.bad : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        on && { backgroundColor: colors.white, borderColor: accent },
      ]}>
      {tone !== 'info' ? (
        <View style={[styles.chipDot, { backgroundColor: accent }]} />
      ) : null}
      <Text style={[styles.chipText, on && { color: accent }]}>{label}</Text>
    </Pressable>
  );
}

function MetaCell({
  label,
  primary,
  secondary,
  primaryNode,
}: {
  label: string;
  primary?: string;
  secondary?: string;
  primaryNode?: React.ReactNode;
}) {
  return (
    <View style={styles.metaCell}>
      <Text style={styles.metaLabel}>{label}</Text>
      {primaryNode ?? (
        <Text style={styles.metaPrimary} numberOfLines={1}>
          {primary}
        </Text>
      )}
      {secondary ? (
        <Text style={styles.metaSecondary} numberOfLines={1}>
          {secondary}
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
    gap: 12,
  },
  countLine: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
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
  statusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
    marginTop: 4,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipDot: { width: 7, height: 7, borderRadius: 99 },
  chipText: {
    color: colors.muted,
    fontSize: 12,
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
  empty: { color: colors.muted, textAlign: 'center', padding: 24 },
  card: {
    backgroundColor: colors.white,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 12,
  },
  cardPressed: { opacity: 0.92 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  index: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  dot: { width: 8, height: 8, borderRadius: 99 },
  name: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
  },
  ip: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    marginLeft: 28,
  },
  metaBlock: {
    marginLeft: 28,
    marginBottom: 10,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaCell: {
    width: '47%',
    flexGrow: 1,
    backgroundColor: '#f7f8f8',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  metaLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  metaPrimary: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  metaSecondary: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 2,
  },
  metaMuted: { color: colors.muted },
  traffic: { gap: 2 },
  rx: { color: colors.good, fontSize: 13, fontWeight: '700' },
  tx: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  foot: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 10,
    fontWeight: '600',
  },
});
