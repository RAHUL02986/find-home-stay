import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { Button, Card, Chip, Input, Notice, Row } from '../../components/ui';
import { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function PayoutMethodScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, user, setUser, toast } = useApp();
  const existing = user?.hostProfile?.payoutMethod;
  const [type, setType] = useState<'bank' | 'upi'>(existing?.type ?? 'bank');
  const [holder, setHolder] = useState(existing?.accountHolder ?? user?.name ?? '');
  const [account, setAccount] = useState(existing?.accountLast4 ? `••••${existing.accountLast4}` : '');
  const [ifsc, setIfsc] = useState(existing?.ifsc ?? '');
  const [upi, setUpi] = useState(existing?.upiId ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (type === 'bank') {
      if (holder.trim().length < 3) return setError('Enter the account holder name');
      const digits = account.replace(/\D/g, '');
      if (digits.length < 4) return setError('Enter a valid account number');
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(ifsc.trim())) return setError('Enter a valid IFSC code');
    } else if (!/^[\w.\-]+@[\w.\-]+$/.test(upi.trim())) {
      return setError('Enter a valid UPI ID');
    }
    setBusy(true);
    setError(null);
    try {
      const digits = account.replace(/\D/g, '');
      const updated = await client.savePayoutMethod(token!, {
        type,
        accountHolder: type === 'bank' ? holder.trim() : undefined,
        accountLast4: type === 'bank' ? digits.slice(-4) : undefined,
        ifsc: type === 'bank' ? ifsc.trim().toUpperCase() : undefined,
        upiId: type === 'upi' ? upi.trim() : undefined,
        verified: false,
      });
      setUser(updated);
      toast('Payout details saved — verification pending', 'success');
      navigation.goBack();
    } catch (err: any) {
      setError(err?.message ?? 'Could not save');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card>
          <Text style={text.h3}>Where should we send your payouts?</Text>
          <Text style={[text.small, { marginTop: 4 }]}>
            Payouts are released after a stay is completed. Details are verified before the first transfer.
          </Text>
          <Row style={{ gap: spacing.sm, marginTop: spacing.lg }}>
            <Chip label="Bank account" icon="business-outline" selected={type === 'bank'} onPress={() => setType('bank')} />
            <Chip label="UPI" icon="phone-portrait-outline" selected={type === 'upi'} onPress={() => setType('upi')} />
          </Row>
        </Card>

        {type === 'bank' ? (
          <View style={{ marginTop: spacing.xl }}>
            <Input label="Account holder name" value={holder} onChangeText={setHolder} autoCapitalize="words" />
            <Input label="Account number" value={account} onChangeText={setAccount} keyboardType="number-pad" containerStyle={{ marginTop: spacing.lg }} />
            <Input label="IFSC code" placeholder="HDFC0000412" value={ifsc} onChangeText={setIfsc} autoCapitalize="characters" containerStyle={{ marginTop: spacing.lg }} />
          </View>
        ) : (
          <View style={{ marginTop: spacing.xl }}>
            <Input label="UPI ID" placeholder="yourname@okicici" value={upi} onChangeText={setUpi} autoCapitalize="none" />
          </View>
        )}

        {error ? <Notice tone="error" body={error} /> : null}
        <Notice tone="info" body="Only the last 4 digits of your account number are stored in the app. Full details are encrypted on the server." />

        <Button
          label="Save payout method"
          size="lg"
          fullWidth
          loading={busy}
          onPress={save}
          style={{ marginTop: spacing.xl, marginBottom: insets.bottom + spacing.xl }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, backgroundColor: colors.surface, flexGrow: 1, gap: spacing.md },
});