import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { Button, Input, Notice } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignUp'>;

export function SignUpScreen({ navigation, route }: Props) {
  const { signUp, toast } = useApp();
  const [role, setRole] = useState<'customer' | 'host'>(route.params?.role ?? 'customer');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (name.trim().length < 2) return setError('Enter your full name');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Enter a valid email address');
    if (password.length < 8) return setError('Password must be at least 8 characters');
    if (!accepted) return setError('Accept the terms to continue');
    setError(null);
    setLoading(true);
    try {
      await signUp({ name: name.trim(), email: email.trim(), password, phone: phone.trim() || undefined, role });
      toast(role === 'host' ? 'Account created — complete KYC to publish listings' : 'Account created', 'success');
    } catch (err: any) {
      setError(err?.message ?? 'Could not create account');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={text.h1}>Create your account</Text>
        <Text style={[text.small, { marginTop: 4 }]}>One account for booking and hosting.</Text>

        <View style={styles.roles}>
          {(
            [
              { id: 'customer', title: 'I want to book', sub: 'Find and reserve stays', icon: 'briefcase-outline' },
              { id: 'host', title: 'I want to host', sub: 'List a property and earn', icon: 'home-outline' },
            ] as const
          ).map((r) => {
            const active = role === r.id;
            return (
              <Pressable
                key={r.id}
                onPress={() => setRole(r.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                style={[styles.roleCard, active && styles.roleCardActive]}
              >
                <Ionicons name={r.icon} size={20} color={active ? colors.coral : colors.slate} />
                <Text style={[styles.roleTitle, active && { color: colors.coralDark }]}>{r.title}</Text>
                <Text style={text.tiny}>{r.sub}</Text>
              </Pressable>
            );
          })}
        </View>

        <Input label="Full name" icon="person-outline" placeholder="Aarav Sharma" value={name} onChangeText={setName} autoCapitalize="words" containerStyle={{ marginTop: spacing.xl }} />
        <Input label="Email" icon="mail-outline" placeholder="you@example.com" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" containerStyle={{ marginTop: spacing.lg }} />
        <Input label="Phone (optional)" icon="call-outline" placeholder="+91 98XXX XXXXX" value={phone} onChangeText={setPhone} keyboardType="phone-pad" containerStyle={{ marginTop: spacing.lg }} />
        <Input label="Password" icon="lock-closed-outline" placeholder="At least 8 characters" value={password} onChangeText={setPassword} secureTextEntry containerStyle={{ marginTop: spacing.lg }} />

        <Pressable onPress={() => setAccepted((a) => !a)} style={styles.terms} accessibilityRole="checkbox" accessibilityState={{ checked: accepted }}>
          <Ionicons name={accepted ? 'checkbox' : 'square-outline'} size={20} color={accepted ? colors.coral : colors.muted} />
          <Text style={[text.small, { flex: 1 }]}>
            I agree to StayFinder’s terms of service, cancellation policy and privacy policy.
          </Text>
        </Pressable>

        {error ? <Notice tone="error" body={error} /> : null}

        {role === 'host' ? (
          <Notice
            tone="info"
            title="Before you can publish"
            body="Hosts must verify their identity (KYC) and add a payout method. Listings stay private until verification is approved."
          />
        ) : null}

        <Button label="Create account" size="lg" fullWidth loading={loading} onPress={submit} style={{ marginTop: spacing.xl }} />

        <View style={styles.footer}>
          <Text style={text.small}>Already have an account?</Text>
          <Pressable onPress={() => navigation.navigate('SignIn')} accessibilityRole="button">
            <Text style={styles.footerLink}>Sign in</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, paddingBottom: spacing.xxxl },
  roles: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl },
  roleCard: {
    flex: 1, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.white, gap: 4,
  },
  roleCardActive: { borderColor: colors.coral, backgroundColor: colors.coralTint, borderWidth: 1.5 },
  roleTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.charcoal, marginTop: 6 },
  terms: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', marginVertical: spacing.lg },
  footer: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: spacing.xl },
  footerLink: { fontFamily: fonts.bold, fontSize: 13, color: colors.coral },
});