import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '../api/client';
import {
  cpeRowKey,
  filtersFromPreset,
  firmwaresForModel,
  formatInformAgo,
  formatRx,
  formatUptime,
  getCPEFacets,
  getCPEList,
  getCPEModels,
  groupCpeModels,
  type CpeFacets,
  type CpeListCounts,
  type CpeListQuery,
  type CpeListRow,
  type CpeModelRow,
} from '../api/cpes';
import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Pill, SearchField } from '../components/ui';
import { presetLabel, type CpePreset } from '../data/mock';
import { useNav } from '../navigation/useNav';
import { useAppState } from '../state';
import { colors } from '../theme';

const PAGE_SIZE = 50;

const RX_OPTIONS = [
  { id: '', label: 'Any RX' },
  { id: 'good', label: 'RX good' },
  { id: 'weak', label: 'RX weak' },
  { id: 'poor', label: 'RX poor' },
  { id: 'none', label: 'No RX reading' },
];

const WAN_OPTIONS = [
  { id: '', label: 'Internet any' },
  { id: 'up', label: 'Internet up' },
  { id: 'down', label: 'Internet down' },
  { id: 'unknown', label: 'Internet unknown' },
];

type StatusFilter = '' | 'online' | 'offline' | 'offline_recent' | 'offline_long';

type FilterDraft = {
  state: StatusFilter;
  rx: string;
  wan: string;
  cpu: string;
  mem: string;
  temp: string;
  added: string;
  modelKey: string;
  softwareVersion: string;
  franchisee: string;
  zone: string;
  city: string;
  accountStatus: string;
};

function draftFromQuery(query: Partial<CpeListQuery>): FilterDraft {
  const modelKey =
    query.manufacturer || query.product_class
      ? `${query.manufacturer || ''}|${query.product_class || ''}`
      : '';
  return {
    state: (query.state as StatusFilter) || '',
    rx: query.rx || '',
    wan: query.wan || '',
    cpu: query.cpu || '',
    mem: query.mem || '',
    temp: query.temp || '',
    added: query.added || '',
    modelKey,
    softwareVersion: query.software_version || '',
    franchisee: query.franchisee || '',
    zone: query.zone || '',
    city: query.city || '',
    accountStatus: query.account_status || '',
  };
}

function emptyDraft(preset: CpePreset = 'all'): FilterDraft {
  return draftFromQuery(filtersFromPreset(preset));
}

function countDraftFilters(draft: FilterDraft) {
  return (
    Number(!!draft.rx) +
    Number(!!draft.wan) +
    Number(!!draft.cpu) +
    Number(!!draft.mem) +
    Number(!!draft.temp) +
    Number(!!draft.added) +
    Number(!!draft.modelKey) +
    Number(!!draft.softwareVersion) +
    Number(!!draft.franchisee) +
    Number(!!draft.zone) +
    Number(!!draft.city) +
    Number(!!draft.accountStatus) +
    Number(
      !!draft.state &&
        draft.state !== 'online' &&
        draft.state !== 'offline',
    )
  );
}

