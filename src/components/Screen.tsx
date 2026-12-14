import React, { useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Icon, type IconName } from './Icon';
import { resetToLogin } from '../navigation/ref';
import type { RootStackParamList, TabName } from '../navigation/types';
import { useAppState } from '../state';
import { colors } from '../theme';
import { topSafePad } from '../utils/safeArea';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function Screen({
  title,
  subtitle,
  tab,
  children,
  footer,
  hideTitle = false,
}: {
  title: string;
  subtitle?: string;
  tab?: TabName;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Skip the large page title when the screen already has its own hero heading. */
  hideTitle?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { auth, signOut } = useAppState();
  const [signingOut, setSigningOut] = useState(false);
  const showBack = tab ? false : navigation.canGoBack();
  const showLogout = Boolean(auth?.token);

  async function handleLogout() {
    if (signingOut) {
      return;
    }
    setSigningOut(true);
    try {
      await signOut();
      resetToLogin();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={colors.primary}
        translucent={Platform.OS === 'android'}
      />
      {/* Blue extends under status bar; row sits below cutout like iOS */}
      <View
        style={[
          styles.header,
          { paddingTop: topSafePad(insets.top, Platform.OS === 'ios' ? 6 : 10) },
        ]}>
        <View style={styles.headerRow}>
          {showBack ? (
            <Pressable
              onPress={() => navigation.goBack()}
              hitSlop={10}
              style={styles.sideBtn}>
              <Icon name="back" color={colors.white} size={22} />
            </Pressable>
          ) : (
            <View style={styles.sideBtn} />
          )}
          <View style={styles.logoWrap} pointerEvents="none">
            <Image
              source={require('../assets/l2s-acs-logo.png')}
              style={styles.logo}
              resizeMode="contain"
              accessibilityLabel="L2S ACS"
            />
          </View>
          {showLogout ? (
            <Pressable
              onPress={handleLogout}
              disabled={signingOut}
              hitSlop={10}
              accessibilityLabel="Log out"
              style={[styles.sideBtn, signingOut && styles.sideBtnDisabled]}>
              <Icon name="logout" color="#ffffff" size={24} bold />
            </Pressable>
          ) : (
            <View style={styles.sideBtn} />
          )}
        </View>
      </View>
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled">
        {hideTitle ? null : (
          <View style={styles.pageHead}>
            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.pageSub}>{subtitle}</Text> : null}
          </View>
        )}
        {children}
      </ScrollView>
      {footer}
      {tab ? <TabBar active={tab} /> : null}
    </View>
  );
}

function formatAlertBadge(count: number) {
  if (count <= 0) {
    return '';
  }
  if (count > 9999) {
    return `${Math.floor(count / 1000)}k`;
  }
  return String(count);
}

function TabBar({ active }: { active: TabName }) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const route = useRoute();
  const { setCpePreset, openAlertCount } = useAppState();

  // Primary tabs stay short; full web nav (OLTs, Switches, ONUs, …) lives under More.
  const items: { name: TabName; label: string; icon: IconName; badge?: number }[] =
    [
      { name: 'Dashboard', label: 'Dashboard', icon: 'home' },
      { name: 'Cpes', label: 'CPEs', icon: 'router' },
      {
        name: 'Alerts',
        label: 'Alerts',
        icon: 'bell',
        badge: openAlertCount > 0 ? openAlertCount : undefined,
      },
      { name: 'More', label: 'More', icon: 'more' },
    ];

  return (
    <View style={[styles.tabs, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {items.map(item => {
        const on = route.name === item.name || active === item.name;
        const color = on ? colors.primary : colors.muted;
        const badgeLabel =
          item.badge != null ? formatAlertBadge(item.badge) : '';
        return (
          <Pressable
            key={item.name}
            style={styles.tab}
            onPress={() => {
              if (route.name === item.name) {
                return;
              }
              if (item.name === 'Cpes') {
                setCpePreset('all');
              }
              navigation.reset({ index: 0, routes: [{ name: item.name }] });
            }}>
            <Icon name={item.icon} color={color} size={22} />
            <View style={styles.tabLabelRow}>
              <Text style={[styles.tabLabel, { color }]}>{item.label}</Text>
              {badgeLabel ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{badgeLabel}</Text>
                </View>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
  },
  sideBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  sideBtnDisabled: { opacity: 0.55 },
  logoWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 168,
    height: 36,
  },
  pageHead: { marginBottom: 14 },
  title: { color: colors.text, fontSize: 26, fontWeight: '700' },
  pageSub: { color: colors.muted, fontSize: 14, marginTop: 2 },
  body: { padding: 16, paddingBottom: 28 },
  tabs: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 6,
  },
  tab: { flex: 1, alignItems: 'center', gap: 2 },
  tabLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
  },
  tabLabel: { fontSize: 11, fontWeight: '700' },
  badge: {
    minWidth: 18,
    height: 16,
    borderRadius: 999,
    backgroundColor: colors.bad,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  badgeText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '800',
  },
});
