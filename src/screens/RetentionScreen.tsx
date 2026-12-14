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
  getRetention,
  retentionMetaLine,
  retentionValuesMap,
  type RetentionInfo,
} from '../api/setup';
import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { useAppState } from '../state';
import { colors } from '../theme';

export function RetentionScreen() {
  const { toast } = useAppState();
  const [data, setData] = useState<RetentionInfo | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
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
        const next = await getRetention();
        setData(next);
        setValues(retentionValuesMap(next.settings));
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not load retention settings.';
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

  function applyDefaults() {
    if (!data) {
      return;
    }
    const next: Record<string, string> = {};
    data.settings.forEach(item => {
      next[item.name] = String(item.default ?? 0);
    });
    setValues(next);
    toast('Defaults filled in — save is not wired yet');
  }

  return (
    <Screen
      title="Data retention"
      subtitle="How long l2sACS keeps history. 0 = keep for ever.">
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
          <Text style={styles.centerText}>Loading retention…</Text>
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
          <View style={styles.introCard}>
            <Text style={styles.introText}>
              Every night the cleanup job deletes what is older. Open alerts and
              waiting router tasks are never removed.
            </Text>
          </View>

          {data.settings.map(item => (
            <View key={item.name} style={styles.row}>
              <View style={styles.rowBody}>
                <Text style={styles.label}>{item.label || item.name}</Text>
                {item.help ? (
                  <Text style={styles.help}>{item.help}</Text>
                ) : null}
                <Text style={styles.meta}>
                  {retentionMetaLine(item, data.tables)}
                </Text>
              </View>
              <View style={styles.inputCol}>
                <TextInput
                  value={values[item.name] ?? ''}
                  onChangeText={text =>
                    setValues(prev => ({
                      ...prev,
                      [item.name]: text.replace(/[^0-9]/g, ''),
                    }))
                  }
                  keyboardType="number-pad"
                  style={styles.input}
                />
                <Text style={styles.unit}>{item.unit || 'days'}</Text>
              </View>
            </View>
          ))}

          {data.last_msg || data.last_run ? (
            <Text style={styles.lastRun}>
              {data.last_msg || `Last cleanup: ${data.last_run}`}
            </Text>
          ) : null}

          <View style={styles.actions}>
            <Pressable onPress={applyDefaults} style={styles.defaultsBtn}>
              <Text style={styles.defaultsText}>Defaults</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                toast('Retention save API is not available in the app yet')
              }
              style={styles.saveBtn}>
              <Icon name="check" size={16} color={colors.white} />
              <Text style={styles.saveText}>Save</Text>
            </Pressable>
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 4,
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
  introCard: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    marginBottom: 12,
  },
  introText: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  row: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    marginBottom: 10,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  rowBody: { flex: 1 },
  label: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  help: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
  },
  meta: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 6,
    fontWeight: '600',
  },
  inputCol: {
    alignItems: 'center',
    width: 64,
  },
  input: {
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
  unit: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 4,
  },
  lastRun: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
    marginBottom: 12,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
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
});
