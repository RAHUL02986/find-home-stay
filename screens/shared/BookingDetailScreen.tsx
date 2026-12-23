import React, { useCallback, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { PriceBreakdown } from '../../components/PriceBreakdown';
import { Avatar, Badge, Button, Card, Divider, ErrorState, Input, LoadingState, Notice, Row, SandboxBadge } from '../../components/ui';
import { bookingStatusMeta, paymentStatusMeta } from '../../lib/status';
import { estimateRefund } from '../../lib/pricing';
import { CANCELLATION_COPY } from '../../lib/amenities';
import { formatDate, formatDateRange, formatDateTime, formatINR, pluralize } from '../../lib/format';
import { RootStackParamList } from '../../navigation/types';
import { Booking } from '../../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function BookingDetailScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'BookingDetail'>>();
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, user, isSandbox, toast, refreshBadges } = useApp();
  const { bookingId } = route.params;
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [declineMessage, setDeclineMessage] = useState('');

  const { data: booking, loading, error, refresh } = useAsync(() => client.getBooking(token, bookingId), [client, token, bookingId]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  if (loading && !booking) return <LoadingState label="Loading booking…" />;
  if (error || !booking) return <ErrorState message={error ?? 'Booking not found'} onRetry={refresh} />;

  const isHost = user?.id === booking.hostId;
  const status = bookingStatusMeta(booking);
  const payment = paymentStatusMeta(booking.paymentStatus, booking.isSimulated);
  const policy = CANCELLATION_COPY[booking.property.cancellationPolicy];
  const refundEstimate = estimateRefund(booking.property.cancellationPolicy, booking.pricing.total, booking.checkIn);
  const canCancel = ['hold', 'payment_verified', 'confirmed'].includes(booking.status);
  const canReview = !isHost && booking.status === 'completed' && !booking.reviewed;
  const awaitingHost = isHost && booking.status === 'payment_verified';

  const act = async (fn: () => Promise<Booking>, successMessage: string) => {
    setBusy(true);
    try {
      await fn();
      toast(successMessage, 'success');
      refresh();
      void refreshBadges();
    } catch (err: any) {
      toast(err?.message ?? 'Action failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const openThread = async () => {
    const otherId = isHost ? booking.customerId : booking.hostId;
    setBusy(true);
    try {
      const thread = await client.startThread(token, {
        propertyId: booking.propertyId,
        hostId: isHost ? booking.hostId : otherId,
        text: isHost ? `Hi ${booking.customer.name.split(' ')[0]}, regarding booking ${booking.code}.` : `Hi ${booking.host.name.split(' ')[0]}, regarding booking ${booking.code}.`,
      });
      navigation.navigate('Chat', { threadId: thread.id });
    } catch (err: any) {
      toast(err?.message ?? 'Could not open the conversation', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: 150 }} showsVerticalScrollIndicator={false}>
        <Card padded={false} style={{ overflow: 'hidden' }}>
          <Image source={{ uri: booking.property.images[0] }} style={styles.hero} contentFit="cover" />
          <View style={{ padding: spacing.lg }}>
            <Row style={{ justifyContent: 'space-between', gap: spacing.sm }}>
              <Badge label={status.label} tone={status.tone} icon={status.icon} />
              {booking.isSimulated ? <SandboxBadge label="Simulated" /> : null}
            </Row>
            <Text style={[text.h2, { marginTop: spacing.md }]}>{booking.property.title}</Text>
            <Text style={[text.small, { marginTop: 2 }]}>
              {booking.room.name} · {booking.property.city}, {booking.property.state}
            </Text>
            <Row style={{ gap: spacing.sm, marginTop: spacing.md }}>
              <Ionicons name="calendar-outline" size={15} color={colors.muted} />
              <Text style={[text.bodyMedium, { color: colors.charcoal }]}>
                {`${formatDateRange(booking.checkIn, booking.checkOut)} · ${pluralize(booking.nights, 'night')}`}
              </Text>
            </Row>
            <Text style={[text.tiny, { marginTop: 6 }]}>
              Booking {booking.code} · created {formatDateTime(booking.createdAt)}
            </Text>
            <Notice tone={status.tone === 'neutral' ? 'info' : status.tone} body={status.description} />
          </View>
        </Card>

        {booking.isSimulated ? (
          <Notice
            tone="warning"
            title="Simulated booking"
            body="This record was created by the offline sandbox. No payment was processed and no room is really reserved."
            icon="flask-outline"
          />
        ) : null}

        {booking.checkInCode && booking.status === 'confirmed' ? (
          <Card style={{ marginTop: spacing.lg }}>
            <Row style={{ gap: spacing.md }}>
              <View style={styles.codeBox}>
                <Ionicons name="key-outline" size={20} color={colors.coral} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={text.small}>Check-in code</Text>
                <Text style={styles.code}>{booking.checkInCode}</Text>
                <Text style={text.tiny}>Share this with your host at check-in.</Text>
              </View>
            </Row>
          </Card>
        ) : null}

        <Card style={{ marginTop: spacing.lg }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={text.h3}>Payment</Text>
            {payment ? <Badge label={payment.label} tone={payment.tone} /> : null}
          </Row>
          <View style={{ marginTop: spacing.md }}>
            <PriceBreakdown pricing={booking.pricing} perspective={isHost ? 'host' : 'customer'} />
          </View>
          {booking.authorizeNetOrderId ? <Text style={[text.tiny, { marginTop: spacing.sm }]}>Order {booking.authorizeNetOrderId}</Text> : null}
          {booking.authorizeNetTransactionId ? <Text style={text.tiny}>Transaction {booking.authorizeNetTransactionId}</Text> : null}
          {!isHost && booking.status === 'hold' ? (
            <Button label="Complete payment" fullWidth icon="lock-closed-outline" onPress={() => navigation.navigate('Payment', { bookingId })} style={{ marginTop: spacing.lg }} />
          ) : null}
        </Card>

        {booking.cancellation ? (
          <Card style={{ marginTop: spacing.lg }}>
            <Text style={text.h3}>Cancellation & refund</Text>
            <Text style={[text.small, { marginTop: 4 }]}>
              Cancelled by {booking.cancellation.by} on {formatDate(booking.cancellation.at.slice(0, 10))}
              {booking.cancellation.reason ? ` · “${booking.cancellation.reason}”` : ''}
            </Text>
            <Divider style={{ marginVertical: spacing.md }} />
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={text.body}>Refund amount</Text>
              <Text style={[text.body, { fontFamily: fonts.bold }]}>{formatINR(booking.cancellation.refundAmount)}</Text>
            </Row>
            <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
              <Text style={text.body}>Refund status</Text>
              <Badge
                label={booking.cancellation.refundStatus === 'processed' ? 'Processed' : booking.cancellation.refundStatus === 'pending' ? 'Pending gateway confirmation' : 'None'}
                tone={booking.cancellation.refundStatus === 'processed' ? 'success' : booking.cancellation.refundStatus === 'pending' ? 'warning' : 'neutral'}
              />
            </Row>
            {booking.cancellation.refundStatus === 'pending' ? (
              <Text style={[text.tiny, { marginTop: spacing.sm }]}>
                Refunds are initiated immediately but are only marked processed once the gateway confirms them.
              </Text>
            ) : null}
          </Card>
        ) : null}

        <Card style={{ marginTop: spacing.lg }}>
          <Text style={text.h3}>{isHost ? 'Guest' : 'Host'}</Text>
          <Row style={{ marginTop: spacing.md, gap: spacing.md }}>
            <Avatar uri={isHost ? booking.customer.avatar : booking.host.avatar} name={isHost ? booking.customer.name : booking.host.name} size={46} />
            <View style={{ flex: 1 }}>
              <Text style={text.bodyMedium}>{isHost ? booking.customer.name : booking.host.name}</Text>
              <Text style={text.small}>{pluralize(booking.guests, 'guest')} · {pluralize(booking.units, 'room')}</Text>
            </View>
            <Button label="Message" variant="outline" size="sm" icon="chatbubble-ellipses-outline" onPress={openThread} loading={busy} />
          </Row>
        </Card>

        <Card style={{ marginTop: spacing.lg }}>
          <Text style={text.h3}>Timeline</Text>
          <View style={{ marginTop: spacing.md }}>
            {booking.timeline.map((e, i) => (
              <View key={`${e.at}-${i}`} style={styles.event}>
                <View style={styles.eventRail}>
                  <View style={[styles.eventDot, i === booking.timeline.length - 1 && { backgroundColor: colors.coral }]} />
                  {i < booking.timeline.length - 1 ? <View style={styles.eventLine} /> : null}
                </View>
                <View style={{ flex: 1, paddingBottom: spacing.lg }}>
                  <Text style={text.bodyMedium}>{e.label}</Text>
                  <Text style={text.tiny}>
                    {formatDateTime(e.at)} · {e.actor}
                  </Text>
                  {e.note ? <Text style={[text.small, { marginTop: 2 }]}>{e.note}</Text> : null}
                </View>
              </View>
            ))}
          </View>
        </Card>

        <Card style={{ marginTop: spacing.lg }}>
          <Text style={text.h3}>Stay details</Text>
          <Row style={{ justifyContent: 'space-between', marginTop: spacing.md }}>
            <Text style={text.body}>Check-in</Text>
            <Text style={text.bodyMedium}>{formatDate(booking.checkIn, 'long')} · {booking.property.checkInTime}</Text>
          </Row>
          <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
            <Text style={text.body}>Check-out</Text>
            <Text style={text.bodyMedium}>{formatDate(booking.checkOut, 'long')} · {booking.property.checkOutTime}</Text>
          </Row>
          <Divider style={{ marginVertical: spacing.md }} />
          <Badge label={`${policy.title} cancellation`} tone="info" />
          <Text style={[text.small, { marginTop: 6 }]}>{policy.summary}</Text>
        </Card>

        {isSandbox ? (
          <Card style={{ marginTop: spacing.lg, borderColor: colors.warningSoft, backgroundColor: '#FFFDF8' }}>
            <Row style={{ gap: spacing.sm }}>
              <Ionicons name="flask-outline" size={18} color={colors.warning} />
              <Text style={text.h3}>Sandbox tools</Text>
            </Row>
            <Text style={[text.small, { marginTop: 4 }]}>
              Simulate the gateway webhooks the real API would receive. Every simulated event is labelled as such.
            </Text>
            <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
              {booking.status === 'hold' ? (
                <>
                  <Button
                    label="Simulate payment.captured webhook"
                    variant="outline"
                    size="sm"
                    icon="checkmark-circle-outline"
                    loading={busy}
                    onPress={() => client.simulateEvent && act(() => client.simulateEvent!(token, booking.id, 'payment.captured'), 'Simulated payment capture')}
                  />
                  <Button
                    label="Simulate payment.failed webhook"
                    variant="outline"
                    size="sm"
                    icon="close-circle-outline"
                    loading={busy}
                    onPress={() => client.simulateEvent && act(() => client.simulateEvent!(token, booking.id, 'payment.failed'), 'Simulated payment failure')}
                  />
                </>
              ) : null}
              {booking.cancellation?.refundStatus === 'pending' ? (
                <Button
                  label="Simulate refund.processed webhook"
                  variant="outline"
                  size="sm"
                  icon="cash-outline"
                  loading={busy}
                  onPress={() => client.simulateEvent && act(() => client.simulateEvent!(token, booking.id, 'refund.processed'), 'Simulated refund confirmation')}
                />
              ) : null}
              {booking.status !== 'hold' && booking.cancellation?.refundStatus !== 'pending' ? (
                <Text style={text.tiny}>No webhook is pending for this booking.</Text>
              ) : null}
            </View>
          </Card>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        {awaitingHost ? (
          <Row style={{ gap: spacing.md }}>
            <Button
              label="Decline"
              variant="danger"
              style={{ flex: 1 }}
              disabled={busy}
              onPress={() => setDeclineOpen(true)}
            />
            <Button
              label="Accept booking"
              style={{ flex: 1.4 }}
              loading={busy}
              onPress={() => act(() => client.respondToBooking(token, booking.id, 'accept'), 'Booking confirmed')}
            />
          </Row>
        ) : (
          <Row style={{ gap: spacing.sm, flexWrap: 'wrap' }}>
            {canReview ? (
              <Button label="Write a review" icon="star-outline" onPress={() => navigation.navigate('WriteReview', { bookingId })} style={{ flex: 1 }} />
            ) : null}
            {canCancel ? (
              <Button label="Cancel booking" variant="danger" onPress={() => setCancelOpen(true)} style={{ flex: 1 }} />
            ) : null}
            <Button label="Get help" variant="outline" icon="help-circle-outline" onPress={() => navigation.navigate('NewTicket', { bookingId })} style={{ flex: 1 }} />
          </Row>
        )}
      </View>

      <Modal visible={cancelOpen} transparent animationType="slide" onRequestClose={() => setCancelOpen(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
            <Text style={text.h2}>Cancel this booking?</Text>
            {booking.paymentStatus === 'captured' ? (
              <Notice
                tone={refundEstimate.refundAmount > 0 ? 'info' : 'warning'}
                title={`Estimated refund: ${formatINR(refundEstimate.refundAmount)}`}
                body={refundEstimate.note}
              />
            ) : (
              <Notice tone="info" body="No payment has been captured for this booking, so there is nothing to refund." />
            )}
            <Input
              placeholder="Reason for cancelling (optional)"
              value={cancelReason}
              onChangeText={setCancelReason}
              containerStyle={{ marginTop: spacing.md }}
            />
            <Row style={{ gap: spacing.md, marginTop: spacing.lg }}>
              <Button label="Keep booking" variant="outline" style={{ flex: 1 }} onPress={() => setCancelOpen(false)} />
              <Button
                label="Cancel booking"
                variant="danger"
                style={{ flex: 1 }}
                loading={busy}
                onPress={async () => {
                  await act(() => client.cancelBooking(token, booking.id, cancelReason.trim()), 'Booking cancelled');
                  setCancelOpen(false);
                }}
              />
            </Row>
          </View>
        </View>
      </Modal>

      <Modal visible={declineOpen} transparent animationType="slide" onRequestClose={() => setDeclineOpen(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
            <Text style={text.h2}>Decline this request?</Text>
            <Notice tone="warning" body="The guest’s payment has been verified. Declining triggers a full refund to their original payment method." />
            <Input
              placeholder="A short note for the guest"
              value={declineMessage}
              onChangeText={setDeclineMessage}
              containerStyle={{ marginTop: spacing.md }}
            />
            <Row style={{ gap: spacing.md, marginTop: spacing.lg }}>
              <Button label="Go back" variant="outline" style={{ flex: 1 }} onPress={() => setDeclineOpen(false)} />
              <Button
                label="Decline & refund"
                variant="danger"
                style={{ flex: 1 }}
                loading={busy}
                onPress={async () => {
                  await act(() => client.respondToBooking(token, booking.id, 'decline', declineMessage.trim()), 'Request declined');
                  setDeclineOpen(false);
                }}
              />
            </Row>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  hero: { width: '100%', height: 170, backgroundColor: colors.surfaceAlt },
  codeBox: { width: 46, height: 46, borderRadius: radius.md, backgroundColor: colors.coralSoft, alignItems: 'center', justifyContent: 'center' },
  code: { fontFamily: fonts.extrabold, fontSize: 24, color: colors.charcoal, letterSpacing: 3 },
  event: { flexDirection: 'row', gap: spacing.md },
  eventRail: { alignItems: 'center', width: 14 },
  eventDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.faint, marginTop: 5 },
  eventLine: { flex: 1, width: 2, backgroundColor: colors.divider, marginVertical: 4 },
  footer: {
    position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.xl, paddingTop: spacing.md,
    backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.divider,
  },
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.xl },
});