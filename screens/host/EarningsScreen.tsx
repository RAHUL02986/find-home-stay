import React, { useCallback } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { Badge, Card, ErrorState, LoadingState, Notice, Row, SandboxBadge, SectionHeader } from '../../components/ui';
import { formatDate, formatINR, monthLabel } from '../../lib/format';
import { HOST_COMMISSION_RATE } from '../../lib/pricing';
import { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function EarningsScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, user, isSandbox } = useApp();
  const earnings = useAsync(() => client.getEarnings(token!), [client, token]);
  const payouts = useAsync(() => client.listPayouts(token!), [client, token]);

  useFocusEffect(
    useCallback(() => {
      earnings.refresh();
      payouts.refresh();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  if (earnings.loading && !earnings.data) return <LoadingState label="Loading earnings…" />;
  if (earnings.error || !earnings.data) return <ErrorState message={earnings.error ?? 'Could not load earnings'} onRetry={earnings.refresh} />;

  const data = earnings.data;
  const maxNet = Math.max(1, ...data.months.map((m) => m.net));
  const method = user?.hostProfile?.payoutMethod;

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.lg }]}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={earnings.refreshing} onRefresh={earnings.refresh} tintColor={colors.coral} colors={[colors.coral]} />}
    >
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View>
          <Text style={text.small}>Net earnings</Text>
          <Text style={styles.big}>{formatINR(data.netTotal)}</Text>
          <Text style={text.small}>Last 6 months · {data.completedBookings} completed stays</Text>
        </View>
        {isSandbox ? <SandboxBadge /> : null}
      </Row>

      <View style={styles.cards}>
        <View style={styles.stat}>
          <Text style={text.tiny}>Gross bookings</Text>
          <Text style={styles.statValue}>{formatINR(data.grossTotal)}</Text>
        </View>
        <View style={styles.stat}>
          <Text style={text.tiny}>Commission ({Math.round(HOST_COMMISSION_RATE * 100)}%)</Text>
          <Text style={[styles.statValue, { color: colors.error }]}>−{formatINR(data.commissionTotal)}</Text>
        </View>
        <View style={styles.stat}>
          <Text style={text.tiny}>Pending payout</Text>
          <Text style={styles.statValue}>{formatINR(data.pendingPayout)}</Text>
        </View>
      </View>

      <Card style={{ marginTop: spacing.xl }}>
        <Text style={text.h3}>Monthly net earnings</Text>
        <View style={styles.chart}>
          {data.months.map((m) => (
            <View key={m.month} style={styles.barCol}>
              <Text style={styles.barValue}>{m.net ? formatINR(m.net, { compact: true }) : ''}</Text>
              <View style={styles.barTrack}>
                <View style={[styles.bar, { height: `${Math.max(4, Math.round((m.net / maxNet) * 100))}%` }]} />
              </View>
              <Text style={styles.barLabel}>{monthLabel(m.month)}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Card style={{ marginTop: spacing.lg }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={text.h3}>Payout method</Text>
            <Text style={[text.small, { marginTop: 2 }]}>
              {method
                ? method.type === 'upi'
                  ? `UPI · ${method.upiId}`
                  : `Bank •••• ${method.accountLast4} · ${method.ifsc}`
                : 'No payout method added yet'}
            </Text>
          </View>
          <Badge label={user?.hostProfile?.payoutVerified ? 'Verified' : method ? 'Pending check' : 'Missing'} tone={user?.hostProfile?.payoutVerified ? 'success' : 'warning'} />
        </Row>
        <Pressable onPress={() => navigation.navigate('PayoutMethod')} style={styles.linkRow} accessibilityRole="button">
          <Text style={styles.link}>Update payout details</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.coral} />
        </Pressable>
        <Text style={[text.tiny, { marginTop: spacing.sm }]}>
          Next payout: {formatDate(data.nextPayoutDate)} · payouts are released after a stay is completed.
        </Text>
      </Card>

      {user?.hostProfile?.kycStatus !== 'verified' ? (
        <Notice
          tone="warning"
          title="Payouts paused"
          body="Identity verification is required before payouts can be released."
          icon="shield-checkmark-outline"
        />
      ) : null}

      <SectionHeader title="Payout history" style={{ marginTop: spacing.xl }} />
      {(payouts.data ?? []).length === 0 ? (
        <Card>
          <Text style={text.small}>No payouts yet. Your first payout is scheduled after your first completed stay.</Text>
        </Card>
      ) : (
        <View style={{ gap: spacing.sm }}>
          {(payouts.data ?? []).map((p) => (
            <Card key={p.id}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View>
                  <Text style={text.bodyMedium}>{formatINR(p.amount)}</Text>
                  <Text style={text.tiny}>
                    {formatDate(p.periodFrom)} – {formatDate(p.periodTo)} · {p.bookingCount} booking{p.bookingCount === 1 ? '' : 's'}
                  </Text>
                  {p.reference ? <Text style={text.tiny}>Ref {p.reference}</Text> : null}
                </View>
                <Badge
                  label={p.status === 'paid' ? 'Paid' : p.status === 'processing' ? 'Processing' : p.status === 'scheduled' ? 'Scheduled' : 'Failed'}
                  tone={p.status === 'paid' ? 'success' : p.status === 'failed' ? 'error' : 'warning'}
                />
              </Row>
            </Card>
          ))}
        </View>
      )}

      <Notice
        tone="info"
        title="How payouts are calculated"
        body={`You receive the room tariff and cleaning fee minus a ${Math.round(HOST_COMMISSION_RATE * 100)}% commission. Guests pay a separate service fee and GST, which are not part of your payout.`}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.xl, paddingBottom: 120 },
  big: { fontFamily: fonts.extrabold, fontSize: 32, color: colors.charcoal, marginVertical: 2 },
  cards: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  stat: { flex: 1, backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md },
  statValue: { fontFamily: fonts.bold, fontSize: 15, color: colors.charcoal, marginTop: 4 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 170, marginTop: spacing.lg },
  barCol: { flex: 1, alignItems: 'center' },
  barTrack: { height: 110, width: 24, backgroundColor: colors.surfaceAlt, borderRadius: 12, justifyContent: 'flex-end', overflow: 'hidden' },
  bar: { width: '100%', backgroundColor: colors.coral, borderRadius: 12 },
  barLabel: { fontFamily: fonts.medium, fontSize: 10, color: colors.muted, marginTop: 6 },
  barValue: { fontFamily: fonts.semibold, fontSize: 9, color: colors.slate, marginBottom: 4 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing.md },
  link: { fontFamily: fonts.semibold, fontSize: 13, color: colors.coral },
});