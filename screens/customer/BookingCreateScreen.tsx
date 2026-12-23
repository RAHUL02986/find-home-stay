import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { Calendar, DayMeta } from '../../components/Calendar';
import { PriceBreakdown } from '../../components/PriceBreakdown';
import { Badge, Button, Card, Divider, ErrorState, Input, LoadingState, Notice, Row, SectionHeader, Stepper } from '../../components/ui';
import { CANCELLATION_COPY } from '../../lib/amenities';
import { addDays, formatDateRange, formatINR, nightsBetween, todayISO } from '../../lib/format';
import { RootStackParamList } from '../../navigation/types';
import { Quote } from '../../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function BookingCreateScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'BookingCreate'>>();
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, toast } = useApp();
  const { propertyId, roomId } = route.params;

  const [checkIn, setCheckIn] = useState<string | undefined>(route.params.checkIn);
  const [checkOut, setCheckOut] = useState<string | undefined>(route.params.checkOut);
  const [guests, setGuests] = useState(route.params.guests ?? 2);
  const [units, setUnits] = useState(1);
  const [couponInput, setCouponInput] = useState('');
  const [couponCode, setCouponCode] = useState<string | undefined>();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { data: property, loading, error, refresh } = useAsync(() => client.getProperty(token, propertyId), [client, token, propertyId]);
  const from = todayISO();
  const to = addDays(from, 120);
  const { data: availability } = useAsync(() => client.getRoomAvailability(roomId, from, to), [client, roomId]);
  const room = property?.rooms?.find((r) => r.id === roomId);

  const dayMeta: Record<string, DayMeta> = useMemo(() => {
    const out: Record<string, DayMeta> = {};
    (availability ?? []).forEach((d) => {
      out[d.date] = { disabled: !d.available, blocked: d.blocked, price: d.price };
    });
    return out;
  }, [availability]);

  const nights = nightsBetween(checkIn ?? '', checkOut ?? '');

  useEffect(() => {
    let active = true;
    if (!checkIn || !checkOut || nights <= 0 || !room) {
      setQuote(null);
      setQuoteError(null);
      return;
    }
    setQuoting(true);
    client
      .getQuote(token, { propertyId, roomId, checkIn, checkOut, units, guests, couponCode })
      .then((q) => {
        if (!active) return;
        setQuote(q);
        setQuoteError(null);
      })
      .catch((err: any) => {
        if (!active) return;
        setQuote(null);
        setQuoteError(err?.message ?? 'Could not price these dates');
      })
      .finally(() => active && setQuoting(false));
    return () => {
      active = false;
    };
  }, [client, token, propertyId, roomId, checkIn, checkOut, units, guests, couponCode, nights, room]);

  if (loading) return <LoadingState label="Preparing your booking…" />;
  if (error || !property || !room) return <ErrorState message={error ?? 'Room not found'} onRetry={refresh} />;

  const policy = CANCELLATION_COPY[property.cancellationPolicy];

  const applyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setCouponCode(code);
  };

  const submit = async () => {
    if (!checkIn || !checkOut) {
      toast('Select your check-in and check-out dates', 'error');
      return;
    }
    if (!quote?.available) {
      toast(quoteError ?? 'These dates are not available', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const booking = await client.createBooking(token, { propertyId, roomId, checkIn, checkOut, units, guests, couponCode });
      navigation.replace('Payment', { bookingId: booking.id });
    } catch (err: any) {
      toast(err?.message ?? 'Could not create the booking', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: 150 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Card style={styles.summary}>
          <Image source={{ uri: room.images[0] }} style={styles.image} contentFit="cover" />
          <View style={{ flex: 1 }}>
            <Text style={[text.h3, { fontSize: 15 }]} numberOfLines={1}>
              {property.title}
            </Text>
            <Text style={[text.small, { marginTop: 2 }]} numberOfLines={1}>
              {room.name} · {property.city}, {property.state}
            </Text>
            <Row style={{ gap: 6, marginTop: 6 }}>
              <Ionicons name="star" size={13} color={colors.gold} />
              <Text style={text.small}>{property.rating.toFixed(2)}</Text>
              <Text style={text.tiny}>({property.reviewCount})</Text>
            </Row>
          </View>
        </Card>

        <SectionHeader title="Your stay" subtitle={checkIn && checkOut ? formatDateRange(checkIn, checkOut) : 'Select check-in and check-out'} style={{ marginTop: spacing.xl }} />
        <View style={styles.calendarBox}>
          <Calendar
            checkIn={checkIn}
            checkOut={checkOut}
            onChange={(ci, co) => {
              setCheckIn(ci);
              setCheckOut(co);
            }}
            dayMeta={dayMeta}
          />
        </View>
        {nights > 0 ? (
          <Text style={[text.small, { marginTop: spacing.sm }]}>
            {`${nights} night${nights === 1 ? '' : 's'} · check-in ${property.checkInTime} · check-out ${property.checkOutTime}`}
          </Text>
        ) : null}

        <Divider style={{ marginVertical: spacing.xl }} />

        <SectionHeader title="Guests & rooms" />
        <Stepper label="Guests" value={guests} min={1} max={room.maxGuests * room.totalUnits} onChange={setGuests} />
        {room.totalUnits > 1 ? (
          <View style={{ marginTop: spacing.lg }}>
            <Stepper label="Rooms" value={units} min={1} max={room.totalUnits} onChange={setUnits} />
          </View>
        ) : null}
        <Text style={[text.tiny, { marginTop: spacing.sm }]}>
          This room hosts up to {room.maxGuests} guest{room.maxGuests === 1 ? '' : 's'} per unit.
        </Text>

        <Divider style={{ marginVertical: spacing.xl }} />

        <SectionHeader title="Coupon" subtitle="Have a promo code?" />
        <Row style={{ gap: spacing.sm }}>
          <Input
            placeholder="WELCOME10"
            autoCapitalize="characters"
            value={couponInput}
            onChangeText={setCouponInput}
            containerStyle={{ flex: 1 }}
          />
          <Button label={couponCode ? 'Applied' : 'Apply'} variant="outline" onPress={applyCoupon} disabled={!couponInput.trim()} />
        </Row>
        {couponCode ? (
          <Pressable onPress={() => { setCouponCode(undefined); setCouponInput(''); }} style={{ marginTop: spacing.sm }} accessibilityRole="button">
            <Text style={styles.link}>Remove coupon {couponCode}</Text>
          </Pressable>
        ) : (
          <Pressable onPress={() => navigation.navigate('Coupons')} style={{ marginTop: spacing.sm }} accessibilityRole="button">
            <Text style={styles.link}>View available offers</Text>
          </Pressable>
        )}

        <Divider style={{ marginVertical: spacing.xl }} />

        <SectionHeader title="Price details" />
        {quoteError ? <Notice tone="error" body={quoteError} /> : null}
        {quoting && !quote ? <LoadingState label="Calculating…" /> : null}
        {quote ? <PriceBreakdown pricing={quote} /> : null}
        {quote && !quote.available ? <Notice tone="warning" body={quote.reason ?? 'Not enough rooms for these dates'} /> : null}

        <View style={styles.policyBox}>
          <Badge label={`${policy.title} cancellation`} tone={property.cancellationPolicy === 'flexible' ? 'success' : 'info'} />
          <Text style={[text.small, { marginTop: 6 }]}>{policy.summary}</Text>
        </View>

        <Notice
          tone="info"
          title="How confirmation works"
          body="Your room is held for 15 minutes while you pay. The booking is confirmed only after the payment is captured and verified and the host accepts (or instantly for Instant Book listings)."
        />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.price}>{quote ? formatINR(quote.total) : '—'}</Text>
          <Text style={text.tiny}>{quote ? `for ${quote.nights} night${quote.nights === 1 ? '' : 's'}` : 'Select dates'}</Text>
        </View>
        <Button label="Continue to pay" size="lg" loading={submitting} disabled={!quote?.available} onPress={submit} style={{ minWidth: 170 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.white },
  summary: { flexDirection: 'row', gap: spacing.md, padding: spacing.md },
  image: { width: 76, height: 76, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
  calendarBox: { padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
  link: { fontFamily: fonts.semibold, fontSize: 13, color: colors.coral },
  policyBox: { marginTop: spacing.xl, marginBottom: spacing.lg, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface },
  footer: {
    position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.lg,
    paddingHorizontal: spacing.xl, paddingTop: spacing.md, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.divider,
  },
  price: { fontFamily: fonts.extrabold, fontSize: 22, color: colors.charcoal },
});