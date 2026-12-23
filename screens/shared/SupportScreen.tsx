import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { Badge, Button, Card, EmptyState, LoadingState, SectionHeader } from '../../components/ui';
import { formatDate } from '../../lib/format';
import { RootStackParamList } from '../../navigation/types';
import { SupportTicket } from '../../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function SupportScreen() {
  const navigation = useNavigation<Nav>();
  const { client, token, user } = useApp();
  const [openFaq, setOpenFaq] = useState<string | null>('f1');
  const { data: faqs } = useAsync(() => client.listFaqs(), [client]);
  const { data: tickets, loading, refresh } = useAsync(
    () => (user ? client.listTickets(token!) : Promise.resolve([] as SupportTicket[])),
    [client, token, user?.id],
  );

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const categories = Array.from(new Set((faqs ?? []).map((f) => f.category)));

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Card style={styles.hero}>
        <View style={styles.heroIcon}>
          <Ionicons name="headset-outline" size={24} color={colors.coral} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={text.h3}>How can we help?</Text>
          <Text style={[text.small, { marginTop: 2 }]}>Our support team replies within 2 hours, 7 days a week.</Text>
        </View>
      </Card>

      {user ? (
        <>
          <SectionHeader title="Your tickets" style={{ marginTop: spacing.xl }} actionLabel="New ticket" onAction={() => navigation.navigate('NewTicket')} />
          {loading ? (
            <LoadingState label="Loading tickets…" />
          ) : (tickets?.length ?? 0) === 0 ? (
            <EmptyState icon="mail-open-outline" title="No tickets" body="Raise a ticket and we will get back to you here." />
          ) : (
            <View style={{ gap: spacing.sm }}>
              {tickets!.map((t) => (
                <Pressable key={t.id} onPress={() => navigation.navigate('TicketDetail', { ticketId: t.id })} style={styles.ticket}>
                  <View style={{ flex: 1 }}>
                    <Text style={text.bodyMedium} numberOfLines={1}>
                      {t.subject}
                    </Text>
                    <Text style={[text.tiny, { marginTop: 3 }]}>
                      {t.category} · updated {formatDate(t.updatedAt.slice(0, 10))}
                    </Text>
                  </View>
                  <Badge
                    label={t.status === 'resolved' ? 'Resolved' : t.status === 'in_progress' ? 'In progress' : 'Open'}
                    tone={t.status === 'resolved' ? 'success' : t.status === 'in_progress' ? 'info' : 'warning'}
                  />
                </Pressable>
              ))}
            </View>
          )}
        </>
      ) : (
        <Card style={{ marginTop: spacing.xl }}>
          <Text style={text.body}>Sign in to raise a support ticket about a booking or payment.</Text>
          <Button label="Sign in" variant="outline" size="sm" onPress={() => navigation.navigate('Auth')} style={{ marginTop: spacing.md, alignSelf: 'flex-start' }} />
        </Card>
      )}

      <SectionHeader title="Frequently asked questions" style={{ marginTop: spacing.xxl }} />
      {categories.map((cat) => (
        <View key={cat} style={{ marginBottom: spacing.lg }}>
          <Text style={styles.cat}>{cat}</Text>
          {(faqs ?? [])
            .filter((f) => f.category === cat)
            .map((f) => {
              const open = openFaq === f.id;
              return (
                <Pressable key={f.id} onPress={() => setOpenFaq(open ? null : f.id)} style={styles.faq}>
                  <View style={styles.faqRow}>
                    <Text style={[text.bodyMedium, { flex: 1 }]}>{f.question}</Text>
                    <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
                  </View>
                  {open ? <Text style={[text.small, { marginTop: spacing.sm, color: colors.charcoal }]}>{f.answer}</Text> : null}
                </Pressable>
              );
            })}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, paddingBottom: spacing.xxxl },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.coralSoft, alignItems: 'center', justifyContent: 'center' },
  ticket: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.white, padding: spacing.lg,
    borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
  },
  cat: { fontFamily: fonts.bold, fontSize: 12, color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.sm },
  faq: { backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, marginBottom: spacing.sm },
  faqRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});