import React, { useCallback, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { Avatar, LoadingState } from '../../components/ui';
import { formatDateTime } from '../../lib/format';
import { RootStackParamList } from '../../navigation/types';
import { Message } from '../../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function ChatScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'Chat'>>();
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, user, refreshBadges } = useApp();
  const { threadId } = route.params;
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [local, setLocal] = useState<Message[]>([]);
  const listRef = useRef<FlatList<Message>>(null);

  const { data, loading, refresh } = useAsync(() => client.listMessages(token, threadId), [client, token, threadId]);
  const { data: threads } = useAsync(() => client.listThreads(token), [client, token]);
  const thread = threads?.find((t) => t.id === threadId);
  const other = thread?.participants.find((p) => p.id !== user?.id);

  useFocusEffect(
    useCallback(() => {
      refresh();
      void refreshBadges();
    }, [refresh, refreshBadges]),
  );

  React.useLayoutEffect(() => {
    if (other) navigation.setOptions({ title: other.name });
    else if (thread?.propertyTitle) navigation.setOptions({ title: thread.propertyTitle });
  }, [navigation, other, thread?.propertyTitle]);

  const messages = data ?? local;

  const send = async () => {
    const trimmed = draft.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setDraft('');
    try {
      const msg = await client.sendMessage(token, threadId, trimmed);
      setLocal((prev) => [...(data ?? prev), msg]);
      requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
    } catch {
      setDraft(trimmed);
    } finally {
      setSending(false);
    }
  };

  if (loading && !data) return <LoadingState label="Opening conversation…" />;

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      {thread?.propertyTitle ? (
        <View style={styles.contextBar}>
          <Ionicons name="home-outline" size={14} color={colors.coral} />
          <Text style={[text.small, { color: colors.charcoal, flex: 1 }]} numberOfLines={1}>
            {thread.propertyTitle}
          </Text>
        </View>
      ) : null}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        renderItem={({ item }) => {
          const mine = item.senderId === user?.id;
          return (
            <View style={[styles.bubbleRow, mine && { justifyContent: 'flex-end' }]}>
              {!mine ? <Avatar uri={other?.avatar} name={other?.name ?? 'User'} size={28} style={{ marginRight: 6 }} /> : null}
              <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                <Text style={[text.body, mine && { color: colors.white }]}>{item.text}</Text>
                <Text style={[styles.time, mine && { color: 'rgba(255,255,255,0.75)' }]}>{formatDateTime(item.createdAt)}</Text>
              </View>
            </View>
          );
        }}
      />
      <View style={[styles.composer, { paddingBottom: insets.bottom + spacing.sm }]}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Write a message…"
          placeholderTextColor={colors.faint}
          style={styles.input}
          multiline
          maxLength={1000}
        />
        <Pressable onPress={send} disabled={!draft.trim() || sending} style={[styles.send, (!draft.trim() || sending) && { opacity: 0.4 }]} accessibilityLabel="Send">
          <Ionicons name="send" size={18} color={colors.white} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  contextBar: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm,
    backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.divider,
  },
  bubbleRow: { flexDirection: 'row', alignItems: 'flex-end' },
  bubble: { maxWidth: '78%', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.lg },
  bubbleMine: { backgroundColor: colors.coral, borderBottomRightRadius: 4 },
  bubbleTheirs: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderBottomLeftRadius: 4 },
  time: { fontFamily: fonts.medium, fontSize: 10, color: colors.muted, marginTop: 3, alignSelf: 'flex-end' },
  composer: {
    flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.sm,
    backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.divider,
  },
  input: {
    flex: 1, maxHeight: 110, minHeight: 44, paddingHorizontal: spacing.md, paddingVertical: 10, borderRadius: radius.lg,
    backgroundColor: colors.surface, fontFamily: fonts.regular, fontSize: 15, color: colors.charcoal,
  },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.coral, alignItems: 'center', justifyContent: 'center' },
});