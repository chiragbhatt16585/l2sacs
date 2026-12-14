import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  formatSeverityLabel,
  getEventDefinitions,
  severityTone,
  type EventDefinition,
} from '../api/alerts';
import { ApiError } from '../api/client';
import { Icon } from '../components/Icon';
import { Screen } from '../components/Screen';
import { Button, Card, Field, Kv, Pill } from '../components/ui';
import { adminSeed, type Admin } from '../data/mock';
import { useAppState } from '../state';
import { colors } from '../theme';

export function AlertRulesScreen() {
  const { toast } = useAppState();
  const [rules, setRules] = useState<EventDefinition[]>([]);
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
        const next = await getEventDefinitions();
        setRules(next);
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not load alert rules.';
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

  return (
    <Screen title="Alert rules" subtitle="When to raise an alert">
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

      {loading && rules.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.centerText}>Loading rules…</Text>
        </View>
      ) : error && rules.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => load()} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <Text style={styles.countLine}>{rules.length} rules</Text>
          {rules.map(rule => {
            const enabled = Number(rule.enabled) === 1;
            const channels = (rule.channels || []).join(', ') || '—';
            return (
              <Card key={String(rule.id || rule.event_key)}>
                <View style={styles.row}>
                  <Text style={styles.title}>{rule.name || rule.event_key}</Text>
                  <Pill
                    label={formatSeverityLabel(rule.severity)}
                    tone={severityTone(rule.severity)}
                  />
                </View>
                <Text style={styles.note}>{rule.description || '—'}</Text>
                <Kv label="Device" value={String(rule.device_type || '—')} />
                <Kv label="Open" value={String(rule.open_count ?? 0)} />
                <Kv label="Channels" value={channels} />
                <Kv
                  label="Auto-resolve"
                  value={
                    String(rule.resolve_alert || '').toLowerCase() === 'yes'
                      ? 'Yes'
                      : 'No'
                  }
                />
                <View style={styles.ruleFoot}>
                  <Pill
                    label={enabled ? 'On' : 'Off'}
                    tone={enabled ? 'good' : 'muted'}
                  />
                </View>
              </Card>
            );
          })}
        </>
      )}
    </Screen>
  );
}

export function AlertChannelsScreen() {
  const { toast } = useAppState();
  const [token, setToken] = useState('');
  const [chats, setChats] = useState('-100123450001');
  const [host, setHost] = useState('smtp.dnainfotel.example');
  const [recipients, setRecipients] = useState('noc@dnainfotel.example');
  return (
    <Screen title="Alert channels" subtitle="Telegram and email delivery">
      <Card>
        <View style={styles.row}>
          <Text style={styles.title}>Telegram alerts</Text>
          <Pill label="Needs a bot token" tone="warn" />
        </View>
        <Field label="Bot token" value={token} onChangeText={setToken} placeholder="123456:ABC-DEF…" secure />
        <Field label="Chat IDs" value={chats} onChangeText={setChats} />
        <Text style={styles.note}>One per line. Group IDs start with -100. They must open the bot and press Start.</Text>
        <Button label="Save Telegram" onPress={() => toast(token ? 'Telegram channel saved' : 'Needs a bot token and chat')} />
      </Card>
      <Card>
        <View style={styles.row}>
          <Text style={styles.title}>Email alerts</Text>
          <Pill label="Ready" tone="good" />
        </View>
        <Field label="SMTP host" value={host} onChangeText={setHost} />
        <Field label="Send to" value={recipients} onChangeText={setRecipients} />
        <Button label="Send test" tone="ghost" onPress={() => toast('Test email queued · mock')} />
      </Card>
    </Screen>
  );
}

