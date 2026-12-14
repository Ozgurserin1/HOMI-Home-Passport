
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import Feather from '@expo/vector-icons/Feather';

import { supabase } from './supabase';

const COLORS = {
  background: '#090713',
  card: '#181329',
  field: '#221A36',
  border: '#41315B',
  purple: '#B44DFF',
  lightPurple: '#DEB8FF',
  white: '#FFFFFF',
  muted: '#B0A8C2',
  green: '#41E89A',
};

export default function AccountScreen() {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);

  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;

        if (error) {
          console.warn('Session error:', error.message);
        }

        setSession(data?.session || null);
      })
      .catch((error) => {
        console.warn('Session error:', error);
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (active) {
          setSession(nextSession);
          setChecking(false);
        }
      }
    );

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function createAccount() {
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password || !confirmPassword) {
      Alert.alert(
        'Missing Information',
        'Please complete all fields.'
      );
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      Alert.alert(
        'Invalid Email',
        'Please enter a valid email address.'
      );
      return;
    }

    if (password.length < 6) {
      Alert.alert(
        'Password Too Short',
        'Please use at least 6 characters.'
      );
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert(
        'Passwords Do Not Match',
        'Please enter the same password twice.'
      );
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
      });

      if (error) {
        throw error;
      }

      setPassword('');
      setConfirmPassword('');

      if (data.session) {
        setSession(data.session);

        Alert.alert(
          'Account Created',
          'Your HOMI account is ready.'
        );
      } else {
        setMode('login');

        Alert.alert(
          'Check Your Email',
          'If registration is available for this address, a confirmation email will be sent. Open the email and confirm your account before logging in.'
        );
      }
    } catch (error) {
      Alert.alert(
        'Sign Up Failed',
        error.message || 'Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function logIn() {
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      Alert.alert(
        'Missing Information',
        'Please enter your email and password.'
      );
      return;
    }

    setLoading(true);

    try {
      const { data, error } =
        await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

      if (error) {
        throw error;
      }

      setSession(data.session);
      setPassword('');
      setConfirmPassword('');
    } catch (error) {
      Alert.alert(
        'Login Failed',
        error.message || 'Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function logOut() {
    setLoading(true);

    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        throw error;
      }

      setSession(null);
      setPassword('');
      setConfirmPassword('');
      setMode('login');
    } catch (error) {
      Alert.alert(
        'Logout Failed',
        error.message || 'Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  function PrimaryButton({ title, onPress, secondary }) {
    return (
      <Pressable
        disabled={loading}
        onPress={onPress}
        style={[
          styles.button,
          secondary && styles.secondaryButton,
          loading && { opacity: 0.6 },
        ]}
      >
        <Text style={styles.buttonText}>
          {title}
        </Text>
      </Pressable>
    );
  }

  if (checking) {
    return (
      <View style={styles.loadingPage}>
        <ActivityIndicator
          size="large"
          color={COLORS.purple}
        />
        <Text style={styles.loadingText}>
          Checking your account...
        </Text>
      </View>
    );
  }

  if (session?.user) {
    return (
      <ScrollView
        style={styles.root}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.eyebrow}>
          YOUR HOMI ACCOUNT
        </Text>

        <Text style={styles.title}>
          My Account
        </Text>

        <Text style={styles.subtitle}>
          Your personal HOMI profile.
        </Text>

        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {session.user.email
                ?.charAt(0)
                .toUpperCase() || 'H'}
            </Text>
          </View>

          <Text style={styles.welcome}>
            Welcome to HOMI
          </Text>

          <Text style={styles.emailText}>
            {session.user.email}
          </Text>

          <View style={styles.status}>
            <Feather name="check-circle" size={13} color={COLORS.green} />
            <Text style={styles.statusText}>Signed in</Text>
          </View>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>
            Account Information
          </Text>

          <Text style={styles.label}>
            Email Address
          </Text>

          <Text style={styles.value}>
            {session.user.email}
          </Text>

          <View style={styles.divider} />

          <Text style={styles.label}>
            Email Verification
          </Text>

          <Text style={styles.value}>
            {session.user.email_confirmed_at
              ? 'Verified'
              : 'Not yet verified'}
          </Text>
        </View>

        <Text style={styles.privacyNote}>
          Your existing items and receipts are
          currently stored on this device.
          Account-based cloud storage will be
          configured separately.
        </Text>

        <PrimaryButton
          title={loading ? 'Signing Out...' : 'Log Out'}
          onPress={logOut}
          secondary
        />
      </ScrollView>
    );
  }

  const registering = mode === 'signup';

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={
        Platform.OS === 'ios'
          ? 'padding'
          : undefined
      }
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>
          YOUR DIGITAL HOME
        </Text>

        <Text style={styles.title}>
          {registering
            ? 'Create Account'
            : 'Welcome Back'}
        </Text>

        <Text style={styles.subtitle}>
          {registering
            ? 'Create your personal HOMI account.'
            : 'Log in to your HOMI account.'}
        </Text>

        <View style={styles.formCard}>
          <Feather name="home" size={48} color={COLORS.purple} style={styles.formIcon} />

          <Text style={styles.formTitle}>
            {registering
              ? 'Join HOMI'
              : 'HOMI Account'}
          </Text>

          <Text style={styles.label}>
            Email Address
          </Text>

          <TextInput
            style={styles.input}
            placeholder="you@example.com"
            placeholderTextColor="#81768F"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
          />

          <Text style={styles.label}>
            Password
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Enter your password"
            placeholderTextColor="#81768F"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            textContentType={
              registering
                ? 'newPassword'
                : 'password'
            }
          />

          {registering && (
            <>
              <Text style={styles.label}>
                Confirm Password
              </Text>

              <TextInput
                style={styles.input}
                placeholder="Repeat your password"
                placeholderTextColor="#81768F"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="newPassword"
              />
            </>
          )}

          <PrimaryButton
            title={
              loading
                ? 'Please Wait...'
                : registering
                ? 'Create Account'
                : 'Log In'
            }
            onPress={
              registering
                ? createAccount
                : logIn
            }
          />

          <Pressable
            onPress={() => {
              setMode(
                registering ? 'login' : 'signup'
              );
              setPassword('');
              setConfirmPassword('');
            }}
            style={styles.switchButton}
          >
            <Text style={styles.switchText}>
              {registering
                ? 'Already have an account? '
                : "Don't have an account? "}
              <Text style={styles.switchLink}>
                {registering
                  ? 'Log In'
                  : 'Sign Up'}
              </Text>
            </Text>
          </Pressable>
        </View>

        <Text style={styles.privacyNote}>
          Email confirmation is required for new
          accounts. Password recovery and
          account-specific cloud storage will be
          added in later steps.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  content: {
    paddingHorizontal: 22,
    paddingTop: 20,
    paddingBottom: 38,
  },

  eyebrow: {
    color: COLORS.lightPurple,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 7,
  },

  title: {
    color: COLORS.white,
    fontSize: 29,
    fontWeight: '800',
  },

  subtitle: {
    color: COLORS.muted,
    fontSize: 13,
    marginTop: 7,
    marginBottom: 24,
  },

  formCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 21,
    padding: 20,
  },

  formIcon: {
    alignSelf: 'center',
  },

  formTitle: {
    color: COLORS.white,
    fontSize: 21,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 24,
  },

  label: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },

  input: {
    backgroundColor: COLORS.field,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    color: COLORS.white,
    fontSize: 14,
    paddingHorizontal: 14,
    height: 49,
    marginBottom: 18,
  },

  button: {
    minHeight: 51,
    backgroundColor: COLORS.purple,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    marginTop: 8,
  },

  secondaryButton: {
    backgroundColor: COLORS.field,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  buttonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '800',
  },

  switchButton: {
    paddingVertical: 19,
    alignItems: 'center',
  },

  switchText: {
    color: COLORS.muted,
    fontSize: 12,
  },

  switchLink: {
    color: COLORS.lightPurple,
    fontWeight: '800',
  },

  profileCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    marginBottom: 17,
  },

  avatar: {
    width: 83,
    height: 83,
    borderRadius: 42,
    backgroundColor: COLORS.purple,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 17,
  },

  avatarText: {
    color: COLORS.white,
    fontSize: 39,
    fontWeight: '800',
  },

  welcome: {
    color: COLORS.white,
    fontSize: 21,
    fontWeight: '800',
  },

  emailText: {
    color: COLORS.muted,
    fontSize: 13,
    marginTop: 8,
  },

  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#15392E',
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 20,
    marginTop: 16,
  },

  statusText: {
    color: COLORS.green,
    fontSize: 12,
    fontWeight: '800',
  },

  infoCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 17,
    padding: 19,
    marginBottom: 18,
  },

  infoTitle: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 22,
  },

  value: {
    color: COLORS.lightPurple,
    fontSize: 14,
    marginBottom: 15,
  },

  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginBottom: 17,
  },

  privacyNote: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 21,
    marginBottom: 17,
  },

  loadingPage: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },

  loadingText: {
    color: COLORS.muted,
    marginTop: 14,
    fontSize: 13,
  },
});
