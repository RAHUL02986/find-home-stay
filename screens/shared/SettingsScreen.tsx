import React, { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from '@expo/vector-icons/Ionicons';
import { APP_VERSION } from '../../lib/env';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { Button, Card, Notice, Row, SandboxBadge, SectionHeader } from '../../components/ui';
import { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function SettingsScreen() {
  const navigation = useNavigation<Nav>();
  const { client, token, user, setUser, isSandbox, mode, toast, signOut } = useApp();
  const [prefs, setPrefs] = useState(user?.notificationPrefs ?? { bookingUpdates: true, messages: true, offers: true, push: true });
  const [busy, setBusy] = useState(false);

  const togglePref = async (key: keyof typeof prefs, value: boolean) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    try {
      const updated = await client.updateProfile(token, { notificationPrefs: next });
      setUser(updated);
    } catch (err: any) {
      toast(err?.message ?? 'Could not save preferences', 'error');
    }
  };

  const resetSandbox = async () => {
    if (!client.resetSandbox) return;
    setBusy(true);
    try {
      await client.resetSandbox();
      toast('Sandbox data reset — sign in again', 'success');
      await signOut();
    } finally {
      setBusy(false);
    }
  };

  const rows: { key: keyof typeof prefs; title: string; sub: string }[] = [
    { key: 'bookingUpdates', title: 'Booking updates', sub: 'Requests, confirmations, cancellations and refunds' },
    { key: 'messages', title: 'Messages', sub: 'New messages from hosts and guests' },
    { key: 'offers', title: 'Offers & coupons', sub: 'Occasional discounts and seasonal deals' },
    { key: 'push', title: 'Push notifications', sub: 'Send notifications to this device' },
  ];

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <SectionHeader title="Notifications" />
      <Card>
        {rows.map((r, i) => (
          <View key={r.key}>
            {i > 0 ? <View style={styles.divider} /> : null}
            <Row style={{ gap: spacing.lg, paddingVertical: 4 }}>
              <View style={{ flex: 1 }}>
                <Text style={text.bodyMedium}>{r.title}</Text>
                <Text style={text.small}>{r.sub}</Text>
              </View>
              <Switch value={prefs[r.key]} onValueChange={(v) => void togglePref(r.key, v)} trackColor={{ true: colors.coral }} />
            </Row>
          </View>
        ))}
      </Card>

      <SectionHeader title="App" style={{ marginTop: spacing.xl }} />
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={text.body}>Data source</Text>
          <Row style={{ gap: 6 }}>
            {isSandbox ? <SandboxBadge /> : null}
            <Text style={text.bodyMedium}>{mode === 'live' ? 'StayFinder API' : 'Local demo store'}</Text>
          </Row>
        </Row>
        <View style={styles.divider} />
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={text.body}>Version</Text>
          <Text style={text.bodyMedium}>{APP_VERSION}</Text>
        </Row>
        <View style={styles.divider} />
        <Button label="About sandbox mode" variant="outline" size="sm" icon="flask-outline" onPress={() => navigation.navigate('SandboxInfo')} style={{ marginTop: spacing.md, alignSelf: 'flex-start' }} />
      </Card>

      {isSandbox ? (
        <>
          <SectionHeader title="Sandbox data" style={{ marginTop: spacing.xl }} />
          <Card>
            <Notice tone="warning" body="Resetting wipes locally created bookings, listings, messages and wishlists and restores the original demo data." icon="flask-outline" />
            <Button label="Reset demo data" variant="danger" size="sm" loading={busy} onPress={resetSandbox} style={{ marginTop: spacing.md, alignSelf: 'flex-start' }} />
          </Card>
        </>
      ) : null}

      <SectionHeader title="Legal" style={{ marginTop: spacing.xl }} />
      <Card>
        {['Terms of service', 'Privacy policy', 'Cancellation & refund policy', 'Cookie policy'].map((item, i) => (
          <View key={item}>
            {i > 0 ? <View style={styles.divider} /> : null}
            <Row style={{ justifyContent: 'space-between', paddingVertical: 8 }}>
              <Text style={text.body}>{item}</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.faint} />
            </Row>
          </View>
        ))}
        <Text style={[text.tiny, { marginTop: spacing.sm }]}>
          Hosted legal pages are served by the API in live mode. In sandbox mode these links are placeholders.
        </Text>
      </Card>

      {user ? <Button label="Sign out" variant="danger" fullWidth onPress={signOut} style={{ marginTop: spacing.xl }} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, paddingBottom: spacing.xxxl },
  divider: { height: 1, backgroundColor: colors.divider, marginVertical: spacing.md },
});