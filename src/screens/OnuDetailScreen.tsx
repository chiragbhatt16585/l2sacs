import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { Screen } from '../components/Screen';
import { Button, Card, Kv, Pill } from '../components/ui';
import { dbm, oltById, onus, rxTone } from '../data/mock';
import type { RootStackParamList } from '../navigation/types';
import { useAppState } from '../state';
import { colors } from '../theme';

export function OnuDetailScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'OnuDetail'>>();
  const onu = onus.find(item => item.id === route.params.id);
  const { toast } = useAppState();

  if (!onu) {
    return (
      <Screen title="ONU">
        <Text style={styles.missing}>ONU not found in the mock catalog.</Text>
      </Screen>
    );
  }

  const olt = oltById(onu.oltId);
  return (
    <Screen title={onu.name} subtitle={onu.serial}>
      <Pill
        label={onu.status === 'online' ? 'Online' : 'Offline'}
        tone={onu.status === 'online' ? 'good' : 'bad'}
      />
      <Text style={styles.rx}>RX {dbm(onu.rx)}</Text>
      <Button
        label="Poll now"
        icon="refresh"
        tone="ghost"
        onPress={() => toast(`Poll queued for ${onu.name}`)}
      />
      <Card>
        <Text style={styles.block}>Signal</Text>
        <Kv label="RX at ONU" value={dbm(onu.rx)} />
        <Kv label="ONU transmit" value={dbm(onu.tx)} />
        <Kv label="Quality" value={labelFor(rxTone(onu.rx))} />
        <Kv label="Fiber distance" value={onu.distance} />
      </Card>
      <Card>
        <Text style={styles.block}>Device</Text>
        <Kv label="Model" value={onu.model} />
        <Kv label="Type" value={onu.type} />
        <Kv label="MAC" value={onu.mac} />
        <Kv label="OLT" value={olt ? `${olt.name} · ${olt.ip}` : '—'} />
        <Kv label="PON / index" value={`${onu.pon} · ${onu.index}`} />
      </Card>
      <Card>
        <Text style={styles.block}>Optics</Text>
        <Kv label="Temperature" value={onu.temp == null ? '—' : `${onu.temp} °C`} />
        <Kv label="Supply voltage" value={onu.voltage} />
        <Kv label="TX bias" value={onu.bias} />
        <Kv label="Online for" value={onu.since} />
        <Kv label="Last went down" value={onu.lastDown} />
      </Card>
    </Screen>
  );
}

function labelFor(tone: string) {
  if (tone === 'good') {
    return 'Good';
  }
  if (tone === 'warn') {
    return 'Weak';
  }
  if (tone === 'bad') {
    return 'Poor';
  }
  return 'No reading';
}

const styles = StyleSheet.create({
  rx: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '700',
    marginVertical: 10,
  },
  block: { color: colors.text, fontWeight: '700', marginBottom: 4 },
  missing: { color: colors.muted },
});
