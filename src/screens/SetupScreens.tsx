import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ApiError } from '../api/client';
import {
  getACSServers,
  getRetention,
  getSetup,
  isL2sMode,
  retentionMetaLine,
  retentionValuesMap,
  testACSServer,
  testSetupL2s,
  type AcsServerRow,
  type RetentionInfo,
  type SetupInfo,
} from '../api/setup';
import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Button, Card, Field, Kv, Pill } from '../components/ui';
import { olts, switches } from '../data/mock';
import { useNav } from '../navigation/useNav';
import { useAppState } from '../state';
import { colors } from '../theme';

export function SetupScreen() {
  const navigation = useNav();
  const { toast } = useAppState();
  const [data, setData] = useState<SetupInfo | null>(null);
  const [retention, setRetention] = useState<RetentionInfo | null>(null);
  const [retentionValues, setRetentionValues] = useState<
    Record<string, string>
  >({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testMessage, setTestMessage] = useState('');
  const [testOk, setTestOk] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');
      try {
        const [next, nextRetention] = await Promise.all([
          getSetup(),
          getRetention().catch(() => null),
        ]);
        setData(next);
        if (nextRetention) {
          setRetention(nextRetention);
          setRetentionValues(retentionValuesMap(nextRetention.settings));
        }
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not load setup.';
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

  const l2s = isL2sMode(data);
  const apiUrl = String(data?.settings?.l2s_api_url || '');

  async function runTestApi() {
    if (testing) {
      return;
    }
    const url = String(data?.settings?.l2s_api_url || '').trim();
    if (!url) {
      setTestOk(false);
      setTestMessage('No L2S API URL configured');
      return;
    }
    setTesting(true);
    setTestMessage('');
    try {
      const message = await testSetupL2s({
        billing_mode:
          String(data?.settings?.billing_mode || data?.mode || 'l2s').trim() ||
          'l2s',
        l2s_api_url: url,
      });
      setTestOk(true);
      setTestMessage(message);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'L2S API test failed.';
      setTestOk(false);
      setTestMessage(message);
    } finally {
      setTesting(false);
    }
  }

  return (
    <Screen
      title="Setup"
      subtitle="How l2sACS is used and how it talks to L2S">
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
          <Text style={styles.centerText}>Loading setup…</Text>
        </View>
      ) : error && !data ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => load()} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : data ? (
        <>
          <Text style={styles.sectionTitle}>1. How will l2sACS be used?</Text>
          <View style={[styles.modeCard, l2s && styles.modeCardOn]}>
            <View style={styles.modeHead}>
              <Icon name="lock" size={18} color={colors.primary} />
              <Text style={styles.modeTitle}>With L2S Radius</Text>
              {l2s ? <Pill label="Active" tone="info" /> : null}
            </View>
            <Text style={styles.modeHelp}>
              Every admin, the cron account too, logs in with an L2S login once
              Setup is finished; admins and permissions are managed in L2S.
              Customer details, reset MAC / password and usage come from L2S.
            </Text>
            {l2s ? (
              <Text style={styles.locked}>
                With L2S Radius. It cannot be switched off.
              </Text>
            ) : null}
          </View>
          <View style={[styles.modeCard, !l2s && styles.modeCardOn, styles.modeDim]}>
            <View style={styles.modeHead}>
              <Icon name="settings" size={18} color={colors.muted} />
              <Text style={[styles.modeTitle, { color: colors.muted }]}>
                ACS only
              </Text>
            </View>
            <Text style={styles.modeHelp}>
              No L2S Radius. Admins and their permissions are created here in
              l2sACS (Master › Admins). L2S Radius features are hidden.
            </Text>
          </View>

          <Text style={styles.sectionTitle}>2. L2S Radius API</Text>
          <View style={styles.card}>
            <Text style={styles.modeHelp}>
              Admins log in through this API with their own L2S login and get the
              rights given to them in L2S. Customer details and helpdesk actions
              also go with that admin&apos;s own login.
            </Text>
            <Text style={styles.fieldLabel}>API URL</Text>
            <View style={styles.urlBox}>
              <Text style={styles.urlText}>{apiUrl || '—'}</Text>
            </View>
            <Pressable
              onPress={runTestApi}
              disabled={testing}
              style={styles.testBtn}>
              {testing ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Icon name="activity" size={16} color={colors.primary} />
              )}
              <Text style={styles.testText}>
                {testing ? 'Testing…' : 'Test API'}
              </Text>
            </Pressable>
            {testMessage ? (
              <Text
                style={[
                  styles.testResult,
                  testOk ? styles.testResultOk : styles.testResultBad,
                ]}>
                {testMessage}
              </Text>
            ) : null}
          </View>

          <Text style={styles.sectionTitle}>3. ACS server</Text>
          <View style={styles.card}>
            <Text style={styles.acsCount}>
              {Number(data.acs_servers) || 0} ACS server(s) added.
            </Text>
            {data.setup_done ? (
              <Pill label="Setup done" tone="good" />
            ) : (
              <Pill label="Setup incomplete" tone="warn" />
            )}
            <Pressable
              onPress={() => navigation.navigate('AcsSetup')}
              style={styles.openAcsBtn}>
              <Icon name="devices" size={16} color={colors.primary} />
              <Text style={styles.openAcsText}>Open ACS Setup</Text>
            </Pressable>
          </View>

          <View style={styles.retentionCard}>
            <View style={styles.retentionHead}>
              <Icon name="settings" size={18} color={colors.primary} />
              <Text style={styles.retentionTitle}>Data retention</Text>
            </View>
            <Text style={styles.retentionIntro}>
              How long l2sACS keeps history. Every night the cleanup job deletes
              what is older. 0 = keep for ever.
            </Text>
            {!retention ? (
              <Text style={styles.modeHelp}>Could not load retention.</Text>
            ) : (
              <>
                {retention.settings.map(item => (
                  <View key={item.name} style={styles.retentionRow}>
                    <View style={styles.retentionBody}>
                      <Text style={styles.retentionLabel}>
                        {item.label || item.name}
                      </Text>
                      {item.help ? (
                        <Text style={styles.retentionHelp}>{item.help}</Text>
                      ) : null}
                      <Text style={styles.retentionMeta}>
                        {retentionMetaLine(item, retention.tables)}
                      </Text>
                    </View>
                    <View style={styles.retentionInputCol}>
                      <TextInput
                        value={retentionValues[item.name] ?? ''}
                        onChangeText={text =>
                          setRetentionValues(prev => ({
                            ...prev,
                            [item.name]: text.replace(/[^0-9]/g, ''),
                          }))
                        }
                        keyboardType="number-pad"
                        style={styles.retentionInput}
                      />
                      <Text style={styles.retentionUnit}>
                        {item.unit || 'days'}
                      </Text>
                    </View>
                  </View>
                ))}
                {retention.last_msg || retention.last_run ? (
                  <Text style={styles.lastRun}>
                    {retention.last_msg ||
                      `Last cleanup: ${retention.last_run}`}
                  </Text>
                ) : null}
                <View style={styles.retentionActions}>
                  <Pressable
                    onPress={() => {
                      if (!retention) {
                        return;
                      }
                      const next: Record<string, string> = {};
                      retention.settings.forEach(item => {
                        next[item.name] = String(item.default ?? 0);
                      });
                      setRetentionValues(next);
                      toast('Defaults filled in — save is not wired yet');
                    }}
                    style={styles.defaultsBtn}>
                    <Text style={styles.defaultsText}>Defaults</Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      toast(
                        'Retention save API is not available in the app yet',
                      )
                    }
                    style={styles.saveBtn}>
                    <Icon name="check" size={16} color={colors.white} />
                    <Text style={styles.saveText}>Save</Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

export function AcsSetupScreen() {
  const { toast } = useAppState();
  const [rows, setRows] = useState<AcsServerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testMessageById, setTestMessageById] = useState<
    Record<string, { ok: boolean; text: string }>
  >({});

  const load = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');
      try {
        const next = await getACSServers();
        setRows(next.rows);
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not load ACS servers.';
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

  async function runTest(row: AcsServerRow) {
    if (row.id == null || testingId) {
      return;
    }
    const id = String(row.id);
    setTestingId(id);
    setTestMessageById(prev => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    try {
      const message = await testACSServer(id);
      setTestMessageById(prev => ({
        ...prev,
        [id]: { ok: true, text: message },
      }));
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'ACS server test failed.';
      setTestMessageById(prev => ({
        ...prev,
        [id]: { ok: false, text: message },
      }));
    } finally {
      setTestingId(null);
    }
  }

  return (
    <Screen
      title="ACS Setup"
      subtitle="ACS servers that l2sACS reads routers (CPEs) from. Devices are copied here every few minutes and linked to their ONU on the OLT.">
      <View style={styles.toolbar}>
        <Pressable
          onPress={() =>
            toast('Add ACS server is not available in the app yet')
          }
          style={styles.addAcsBtn}>
          <Text style={styles.addAcsText}>+ Add ACS server</Text>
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
        </Pressable>
      </View>

      {loading && rows.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.centerText}>Loading ACS servers…</Text>
        </View>
      ) : error && rows.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => load()} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : rows.length === 0 ? (
        <Text style={styles.emptyAcs}>No ACS servers yet.</Text>
      ) : (
        rows.map((row, index) => {
          const id = String(row.id ?? index);
          const testing = testingId === id;
          const testResult = testMessageById[id];
          return (
            <View key={id} style={styles.acsServerCard}>
              <View style={styles.acsServerTop}>
                <Text style={styles.acsIndex}>#{index + 1}</Text>
                <Text style={styles.acsName} numberOfLines={1}>
                  {row.name || 'ACS server'}
                </Text>
                <Pill
                  label={
                    String(row.status || '').toLowerCase() === 'active'
                      ? 'Active'
                      : String(row.status || '—')
                  }
                  tone={
                    String(row.status || '').toLowerCase() === 'active'
                      ? 'good'
                      : 'muted'
                  }
                />
              </View>
              <Text style={styles.acsFieldLabel}>NBI URL</Text>
              <Text style={styles.acsUrl}>{row.nbi_url || '—'}</Text>
              <View style={styles.acsMetaRow}>
                <View style={styles.acsMeta}>
                  <Text style={styles.acsFieldLabel}>Devices</Text>
                  <Text style={styles.acsMetaValue}>
                    {row.devices != null && row.devices !== ''
                      ? String(row.devices)
                      : '—'}
                  </Text>
                </View>
                <View style={[styles.acsMeta, { flex: 2 }]}>
                  <Text style={styles.acsFieldLabel}>Last sync</Text>
                  <Text style={styles.acsMetaValue}>
                    {row.last_sync || '—'}
                  </Text>
                </View>
              </View>
              {row.last_sync_msg ? (
                <Text style={styles.acsSyncMsg}>{row.last_sync_msg}</Text>
              ) : null}
              <View style={styles.acsActions}>
                <Pressable
                  onPress={() => runTest(row)}
                  disabled={testingId != null}
                  style={styles.acsActionBtn}
                  hitSlop={6}>
                  {testing ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <Icon name="wifi" size={18} color={colors.primary} />
                  )}
                </Pressable>
              </View>
              {testResult ? (
                <Text
                  style={[
                    styles.testResult,
                    testResult.ok
                      ? styles.testResultOk
                      : styles.testResultBad,
                  ]}>
                  {testResult.text}
                </Text>
              ) : null}
            </View>
          );
        })
      )}
    </Screen>
  );
}