export function EscalationScreen() {
  const { toast } = useAppState();
  return (
    <Screen title="Escalation" subtitle="Who gets each alert, and who next">
      <Card>
        <Text style={styles.title}>NOC desk</Text>
        <Kv label="Telegram" value="NOC Thane" />
        <Kv label="Email" value="noc@dnainfotel.example" />
        <Kv label="Gets alerts" value="Critical, Warning" />
      </Card>
      <Card>
        <Text style={styles.title}>Levels</Text>
        <Kv label="At once" value="NOC desk" />
        <Kv label="After 15 min" value="Franchisee on call" />
        <Kv label="After 30 min" value="City manager" />
        <Text style={styles.note}>If nobody acknowledges, the next level is notified.</Text>
        <Button label="Save levels" onPress={() => toast('Escalation saved on this phone')} />
      </Card>
    </Screen>
  );
}

export function AdminsScreen() {
  const { toast } = useAppState();
  const [admins, setAdmins] = useState<Admin[]>(adminSeed);
  const [login, setLogin] = useState('');
  const [name, setName] = useState('');

  return (
    <Screen title="Admins" subtitle="Who can log in and what they may do">
      <Card>
        <Text style={styles.title}>Add admin</Text>
        <Field label="Login ID" value={login} onChangeText={setLogin} placeholder="e.g. noc.rahul" />
        <Field label="Name" value={name} onChangeText={setName} />
        <Button
          label="Add admin"
          onPress={() => {
            if (!login.trim() || !name.trim()) {
              toast('Login ID and name are required');
              return;
            }
            setAdmins(current => [
              {
                id: login.trim(),
                login: login.trim(),
                name: name.trim(),
                email: `${login.trim()}@dnainfotel.example`,
                mobile: '—',
                role: 'Admin',
                active: true,
              },
              ...current,
            ]);
            setLogin('');
            setName('');
            toast('Admin saved on this phone');
          }}
        />
      </Card>
      {admins.map(admin => (
        <Card key={admin.id}>
          <View style={styles.row}>
            <Text style={styles.title}>{admin.name}</Text>
            <Pill label={admin.active ? 'Active' : 'Disabled'} tone={admin.active ? 'good' : 'muted'} />
          </View>
          <Kv label="Login" value={admin.login} />
          <Kv label="Role" value={admin.role === 'SuperAdmin' ? 'Everything, including Setup' : 'Admin'} />
          <Kv label="Email" value={admin.email} />
          <Pressable
            onPress={() => {
              setAdmins(current =>
                current.map(item =>
                  item.id === admin.id ? { ...item, active: !item.active } : item,
                ),
              );
              toast(admin.active ? `${admin.login} disabled` : `${admin.login} enabled`);
            }}>
            <Text style={styles.link}>{admin.active ? 'Disable' : 'Enable'}</Text>
          </Pressable>
        </Card>
      ))}
    </Screen>
  );
}

export function ChangePasswordScreen() {
  const { toast } = useAppState();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');

  function save() {
    if (!current || !next) {
      toast('Enter the current password and a new one');
      return;
    }
    if (next.length < 8) {
      toast('New password needs at least 8 characters');
      return;
    }
    if (next !== confirm) {
      toast('New password and confirmation do not match');
      return;
    }
    setCurrent('');
    setNext('');
    setConfirm('');
    toast('Password changed on this phone');
  }

  return (
    <Screen title="Change password" subtitle="noc.demo">
      <Card>
        <Field label="Current password" value={current} onChangeText={setCurrent} secure />
        <Field label="New password" value={next} onChangeText={setNext} placeholder="at least 8 characters" secure />
        <Field label="Confirm new password" value={confirm} onChangeText={setConfirm} secure />
        <Button label="Change password" icon="lock" onPress={save} />
      </Card>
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
  countLine: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  ruleFoot: { marginTop: 8 },
  title: { color: colors.text, fontWeight: '700', fontSize: 15, flex: 1 },
  note: { color: colors.muted, fontSize: 13, marginVertical: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 },
  link: { color: colors.primary, fontWeight: '700', marginTop: 8 },
});
