import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { BookingCard } from '../../components/BookingCard';
import { Chip, EmptyState, ErrorState, LoadingState } from '../../components/ui';
import { RootStackParamList } from '../../navigation/types';
import { Booking } from '../../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const TABS = [
  { id: 'requests', label: 'Requests' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
] as const;

export function HostBookingsScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token } = useApp();
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('requests');
  const { data, loading, refreshing, error, refresh } = useAsync(() => client.listHostBookings(token!), [client, token]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const bookings = useMemo(() => {
    const list = data ?? [];
    if (tab === 'requests') return list.filter((b: Booking) => b.status === 'payment_verified' || b.status === 'hold');
    if (tab === 'upcoming') return list.filter((b) => b.status === 'confirmed');
    if (tab === 'completed') return list.filter((b) => b.status === 'completed');
    return list.filter((b) => ['cancelled', 'declined', 'expired'].includes(b.status));
  }, [data, tab]);

  const requestsCount = (data ?? []).filter((b) => b.status === 'payment_verified').length;

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <Text style={text.h1}>Bookings</Text>
        <Text style={[text.small, { marginTop: 2 }]}>
          Accept only after payment is verified — it is checked automatically.
        </Text>
        <View style={styles.tabs}>
          {TABS.map((t) => (
            <Chip key={t.id} label={t.label} count={t.id === 'requests' ? requestsCount : undefined} selected={tab === t.id} onPress={() => setTab(t.id)} />
          ))}
        </View>
      </View>

      {loading && !refreshing ? (
        <LoadingState label="Loading bookings…" />
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : (
        <FlatList
          data={bookings}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <BookingCard booking={item} perspective="host" onPress={() => navigation.navigate('BookingDetail', { bookingId: item.id })} />
          )}
          contentContainerStyle={{ padding: spacing.xl, paddingBottom: insets.bottom + 96, gap: spacing.md, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.coral} colors={[colors.coral]} />}
          ListEmptyComponent={
            <EmptyState
              icon="calendar-outline"
              title={tab === 'requests' ? 'No requests waiting' : 'Nothing here yet'}
              body={
                tab === 'requests'
                  ? 'New requests show up here after the guest’s payment is verified. Bookings with pending payment are shown for visibility but cannot be accepted.'
                  : 'Bookings will appear here as guests reserve your space.'
              }
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: { paddingHorizontal: spacing.xl, paddingBottom: spacing.lg, backgroundColor: colors.white },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.lg },
});