export function OltSetupScreen() {
  const { toast } = useAppState();
  const [ip, setIp] = useState('10.20.4.11');
  const [brand, setBrand] = useState('VSOL');
  const [community, setCommunity] = useState('public');
  return (
    <Screen title="OLT setup" subtitle="Add OLTs and SNMP access">
      {olts.map(olt => (
        <Card key={olt.id}>
          <Text style={styles.title}>{olt.name}</Text>
          <Kv label="Brand" value={olt.brand} />
          <Kv label="IP" value={olt.ip} />
          <Kv label="SNMP" value="v2c · port 161" />
        </Card>
      ))}
      <Card>
        <Text style={styles.title}>Add OLT</Text>
        <Field label="OLT brand" value={brand} onChangeText={setBrand} />
        <Field label="OLT IP address" value={ip} onChangeText={setIp} />
        <Field label="SNMP community" value={community} onChangeText={setCommunity} />
        <Button label="Save" onPress={() => toast(`OLT ${ip} saved on this phone`)} />
      </Card>
    </Screen>
  );
}

export function SwitchSetupScreen() {
  const { toast } = useAppState();
  const [ip, setIp] = useState('10.20.1.9');
  const [community, setCommunity] = useState('public');
  return (
    <Screen title="Switch setup" subtitle="Add managed switches (SNMP)">
      {switches.map(item => (
        <Card key={item.id}>
          <Text style={styles.title}>{item.name}</Text>
          <Kv label="IP" value={item.ip} />
          <Kv label="Model" value={item.model} />
        </Card>
      ))}
      <Card>
        <Text style={styles.title}>Add switch</Text>
        <Field label="Switch IP address" value={ip} onChangeText={setIp} />
        <Field label="SNMP community" value={community} onChangeText={setCommunity} />
        <Text style={styles.note}>Traps are matched to the switch by this IP too.</Text>
        <Button label="Save" onPress={() => toast(`Switch ${ip} saved on this phone`)} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  refresh: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  refreshText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  addAcsBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  addAcsText: {
    color: colors.white,
    fontWeight: '800',
    fontSize: 13,
  },
  emptyAcs: {
    color: colors.muted,
    textAlign: 'center',
    paddingVertical: 28,
    fontWeight: '600',
  },
  acsServerCard: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    marginBottom: 12,
  },
  acsServerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  acsIndex: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  acsName: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
    flex: 1,
  },
  acsFieldLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  acsUrl: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 2,
    marginBottom: 10,
  },
  acsMetaRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
  },
  acsMeta: { flex: 1 },
  acsMetaValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
  acsSyncMsg: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 10,
  },
  acsActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    paddingTop: 10,
  },
  acsActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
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
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    marginTop: 8,
    marginBottom: 10,
  },
  modeCard: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    marginBottom: 10,
  },
  modeCardOn: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  modeDim: { opacity: 0.72 },
  modeHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  modeTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
    flex: 1,
  },
  modeHelp: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  locked: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 10,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    marginBottom: 12,
    gap: 10,
  },
  fieldLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  urlBox: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#f7f9f8',
  },
  urlText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  testBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.white,
  },
  testText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 13,
  },
  testResult: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
    marginTop: 2,
  },
  testResultOk: {
    color: colors.good,
  },
  testResultBad: {
    color: colors.bad,
  },
  acsCount: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  openAcsBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.white,
    marginTop: 4,
  },
  openAcsText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 13,
  },
  retentionCard: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    marginBottom: 20,
    marginTop: 4,
  },
  retentionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  retentionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  retentionIntro: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 12,
  },
  retentionRow: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  retentionBody: { flex: 1 },
  retentionLabel: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  retentionHelp: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
  },
  retentionMeta: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 6,
    fontWeight: '600',
  },
  retentionInputCol: {
    alignItems: 'center',
    width: 64,
  },
  retentionInput: {
    width: 56,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 8,
    textAlign: 'center',
    color: colors.text,
    fontWeight: '800',
    backgroundColor: '#f7f9f8',
  },
  retentionUnit: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 4,
  },
  lastRun: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 8,
  },
  retentionActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 12,
    marginTop: 14,
  },
  defaultsBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  defaultsText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 14,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  saveText: {
    color: colors.white,
    fontWeight: '800',
    fontSize: 14,
  },
  title: { color: colors.text, fontWeight: '700', fontSize: 15, marginBottom: 6 },
  note: { color: colors.muted, fontSize: 13, marginBottom: 12 },
  heading: { color: colors.text, fontWeight: '700', marginBottom: 8, marginTop: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  gap: { height: 8 },
});
