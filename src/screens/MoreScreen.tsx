import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Screen } from '../components/Screen';
import { MenuRow, Section } from '../components/ui';
import type { IconName } from '../components/Icon';
import { operator } from '../data/mock';
import { useNav } from '../navigation/useNav';
import type { RootStackParamList } from '../navigation/types';
import { useAppState } from '../state';
import { colors } from '../theme';
import { can } from '../utils/access';

type Row = {
  icon: IconName;
  title: string;
  hint: string;
  perm?: string;
  onPress: () => void;
};

export function MoreScreen() {
  const navigation = useNav();
  const { auth, access, acsUrl, signOut, setCpePreset } = useAppState();
  const [signingOut, setSigningOut] = useState(false);
  const accountHint = auth?.username || operator.admin;

  /** Show item when permitted, or when access catalog is not loaded yet. */
  function allowed(perm?: string) {
    if (!perm) {
      return true;
    }
    if (access?.superadmin) {
      return true;
    }
    if (!access?.catalog?.length) {
      return true;
    }
    return can(access, perm);
  }

  function goTab(name: keyof RootStackParamList) {
    if (name === 'Cpes') {
      setCpePreset('all');
    }
    navigation.reset({ index: 0, routes: [{ name }] });
  }

  function go(name: keyof RootStackParamList) {
    navigation.navigate(name as never);
  }

  async function handleSignOut() {
    if (signingOut) {
      return;
    }
    setSigningOut(true);
    try {
      await signOut();
      navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
    } finally {
      setSigningOut(false);
    }
  }

  // Only live modules for now. Add rows back as each module ships.
  const menu: Row[] = [
    {
      icon: 'olt',
      title: 'OLTs',
      hint: 'OLT list, reachability and load',
      perm: 'olt.view',
      onPress: () => goTab('Olts'),
    },
    {
      icon: 'switch',
      title: 'Switches',
      hint: 'Managed switches and MAC search',
      perm: 'olt.view',
      onPress: () => go('SwitchList'),
    },
    {
      icon: 'chart',
      title: 'Reports',
      hint: 'Alert delivery and other ACS reports',
      onPress: () => go('Reports'),
    },
    {
      icon: 'settings',
      title: 'Support',
      hint: 'Setup, ACS servers and poll health',
      onPress: () => go('Support'),
    },
  ];

  const visibleMenu = menu.filter(row => allowed(row.perm));

  return (
    <Screen
      title="More"
      subtitle={`${auth?.username || operator.adminName} · ${operator.name}`}
      tab="More">
      <Section title="Menu" />
      {visibleMenu.map(row => (
        <MenuRow
          key={row.title}
          icon={row.icon}
          title={row.title}
          hint={row.hint}
          onPress={row.onPress}
        />
      ))}

      <Section title="Account" />
      <MenuRow
        icon="lock"
        title="Change password"
        hint="Current password, then a new one"
        onPress={() => go('ChangePassword')}
      />
      <MenuRow
        icon="logout"
        title={signingOut ? 'Signing out…' : 'Sign out'}
        hint={accountHint}
        onPress={handleSignOut}
      />
      <Text style={styles.foot}>
        {acsUrl
          ? `API host ${acsUrl}`
          : 'Mockup pages. Actions stay on this phone.'}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  foot: { color: colors.muted, fontSize: 12, marginTop: 8 },
});
