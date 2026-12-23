import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, shadows, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useWishlist } from '../../context/WishlistContext';
import { useAsync } from '../../lib/hooks';
import { Gallery } from '../../components/Gallery';
import { MapView } from '../../components/MapView';
import { Avatar, Badge, Button, Divider, IconButton, Input, LoadingState, ErrorState, Rating, Row, SandboxBadge } from '../../components/ui';
import { amenityInfo, BED_LABELS, CANCELLATION_COPY, propertyTypeLabel } from '../../lib/amenities';
import { formatDate, formatINR, pluralize } from '../../lib/format';
import { RootStackParamList } from '../../navigation/types';
import { Room } from '../../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function PropertyDetailScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'PropertyDetail'>>();
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, user, toast } = useApp();
  const { isWishlisted, toggle } = useWishlist();
  const [expanded, setExpanded] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const { propertyId, checkIn, checkOut, guests } = route.params;
  const { data: property, loading, error, refresh } = useAsync(() => client.getProperty(token, propertyId), [client, token, propertyId]);
  const { data: reviews } = useAsync(() => client.getReviews(propertyId), [client, propertyId]);

  const rooms = useMemo(() => (property?.rooms ?? []).filter((r) => r.isActive), [property]);
  const saved = property ? isWishlisted(property.id) : false;
  const visibleReviews = showAllReviews ? reviews ?? [] : (reviews ?? []).slice(0, 3);

  const sendMessage = async () => {
    if (!property) return;
    if (!user || !token) {
      navigation.navigate('Auth');
      return;
    }
    if (message.trim().length < 4) {
      toast('Write a short message first', 'error');
      return;
    }
    setSending(true);
    try {
      const thread = await client.startThread(token, { propertyId: property.id, hostId: property.hostId, text: message.trim() });
      setContactOpen(false);
      setMessage('');
      navigation.navigate('Chat', { threadId: thread.id });
    } catch (err: any) {
      toast(err?.message ?? 'Could not send message', 'error');
    } finally {
      setSending(false);
    }
  };

  if (loading) return <LoadingState label="Loading property…" />;
  if (error || !property) return <ErrorState message={error ?? 'Property not found'} onRetry={refresh} />;

  const policy = CANCELLATION_COPY[property.cancellationPolicy];

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        <Gallery
          images={property.images}
          height={330}
          overlay={
            <View style={[styles.floating, { paddingTop: insets.top + spacing.sm }]}>
              <IconButton icon="chevron-back" tone="white" onPress={() => navigation.goBack()} accessibilityLabel="Back" />
              <View style={styles.floatingRight}>
                <IconButton icon="share-outline" tone="white" onPress={() => toast('Share link copied', 'info')} accessibilityLabel="Share" />
                <IconButton
                  icon={saved ? 'heart' : 'heart-outline'}
                  tone="white"
                  onPress={() => void toggle(property.id)}
                  accessibilityLabel={saved ? 'Remove from wishlist' : 'Save'}
                />
              </View>
            </View>
          }
        />

        <View style={styles.body}>
          <Row style={{ gap: spacing.sm, flexWrap: 'wrap' }}>
            <Badge label={propertyTypeLabel(property.type)} tone="neutral" />
            {property.instantBook ? <Badge label="Instant Book" tone="charcoal" icon="flash" /> : null}
            {property.host?.superhost ? <Badge label="Superhost" tone="coral" icon="ribbon-outline" /> : null}
          </Row>

          <Text style={[text.h1, { marginTop: spacing.md }]}>{property.title}</Text>
          <Row style={{ marginTop: 6, gap: spacing.sm }}>
            <Rating value={property.rating} count={property.reviewCount} />
            <Text style={text.small}>·</Text>
            <Ionicons name="location-outline" size={14} color={colors.muted} />
            <Text style={text.small} numberOfLines={1}>
              {property.city}, {property.state}
            </Text>
          </Row>

          <View style={styles.hostCard}>
            <Avatar uri={property.host?.avatar} name={property.host?.name ?? 'Host'} size={48} />
            <View style={{ flex: 1 }}>
              <Text style={text.h3}>Hosted by {property.host?.name}</Text>
              <Text style={[text.small, { marginTop: 2 }]}>
                {property.host?.superhost ? 'Superhost · ' : ''}Responds within an hour
              </Text>
            </View>
            <Button label="Contact" variant="outline" size="sm" icon="chatbubble-ellipses-outline" onPress={() => setContactOpen(true)} />
          </View>

          <Text style={[text.h3, styles.sectionTitle]}>About this place</Text>
          <Text style={text.body} numberOfLines={expanded ? undefined : 4}>
            {property.description}
          </Text>
          <Pressable onPress={() => setExpanded((e) => !e)} accessibilityRole="button">
            <Text style={styles.link}>{expanded ? 'Show less' : 'Read more'}</Text>
          </Pressable>

          <Divider style={{ marginVertical: spacing.xl }} />

          <Text style={[text.h3, styles.sectionTitle]}>What this place offers</Text>
          <View style={styles.amenities}>
            {property.amenities.map((id) => {
              const info = amenityInfo(id);
              return (
                <View key={id} style={styles.amenity}>
                  <Ionicons name={info.icon} size={18} color={colors.charcoal} />
                  <Text style={[text.small, { color: colors.charcoal, flex: 1 }]} numberOfLines={1}>
                    {info.label}
                  </Text>
                </View>
              );
            })}
          </View>

          <Divider style={{ marginVertical: spacing.xl }} />

          <Text style={[text.h3, styles.sectionTitle]}>Choose your room</Text>
          {rooms.length === 0 ? (
            <Text style={text.small}>This host has not published any rooms yet.</Text>
          ) : (
            rooms.map((room) => <RoomRow key={room.id} room={room} propertyId={property.id} checkIn={checkIn} checkOut={checkOut} guests={guests} />)
          )}

          <Divider style={{ marginVertical: spacing.xl }} />

          <View style={styles.rowBetween}>
            <Text style={text.h3}>
              {property.rating ? `${property.rating.toFixed(2)} · ` : ''}
              {pluralize(property.reviewCount, 'review')}
            </Text>
            <Rating value={property.rating} showValue={false} size={16} />
          </View>
          <View style={{ marginTop: spacing.md, gap: spacing.md }}>
            {visibleReviews.map((r) => (
              <View key={r.id} style={styles.review}>
                <Row style={{ gap: spacing.sm }}>
                  <Avatar uri={r.author.avatar} name={r.author.name} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text style={text.bodyMedium}>{r.author.name}</Text>
                    <Text style={text.tiny}>{formatDate(r.createdAt.slice(0, 10), 'monthYear')}</Text>
                  </View>
                  <Row style={{ gap: 2 }}>
                    {Array.from({ length: r.rating }).map((_, i) => (
                      <Ionicons key={i} name="star" size={12} color={colors.gold} />
                    ))}
                  </Row>
                </Row>
                <Text style={[text.body, { marginTop: spacing.sm }]}>{r.comment}</Text>
                {r.hostReply ? (
                  <View style={styles.reply}>
                    <Text style={[text.tiny, { color: colors.coralDark }]}>Host reply</Text>
                    <Text style={[text.small, { marginTop: 2 }]}>{r.hostReply.text}</Text>
                  </View>
                ) : null}
              </View>
            ))}
            {(reviews?.length ?? 0) > 3 ? (
              <Button label={showAllReviews ? 'Show fewer' : `Read all ${reviews!.length} reviews`} variant="outline" size="sm" onPress={() => setShowAllReviews((s) => !s)} />
            ) : null}
          </View>

          <Divider style={{ marginVertical: spacing.xl }} />

          <Text style={[text.h3, styles.sectionTitle]}>Where you’ll be</Text>
          <Text style={[text.small, { marginBottom: spacing.md }]}>{property.address}</Text>
          <MapView
            initialCenter={property.location}
            initialZoom={14}
            markers={[]}
            circle={{ lat: property.location.lat, lng: property.location.lng, radiusMeters: 450 }}
            interactive={false}
            showControls={false}
            style={{ height: 190 }}
          />
          <Text style={[text.tiny, { marginTop: spacing.sm }]}>
            The exact address is shared after your booking is confirmed. The circle shows the approximate area.
          </Text>

          <Divider style={{ marginVertical: spacing.xl }} />

          <Text style={[text.h3, styles.sectionTitle]}>House rules</Text>
          <Row style={{ gap: spacing.lg, marginBottom: spacing.md }}>
            <View style={styles.rulePill}>
              <Ionicons name="log-in-outline" size={16} color={colors.charcoal} />
              <Text style={text.smallMedium}>Check-in {property.checkInTime}</Text>
            </View>
            <View style={styles.rulePill}>
              <Ionicons name="log-out-outline" size={16} color={colors.charcoal} />
              <Text style={text.smallMedium}>Check-out {property.checkOutTime}</Text>
            </View>
          </Row>
          {property.houseRules.map((rule) => (
            <Row key={rule} style={{ gap: spacing.sm, marginBottom: 8 }}>
              <Ionicons name="ellipse" size={6} color={colors.muted} />
              <Text style={[text.body, { flex: 1 }]}>{rule}</Text>
            </Row>
          ))}

          <Divider style={{ marginVertical: spacing.xl }} />

          <Text style={[text.h3, styles.sectionTitle]}>Cancellation policy</Text>
          <View style={styles.policyCard}>
            <Badge label={policy.title} tone={property.cancellationPolicy === 'flexible' ? 'success' : property.cancellationPolicy === 'moderate' ? 'info' : 'warning'} />
            <Text style={[text.body, { marginTop: spacing.sm }]}>{policy.summary}</Text>
          </View>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <View style={{ flex: 1 }}>
          <Row style={{ gap: 4 }}>
            <Text style={styles.price}>{formatINR(property.basePrice)}</Text>
            <Text style={text.small}> / night</Text>
          </Row>
          <Text style={text.tiny}>{checkIn && checkOut ? `${formatDate(checkIn, 'short')} – ${formatDate(checkOut, 'short')}` : 'Select dates on the next step'}</Text>
        </View>
        <Button
          label="Reserve"
          size="lg"
          disabled={rooms.length === 0}
          onPress={() => {
            if (!user) {
              toast('Sign in to book a stay', 'info');
              navigation.navigate('Auth');
              return;
            }
            navigation.navigate('BookingCreate', { propertyId: property.id, roomId: rooms[0].id, checkIn, checkOut, guests });
          }}
          style={{ minWidth: 150 }}
        />
      </View>

      <Modal visible={contactOpen} transparent animationType="slide" onRequestClose={() => setContactOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { paddingBottom: insets.bottom + spacing.lg }]}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={text.h2}>Message {property.host?.name}</Text>
              <Pressable onPress={() => setContactOpen(false)} hitSlop={8} accessibilityLabel="Close">
                <Ionicons name="close" size={22} color={colors.charcoal} />
              </Pressable>
            </Row>
            <Text style={[text.small, { marginTop: 4 }]}>
              Ask about the rooms, check-in times or the neighbourhood. Hosts usually reply within an hour.
            </Text>
            <Input
              placeholder="Hi! Is the pool villa suite available…"
              multiline
              numberOfLines={4}
              value={message}
              onChangeText={setMessage}
              containerStyle={{ marginTop: spacing.lg }}
              style={{ minHeight: 96, textAlignVertical: 'top' }}
            />
            <Button label="Send message" fullWidth loading={sending} onPress={sendMessage} style={{ marginTop: spacing.lg }} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

