import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { Button, Chip, Input, Notice, SectionHeader } from '../../components/ui';
import { RootStackParamList } from '../../navigation/types';
import { SupportTicket } from '../../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const CATEGORIES: { id: SupportTicket['category']; label: string }[] = [
  { id: 'booking', label: 'Booking' },
  { id: 'payment', label: 'Payment' },
  { id: 'refund', label: 'Refund' },
  { id: 'account', label: 'Account' },
  { id: 'listing', label: 'Listing' },
  { id: 'other', label: 'Other' },
];

export function NewTicketScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'NewTicket'>>();
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, toast } = useApp();
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<SupportTicket['category']>('booking');
  const [message, setMessage] = useState('');
  const [bookingId, setBookingId] = useState<string | undefined>(route.params?.bookingId);
  const [submitting, setSubmitting] = useState(false);
  const { data: bookings } = useAsync(() => client.listBookings(token), [client, token]);

  const submit = async () => {
    if (subject.trim().length < 5) return toast('Add a short subject', 'error');
    if (message.trim().length < 10) return toast('Describe the issue in a sentence or two', 'error');
    setSubmitting(true);
    try {
      const ticket = await client.createTicket(token, { subject: subject.trim(), category, bookingId, message: message.trim() });
      toast('Ticket created', 'success');
      navigation.replace('TicketDetail', { ticketId: ticket.id });
    } catch (err: any) {
      toast(err?.message ?? 'Could not create the ticket', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Notice
          tone="info"
          body="If a payment was deducted but your booking still shows as pending, do not pay again. Share the booking code here and we will reconcile it."
        />

        <SectionHeader title="What's this about?" style={{ marginTop: spacing.xl }} />
        <View style={styles.chips}>
          {CATEGORIES.map((c) => (
            <Chip key={c.id} label={c.label} selected={category === c.id} onPress={() => setCategory(c.id)} />
          ))}
        </View>

        <SectionHeader title="Related booking" subtitle="Optional" style={{ marginTop: spacing.xl }} />
        <View style={styles.chips}>
          <Chip label="None" selected={!bookingId} onPress={() => setBookingId(undefined)} />
          {(bookings ?? []).slice(0, 6).map((b) => (
            <Chip key={b.id} label={`${b.code} · ${b.property.title}`} selected={bookingId === b.id} onPress={() => setBookingId(b.id)} />
          ))}
        </View>

        <Input label="Subject" placeholder="Refund status for booking SF-XXXX" value={subject} onChangeText={setSubject} containerStyle={{ marginTop: spacing.xl }} />
        <Input
          label="Details"
          placeholder="Tell us what happened…"
          multiline
          value={message}
          onChangeText={setMessage}
          containerStyle={{ marginTop: spacing.lg }}
          style={{ minHeight: 120, textAlignVertical: 'top' }}
        />

        <Button label="Submit ticket" size="lg" fullWidth loading={submitting} onPress={submit} style={{ marginTop: spacing.xl, marginBottom: insets.bottom + spacing.xl }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, backgroundColor: colors.white, flexGrow: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});