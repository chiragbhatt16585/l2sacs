import React, { useEffect, useState } from 'react';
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
import { login } from '../api/auth';
import { ApiError } from '../api/client';
import { Icon } from '../components/Icon';
import { useNav } from '../navigation/useNav';
import { useAppState } from '../state';
import { colors } from '../theme';
import { getSavedCredentials } from '../utils/storage';

export function LoginScreen() {
  const navigation = useNav();
  const { acsUrl, setSession } = useAppState();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focus, setFocus] = useState<'user' | 'pass' | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const creds = await getSavedCredentials();
      if (cancelled || !creds) {
        return;
      }
      setUsername(creds.username);
      setPassword(creds.password);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function signIn() {
    if (!acsUrl) {
      setError('Set the ACS server address first.');
      return;
    }
    if (!username.trim() || !password) {
      setError('Enter your username and password.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const result = await login(username, password);
      setSession(
        { username: result.username, token: result.token },
        result.access,
      );
      navigation.reset({ index: 0, routes: [{ name: 'Dashboard' }] });
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Login failed. Please try again.';
      setError(message);
    } finally {
      setLoading(false);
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
          />
          <Text style={styles.heroLine} numberOfLines={1}>
            {acsUrl || 'ACS server'}
          </Text>
        </SafeAreaView>

        <View style={styles.sheet}>
          <Text style={styles.heading}>Welcome back</Text>
          <Text style={styles.lead}>
            Sign in with your L2S Radius login to manage routers, ONUs and OLTs.
          </Text>

          <Text style={styles.label}>Username or email</Text>
          <View style={[styles.field, focus === 'user' && styles.fieldOn]}>
            <View style={styles.iconWrap}>
              <Icon name="person" size={18} color={colors.primary} />
            </View>
            <TextInput
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
              placeholder="noc@dnainfotel"
              placeholderTextColor="#98a2b3"
              onFocus={() => setFocus('user')}
              onBlur={() => setFocus(null)}
              style={styles.input}
            />
          </View>

          <Text style={styles.label}>Password</Text>
          <View style={[styles.field, focus === 'pass' && styles.fieldOn]}>
            <View style={styles.iconWrap}>
              <Icon name="lock" size={18} color={colors.primary} />
            </View>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              editable={!loading}
              placeholder="Your Radius password"
              placeholderTextColor="#98a2b3"
              onFocus={() => setFocus('pass')}
              onBlur={() => setFocus(null)}
              onSubmitEditing={signIn}
              style={styles.input}
            />
            <Pressable
              onPress={() => setShowPassword(value => !value)}
              hitSlop={8}
              accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}>
              <Icon
                name={showPassword ? 'eye' : 'eyeOff'}
                size={20}
                color="#667085"
              />
            </Pressable>
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            onPress={signIn}
            disabled={loading}
            style={({ pressed }) => [
              styles.button,
              (pressed || loading) && styles.pressed,
            ]}>
            {loading ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <>
                <Text style={styles.buttonText}>Sign in</Text>
                <Icon name="chevron" size={20} color={colors.white} />
              </>
            )}
          </Pressable>

          <Pressable
            onPress={() => navigation.navigate('Server')}
            disabled={loading}
            style={styles.change}>
            <Text style={styles.changeText}>Change ACS address</Text>
          </Pressable>

          <SafeAreaView edges={['bottom']} style={styles.footerSpacer} />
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
  change: { alignItems: 'center', marginTop: 16 },
  changeText: { color: colors.primary, fontSize: 14, fontWeight: '700' },
  footerSpacer: {
    marginTop: 22,
    paddingBottom: 8,
  },
});
