import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { Button, Input, Notice, SandboxBadge } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignIn'>;

const DEMO_ACCOUNTS = [
  { label: 'Guest', email: 'aarav@stayfinder.demo', hint: 'Aarav · 1 trip, 1 hold' },
  { label: 'Host', email: 'ananya@stayfinder.demo', hint: 'Ananya · 2 listings, 2 requests' },
];

export function SignInScreen({ navigation }: Props) {
  const { signIn, isSandbox, toast } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError('Enter your email and password');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await signIn(email.trim(), password);
      toast('Welcome back', 'success');
    } catch (err: any) {
      setError(err?.message ?? 'Could not sign in');
    } finally {
      setLoading(false);
    }
  };

  const useDemo = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('demo1234');
    setError(null);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={text.h1}>Welcome back</Text>
        <Text style={[text.small, { marginTop: 4 }]}>Sign in to manage your trips, messages and listings.</Text>

        {isSandbox ? (
          <View style={styles.demoBox}>
            <View style={styles.demoHeader}>
              <SandboxBadge />
              <Text style={[text.tiny, { flex: 1 }]}>Demo accounts — password “demo1234”</Text>
            </View>
            <View style={styles.demoRow}>
              {DEMO_ACCOUNTS.map((a) => (
                <Pressable key={a.email} onPress={() => useDemo(a.email)} style={styles.demoCard} accessibilityRole="button">
                  <Text style={styles.demoLabel}>{a.label}</Text>
                  <Text style={[text.tiny, { marginTop: 2 }]} numberOfLines={2}>
                    {a.hint}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        <Input
          label="Email"
          icon="mail-outline"
          placeholder="you@example.com"
          autoCapitalize="none"
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="next"
          value={email}
          onChangeText={setEmail}
          containerStyle={{ marginTop: spacing.xl }}
        />
        <Input
          label="Password"
          icon="lock-closed-outline"
          placeholder="Your password"
          secureTextEntry={!show}
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
          value={password}
          onChangeText={setPassword}
          rightIcon={show ? 'eye-off-outline' : 'eye-outline'}
          onRightIconPress={() => setShow((s) => !s)}
          containerStyle={{ marginTop: spacing.lg }}
        />

        <Pressable onPress={() => navigation.navigate('ForgotPassword')} style={styles.forgot} accessibilityRole="button">
          <Text style={styles.forgotText}>Forgot password?</Text>
        </Pressable>

        {error ? <Notice tone="error" body={error} /> : null}

        <Button label="Sign in" size="lg" fullWidth loading={loading} onPress={submit} style={{ marginTop: spacing.xl }} />

        <View style={styles.footer}>
          <Text style={text.small}>New to StayFinder?</Text>
          <Pressable onPress={() => navigation.navigate('SignUp')} accessibilityRole="button">
            <Text style={styles.footerLink}>Create an account</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, paddingBottom: spacing.xxxl },
  demoBox: { marginTop: spacing.xl, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  demoHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  demoRow: { flexDirection: 'row', gap: spacing.md },
  demoCard: { flex: 1, backgroundColor: colors.white, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.border },
  demoLabel: { fontFamily: fonts.bold, fontSize: 14, color: colors.charcoal },
  forgot: { alignSelf: 'flex-end', marginTop: spacing.md, marginBottom: spacing.md },
  forgotText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.coral },
  footer: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: spacing.xl },
  footerLink: { fontFamily: fonts.bold, fontSize: 13, color: colors.coral },
});