export function CpeListScreen() {
  const navigation = useNav();
  const insets = useSafeAreaInsets();
  const { cpePreset, cpeFilters, setCpePreset, toast } = useAppState();
  const seeded = useMemo(() => draftFromQuery(cpeFilters), [cpeFilters]);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [applied, setApplied] = useState<FilterDraft>(() =>
    draftFromQuery(cpeFilters),
  );
  const [draft, setDraft] = useState<FilterDraft>(() =>
    draftFromQuery(cpeFilters),
  );
  const [showFilters, setShowFilters] = useState(false);
  const [activePicker, setActivePicker] = useState<
    | null
    | 'model'
    | 'firmware'
    | 'franchisee'
    | 'zone'
    | 'city'
    | 'account'
    | 'rx'
    | 'wan'
  >(null);
  const [pickerQuery, setPickerQuery] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<CpeListRow[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<CpeListCounts>({
    total: 0,
    online: 0,
    offline: 0,
  });
  const [facets, setFacets] = useState<CpeFacets>({});
  const [modelRows, setModelRows] = useState<CpeModelRow[]>([]);
  const [scopeError, setScopeError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const models = useMemo(() => groupCpeModels(modelRows), [modelRows]);
  const firmwares = useMemo(
    () => firmwaresForModel(modelRows, draft.modelKey),
    [modelRows, draft.modelKey],
  );

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, applied]);

  useEffect(() => {
    Promise.all([getCPEFacets(), getCPEModels()])
      .then(([nextFacets, nextModels]) => {
        setFacets(nextFacets);
        setModelRows(nextModels);
      })
      .catch(() => {
        /* optional enrichment */
      });
  }, []);

  const load = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');
      try {
        let manufacturer: string | undefined;
        let productClass: string | undefined;
        if (applied.modelKey) {
          const sep = applied.modelKey.indexOf('|');
          if (sep >= 0) {
            manufacturer = applied.modelKey.slice(0, sep) || undefined;
            productClass = applied.modelKey.slice(sep + 1) || undefined;
          }
        }

        const data = await getCPEList({
          page,
          limit: PAGE_SIZE,
          search: debouncedSearch || undefined,
          state: applied.state || undefined,
          manufacturer,
          product_class: productClass,
          software_version: applied.softwareVersion || undefined,
          franchisee: applied.franchisee || undefined,
          zone: applied.zone || undefined,
          city: applied.city || undefined,
          account_status: applied.accountStatus || undefined,
          rx: applied.rx || undefined,
          wan: applied.wan || undefined,
          cpu: applied.cpu || undefined,
          mem: applied.mem || undefined,
          temp: applied.temp || undefined,
          added: applied.added || undefined,
        });
        setRows(data.rows);
        setTotal(data.total);
        setCounts(data.counts);
        setScopeError(data.scope_error || null);
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not load CPEs.';
        setError(message);
        if (silent) {
          toast(message);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [page, debouncedSearch, applied, toast],
  );

  useEffect(() => {
    load();
  }, [load]);

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);
  const activeFilters = countDraftFilters(applied);

  function openFilters() {
    setDraft(applied);
    setActivePicker(null);
    setPickerQuery('');
    setShowFilters(true);
  }

  function applyFilters(next: FilterDraft) {
    setApplied(next);
    setActivePicker(null);
    setPickerQuery('');
    setShowFilters(false);
  }

  function openPicker(
    key: NonNullable<typeof activePicker>,
  ) {
    setActivePicker(current => (current === key ? null : key));
    setPickerQuery('');
  }

  const modelLabel =
    models.find(item => item.key === draft.modelKey)?.label || 'All models';
  const firmwareLabel = !draft.modelKey
    ? 'Firmware (pick a model)'
    : draft.softwareVersion || 'All firmware';
  const franchiseeLabel = draft.franchisee || 'All franchisees';
  const zoneLabel = draft.zone || 'All zones';
  const cityLabel = draft.city || 'All cities';
  const accountLabel = draft.accountStatus || 'Any account status';
  const rxLabel =
    RX_OPTIONS.find(item => item.id === draft.rx)?.label || 'Any RX';
  const wanLabel =
    WAN_OPTIONS.find(item => item.id === draft.wan)?.label || 'Internet any';

  const pickerOptions = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    const match = (label: string) =>
      !q || label.toLowerCase().includes(q);

    if (activePicker === 'model') {
      return [
        { id: '', label: 'All models' },
        ...models
          .map(item => ({
            id: item.key,
            label: `${item.label} (${item.devices})`,
          }))
          .filter(item => match(item.label)),
      ];
    }
    if (activePicker === 'firmware') {
      if (!draft.modelKey) {
        return [{ id: '', label: 'Pick a model first' }];
      }
      return [
        { id: '', label: 'All firmware' },
        ...firmwares
          .map(item => ({
            id: item.version,
            label: `${item.version} (${item.devices})`,
          }))
          .filter(item => match(item.label)),
      ];
    }
    if (activePicker === 'franchisee') {
      return [
        { id: '', label: 'All franchisees' },
        ...(facets.franchisee || [])
          .map(item => ({
            id: item.v || '',
            label: `${item.v} (${item.n})`,
          }))
          .filter(item => match(item.label)),
      ];
    }
    if (activePicker === 'zone') {
      return [
        { id: '', label: 'All zones' },
        ...(facets.zone || [])
          .map(item => ({
            id: item.v || '',
            label: `${item.v} (${item.n})`,
          }))
          .filter(item => match(item.label)),
      ];
    }
    if (activePicker === 'city') {
      return [
        { id: '', label: 'All cities' },
        ...(facets.city || [])
          .map(item => ({
            id: item.v || '',
            label: `${item.v} (${item.n})`,
          }))
          .filter(item => match(item.label)),
      ];
    }
    if (activePicker === 'account') {
      return [
        { id: '', label: 'Any account status' },
        ...(facets.account_status || [])
          .map(item => ({
            id: item.v || '',
            label: `${item.v} (${item.n})`,
          }))
          .filter(item => match(item.label)),
      ];
    }
    if (activePicker === 'rx') {
      return RX_OPTIONS.filter(item => match(item.label));
    }
    if (activePicker === 'wan') {
      return WAN_OPTIONS.filter(item => match(item.label));
    }
    return [];
  }, [
    activePicker,
    pickerQuery,
    models,
    firmwares,
    facets,
    draft.modelKey,
  ]);

  function clearFilters() {
    const next = emptyDraft('all');
    setSearch('');
    setDebouncedSearch('');
    setDraft(next);
    setApplied(next);
    setCpePreset('all');
    setPage(1);
    setShowFilters(false);
  }

  function setStatusChip(next: StatusFilter) {
    setApplied(current => ({ ...current, state: next }));
  }

  function patchDraft(patch: Partial<FilterDraft>) {
    setDraft(current => ({ ...current, ...patch }));
  }

  return (
    <Screen
      title="CPEs"
      subtitle={
        cpePreset === 'all'
          ? 'Customer routers managed by l2sACS'
          : `${presetLabel[cpePreset]} · filtered from Dashboard`
      }
      tab="Cpes">
      <View style={styles.toolbar}>
        <Pressable onPress={openFilters} style={styles.filterBtn}>
          <Icon name="filter" size={18} color={colors.primary} />
          <Text style={styles.refreshText}>
            Filters{activeFilters ? ` · ${activeFilters}` : ''}
          </Text>
        </Pressable>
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
        placeholder="Customer, mobile, username, serial, MAC or WAN IP"
      />

      <View style={styles.statusRow}>
        <StatusChip
          label={`All ${counts.total ?? 0}`}
          on={!applied.state}
          tone="info"
          onPress={() => setStatusChip('')}
        />
        <StatusChip
          label={`Online ${counts.online ?? 0}`}
          on={applied.state === 'online'}
          tone="good"
          onPress={() => setStatusChip('online')}
        />
        <StatusChip
          label={`Offline ${counts.offline ?? 0}`}
          on={applied.state === 'offline'}
          tone="bad"
          onPress={() => setStatusChip('offline')}
        />
      </View>

      {activeFilters > 0 || search ? (
        <View style={styles.filterBar}>
          <Text style={styles.activeHint}>
            {[
              applied.modelKey
                ? models.find(item => item.key === applied.modelKey)?.label
                : null,
              applied.softwareVersion,
              applied.franchisee,
              applied.zone,
              applied.city,
              applied.accountStatus,
              applied.rx ? `RX ${applied.rx}` : null,
              applied.wan ? `WAN ${applied.wan}` : null,
              applied.cpu ? `CPU ${applied.cpu}` : null,
              applied.mem ? `Mem ${applied.mem}` : null,
              applied.temp ? `Temp ${applied.temp}` : null,
              applied.added ? `Added ${applied.added}` : null,
            ]
              .filter(Boolean)
              .join(' · ') || 'Filters active'}
          </Text>
          <Pressable onPress={clearFilters}>
            <Text style={styles.clearText}>Clear</Text>
          </Pressable>
        </View>
      ) : null}

      {scopeError ? <Text style={styles.warn}>{scopeError}</Text> : null}

      <Text style={styles.count}>
        {total.toLocaleString()} routers · showing {from}–{to}
      </Text>

      {loading && rows.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.centerText}>Loading CPEs…</Text>
        </View>
      ) : error && rows.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => load()} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : rows.length === 0 ? (
        <Text style={styles.empty}>No CPE matches these filters.</Text>
      ) : (
        rows.map((row, index) => {
          const key = cpeRowKey(row, index);
          const online = row.state === 'online';
          const model = [row.manufacturer, row.product_class]
            .filter(Boolean)
            .join(' ');
          const place = [row.franchisee, row.customer_zone, row.customer_city]
            .filter(Boolean)
            .join(' · ');
          const contact = [row.pppoe_username, row.customer_mobile]
            .filter(Boolean)
            .join(' · ');
          const wanTone =
            row.wan_state === 'up'
              ? colors.good
              : row.wan_state === 'down'
                ? colors.bad
                : colors.muted;
          return (
            <Pressable
              key={key}
              onPress={() => {
                if (row.server_id == null || !row.device_id) {
                  return;
                }
                navigation.navigate('CpeDetail', {
                  serverId: String(row.server_id),
                  deviceId: row.device_id,
                });
              }}
              style={({ pressed }) => [
                styles.cpeCard,
                pressed && styles.cpeCardPressed,
              ]}>
              <View style={styles.cpeBody}>
                <View style={styles.cpeHead}>
                  <View style={styles.cpeHeadLeft}>
                    <Text style={styles.index}>
                      #{(page - 1) * PAGE_SIZE + index + 1}
                    </Text>
                    <View
                      style={[
                        styles.statusPill,
                        {
                          backgroundColor: online
                            ? colors.goodSoft
                            : colors.badSoft,
                        },
                      ]}>
                      <View
                        style={[
                          styles.dot,
                          {
                            backgroundColor: online
                              ? colors.good
                              : colors.bad,
                          },
                        ]}
                      />
                      <Text
                        style={[
                          styles.statusText,
                          { color: online ? colors.good : colors.bad },
                        ]}>
                        {online ? 'Online' : 'Offline'}
                      </Text>
                    </View>
                    {row.account_status ? (
                      <Pill
                        label={row.account_status}
                        tone={
                          row.account_status === 'active' ? 'good' : 'muted'
                        }
                      />
                    ) : null}
                  </View>
                  <Icon name="chevron" size={18} color={colors.line} />
                </View>

                <Text style={styles.customer} numberOfLines={1}>
                  {row.customer_name || row.pppoe_username || 'Unknown'}
                </Text>
                {contact ? (
                  <Text style={styles.sub} numberOfLines={1}>
                    {contact}
                  </Text>
                ) : null}
                {place ? (
                  <Text style={styles.sub} numberOfLines={1}>
                    {place}
                  </Text>
                ) : null}

                <Text style={styles.routerLine} numberOfLines={1}>
                  {[model || 'Unknown model', row.serial_number, row.software_version]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>

                <View style={styles.metricGrid}>
                  <MetricTile
                    label="Internet"
                    value={row.wan_ip || 'no IP'}
                    sub={
                      row.wan_ipv6
                        ? row.wan_ipv6
                        : row.wan_state || 'unknown'
                    }
                    accent={wanTone}
                    badge={row.wan_ipv6 ? 'v6' : undefined}
                  />
                  <MetricTile
                    label="RX / OLT"
                    value={formatRx(row.rx_power)}
                    sub={
                      row.olt_rx_power != null && row.olt_rx_power !== ''
                        ? `OLT ${formatRx(row.olt_rx_power)}`
                        : row.onu_id
                          ? '—'
                          : 'no ONU'
                    }
                  />
                  <MetricTile
                    label="CPU / Mem"
                    value={`${row.cpu_pct ?? '—'}%`}
                    sub={`Mem ${row.mem_pct ?? '—'}%`}
                  />
                  <MetricTile
                    label="Clients"
                    value={String(row.clients ?? '—')}
                    sub={formatUptime(row.uptime_secs)}
                  />
                </View>

                <Text style={styles.cpeFoot}>
                  Last inform · {formatInformAgo(row.last_inform)}
                </Text>
              </View>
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

      <Modal
        visible={showFilters}
        animationType="slide"
        transparent
        onRequestClose={() => setShowFilters(false)}>
        <View style={styles.modalRoot}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setShowFilters(false)}
          />
          <View
            style={[
              styles.modalSheet,
              { paddingBottom: Math.max(16, insets.bottom + 12) },
            ]}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Filters</Text>
              <Pressable onPress={() => setShowFilters(false)} hitSlop={10}>
                <Icon name="close" size={22} color={colors.muted} />
              </Pressable>
            </View>
            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={styles.modalContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              <SelectField
                label="Model"
                value={modelLabel}
                active={activePicker === 'model'}
                onPress={() => openPicker('model')}
              />
              {activePicker === 'model' ? (
                <FilterPicker
                  options={pickerOptions}
                  selectedId={draft.modelKey}
                  query={pickerQuery}
                  onQueryChange={setPickerQuery}
                  onSelect={id => {
                    patchDraft({ modelKey: id, softwareVersion: '' });
                    setActivePicker(null);
                    setPickerQuery('');
                  }}
                />
              ) : null}

              <SelectField
                label="Firmware"
                value={firmwareLabel}
                active={activePicker === 'firmware'}
                disabled={!draft.modelKey}
                onPress={() => openPicker('firmware')}
              />
              {activePicker === 'firmware' ? (
                <FilterPicker
                  options={pickerOptions}
                  selectedId={draft.softwareVersion}
                  query={pickerQuery}
                  onQueryChange={setPickerQuery}
                  onSelect={id => {
                    if (!draft.modelKey) {
                      return;
                    }
                    patchDraft({ softwareVersion: id });
                    setActivePicker(null);
                    setPickerQuery('');
                  }}
                />
              ) : null}

              <SelectField
                label="Franchisee"
                value={franchiseeLabel}
                active={activePicker === 'franchisee'}
                onPress={() => openPicker('franchisee')}
              />
              {activePicker === 'franchisee' ? (
                <FilterPicker
                  options={pickerOptions}
                  selectedId={draft.franchisee}
                  query={pickerQuery}
                  onQueryChange={setPickerQuery}
                  onSelect={id => {
                    patchDraft({ franchisee: id });
                    setActivePicker(null);
                    setPickerQuery('');
                  }}
                />
              ) : null}

              <SelectField
                label="Zone"
                value={zoneLabel}
                active={activePicker === 'zone'}
                onPress={() => openPicker('zone')}
              />
              {activePicker === 'zone' ? (
                <FilterPicker
                  options={pickerOptions}
                  selectedId={draft.zone}
                  query={pickerQuery}
                  onQueryChange={setPickerQuery}
                  onSelect={id => {
                    patchDraft({ zone: id });
                    setActivePicker(null);
                    setPickerQuery('');
                  }}
                />
              ) : null}

              <SelectField
                label="City"
                value={cityLabel}
                active={activePicker === 'city'}
                onPress={() => openPicker('city')}
              />
              {activePicker === 'city' ? (
                <FilterPicker
                  options={pickerOptions}
                  selectedId={draft.city}
                  query={pickerQuery}
                  onQueryChange={setPickerQuery}
                  onSelect={id => {
                    patchDraft({ city: id });
                    setActivePicker(null);
                    setPickerQuery('');
                  }}
                />
              ) : null}

              <SelectField
                label="Account"
                value={accountLabel}
                active={activePicker === 'account'}
                onPress={() => openPicker('account')}
              />
              {activePicker === 'account' ? (
                <FilterPicker
                  options={pickerOptions}
                  selectedId={draft.accountStatus}
                  query={pickerQuery}
                  onQueryChange={setPickerQuery}
                  onSelect={id => {
                    patchDraft({ accountStatus: id });
                    setActivePicker(null);
                    setPickerQuery('');
                  }}
                />
              ) : null}

              <SelectField
                label="RX"
                value={rxLabel}
                active={activePicker === 'rx'}
                onPress={() => openPicker('rx')}
              />
              {activePicker === 'rx' ? (
                <FilterPicker
                  options={pickerOptions}
                  selectedId={draft.rx}
                  query={pickerQuery}
                  onQueryChange={setPickerQuery}
                  onSelect={id => {
                    patchDraft({ rx: id });
                    setActivePicker(null);
                    setPickerQuery('');
                  }}
                />
              ) : null}

              <SelectField
                label="Internet"
                value={wanLabel}
                active={activePicker === 'wan'}
                onPress={() => openPicker('wan')}
              />
              {activePicker === 'wan' ? (
                <FilterPicker
                  options={pickerOptions}
                  selectedId={draft.wan}
                  query={pickerQuery}
                  onQueryChange={setPickerQuery}
                  onSelect={id => {
                    patchDraft({ wan: id });
                    setActivePicker(null);
                    setPickerQuery('');
                  }}
                />
              ) : null}

              <Text style={styles.filterLabel}>Special</Text>
              <View style={styles.optionWrap}>
                <OptionChip
                  label="Offline < 24 h"
                  on={draft.state === 'offline_recent'}
                  onPress={() =>
                    patchDraft({
                      state:
                        draft.state === 'offline_recent'
                          ? ''
                          : 'offline_recent',
                    })
                  }
                />
                <OptionChip
                  label="Offline > 24 h"
                  on={draft.state === 'offline_long'}
                  onPress={() =>
                    patchDraft({
                      state:
                        draft.state === 'offline_long' ? '' : 'offline_long',
                    })
                  }
                />
                <OptionChip
                  label="CPU high"
                  on={draft.cpu === 'high'}
                  onPress={() =>
                    patchDraft({
                      cpu: draft.cpu === 'high' ? '' : 'high',
                    })
                  }
                />
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <Pressable
                onPress={() => {
                  const next = emptyDraft('all');
                  setDraft(next);
                  setActivePicker(null);
                  setPickerQuery('');
                }}
                style={styles.modalSecondary}>
                <Text style={styles.modalSecondaryText}>Reset</Text>
              </Pressable>
              <Pressable
                onPress={() => applyFilters(draft)}
                style={styles.modalPrimary}>
                <Text style={styles.modalPrimaryText}>
                  Apply{countDraftFilters(draft) ? ` · ${countDraftFilters(draft)}` : ''}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
        styles.statusChip,
        on && { backgroundColor: colors.white, borderColor: accent },
      ]}>
      {tone !== 'info' ? (
        <View style={[styles.dot, { backgroundColor: accent }]} />
      ) : null}
      <Text style={[styles.statusChipText, on && { color: accent }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function OptionChip({
  label,
  on,
  onPress,
}: {
  label: string;
  on: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={[
        styles.optionChip,
        on && styles.optionChipOn,
        !onPress && styles.optionChipDisabled,
      ]}>
      <Text style={[styles.optionChipText, on && styles.optionChipTextOn]}>
        {label}
      </Text>
    </Pressable>
  );
}

function SelectField({
  label,
  value,
  active,
  disabled,
  onPress,
}: {
  label: string;
  value: string;
  active?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.selectField,
        active && styles.selectFieldOn,
        disabled && styles.selectFieldDisabled,
      ]}>
      <View style={styles.selectTextWrap}>
        <Text style={styles.selectLabel}>{label}</Text>
        <Text
          style={[styles.selectValue, disabled && styles.selectValueDisabled]}
          numberOfLines={1}>
          {value}
        </Text>
      </View>
      <Icon
        name="chevron"
        size={18}
        color={disabled ? colors.line : colors.muted}
      />
    </Pressable>
  );
}

function FilterPicker({
  options,
  selectedId,
  query,
  onQueryChange,
  onSelect,
}: {
  options: { id: string; label: string }[];
  selectedId: string;
  query: string;
  onQueryChange: (value: string) => void;
  onSelect: (id: string) => void;
}) {
  return (
    <View style={styles.pickerBox}>
      <View style={styles.pickerSearch}>
        <Icon name="search" size={16} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={onQueryChange}
          placeholder="Search…"
          placeholderTextColor={colors.muted}
          style={styles.pickerInput}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
        />
      </View>
      <ScrollView
        style={styles.pickerList}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled">
        {options.length === 0 ? (
          <Text style={styles.pickerEmpty}>No matches</Text>
        ) : (
          options.map(option => {
            const selected = selectedId === option.id;
            return (
              <Pressable
                key={option.id || 'all'}
                onPress={() => onSelect(option.id)}
                style={[styles.pickerRow, selected && styles.pickerRowOn]}>
                <Text
                  style={[
                    styles.pickerRowText,
                    selected && styles.pickerRowTextOn,
                  ]}
                  numberOfLines={2}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

function MetricTile({
  label,
  value,
  sub,
  accent,
  badge,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: string;
  badge?: string;
}) {
  return (
    <View style={styles.metricTile}>
      <View style={styles.metricTop}>
        <Text style={styles.metricLabel}>{label}</Text>
        {badge ? (
          <View style={styles.v6Badge}>
            <Text style={styles.v6BadgeText}>{badge}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.metricValueRow}>
        {accent ? (
          <View style={[styles.dot, { backgroundColor: accent }]} />
        ) : null}
        <Text style={styles.metricValue} numberOfLines={1}>
          {value}
        </Text>
      </View>
      {sub ? (
        <Text style={styles.metricSub} numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  refresh: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  refreshText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  statusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#e3e8e6',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  statusChipText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 10,
  },
  activeHint: {
    flex: 1,
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  clearText: {
    color: colors.muted,
    fontWeight: '700',
    fontSize: 13,
  },
  filterLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    marginTop: 14,
    marginBottom: 8,
  },
  selectField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    backgroundColor: '#f7f9f8',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 6,
  },
  selectFieldOn: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  selectFieldDisabled: {
    opacity: 0.55,
  },
  selectTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  selectLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  selectValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  selectValueDisabled: {
    color: colors.muted,
  },
  pickerBox: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 12,
    backgroundColor: colors.white,
    marginTop: -2,
    marginBottom: 10,
    overflow: 'hidden',
  },
  pickerSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  pickerInput: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    padding: 0,
  },
  pickerList: {
    maxHeight: 220,
  },
  pickerEmpty: {
    color: colors.muted,
    fontSize: 13,
    padding: 14,
    textAlign: 'center',
  },
  pickerRow: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  pickerRowOn: {
    backgroundColor: colors.primarySoft,
  },
  pickerRowText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  pickerRowTextOn: {
    color: colors.primary,
    fontWeight: '800',
  },
  optionWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#eef2f0',
  },
  optionChipOn: {
    backgroundColor: colors.primarySoft,
  },
  optionChipDisabled: {
    opacity: 0.55,
  },
  optionChipText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  optionChipTextOn: {
    color: colors.primary,
  },
  count: {
    color: colors.muted,
    fontSize: 12,
    marginBottom: 8,
    fontWeight: '600',
  },
  warn: {
    color: colors.warn,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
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
  cpeCard: {
    backgroundColor: colors.white,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 10,
  },
  cpeCardPressed: { opacity: 0.92 },
  cpeBody: {
    minWidth: 0,
  },
  cpeHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  cpeHeadLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  index: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusText: { fontSize: 11, fontWeight: '700' },
  dot: { width: 6, height: 6, borderRadius: 99 },
  customer: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  sub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  routerLine: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 8,
    fontWeight: '600',
  },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  metricTile: {
    width: '47%',
    flexGrow: 1,
    backgroundColor: '#f7f8f8',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 8,
  },
  metricTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 3,
  },
  metricLabel: {
    flex: 1,
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  metricValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 0,
  },
  metricValue: {
    flexShrink: 1,
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  metricSub: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 2,
  },
  v6Badge: {
    backgroundColor: colors.primarySoft,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  v6BadgeText: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '700',
  },
  cpeFoot: {
    marginTop: 10,
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 16,
    gap: 8,
  },
  pageBtn: {
    backgroundColor: colors.primarySoft,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  pageBtnDisabled: { opacity: 0.4 },
  pageBtnText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  pageInfo: { color: colors.muted, fontWeight: '700', fontSize: 12 },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(17, 24, 22, 0.45)',
  },
  modalSheet: {
    maxHeight: '88%',
    backgroundColor: colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 14,
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 4,
  },
  modalTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  modalScroll: {
    flexGrow: 0,
  },
  modalContent: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  modalSecondary: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalSecondaryText: {
    color: colors.muted,
    fontWeight: '700',
  },
  modalPrimary: {
    flex: 1.4,
    borderRadius: 12,
    backgroundColor: colors.primary,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalPrimaryText: {
    color: colors.white,
    fontWeight: '800',
  },
});
