import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Screen } from '../components/Screen';
import { Card, Pill, SearchField } from '../components/ui';
import { dbm, oltById, onus, rxTone } from '../data/mock';
import { useNav } from '../navigation/useNav';
import { colors } from '../theme';

export function OnuListScreen() {
  const navigation = useNav();
  const [query, setQuery] = useState('');
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return onus.filter(onu =>
      !q
        ? true
        : [onu.name, onu.serial, onu.mac, onu.model].join(' ').toLowerCase().includes(q),
    );
  }, [query]);

  return (
    <Screen title="ONUs" subtitle="Optical network units">
      <SearchField
        value={query}
        onChangeText={setQuery}
        placeholder="Username, MAC or serial"
      />
      {rows.map(onu => {
        const olt = oltById(onu.oltId);
        return (
          <Pressable
            key={onu.id}
            onPress={() => navigation.navigate('OnuDetail', { id: onu.id })}>
            <Card>
              <View style={styles.row}>
                <Text style={styles.name}>{onu.name}</Text>
                <Pill
                  label={onu.status === 'online' ? 'Online' : 'Offline'}
                  tone={onu.status === 'online' ? 'good' : 'bad'}
                />
              </View>
              <Text style={styles.meta}>
                {onu.model} · {olt?.name} · {onu.pon}
              </Text>
              <Text style={[styles.rx, { color: rxColor(onu.rx) }]}>
                RX {dbm(onu.rx)} · TX {dbm(onu.tx)} · {onu.distance}
              </Text>
            </Card>
          </Pressable>
        );
      })}
    </Screen>
  );
}

function rxColor(rx: number | null) {
  const tone = rxTone(rx);
  if (tone === 'bad') {
    return colors.bad;
  }
  if (tone === 'warn') {
    return colors.warn;
  }
  if (tone === 'good') {
    return colors.good;
  }
  return colors.muted;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  name: { color: colors.text, fontWeight: '700', fontSize: 16, flex: 1 },
  meta: { color: colors.muted, marginTop: 4, fontSize: 12 },
  rx: { marginTop: 8, fontSize: 13, fontWeight: '700' },
});
