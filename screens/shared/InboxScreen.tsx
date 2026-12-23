import React, { useCallback } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { Avatar, EmptyState, IconButton, LoadingState } from '../../components/ui';
import { relativeTime } from '../../lib/format';
import { RootStackParamList } from '../../navigation/types';
import { Thread } from '../../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function InboxScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, user, badges, refreshBadges } = useApp();

  const { data, loading, refreshing, refresh } = useAsync(
    () => (user ? client.listThreads(token!) : Promise.resolve([] as Thread[])),
    [client, token, user?.id],
  );

  useFocusEffect(
    useCallback(() => {
      refresh();
      void refreshBadges();
    }, [refresh, refreshBadges]),
  );

  if (!user) {
    return (
      <View style={styles.root}>
        <EmptyState
          icon="chatbubbles-outline"
          title="Messages live here"
          body="Sign in to talk to hosts and guests."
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
          <Text style={text.h1}>Inbox</Text>
          <Text style={[text.small, { marginTop: 2 }]}>Messages with hosts and guests</Text>
        </View>
        <IconButton icon="notifications-outline" tone="surface" onPress={() => navigation.navigate('Notifications')} accessibilityLabel="Notifications" />
        {badges.notifications > 0 ? <View style={styles.dot} /> : null}
      </View>

      {loading && !refreshing ? (
        <LoadingState label="Loading conversations…" />
      ) : (
        <FlatList
          data={data ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: spacing.xl, paddingBottom: insets.bottom + 96, gap: spacing.sm }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.coral} colors={[colors.coral]} />}
          ListEmptyComponent={
            <EmptyState
              icon="chatbubble-ellipses-outline"
              title="No conversations yet"
              body="Open a listing and tap Contact to ask the host a question."
              actionLabel="Explore stays"
              onAction={() => navigation.navigate('Main')}
            />
          }
          renderItem={({ item }) => {
            const other = item.participants.find((p) => p.id !== user.id) ?? item.participants[0];
            return (
              <Pressable
                onPress={() => navigation.navigate('Chat', { threadId: item.id })}
                style={({ pressed }) => [styles.row, pressed && { opacity: 0.92 }]}
              >
                <View>
                  <Avatar uri={other?.avatar} name={other?.name ?? 'User'} size={52} />
                  {item.unreadCount > 0 ? (
                    <View style={styles.unread}>
                      <Text style={styles.unreadText}>{item.unreadCount}</Text>
                    </View>
                  ) : null}
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.rowBetween}>
                    <Text style={text.h3} numberOfLines={1}>
                      {other?.name}
                    </Text>
                    <Text style={text.tiny}>{relativeTime(item.updatedAt)}</Text>
                  </View>
                  {item.propertyTitle ? (
                    <View style={styles.propertyRow}>
                      {item.propertyImage ? <Image source={{ uri: item.propertyImage }} style={styles.propertyImage} contentFit="cover" /> : null}
                      <Text style={[text.tiny, { color: colors.coralDark, flex: 1 }]} numberOfLines={1}>
                        {item.propertyTitle}
                      </Text>
                    </View>
                  ) : null}
                  <Text style={[text.small, { marginTop: 4, color: item.unreadCount ? colors.charcoal : colors.slate, fontFamily: item.unreadCount ? fonts.semibold : fonts.regular }]} numberOfLines={2}>
                    {item.lastMessage?.text ?? 'Say hello'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.faint} />
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: spacing.xl, paddingBottom: spacing.lg, backgroundColor: colors.white },
  dot: { position: 'absolute', right: 14, top: 58, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.coral, borderWidth: 2, borderColor: colors.white },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.white, padding: spacing.lg,
    borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  unread: {
    position: 'absolute', right: -4, top: -4, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.coral,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, borderWidth: 2, borderColor: colors.white,
  },
  unreadText: { fontFamily: fonts.bold, fontSize: 10, color: colors.white },
  propertyRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  propertyImage: { width: 18, height: 18, borderRadius: 4 },
});