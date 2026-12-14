import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { useNav } from '../navigation/useNav';
import { useAppState } from '../state';
import { colors } from '../theme';
import { normalizeServerUrl } from '../utils/serverUrl';

export function ServerScreen() {
  const navigation = useNav();
  const { acsUrl, setAcsUrl, auth, signOut } = useAppState();
  const [value, setValue] = useState(acsUrl);
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function continueToLogin() {
    const next = normalizeServerUrl(value);
    if (!next) {
      setError('Enter the ACS address, for example acs.dnainfotel.com');
      return;
    }

    setError('');
    setSaving(true);
    try {
      if (auth && acsUrl && acsUrl !== next) {
        await signOut();
      }
      await setAcsUrl(next);
      navigation.navigate('Login');
    } catch {
      setError('Could not save the server address on this phone.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={colors.primary}
        translucent={Platform.OS === 'android'}
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        bounces={false}>
        <SafeAreaView edges={['top']} style={styles.hero}>
          <View style={styles.orb} />
          <View style={styles.orbSmall} />
          <Image
            source={require('../assets/l2s-acs-logo.png')}
            style={styles.logo}
            resizeMode="contain"
            accessibilityLabel="L2S ACS"
          />
          <Text style={styles.heroLine}>Connect to your ACS</Text>
        </SafeAreaView>

        <View style={styles.sheet}>
          <Text style={styles.heading}>ACS address</Text>
          <Text style={styles.lead}>
            Enter the URL of the Auto Configuration Server before you sign in.
            APIs will use this host for every request.
          </Text>

          <Text style={styles.label}>Server URL</Text>
          <View style={[styles.field, focused && styles.fieldOn]}>
            <View style={styles.iconWrap}>
              <Icon name="olt" size={18} color={colors.primary} />
            </View>
            <TextInput
              value={value}
              onChangeText={setValue}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              placeholder="acs.dnainfotel.com"
              placeholderTextColor="#98a2b3"
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              editable={!saving}
              style={styles.input}
            />
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            onPress={continueToLogin}
            disabled={saving}
            style={({ pressed }) => [
              styles.button,
              (pressed || saving) && styles.pressed,
            ]}>
            {saving ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <>
                <Text style={styles.buttonText}>Continue</Text>
                <Icon name="chevron" size={20} color={colors.white} />
              </>
            )}
          </Pressable>

          {/* <SafeAreaView edges={['bottom']} style={styles.footer}>
            <View style={styles.dot} />
            <Text style={styles.mock}>
              Saved on this phone · used as https://host/l2s/api/…
            </Text>
          </SafeAreaView> */}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.primary },
  scroll: { flexGrow: 1 },
  hero: {
    backgroundColor: colors.primary,
    paddingHorizontal: 28,
    paddingBottom: 56,
    overflow: 'hidden',
  },
  orb: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(255,255,255,0.16)',
    top: -70,
    right: -50,
  },
  orbSmall: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.2)',
    bottom: 10,
    left: -40,
  },
  logo: {
    width: 220,
    height: 56,
    marginTop: 12,
    marginLeft: -6,
  },
  heroLine: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
    marginTop: 8,
  },
  sheet: {
    flexGrow: 1,
    marginTop: -28,
    backgroundColor: colors.white,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 24,
    paddingTop: 28,
  },
  heading: {
    fontSize: 30,
    fontWeight: '700',
    color: '#14181f',
    letterSpacing: -0.4,
  },
  lead: {
    marginTop: 8,
    marginBottom: 22,
    color: '#667085',
    fontSize: 15,
    lineHeight: 22,
  },
  label: {
    color: '#344054',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#f4f7fb',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#e7edf5',
    paddingHorizontal: 12,
    marginBottom: 16,
    minHeight: 56,
  },
  fieldOn: {
    borderColor: colors.primary,
    backgroundColor: '#f8fbff',
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    height: 48,
    color: colors.text,
    fontSize: 16,
  },
  error: {
    color: colors.bad,
    marginTop: -6,
    marginBottom: 12,
    fontSize: 13,
    fontWeight: '600',
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 16,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
  },
  pressed: { opacity: 0.92 },
  buttonText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 22,
    paddingBottom: 8,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#d63031',
  },
  mock: {
    color: '#98a2b3',
    fontSize: 12,
    fontWeight: '600',
  },
});
