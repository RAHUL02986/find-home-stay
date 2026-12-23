import React, { useCallback } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { Button, EmptyState, LoadingState } from '../../components/ui';
import { relativeTime } from '../../lib/format';
import { IconName } from '../../lib/amenities';
import { RootStackParamList } from '../../navigation/types';
import { AppNotification, NotificationType } from '../../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const ICONS: Record<NotificationType, IconName> = {
  booking: 'calendar-outline',
  payment: 'card-outline',
  message: 'chatbubble-outline',
  review: 'star-outline',
  payout: 'wallet-outline',
  kyc: 'shield-checkmark-outline',
  offer: 'pricetag-outline',
  support: 'help-circle-outline',
  system: 'information-circle-outline',
};

export function NotificationsScreen() {
  const navigation = useNavigation<Nav>();
  const { client, token, refreshBadges } = useApp();
  const { data, loading, refreshing, refresh } = useAsync(() => client.listNotifications(token), [client, token]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const open = async (n: AppNotification) => {
    if (!n.read) {
      await client.markNotificationRead(token, n.id);
      void refreshBadges();
    }
    refresh();
    if (n.bookingId) navigation.navigate('BookingDetail', { bookingId: n.bookingId });
    else if (n.threadId) navigation.navigate('Chat', { threadId: n.threadId });
    else if (n.ticketId) navigation.navigate('TicketDetail', { ticketId: n.ticketId });
  };

  const markAll = async () => {
    await client.markAllNotificationsRead(token);
    refresh();
    void refreshBadges();
  };

  if (loading && !refreshing) return <LoadingState label="Loading notifications…" />;

  return (
    <View style={styles.root}>
      <FlatList
        data={data ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: spacing.xl, gap: spacing.sm, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.coral} colors={[colors.coral]} />}
        ListHeaderComponent={
          (data?.some((n) => !n.read) ?? false) ? (
            <View style={styles.headerRow}>
              <Text style={text.small}>{data!.filter((n) => !n.read).length} unread</Text>
              <Button label="Mark all read" variant="ghost" size="sm" onPress={markAll} />
            </View>
          ) : undefined
        }
        ListEmptyComponent={<EmptyState icon="notifications-outline" title="You're all caught up" body="Booking updates, messages and offers will appear here." />}
        renderItem={({ item }) => (
          <Pressable onPress={() => void open(item)} style={[styles.row, !item.read && styles.rowUnread]}>
            <View style={[styles.icon, !item.read && { backgroundColor: colors.coralSoft }]}>
              <Ionicons name={ICONS[item.type]} size={18} color={!item.read ? colors.coral : colors.slate} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[text.bodyMedium, !item.read && { fontFamily: fonts.bold }]} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={[text.small, { marginTop: 2 }]} numberOfLines={2}>
                {item.body}
              </Text>
              <Text style={[text.tiny, { marginTop: 4 }]}>{relativeTime(item.createdAt)}</Text>
            </View>
            {!item.read ? <View style={styles.dot} /> : null}
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  row: {
    flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start', backgroundColor: colors.white, padding: spacing.lg,
    borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
  },
  rowUnread: { borderColor: colors.coralSoft, backgroundColor: '#FFFDFC' },
  icon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.coral, marginTop: 6 },
});