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
  countSwitchStatus,
  formatSwitchBps,
  getSwitchDevices,
  isSwitchOnline,
  switchRowKey,
  type SwitchListRow,
} from '../api/switches';
import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { SearchField } from '../components/ui';
import { useNav } from '../navigation/useNav';
import { useAppState } from '../state';
import { colors } from '../theme';

type StatusFilter = '' | 'online' | 'offline';

export function SwitchListScreen() {
  const navigation = useNav();
  const { toast } = useAppState();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('');
  const [rows, setRows] = useState<SwitchListRow[]>([]);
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
        const data = await getSwitchDevices();
        setRows(data.rows);
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not load switches.';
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

  const counts = useMemo(() => countSwitchStatus(rows), [rows]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.toLowerCase();
    return rows.filter(row => {
      if (status === 'online' && !isSwitchOnline(row)) {
        return false;
      }
      if (status === 'offline' && isSwitchOnline(row)) {
        return false;
      }
      if (!q) {
        return true;
      }
      const hay = [
        row.switch_name,
        row.ip_address,
        row.mac_addr,
        row.vendor,
        row.model,
        row.firmware,
        row.description,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [rows, debouncedSearch, status]);

  return (
    <Screen title="Switches" subtitle="Managed switches on the network">
      <View style={styles.toolbar}>
        <Text style={styles.countLine}>
          {counts.total.toLocaleString()} switches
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
        placeholder="Search (name / IP / MAC / model)"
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
          <Text style={styles.centerText}>Loading switches…</Text>
        </View>
      ) : error && rows.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => load()} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : filtered.length === 0 ? (
        <Text style={styles.empty}>No switch matches.</Text>
      ) : (
        filtered.map((row, index) => {
          const online = isSwitchOnline(row);
          const vendorModel = [row.vendor, row.model].filter(Boolean).join(' ');
          const portsUp = Number(row.ports_up) || 0;
          const portsTotal =
            Number(row.ports_total) || Number(row.port_count) || 0;
          const id = row.id != null ? String(row.id) : '';
          return (
            <Pressable
              key={switchRowKey(row, index)}
              disabled={!id}
              onPress={() => {
                if (!id) {
                  return;
                }
                navigation.navigate('SwitchDetail', { id });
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
                  {row.switch_name || 'Switch'}
                </Text>
                <Icon name="chevron" size={18} color={colors.line} />
              </View>

              <Text style={styles.ip}>{row.ip_address || '—'}</Text>

              <View style={styles.metaBlock}>
                <Text style={styles.metaPrimary} numberOfLines={1}>
                  {vendorModel || '—'}
                </Text>
                <Text style={styles.metaSecondary} numberOfLines={2}>
                  {row.firmware || '—'}
                </Text>
              </View>

              <View style={styles.grid}>
                <MetaCell
                  label="Ports"
                  primary={`${portsUp} up · ${portsTotal} total`}
                  secondary={
                    row.sfp_count != null && row.sfp_count !== ''
                      ? `${row.sfp_count} SFP`
                      : undefined
                  }
                />
                <MetaCell
                  label="Traffic"
                  primaryNode={
                    <View style={styles.traffic}>
                      <Text style={styles.rx}>
                        ↓ {formatSwitchBps(row.rx_bps)}
                      </Text>
                      <Text style={styles.tx}>
                        ↑ {formatSwitchBps(row.tx_bps)}
                      </Text>
                    </View>
                  }
                />
                <MetaCell
                  label="CPU · Mem"
                  primary={`${fmtPct(row.cpu_usage)} · ${fmtPct(row.mem_usage)}`}
                  secondary={
                    row.temperature != null && row.temperature !== ''
                      ? `${Number(row.temperature).toFixed(0)} °C`
                      : undefined
                  }
                />
                <MetaCell
                  label="MAC / address"
                  primary={
                    row.mac_count != null && row.mac_count !== ''
                      ? `${Number(row.mac_count).toLocaleString()} MACs`
                      : '—'
                  }
                  secondary={row.mac_addr || undefined}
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
