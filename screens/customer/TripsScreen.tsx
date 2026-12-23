import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { BookingCard } from '../../components/BookingCard';
import { Chip, EmptyState, ErrorState, IconButton, LoadingState, SandboxBadge } from '../../components/ui';
import { RootStackParamList } from '../../navigation/types';
import { Booking } from '../../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const TABS = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'past', label: 'Past' },
  { id: 'cancelled', label: 'Cancelled' },
] as const;

export function TripsScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, user, badges, isSandbox } = useApp();
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('upcoming');
  const { data, loading, refreshing, error, refresh } = useAsync(
    () => (user ? client.listBookings(token!) : Promise.resolve([] as Booking[])),
    [client, token, user?.id],
  );

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const bookings = useMemo(() => {
    const list = data ?? [];
    if (tab === 'upcoming') return list.filter((b) => ['hold', 'payment_verified', 'confirmed'].includes(b.status));
    if (tab === 'past') return list.filter((b) => b.status === 'completed');
    return list.filter((b) => ['cancelled', 'declined', 'expired'].includes(b.status));
  }, [data, tab]);

  if (!user) {
    return (
      <View style={styles.root}>
        <EmptyState
          icon="briefcase-outline"
          title="Sign in to see your trips"
          body="Your bookings, payment status and check-in details live here."
          actionLabel="Sign in"
          onAction={() => navigation.navigate('Auth')}
        />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <View style={{ flex: 1 }}>
          <Text style={text.h1}>Your trips</Text>
          <Text style={[text.small, { marginTop: 2 }]}>Bookings are confirmed only after payment verification.</Text>
        </View>
        {isSandbox ? <SandboxBadge /> : null}
        <IconButton icon="notifications-outline" tone="surface" onPress={() => navigation.navigate('Notifications')} accessibilityLabel="Notifications" />
        {badges.notifications > 0 ? <View style={styles.dot} /> : null}
      </View>

      <View style={styles.tabs}>
        {TABS.map((t) => (
          <Chip key={t.id} label={t.label} selected={tab === t.id} onPress={() => setTab(t.id)} />
        ))}
      </View>

      {loading && !refreshing ? (
        <LoadingState label="Loading your trips…" />
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : (
        <FlatList
          data={bookings}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <BookingCard booking={item} onPress={() => navigation.navigate('BookingDetail', { bookingId: item.id })} />
          )}
          contentContainerStyle={{ padding: spacing.xl, paddingBottom: insets.bottom + 96, gap: spacing.md }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.coral} colors={[colors.coral]} />}
          ListEmptyComponent={
            <EmptyState
              icon={tab === 'upcoming' ? 'calendar-outline' : 'time-outline'}
              title={tab === 'upcoming' ? 'No upcoming trips' : tab === 'past' ? 'No past stays yet' : 'Nothing cancelled'}
              body={tab === 'upcoming' ? 'Find a place to stay and your booking will appear here.' : 'Completed and cancelled bookings show up here.'}
              actionLabel={tab === 'upcoming' ? 'Explore stays' : undefined}
              onAction={() => navigation.navigate('Main')}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, paddingHorizontal: spacing.xl, paddingBottom: spacing.lg, backgroundColor: colors.white },
  dot: { position: 'absolute', right: 14, top: 58, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.coral, borderWidth: 2, borderColor: colors.white },
  tabs: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.xl, paddingBottom: spacing.lg, backgroundColor: colors.white },
});