import React, { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { colors, fonts, radius, shadows, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useSearch } from '../../context/SearchContext';
import { MapView, MapMarker } from '../../components/MapView';
import { EmptyState, IconButton, Rating } from '../../components/ui';
import { formatINR } from '../../lib/format';
import { Bounds, inBounds } from '../../lib/geo';
import { CITY_PRESETS } from '../../lib/cities';
import { RootStackParamList } from '../../navigation/types';
import { Property } from '../../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

function initialMapView(city?: string, query?: string) {
  const searchText = `${city ?? ''} ${query ?? ''}`.trim().toLowerCase();
  const destination = CITY_PRESETS.find((c) => searchText.includes(c.city.toLowerCase()));
  return destination
    ? { center: { lat: destination.lat, lng: destination.lng }, zoom: 12 }
    : { center: { lat: 32.219, lng: 76.3234 }, zoom: 12 };
}

export function MapSearchScreen({ route }: any) {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token } = useApp();
  const { params } = useSearch();
  const searchQuery = route?.params?.query ?? params.query;
  const mapDestination = searchQuery || params.city || 'Dharamshala';
  const catalogQuery = searchQuery || params.city || 'Dharamshala';
  const mapSetup = useMemo(
    () => initialMapView(params.city, mapDestination),
    [params.city, mapDestination],
  );
  const [all, setAll] = useState<Property[]>([]);
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [center, setCenter] = useState(mapSetup.center);
  const [zoom, setZoom] = useState(mapSetup.zoom);
  const [loading, setLoading] = useState(true);
  const listRef = useRef<FlatList<Property>>(null);

  React.useEffect(() => {
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    client
      .searchProperties(token, { ...params, query: catalogQuery, bounds: undefined })
      .then((res) => {
        if (active) setAll(res.properties);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [client, token, params, catalogQuery]);

  const visible = useMemo(() => (bounds ? all.filter((p) => inBounds(p.location.lat, p.location.lng, bounds)) : all), [all, bounds]);

  const markers: MapMarker[] = useMemo(
    () =>
      visible.map((p) => ({
        id: p.id,
        lat: p.location.lat,
        lng: p.location.lng,
        label: formatINR(p.basePrice, { compact: true }),
        selected: p.id === selectedId,
        onPress: () => {
          setSelectedId(p.id);
          const idx = visible.findIndex((x) => x.id === p.id);
          if (idx >= 0) listRef.current?.scrollToIndex({ index: idx, animated: true, viewPosition: 0.5 });
        },
      })),
    [visible, selectedId],
  );

  const onRegionChange = useCallback((region: { center: { lat: number; lng: number }; zoom: number; bounds: Bounds }) => {
    setBounds(region.bounds);
    setCenter(region.center);
    setZoom(region.zoom);
  }, []);

  const recenter = () => {
    const fitProperties = visible.length ? visible : all;
    if (!fitProperties.length) return;
    const lat = fitProperties.reduce((s, p) => s + p.location.lat, 0) / fitProperties.length;
    const lng = fitProperties.reduce((s, p) => s + p.location.lng, 0) / fitProperties.length;
    setCenter({ lat, lng });
    setZoom(fitProperties.length > 6 ? 5 : fitProperties.length > 2 ? 8 : 11);
  };

  return (
    <View style={styles.root}>
      <MapView
        key={`${center.lat}-${center.lng}-${zoom}`}
        initialCenter={center}
        initialZoom={zoom}
        markers={markers}
        onRegionChange={onRegionChange}
        style={StyleSheet.absoluteFill as any}
        loading={loading}
      />

      <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
        <IconButton icon="chevron-back" tone="white" onPress={() => navigation.goBack()} accessibilityLabel="Back" />
        <View style={styles.searchPill}>
          <Ionicons name="search" size={16} color={colors.muted} />
          <Text style={[text.smallMedium, { color: colors.charcoal, flex: 1 }]} numberOfLines={1}>
            {params.city ? `Stays in ${params.city}` : `Stays in ${mapDestination}`}
          </Text>
          <Text style={[text.tiny, { color: colors.muted }]}>{visible.length} in view</Text>
        </View>
        <IconButton icon="options-outline" tone="white" onPress={() => navigation.navigate('Filters')} accessibilityLabel="Filters" />
      </View>

      <Pressable onPress={recenter} style={[styles.recenter, { top: insets.top + 64 }]} accessibilityRole="button">
        <Ionicons name="locate-outline" size={15} color={colors.charcoal} />
        <Text style={styles.recenterText}>Fit to results</Text>
      </Pressable>

      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.sm }]}>
        {visible.length === 0 ? (
          <View style={{ paddingHorizontal: spacing.xl }}>
            <EmptyState
              icon="map-outline"
              title="Nothing in this area"
              body="Zoom out or pan to another region — the map only shows stays inside the visible area."
            />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            horizontal
            data={visible}
            keyExtractor={(item) => item.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: spacing.xl, gap: spacing.md }}
            snapToInterval={300}
            decelerationRate="fast"
            onMomentumScrollEnd={(e) => {
              const idx = Math.round(e.nativeEvent.contentOffset.x / 300);
              const item = visible[idx];
              if (item) setSelectedId(item.id);
            }}
            getItemLayout={(_, index) => ({ length: 300, offset: 300 * index, index })}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => navigation.navigate('PropertyDetail', { propertyId: item.id })}
                style={[styles.card, item.id === selectedId && { borderColor: colors.coral, borderWidth: 1.5 }]}
              >
                <Image source={{ uri: item.images[0] }} style={styles.cardImage} contentFit="cover" transition={150} />
                <View style={{ flex: 1, padding: spacing.md }}>
                  <Text style={[text.h3, { fontSize: 15 }]} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={[text.small, { marginTop: 2 }]} numberOfLines={1}>
                    {item.city}, {item.state}
                  </Text>
                  <View style={{ marginTop: 'auto', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Rating value={item.rating} />
                    <Text style={styles.price}>
                      {formatINR(item.basePrice)}
                      <Text style={text.tiny}> / night</Text>
                    </Text>
                  </View>
                </View>
              </Pressable>
            )}
          />
        )}
        <Text style={[text.tiny, { textAlign: 'center', marginTop: spacing.sm }]}>
          Zoom {zoom} · centre {center.lat.toFixed(2)}, {center.lng.toFixed(2)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  topBar: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg },
  searchPill: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, height: 44, paddingHorizontal: spacing.lg,
    borderRadius: 22, backgroundColor: colors.white, ...shadows.sm,
  },
  recenter: {
    position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: colors.white, paddingHorizontal: spacing.md, height: 34, borderRadius: 17, ...shadows.sm,
  },
  recenterText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.charcoal },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: spacing.md, backgroundColor: 'rgba(255,255,255,0.96)',
    borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, ...shadows.lg,
  },
  card: {
    width: 288, height: 108, flexDirection: 'row', backgroundColor: colors.white, borderRadius: radius.lg,
    overflow: 'hidden', borderWidth: 1, borderColor: colors.border,
  },
  cardImage: { width: 104, height: '100%', backgroundColor: colors.surfaceAlt },
  price: { fontFamily: fonts.bold, fontSize: 14, color: colors.charcoal },
});