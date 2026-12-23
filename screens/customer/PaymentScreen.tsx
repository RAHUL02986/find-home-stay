import React, { useEffect, useRef, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { Badge, Button, Card, Divider, ErrorState, LoadingState, Notice, Row, SandboxBadge } from '../../components/ui';
import { PriceBreakdown } from '../../components/PriceBreakdown';
import { bookingStatusMeta, paymentStatusMeta } from '../../lib/status';
import { formatDateRange, formatINR, formatDateTime } from '../../lib/format';
import { RootStackParamList } from '../../navigation/types';
import { Booking, PaymentOrder } from '../../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function PaymentScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'Payment'>>();
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, isSandbox, toast } = useApp();
  const { bookingId } = route.params;

  const [order, setOrder] = useState<PaymentOrder | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [creating, setCreating] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [booking, setBooking] = useState<Booking | null>(null);
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const { data: initialBooking, loading, error } = useAsync(() => client.getBooking(token, bookingId), [client, token, bookingId]);

  useEffect(() => {
    setBooking(initialBooking ?? null);
  }, [initialBooking]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!initialBooking) return;
      if (initialBooking.paymentStatus === 'captured') {
        setCreating(false);
        return;
      }
      setCreating(true);
      try {
        const o = await client.createPaymentOrder(token, bookingId);
        if (active) setOrder(o);
      } catch (err: any) {
        if (active) setOrderError(err?.message ?? 'Could not start the payment');
      } finally {
        if (active) setCreating(false);
      }
    })();
    return () => {
      active = false;
      if (pollTimer.current) clearInterval(pollTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialBooking?.id]);

  const refreshBooking = async () => {
    try {
      const b = await client.syncPaymentStatus(token, bookingId);
      setBooking(b);
      return b;
    } catch {
      return null;
    }
  };

  /** Live mode: hand off to Authorize.Net hosted checkout, then wait for the server to verify. */
  const openHostedCheckout = async () => {
    if (!order?.checkoutUrl) return;
    setWaiting(true);
    await Linking.openURL(order.checkoutUrl);
    let attempts = 0;
    pollTimer.current = setInterval(async () => {
      attempts += 1;
      const b = await refreshBooking();
      if (b && (b.paymentStatus === 'captured' || b.paymentStatus === 'failed' || b.status === 'expired')) {
        if (pollTimer.current) clearInterval(pollTimer.current);
        setWaiting(false);
        if (b.paymentStatus === 'captured') toast('Payment verified by the gateway', 'success');
        else toast('Payment was not completed', 'error');
      } else if (attempts > 40) {
        if (pollTimer.current) clearInterval(pollTimer.current);
        setWaiting(false);
      }
    }, 3000);
  };

  const simulatePayment = async () => {
    setProcessing(true);
    try {
      const b = await client.verifyPayment(token, bookingId, { simulate: true });
      setBooking(b);
      toast('Simulated payment captured — no real money moved', 'info');
    } catch (err: any) {
      toast(err?.message ?? 'Payment simulation failed', 'error');
    } finally {
      setProcessing(false);
    }
  };

  if (loading) return <LoadingState label="Loading payment…" />;
  if (error || !booking) return <ErrorState message={error ?? 'Booking not found'} />;

  const status = bookingStatusMeta(booking);
  const payment = paymentStatusMeta(booking.paymentStatus, booking.isSimulated);
  const paid = booking.paymentStatus === 'captured';

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: 140 }} showsVerticalScrollIndicator={false}>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Badge label={status.label} tone={status.tone} icon={status.icon} />
            {booking.isSimulated ? <SandboxBadge label="Simulated" /> : null}
          </Row>
          <Text style={[text.h2, { marginTop: spacing.md }]}>{booking.property.title}</Text>
          <Text style={[text.small, { marginTop: 2 }]}>
            {booking.room.name} · {formatDateRange(booking.checkIn, booking.checkOut)}
          </Text>
          <Divider style={{ marginVertical: spacing.lg }} />
          <PriceBreakdown pricing={booking.pricing} />
        </Card>

        <Card style={{ marginTop: spacing.lg }}>
          <Row style={{ gap: spacing.sm }}>
            <Ionicons name="shield-checkmark-outline" size={20} color={colors.success} />
            <Text style={text.h3}>Payment status</Text>
          </Row>
          <Row style={{ marginTop: spacing.md, gap: spacing.sm }}>
            {payment ? <Badge label={payment.label} tone={payment.tone} /> : null}
            <Text style={[text.tiny, { color: colors.muted }]}>Booking {booking.code}</Text>
          </Row>
          <Text style={[text.small, { marginTop: spacing.sm }]}>{status.description}</Text>
          {booking.authorizeNetOrderId ? (
            <Text style={[text.tiny, { marginTop: spacing.sm }]}>
              Order {booking.authorizeNetOrderId}
              {booking.authorizeNetTransactionId ? ` · Transaction ${booking.authorizeNetTransactionId}` : ''}
            </Text>
          ) : null}
          {booking.holdExpiresAt && booking.status === 'hold' ? (
            <Text style={[text.tiny, { marginTop: 4, color: colors.warning }]}>Hold expires {formatDateTime(booking.holdExpiresAt)}</Text>
          ) : null}
        </Card>

        {isSandbox ? (
          <Notice
            tone="warning"
            title="Sandbox payment"
            body="No payment gateway is connected. The button below simulates the payment.captured webhook so you can walk through the booking flow. Nothing is charged and no room is really reserved."
            icon="flask-outline"
          />
        ) : (
          <Notice
            tone="info"
            title="Verified payments only"
            body="StayFinder confirms a booking only after Authorize.Net reports a captured payment and the server verifies it. Closing this screen early will not confirm your booking."
          />
        )}

        {orderError ? <Notice tone="error" body={orderError} /> : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        {paid ? (
          <Button label="View booking" size="lg" fullWidth icon="arrow-forward" onPress={() => navigation.replace('BookingDetail', { bookingId })} />
        ) : isSandbox ? (
          <Button
            label="Simulate payment capture"
            size="lg"
            fullWidth
            icon="flask-outline"
            loading={processing || creating}
            onPress={simulatePayment}
          />
        ) : waiting ? (
          <Button label="Waiting for verification…" size="lg" fullWidth loading onPress={() => undefined} />
        ) : (
          <Button
            label={`Pay ${formatINR(booking.pricing.total)}`}
            size="lg"
            fullWidth
            icon="lock-closed-outline"
            loading={creating}
            disabled={!order}
            onPress={openHostedCheckout}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  footer: {
    position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.xl, paddingTop: spacing.md,
    backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.divider,
  },
});