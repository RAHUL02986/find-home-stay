import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, shadows, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useSearch } from '../../context/SearchContext';
import { useAsync, useDebounced } from '../../lib/hooks';
import { ListingCard, ListingCardSkeleton } from '../../components/ListingCard';
import { Avatar, Chip, EmptyState, ErrorState, IconButton } from '../../components/ui';
import { PROPERTY_TYPES } from '../../lib/amenities';
import { formatDateRange } from '../../lib/format';
import { RootStackParamList } from '../../navigation/types';
import { Property } from '../../types';
import { Image } from 'expo-image';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const DESTINATIONS = [
  { city: 'Dharamshala', state: 'Himachal Pradesh', image: 'https://cdn.stocksnap.io/img-thumbs/960w/JJE5DPU0U9.jpg' },
  { city: 'McLeod Ganj', state: 'Dharamshala', image: 'https://cdn.stocksnap.io/img-thumbs/960w/12B5400E80.jpg' },
  { city: 'Manali', state: 'Himachal Pradesh', image: 'https://cdn.stocksnap.io/img-thumbs/960w/FWO7Y49Q5M.jpg' },
  { city: 'Rishikesh', state: 'Uttarakhand', image: 'https://cdn.stocksnap.io/img-thumbs/960w/X8NGXYOPAL.jpg' },
];

const LOCAL_AREAS = [
  { label: 'Dharamshala', query: 'Dharamshala', city: 'Dharamshala' },
  { label: 'McLeod Ganj', query: 'McLeod Ganj', city: 'McLeod Ganj' },
  { label: 'Bhagsu', query: 'Bhagsu' },
  { label: 'Sidhbari', query: 'Sidhbari' },
];

const isDharamshalaStay = (property: Property) =>
  property.city === 'Dharamshala' || property.city === 'McLeod Ganj';

