import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, shadows, spacing, text } from '../theme';
import { Booking } from '../types';
import { formatDateRange, formatINR, pluralize } from '../lib/format';
import { bookingStatusMeta, paymentStatusMeta } from '../lib/status';
import { Badge, SandboxBadge } from './ui';

interface Props {
  booking: Booking;
  onPress: () => void;
  perspective?: 'customer' | 'host';
}

export function BookingCard({ booking, onPress, perspective = 'customer' }: Props) {
  const meta = bookingStatusMeta(booking);
  const payment = paymentStatusMeta(booking.paymentStatus, booking.isSimulated);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && { opacity: 0.94 }]}>
      <View style={styles.row}>
        <Image source={{ uri: booking.property.images[0] }} style={styles.image} contentFit="cover" transition={150} />
        <View style={{ flex: 1 }}>
          <View style={styles.rowBetween}>
            <Badge label={meta.label} tone={meta.tone} icon={meta.icon} />
            {booking.isSimulated ? <SandboxBadge label="Simulated" /> : null}
          </View>
          <Text style={[text.h3, { marginTop: 8 }]} numberOfLines={1}>
            {booking.property.title}
          </Text>
          <Text style={[text.small, { marginTop: 2 }]} numberOfLines={1}>
            {booking.room.name} · {booking.property.city}
          </Text>
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.rowBetween}>
        <View style={styles.row}>
          <Ionicons name="calendar-outline" size={15} color={colors.muted} />
          <Text style={[text.smallMedium, { marginLeft: 6, color: colors.charcoal }]}>
            {formatDateRange(booking.checkIn, booking.checkOut)}
          </Text>
        </View>
        <Text style={[text.small, { color: colors.muted }]}>{pluralize(booking.nights, 'night')}</Text>
      </View>

      <View style={[styles.rowBetween, { marginTop: spacing.sm }]}>
        <View style={styles.row}>
          <Ionicons name={perspective === 'host' ? 'person-outline' : 'home-outline'} size={15} color={colors.muted} />
          <Text style={[text.small, { marginLeft: 6 }]} numberOfLines={1}>
            {perspective === 'host' ? booking.customer.name : `Host: ${booking.host.name}`}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.price}>
            {formatINR(perspective === 'host' ? booking.pricing.hostPayout : booking.pricing.total)}
          </Text>
          <Text style={[text.tiny, { color: colors.muted }]}>
            {perspective === 'host' ? 'your payout' : payment ? payment.label : ''}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
    padding: spacing.lg, ...shadows.sm,
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  image: { width: 84, height: 84, borderRadius: radius.md, marginRight: spacing.md, backgroundColor: colors.surfaceAlt },
  divider: { height: 1, backgroundColor: colors.divider, marginVertical: spacing.md },
  price: { fontFamily: fonts.bold, fontSize: 16, color: colors.charcoal },
});