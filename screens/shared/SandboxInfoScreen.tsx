import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, radius, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { Button, Card, Notice, Row, SandboxBadge } from '../../components/ui';

export function SandboxInfoScreen() {
  const { client, token } = useApp();
  const [resetting, setResetting] = React.useState(false);

  const reset = async () => {
    if (!client.resetSandbox) return;
    setResetting(true);
    try {
      await client.resetSandbox();
    } finally {
      setResetting(false);
    }
  };

  const points = [
    {
      icon: 'server-outline' as const,
      title: 'No backend connected',
      body: 'EXPO_PUBLIC_API_URL is not set, so the app runs against a local store seeded with demo listings. Nothing leaves your device.',
    },
    {
      icon: 'card-outline' as const,
      title: 'Payments are simulated',
      body: 'The checkout button simulates a Razorpay payment.captured webhook. No money moves and no gateway signature is verified.',
    },
    {
      icon: 'calendar-outline' as const,
      title: 'Bookings are simulated',
      body: 'Reservations only exist in this app’s local storage. Status labels always carry a “simulated” marker.',
    },
    {
      icon: 'shield-checkmark-outline' as const,
      title: 'KYC is simulated',
      body: 'Identity submissions stay pending until you use the sandbox approval tool. The real flow is reviewed by an admin.',
    },
  ];

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Card>
        <Row style={{ gap: spacing.sm }}>
          <SandboxBadge />
          <Text style={text.h3}>What sandbox mode means</Text>
        </Row>
        <Text style={[text.body, { marginTop: spacing.sm }]}>
          This build is a faithful preview of the StayFinder experience, but it is not connected to the production API,
          MongoDB or Razorpay. Anything that would normally require server-side verification is simulated and labelled.
        </Text>
      </Card>

      <View style={{ gap: spacing.md, marginTop: spacing.lg }}>
        {points.map((p) => (
          <Card key={p.title}>
            <Row style={{ gap: spacing.md, alignItems: 'flex-start' }}>
              <View style={styles.icon}>
                <Ionicons name={p.icon} size={18} color={colors.coral} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={text.h3}>{p.title}</Text>
                <Text style={[text.small, { marginTop: 4 }]}>{p.body}</Text>
              </View>
            </Row>
          </Card>
        ))}
      </View>

      <Notice
        tone="info"
        title="Connecting the real API"
        body="Set EXPO_PUBLIC_API_URL to the deployed API base URL (for example https://api.stayfinder.example.com) and rebuild. The app switches to live mode automatically and every status comes from the server."
      />

      <Button label="Reset demo data" variant="danger" loading={resetting} onPress={reset} style={{ marginTop: spacing.xl, alignSelf: 'flex-start' }} />
      <Text style={[text.tiny, { marginTop: spacing.md }]}>Token: {token ? 'signed in (sandbox)' : 'not signed in'}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, paddingBottom: spacing.xxxl },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.coralSoft, alignItems: 'center', justifyContent: 'center' },
});