export function ExploreScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, user, badges } = useApp();
  const { params, setParams, activeFilterCount } = useSearch();
  const [query, setQuery] = useState(params.query ?? '');
  const debounced = useDebounced(query, 280);

  const effective = useMemo(() => ({ ...params, query: debounced || undefined }), [params, debounced]);

  const { data, loading, refreshing, error, refresh } = useAsync(
    () => client.searchProperties(token, effective),
    [client, token, JSON.stringify(effective)],
  );
  const properties = useMemo(() => data?.properties ?? [], [data?.properties]);

  const openProperty = useCallback(
    (p: Property) => navigation.navigate('PropertyDetail', { propertyId: p.id, checkIn: params.checkIn, checkOut: params.checkOut, guests: params.guests }),
    [navigation, params.checkIn, params.checkOut, params.guests],
  );

  const featured = useMemo(
    () =>
      properties
        .filter((p) => p.featured)
        .sort((a, b) => Number(isDharamshalaStay(b)) - Number(isDharamshalaStay(a)))
        .slice(0, 5),
    [properties],
  );

  const header = (
    <View>
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <View style={{ flex: 1 }}>
          <Text style={text.small}>Good to see you{user ? `, ${user.name.split(' ')[0]}` : ''}</Text>
          <Text style={text.h1}>Stay in Dharamshala</Text>
        </View>
        <View style={styles.headerActions}>
          <IconButton
            icon="notifications-outline"
            tone="surface"
            onPress={() => navigation.navigate('Notifications')}
            accessibilityLabel="Notifications"
          />
          {badges.notifications > 0 ? <View style={styles.badgeDot} /> : null}
          <Pressable onPress={() => navigation.navigate(user ? 'Settings' : 'Auth')} accessibilityRole="button" accessibilityLabel="Account">
            <Avatar uri={user?.avatar} name={user?.name ?? 'Guest'} size={40} />
          </Pressable>
        </View>
      </View>

      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search Dharamshala, McLeod Ganj, stays…"
            placeholderTextColor={colors.faint}
            style={styles.searchInput}
            returnKeyType="search"
            autoCorrect={false}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel="Clear search">
              <Ionicons name="close-circle" size={18} color={colors.faint} />
            </Pressable>
          ) : null}
        </View>
        <Pressable onPress={() => navigation.navigate('Filters')} style={styles.filterBtn} accessibilityLabel="Filters">
          <Ionicons name="options-outline" size={20} color={colors.white} />
          {activeFilterCount > 0 ? (
            <View style={styles.filterCount}>
              <Text style={styles.filterCountText}>{activeFilterCount}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.localAreas}>
        {LOCAL_AREAS.map((area) => (
          <Chip
            key={area.label}
            label={area.label}
            icon="location-outline"
            selected={params.city === area.city || query === area.query}
            onPress={() => {
              setQuery(area.query);
              setParams({ city: area.city, query: area.query });
            }}
          />
        ))}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip
          label="All stays"
          selected={!params.types?.length && !params.city}
          onPress={() => setParams({ types: undefined, city: undefined })}
        />
        {PROPERTY_TYPES.map((t) => (
          <Chip
            key={t.id}
            label={t.label}
            icon={t.icon}
            selected={params.types?.includes(t.id) ?? false}
            onPress={() => {
              const current = params.types ?? [];
              setParams({ types: current.includes(t.id) ? current.filter((x) => x !== t.id) : [...current, t.id] });
            }}
          />
        ))}
      </ScrollView>

      {(params.checkIn && params.checkOut) || (params.guests ?? 0) > 1 || params.city ? (
        <View style={styles.activeRow}>
          {params.city ? (
            <Chip label={`${params.city}`} icon="location-outline" onPress={() => setParams({ city: undefined })} />
          ) : null}
          {params.checkIn && params.checkOut ? (
            <Chip
              label={formatDateRange(params.checkIn, params.checkOut)}
              icon="calendar-outline"
              onPress={() => setParams({ checkIn: undefined, checkOut: undefined })}
            />
          ) : null}
          {(params.guests ?? 0) > 1 ? (
            <Chip label={`${params.guests} guests`} icon="people-outline" onPress={() => setParams({ guests: undefined })} />
          ) : null}
        </View>
      ) : null}

      {!debounced && !params.city && featured.length > 0 ? (
        <View style={styles.section}>
          <Text style={[text.h2, styles.sectionTitle]}>Dharamshala guest favourites</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: spacing.xl }}>
            {featured.map((p) => (
              <View key={p.id} style={{ width: 290, marginRight: spacing.lg }}>
                <ListingCard property={p} onPress={() => openProperty(p)} />
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {!debounced && !params.city ? (
        <View style={styles.section}>
          <Text style={[text.h2, styles.sectionTitle]}>Explore Himachal</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: spacing.xl }}>
            {DESTINATIONS.map((d) => (
              <Pressable
                key={d.city}
                onPress={() => setParams({ city: d.city })}
                style={({ pressed }) => [styles.destCard, pressed && { opacity: 0.9 }]}
                accessibilityRole="button"
              >
                <Image source={{ uri: d.image }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
                <View style={styles.destScrim} />
                <View style={styles.destText}>
                  <Text style={styles.destCity}>{d.city}</Text>
                  <Text style={styles.destState}>{d.state}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View style={[styles.resultsHeader, { marginTop: spacing.xl }]}>
        <Text style={text.h2}>{params.city ? `Stays in ${params.city}` : debounced ? 'Search results' : 'Explore all stays'}</Text>
        <Text style={[text.small, { marginTop: 2 }]}>
          {loading ? 'Searching…' : `${properties.length} ${properties.length === 1 ? 'property' : 'properties'} available`}
        </Text>
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      <FlatList
        data={loading && !refreshing ? [] : properties}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ListingCard property={item} onPress={() => openProperty(item)} style={styles.card} />}
        ListHeaderComponent={header}
        ListEmptyComponent={
          loading && !refreshing ? (
            <View style={{ gap: spacing.lg }}>
              <ListingCardSkeleton />
              <ListingCardSkeleton />
            </View>
          ) : error ? (
            <ErrorState message={error} onRetry={refresh} />
          ) : (
            <EmptyState
              icon="search-outline"
              title="No stays match these filters"
              body="Try widening your dates, raising the price range or clearing a few filters."
              actionLabel="Reset filters"
              onAction={() => {
                setQuery('');
                setParams({ city: undefined, types: undefined, amenities: undefined, minPrice: undefined, maxPrice: undefined, minRating: undefined, instantBook: undefined, freeCancellation: undefined, guests: undefined, checkIn: undefined, checkOut: undefined });
              }}
            />
          )
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + 96 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.coral} colors={[colors.coral]} />}
      />

      <Pressable
        onPress={() => navigation.navigate('MapSearch', { query: debounced || undefined })}
        style={({ pressed }) => [styles.mapFab, { bottom: insets.bottom + 78 }, pressed && { opacity: 0.9 }]}
        accessibilityRole="button"
        accessibilityLabel="Open map"
      >
        <Ionicons name="map-outline" size={18} color={colors.white} />
        <Text style={styles.mapFabText}>Map</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: spacing.xl, paddingBottom: spacing.lg, backgroundColor: colors.white },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  badgeDot: {
    position: 'absolute', right: 48, top: -2, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.coral,
    borderWidth: 2, borderColor: colors.surface,
  },
  searchRow: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.xl, backgroundColor: colors.white, paddingBottom: spacing.lg },
  searchBox: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, height: 50, paddingHorizontal: spacing.lg,
    borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
  },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.charcoal },
  localAreas: { paddingHorizontal: spacing.xl, gap: spacing.sm, paddingBottom: spacing.sm, backgroundColor: colors.white },
  filterBtn: {
    width: 50, height: 50, borderRadius: 25, backgroundColor: colors.charcoal, alignItems: 'center', justifyContent: 'center',
  },
  filterCount: {
    position: 'absolute', top: -4, right: -4, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.coral,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, borderWidth: 2, borderColor: colors.white,
  },
  filterCountText: { fontFamily: fonts.bold, fontSize: 10, color: colors.white },
  chips: { paddingHorizontal: spacing.xl, gap: spacing.sm, paddingVertical: spacing.lg, backgroundColor: colors.white },
  activeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingHorizontal: spacing.xl, paddingTop: spacing.md },
  section: { marginTop: spacing.xl },
  sectionTitle: { paddingHorizontal: spacing.xl, marginBottom: spacing.md },
  destCard: { width: 140, height: 180, borderRadius: radius.lg, overflow: 'hidden', marginLeft: spacing.xl, backgroundColor: colors.surfaceAlt },
  destScrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(38,50,56,0.28)' },
  destText: { position: 'absolute', left: spacing.md, bottom: spacing.md },
  destCity: { fontFamily: fonts.bold, fontSize: 16, color: colors.white },
  destState: { fontFamily: fonts.medium, fontSize: 12, color: 'rgba(255,255,255,0.85)' },
  resultsHeader: { paddingHorizontal: spacing.xl, marginBottom: spacing.md },
  card: { marginHorizontal: spacing.xl, marginBottom: spacing.lg },
  mapFab: {
    position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: colors.charcoal, paddingHorizontal: spacing.xl, height: 46, borderRadius: 23, ...shadows.md,
  },
  mapFabText: { fontFamily: fonts.bold, fontSize: 14, color: colors.white },
});