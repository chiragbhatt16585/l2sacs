import React from 'react';
import { Screen } from '../components/Screen';
import { MenuRow, Section } from '../components/ui';
import { useNav } from '../navigation/useNav';

export function ReportsScreen() {
  const navigation = useNav();

  return (
    <Screen
      title="Reports"
      subtitle="Delivery and operational reports from the ACS.">
      <Section title="Available reports" />
      <MenuRow
        icon="mail"
        title="Alert Delivery"
        hint="Every alert message sent per channel and recipient"
        onPress={() => navigation.navigate('Delivery')}
      />
      <MenuRow
        icon="activity"
        title="CPE Task Log"
        hint="Changes and actions sent to routers"
        onPress={() => navigation.navigate('Tasks')}
      />
    </Screen>
  );
}
