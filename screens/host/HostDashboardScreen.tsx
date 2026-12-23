import React, { useCallback } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { BookingCard } from '../../components/BookingCard';
import { Button, Card, ErrorState, IconButton, LoadingState, Notice, Row, SandboxBadge, SectionHeader } from '../../components/ui';
import { formatINR, monthLabel } from '../../lib/format';
import { IconName } from '../../lib/amenities';
import { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function HostDashboardScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, user, isSandbox, badges } = useApp();
  const { data, loading, refreshing, error, refresh } = useAsync(() => client.getHostDashboard(token!), [client, token]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  if (loading && !data) return <LoadingState label="Loading your dashboard…" />;
  if (error || !data) return <ErrorState message={error ?? 'Could not load the dashboard'} onRetry={refresh} />;

  const kpis: { label: string; value: string; icon: IconName; tone?: string }[] = [
    { label: 'This month', value: formatINR(data.monthEarnings), icon: 'wallet-outline' },
    { label: 'Requests', value: `${data.pendingRequests}`, icon: 'mail-unread-outline' },
    { label: 'Occupancy (30d)', value: `${data.occupancyRate}%`, icon: 'bed-outline' },
    { label: 'Rating', value: data.averageRating ? data.averageRating.toFixed(2) : '—', icon: 'star-outline' },
  ];
  const maxNet = Math.max(1, ...data.earningsTrend.map((m) => m.net));
  const pending = data.recentBookings.filter((b) => b.status === 'payment_verified');

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.lg }]}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.coral} colors={[colors.coral]} />}
    >
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={text.small}>Hosting</Text>
          <Text style={text.h1} numberOfLines={1}>
            Hi, {user?.name.split(' ')[0]}
          </Text>
        </View>
        {isSandbox ? <SandboxBadge /> : null}
        <IconButton icon="notifications-outline" tone="surface" onPress={() => navigation.navigate('Notifications')} accessibilityLabel="Notifications" />
        {badges.notifications > 0 ? <View style={styles.dot} /> : null}
      </View>

      {data.kycStatus !== 'verified' ? (
        <Notice
          tone="warning"
          title="Identity verification required"
          body="Listings cannot be published and payouts are paused until your KYC is approved."
          icon="shield-checkmark-outline"
        />
      ) : null}

      <View style={styles.kpis}>
        {kpis.map((k) => (
          <View key={k.label} style={styles.kpi}>
            <View style={styles.kpiIcon}>
              <Ionicons name={k.icon} size={18} color={colors.coral} />
            </View>
            <Text style={styles.kpiValue}>{k.value}</Text>
            <Text style={text.tiny}>{k.label}</Text>
          </View>
        ))}
      </View>

      <Card style={{ marginTop: spacing.xl }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <Text style={text.h3}>Earnings</Text>
            <Text style={text.small}>Net payout, last 6 months</Text>
          </View>
          <Pressable onPress={() => navigation.navigate('Main')} accessibilityRole="button">
            <Text style={styles.link}>View all</Text>
          </Pressable>
        </Row>
        <View style={styles.chart}>
          {data.earningsTrend.map((m) => (
            <View key={m.month} style={styles.barCol}>
              <View style={styles.barTrack}>
                <View style={[styles.bar, { height: `${Math.max(4, Math.round((m.net / maxNet) * 100))}%` }]} />
              </View>
              <Text style={styles.barLabel}>{monthLabel(m.month)}</Text>
              <Text style={styles.barValue}>{m.bookings}</Text>
            </View>
          ))}
        </View>
      </Card>

      <SectionHeader
        title="Booking requests"
        subtitle={pending.length ? `${pending.length} awaiting your response` : 'Nothing waiting on you'}
        style={{ marginTop: spacing.xl }}
        actionLabel="See all"
        onAction={() => navigation.navigate('Main')}
      />
      {pending.length === 0 ? (
        <Card>
          <Text style={text.small}>Requests appear here once a guest’s payment has been verified.</Text>
        </Card>
      ) : (
        <View style={{ gap: spacing.md }}>
          {pending.map((b) => (
            <BookingCard key={b.id} booking={b} perspective="host" onPress={() => navigation.navigate('BookingDetail', { bookingId: b.id })} />
          ))}
        </View>
      )}

      <SectionHeader title="Quick actions" style={{ marginTop: spacing.xl }} />
      <View style={styles.actions}>
        <ActionTile icon="add-circle-outline" label="Add property" onPress={() => navigation.navigate('PropertyEditor')} />
        <ActionTile icon="calendar-outline" label="Availability" onPress={() => navigation.navigate('Availability', { roomId: '', propertyId: '' })} />
        <ActionTile icon="wallet-outline" label="Payouts" onPress={() => navigation.navigate('PayoutMethod')} />
        <ActionTile icon="shield-checkmark-outline" label="KYC" onPress={() => navigation.navigate('Kyc')} />
        <ActionTile icon="pricetag-outline" label="Offers & coupons" onPress={() => navigation.navigate('HostCoupons')} />
      </View>

      <SectionHeader title="Recent activity" style={{ marginTop: spacing.xl }} />
      <View style={{ gap: spacing.md }}>
        {data.recentBookings.map((b) => (
          <BookingCard key={b.id} booking={b} perspective="host" onPress={() => navigation.navigate('BookingDetail', { bookingId: b.id })} />
        ))}
      </View>

      <Button label="Switch to guest mode" variant="ghost" icon="swap-horizontal-outline" onPress={() => navigation.navigate('Main')} style={{ marginTop: spacing.xl }} />
    </ScrollView>
  );
}

function ActionTile({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.85 }]} accessibilityRole="button">
      <Ionicons name={icon} size={22} color={colors.coral} />
      <Text style={[text.smallMedium, { color: colors.charcoal, marginTop: 6 }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.xl, paddingBottom: 120 },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, marginBottom: spacing.lg },
  dot: { position: 'absolute', right: 8, top: 8, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.coral, borderWidth: 2, borderColor: colors.surface },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  kpi: {
    width: '47.5%', backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
    padding: spacing.lg, flexGrow: 1,
  },
  kpiIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.coralSoft, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  kpiValue: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.charcoal, marginBottom: 2 },
  link: { fontFamily: fonts.semibold, fontSize: 13, color: colors.coral },
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 150, marginTop: spacing.lg },
  barCol: { flex: 1, alignItems: 'center' },
  barTrack: { height: 100, width: 22, backgroundColor: colors.surfaceAlt, borderRadius: 11, justifyContent: 'flex-end', overflow: 'hidden' },
  bar: { width: '100%', backgroundColor: colors.coral, borderRadius: 11 },
  barLabel: { fontFamily: fonts.medium, fontSize: 10, color: colors.muted, marginTop: 6 },
  barValue: { fontFamily: fonts.bold, fontSize: 10, color: colors.slate },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tile: {
    width: '47.5%', flexGrow: 1, backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
    padding: spacing.lg, alignItems: 'flex-start',
  },
});