function RoomRow({ room, propertyId, checkIn, checkOut, guests }: { room: Room; propertyId: string; checkIn?: string; checkOut?: string; guests?: number }) {
  const navigation = useNavigation<Nav>();
  return (
    <Pressable
      onPress={() => navigation.navigate('RoomDetail', { roomId: room.id, propertyId })}
      style={({ pressed }) => [styles.roomCard, pressed && { opacity: 0.94 }]}
    >
      <Image source={{ uri: room.images[0] }} style={styles.roomImage} contentFit="cover" transition={150} />
      <View style={{ flex: 1, padding: spacing.md }}>
        <Text style={text.h3} numberOfLines={1}>
          {room.name}
        </Text>
        <Text style={[text.small, { marginTop: 2 }]} numberOfLines={2}>
          {room.description}
        </Text>
        <Row style={{ gap: spacing.md, marginTop: spacing.sm }}>
          <Row style={{ gap: 4 }}>
            <Ionicons name="bed-outline" size={14} color={colors.muted} />
            <Text style={text.tiny}>
              {room.bedCount} {BED_LABELS[room.bedType]}
            </Text>
          </Row>
          <Row style={{ gap: 4 }}>
            <Ionicons name="people-outline" size={14} color={colors.muted} />
            <Text style={text.tiny}>{room.maxGuests} guests</Text>
          </Row>
        </Row>
        <Row style={{ justifyContent: 'space-between', marginTop: spacing.sm }}>
          <View>
            <Text style={styles.roomPrice}>{formatINR(room.basePrice)}</Text>
            <Text style={text.tiny}>per night · {room.totalUnits} left</Text>
          </View>
          <Button
            label="Select"
            size="sm"
            onPress={() => navigation.navigate('BookingCreate', { propertyId, roomId: room.id, checkIn, checkOut, guests })}
          />
        </Row>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.white },
  floating: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.lg },
  floatingRight: { flexDirection: 'row', gap: spacing.sm },
  body: { padding: spacing.xl },
  hostCard: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xl, padding: spacing.lg,
    borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
  },
  sectionTitle: { marginBottom: spacing.md, marginTop: spacing.xl },
  link: { fontFamily: fonts.semibold, fontSize: 14, color: colors.coral, marginTop: 6 },
  amenities: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md },
  amenity: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingRight: spacing.sm },
  roomCard: {
    flexDirection: 'row', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden',
    marginBottom: spacing.md, backgroundColor: colors.white, ...shadows.sm,
  },
  roomImage: { width: 112, height: '100%', minHeight: 150, backgroundColor: colors.surfaceAlt },
  roomPrice: { fontFamily: fonts.bold, fontSize: 16, color: colors.charcoal },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  review: { padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface },
  reply: { marginTop: spacing.sm, paddingLeft: spacing.md, borderLeftWidth: 2, borderLeftColor: colors.coralSoft },
  rulePill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface, paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: radius.pill },
  policyCard: { padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  footer: {
    position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.lg,
    paddingHorizontal: spacing.xl, paddingTop: spacing.md, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.divider,
    ...shadows.md,
  },
  price: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.charcoal },
  modalBackdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: colors.white, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.xl },
});