import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { colors, spacing, text } from '../../theme';
import { Button, Input, Notice, SandboxBadge } from '../../components/ui';
import { useApp } from '../../context/AppContext';

export function ForgotPasswordScreen() {
  const { client, isSandbox } = useApp();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      if (!client.requestPasswordReset) {
        setMessage('Password reset is not available on this server.');
      } else {
        const res = await client.requestPasswordReset(email.trim());
        setMessage(res.message);
      }
    } catch (err: any) {
      setError(err?.message ?? 'Could not send the reset link');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={text.h1}>Reset your password</Text>
      <Text style={[text.small, { marginTop: 4 }]}>
        Enter the email you signed up with and we will send a one-time reset link.
      </Text>
      {isSandbox ? (
        <Notice
          tone="warning"
          title="Sandbox mode"
          body="No email provider is connected. Demo accounts use the password “demo1234”."
          icon="flask-outline"
        />
      ) : null}
      <Input
        label="Email"
        icon="mail-outline"
        placeholder="you@example.com"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        containerStyle={{ marginTop: spacing.xl }}
      />
      {error ? <Notice tone="error" body={error} /> : null}
      {message ? <Notice tone="success" body={message} /> : null}
      <Button label="Send reset link" size="lg" fullWidth loading={loading} onPress={submit} style={{ marginTop: spacing.xl }} />
      {isSandbox ? <SandboxBadge label="No email sent in sandbox" /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, gap: spacing.md, backgroundColor: colors.white, flexGrow: 1 },
});