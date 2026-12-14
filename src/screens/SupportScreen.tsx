import React from 'react';
import { Screen } from '../components/Screen';
import { MenuRow, Section } from '../components/ui';
import { useNav } from '../navigation/useNav';

export function SupportScreen() {
  const navigation = useNav();

  return (
    <Screen
      title="Support"
      subtitle="Setup, ACS servers and poll health.">
      <Section title="Support" />
      <MenuRow
        icon="settings"
        title="Setup"
        hint="L2S mode, API URL and ACS servers"
        onPress={() => navigation.navigate('Setup')}
      />
      <MenuRow
        icon="devices"
        title="ACS Setup"
        hint="NBI servers the routers inform"
        onPress={() => navigation.navigate('AcsSetup')}
      />
      <MenuRow
        icon="activity"
        title="Poll Health"
        hint="Ping, sync and traps for OLTs and switches"
        onPress={() => navigation.navigate('PollHealth')}
      />
    </Screen>
  );
}
