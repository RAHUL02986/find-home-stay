import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { Gallery } from '../../components/Gallery';
import { Calendar, DayMeta } from '../../components/Calendar';
import { Badge, Button, Divider, ErrorState, LoadingState, Row } from '../../components/ui';
import { amenityInfo, BED_LABELS } from '../../lib/amenities';
import { addDays, formatINR, todayISO } from '../../lib/format';
import { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function RoomDetailScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'RoomDetail'>>();
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, user, toast } = useApp();
  const { roomId, propertyId } = route.params;

  const { data: property, loading, error, refresh } = useAsync(() => client.getProperty(token, propertyId), [client, token, propertyId]);
  const from = todayISO();
  const to = addDays(from, 90);
  const { data: availability } = useAsync(() => client.getRoomAvailability(roomId, from, to), [client, roomId]);

  const room = property?.rooms?.find((r) => r.id === roomId);

  const dayMeta: Record<string, DayMeta> = React.useMemo(() => {
    const out: Record<string, DayMeta> = {};
    (availability ?? []).forEach((d) => {
      out[d.date] = { disabled: !d.available, blocked: d.blocked, booked: d.totalUnits - d.unitsAvailable, price: d.price };
    });
    return out;
  }, [availability]);

  if (loading) return <LoadingState label="Loading room…" />;
  if (error || !property || !room) return <ErrorState message={error ?? 'Room not found'} onRetry={refresh} />;

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        <Gallery images={room.images} height={260} />
        <View style={styles.body}>
          <Row style={{ gap: spacing.sm }}>
            <Badge label={property.title} tone="neutral" icon="home-outline" />
            {room.totalUnits > 1 ? <Badge label={`${room.totalUnits} units`} tone="info" /> : <Badge label="1 unit" tone="info" />}
          </Row>
          <Text style={[text.h1, { marginTop: spacing.md }]}>{room.name}</Text>
          <Text style={[text.body, { marginTop: spacing.sm }]}>{room.description}</Text>

          <View style={styles.specs}>
            {[
              { icon: 'bed-outline' as const, label: `${room.bedCount} ${BED_LABELS[room.bedType]}` },
              { icon: 'people-outline' as const, label: `Up to ${room.maxGuests} guests` },
              { icon: 'resize-outline' as const, label: `${room.sizeSqFt} sq ft` },
            ].map((s) => (
              <View key={s.label} style={styles.spec}>
                <Ionicons name={s.icon} size={18} color={colors.coral} />
                <Text style={[text.small, { color: colors.charcoal, marginTop: 6, textAlign: 'center' }]}>{s.label}</Text>
              </View>
            ))}
          </View>

          <Divider style={{ marginVertical: spacing.xl }} />

          <Text style={text.h3}>Room amenities</Text>
          <View style={styles.amenities}>
            {room.amenities.map((id) => {
              const info = amenityInfo(id);
              return (
                <View key={id} style={styles.amenity}>
                  <Ionicons name={info.icon} size={17} color={colors.charcoal} />
                  <Text style={[text.small, { color: colors.charcoal }]}>{info.label}</Text>
                </View>
              );
            })}
          </View>

          <Divider style={{ marginVertical: spacing.xl }} />

          <Text style={text.h3}>Availability & nightly price</Text>
          <Text style={[text.small, { marginTop: 2, marginBottom: spacing.md }]}>
            Greyed-out dates are booked or blocked by the host. Weekend rates are shown below each date.
          </Text>
          <View style={styles.calendarBox}>
            <Calendar mode="multi" dayMeta={dayMeta} showPrices selectedDates={[]} />
          </View>
          <Row style={{ gap: spacing.lg, marginTop: spacing.md }}>
            <Row style={{ gap: 6 }}>
              <View style={[styles.legend, { backgroundColor: colors.surfaceAlt }]} />
              <Text style={text.tiny}>Unavailable</Text>
            </Row>
            <Row style={{ gap: 6 }}>
              <View style={[styles.legend, { backgroundColor: colors.errorSoft }]} />
              <Text style={text.tiny}>Blocked by host</Text>
            </Row>
          </Row>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.price}>{formatINR(room.basePrice)}</Text>
          <Text style={text.tiny}>per night + taxes · {formatINR(room.cleaningFee)} cleaning</Text>
        </View>
        <Button
          label="Select room"
          size="lg"
          onPress={() => {
            if (!user) {
              toast('Sign in to book a stay', 'info');
              navigation.navigate('Auth');
              return;
            }
            navigation.navigate('BookingCreate', { propertyId, roomId });
          }}
          style={{ minWidth: 150 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.white },
  body: { padding: spacing.xl },
  specs: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl },
  spec: { flex: 1, alignItems: 'center', padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface },
  amenities: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.md },
  amenity: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface, paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: radius.pill },
  calendarBox: { padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
  legend: { width: 14, height: 14, borderRadius: 4 },
  footer: {
    position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.lg,
    paddingHorizontal: spacing.xl, paddingTop: spacing.md, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.divider,
  },
  price: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.charcoal },
});