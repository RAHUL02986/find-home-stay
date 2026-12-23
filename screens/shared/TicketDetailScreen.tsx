import React, { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { Badge, Button, Input, LoadingState } from '../../components/ui';
import { formatDateTime } from '../../lib/format';
import { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function TicketDetailScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'TicketDetail'>>();
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, toast } = useApp();
  const { ticketId } = route.params;
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const { data: ticket, loading, refresh } = useAsync(() => client.getTicket(token, ticketId), [client, token, ticketId]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const send = async () => {
    if (!reply.trim()) return;
    setSending(true);
    try {
      await client.replyTicket(token, ticketId, reply.trim());
      setReply('');
      refresh();
    } catch (err: any) {
      toast(err?.message ?? 'Could not send', 'error');
    } finally {
      setSending(false);
    }
  };

  if (loading && !ticket) return <LoadingState label="Loading ticket…" />;
  if (!ticket) return <LoadingState label="Ticket not found" />;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={text.h2}>{ticket.subject}</Text>
            <Text style={[text.tiny, { marginTop: 4 }]}>
              {ticket.category} · opened {formatDateTime(ticket.createdAt)}
            </Text>
          </View>
          <Badge
            label={ticket.status === 'resolved' ? 'Resolved' : ticket.status === 'in_progress' ? 'In progress' : 'Open'}
            tone={ticket.status === 'resolved' ? 'success' : ticket.status === 'in_progress' ? 'info' : 'warning'}
          />
        </View>

        {ticket.bookingId ? (
          <Button
            label="View related booking"
            variant="outline"
            size="sm"
            icon="receipt-outline"
            onPress={() => navigation.navigate('BookingDetail', { bookingId: ticket.bookingId! })}
            style={{ alignSelf: 'flex-start', marginBottom: spacing.lg }}
          />
        ) : null}

        <View style={{ gap: spacing.sm }}>
          {ticket.messages.map((m) => (
            <View key={m.id} style={[styles.msg, m.sender === 'support' ? styles.msgSupport : styles.msgUser]}>
              <Text style={[text.tiny, { color: m.sender === 'support' ? colors.info : colors.muted }]}>
                {m.sender === 'support' ? 'StayFinder support' : 'You'} · {formatDateTime(m.createdAt)}
              </Text>
              <Text style={[text.body, { marginTop: 4 }]}>{m.text}</Text>
            </View>
          ))}
        </View>

        <Input
          placeholder="Add a reply…"
          multiline
          value={reply}
          onChangeText={setReply}
          containerStyle={{ marginTop: spacing.xl }}
          style={{ minHeight: 80, textAlignVertical: 'top' }}
        />
        <Button label="Send reply" loading={sending} disabled={!reply.trim()} onPress={send} style={{ marginTop: spacing.md, marginBottom: insets.bottom + spacing.xl }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, backgroundColor: colors.surface, flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, marginBottom: spacing.lg },
  msg: { padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1 },
  msgUser: { backgroundColor: colors.white, borderColor: colors.border },
  msgSupport: { backgroundColor: colors.infoSoft, borderColor: '#D5E3FB' },
});