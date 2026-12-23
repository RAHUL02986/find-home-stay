import React, { useCallback, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, shadows, spacing, text } from '../theme';
import { Property } from '../types';
import { formatINR } from '../lib/format';
import { propertyTypeLabel } from '../lib/amenities';
import { useWishlist } from '../context/WishlistContext';
import { Badge, Rating, Skeleton } from './ui';

interface Props {
  property: Property;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
  showWishlist?: boolean;
}

export function ListingCard({ property, onPress, style, compact = false, showWishlist = true }: Props) {
  const { isWishlisted, toggle } = useWishlist();
  const [index, setIndex] = useState(0);
  const [width, setWidth] = useState(0);
  const saved = isWishlisted(property.id);
  const images = property.images.slice(0, 5);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!width) return;
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  }, [width]);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${property.title} in ${property.city}`}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.94 }, style]}
    >
      <View
        style={[styles.imageWrap, compact && { height: 168 }]}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          style={StyleSheet.absoluteFill}
        >
          {images.map((uri, i) => (
            <Image
              key={`${property.id}-${i}`}
              source={{ uri }}
              style={{ width: width || 320, height: '100%' }}
              contentFit="cover"
              transition={200}
              placeholder={BLURHASH}
            />
          ))}
        </ScrollView>

        <View style={styles.topBadges} pointerEvents="box-none">
          {property.instantBook ? <Badge label="Instant Book" tone="charcoal" icon="flash" /> : null}
          {property.featured ? <Badge label="Guest favourite" tone="coral" icon="heart" /> : null}
        </View>

        {showWishlist ? (
          <Pressable
            onPress={() => void toggle(property.id)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={saved ? 'Remove from wishlist' : 'Save to wishlist'}
            style={styles.heart}
          >
            <Ionicons name={saved ? 'heart' : 'heart-outline'} size={20} color={saved ? colors.coral : colors.charcoal} />
          </Pressable>
        ) : null}

        {images.length > 1 ? (
          <View style={styles.dots} pointerEvents="none">
            {images.map((_, i) => (
              <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
            ))}
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <View style={styles.rowBetween}>
          <Text style={[text.h3, { flex: 1, marginRight: spacing.sm }]} numberOfLines={1}>
            {property.title}
          </Text>
          <Rating value={property.rating} count={property.reviewCount} />
        </View>
        <Text style={[text.small, { marginTop: 2 }]} numberOfLines={1}>
          {property.city}, {property.state} · {propertyTypeLabel(property.type)}
        </Text>
        <View style={[styles.rowBetween, { marginTop: spacing.sm }]}>
          <View style={styles.row}>
            <Text style={styles.price}>{formatINR(property.basePrice)}</Text>
            <Text style={[text.small, { marginLeft: 4 }]}>night</Text>
          </View>
          <Text style={[text.tiny, { color: property.cancellationPolicy === 'flexible' ? colors.success : colors.muted }]}>
            {property.cancellationPolicy === 'flexible' ? 'Free cancellation' : `${property.cancellationPolicy} policy`}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const BLURHASH = 'L6PZfSi_.AyE_3t7t7R**0o#DgR4';

export function ListingCardSkeleton() {
  return (
    <View style={styles.card}>
      <Skeleton style={{ height: 210, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg }} />
      <View style={styles.body}>
        <Skeleton style={{ height: 18, width: '62%' }} />
        <Skeleton style={{ height: 13, width: '40%', marginTop: 8 }} />
        <Skeleton style={{ height: 16, width: '30%', marginTop: 14 }} />
      </View>
    </View>
  );
}

export function ListingRow({ property, onPress }: { property: Property; onPress: () => void }) {
  const { isWishlisted, toggle } = useWishlist();
  const saved = isWishlisted(property.id);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.rowCard, pressed && { opacity: 0.92 }]}>
      <Image source={{ uri: property.images[0] }} style={styles.rowImage} contentFit="cover" transition={150} />
      <View style={{ flex: 1, padding: spacing.md }}>
        <View style={styles.rowBetween}>
          <Text style={[text.h3, { flex: 1 }]} numberOfLines={1}>
            {property.title}
          </Text>
          <Pressable onPress={() => void toggle(property.id)} hitSlop={8} accessibilityLabel="Save">
            <Ionicons name={saved ? 'heart' : 'heart-outline'} size={18} color={saved ? colors.coral : colors.muted} />
          </Pressable>
        </View>
        <Text style={[text.small, { marginTop: 2 }]} numberOfLines={1}>
          {property.city}, {property.state}
        </Text>
        <View style={[styles.row, { marginTop: 6 }]}>
          <Rating value={property.rating} count={property.reviewCount} />
        </View>
        <View style={[styles.rowBetween, { marginTop: 'auto' }]}>
          <View style={styles.row}>
            <Text style={styles.price}>{formatINR(property.basePrice)}</Text>
            <Text style={[text.small, { marginLeft: 4 }]}>night</Text>
          </View>
          {property.instantBook ? <Badge label="Instant" tone="neutral" icon="flash" /> : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, ...shadows.sm,
  },
  imageWrap: { height: 210, backgroundColor: colors.surfaceAlt },
  topBadges: { position: 'absolute', top: spacing.md, left: spacing.md, gap: 6 },
  heart: {
    position: 'absolute', top: spacing.md, right: spacing.md, width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center',
  },
  dots: { position: 'absolute', bottom: spacing.md, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.55)' },
  dotActive: { backgroundColor: colors.white, width: 16 },
  body: { padding: spacing.lg },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center' },
  price: { fontFamily: fonts.bold, fontSize: 17, color: colors.charcoal },
  rowCard: {
    flexDirection: 'row', backgroundColor: colors.white, borderRadius: radius.lg, overflow: 'hidden',
    borderWidth: 1, borderColor: colors.border, height: 132, ...shadows.sm,
  },
  rowImage: { width: 128, height: '100%', backgroundColor: colors.surfaceAlt },
});
