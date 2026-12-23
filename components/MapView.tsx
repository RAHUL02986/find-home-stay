import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, LayoutChangeEvent, PanResponder, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, shadows, spacing } from '../theme';
import { boundsFor, Bounds, latToWorldY, lngToWorldX, TILE_SIZE, tileUrl, worldXToLng, worldYToLat } from '../lib/geo';

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  label: string;
  selected?: boolean;
  onPress?: () => void;
}

interface Props {
  initialCenter: { lat: number; lng: number };
  initialZoom?: number;
  markers: MapMarker[];
  onRegionChange?: (region: { center: { lat: number; lng: number }; zoom: number; bounds: Bounds }) => void;
  style?: StyleProp<ViewStyle>;
  interactive?: boolean;
  showControls?: boolean;
  /** Approximate-location circle (metres) rendered around a point. */
  circle?: { lat: number; lng: number; radiusMeters: number };
  loading?: boolean;
}

const MIN_ZOOM = 3;
const MAX_ZOOM = 17;

export function MapView({
  initialCenter, initialZoom = 12, markers, onRegionChange, style, interactive = true, showControls = true, circle, loading,
}: Props) {
  const [center, setCenter] = useState(initialCenter);
  const [zoom, setZoom] = useState(initialZoom);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [dragging, setDragging] = useState(false);
  const start = useRef({ wx: 0, wy: 0 });
  const centerRef = useRef(center);
  const zoomRef = useRef(zoom);

  useEffect(() => {
    centerRef.current = center;
  }, [center]);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  const emit = useCallback(
    (c: { lat: number; lng: number }, z: number, w: number, h: number) => {
      if (!onRegionChange || !w || !h) return;
      onRegionChange({ center: c, zoom: z, bounds: boundsFor(c, z, w, h) });
    },
    [onRegionChange],
  );

  const panResponder = useMemo(
    () =>
      // eslint-disable-next-line react-hooks/refs
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, g) => interactive && (Math.abs(g.dx) > 3 || Math.abs(g.dy) > 3),
        onPanResponderGrant: () => {
          setDragging(true);
          start.current = {
            wx: lngToWorldX(centerRef.current.lng, zoomRef.current),
            wy: latToWorldY(centerRef.current.lat, zoomRef.current),
          };
        },
        onPanResponderMove: (_, g) => {
          const z = zoomRef.current;
          const next = {
            lng: worldXToLng(start.current.wx - g.dx, z),
            lat: worldYToLat(start.current.wy - g.dy, z),
          };
          setCenter(next);
        },
        onPanResponderRelease: (_, g) => {
          setDragging(false);
          const z = zoomRef.current;
          const next = {
            lng: worldXToLng(start.current.wx - g.dx, z),
            lat: worldYToLat(start.current.wy - g.dy, z),
          };
          setCenter(next);
          emit(next, z, size.width, size.height);
        },
        onPanResponderTerminate: () => setDragging(false),
      }),
    [interactive, emit, size.width, size.height],
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.width || height !== size.height) {
      setSize({ width, height });
      emit(centerRef.current, zoomRef.current, width, height);
    }
  };

  const changeZoom = (delta: number) => {
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom + delta));
    if (next === zoom) return;
    setZoom(next);
    emit(center, next, size.width, size.height);
  };

  const { width, height } = size;
  const cx = width ? lngToWorldX(center.lng, zoom) : 0;
  const cy = height ? latToWorldY(center.lat, zoom) : 0;
  const left = cx - width / 2;
  const top = cy - height / 2;

  const tiles = useMemo(() => {
    if (!width || !height) return [];
    const x0 = Math.floor(left / TILE_SIZE);
    const x1 = Math.floor((left + width) / TILE_SIZE);
    const y0 = Math.floor(top / TILE_SIZE);
    const y1 = Math.floor((top + height) / TILE_SIZE);
    const out: { key: string; uri: string; left: number; top: number }[] = [];
    const max = Math.pow(2, zoom);
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        if (y < 0 || y >= max) continue;
        out.push({
          key: `${zoom}/${x}/${y}`,
          uri: tileUrl(zoom, x, y),
          left: x * TILE_SIZE - left,
          top: y * TILE_SIZE - top,
        });
      }
    }
    return out;
  }, [width, height, zoom, left, top]);

  const circleRadiusPx = useMemo(() => {
    if (!circle || !width) return 0;
    const metersPerPixel = (156543.03392 * Math.cos((circle.lat * Math.PI) / 180)) / Math.pow(2, zoom);
    return Math.max(24, circle.radiusMeters / metersPerPixel);
  }, [circle, zoom, width]);

  return (
    <View style={[styles.container, style]} onLayout={onLayout}>
      <View style={StyleSheet.absoluteFill} {...panResponder.panHandlers}>
        {tiles.map((t) => (
          <Image
            key={t.key}
            source={{ uri: t.uri }}
            style={[styles.tile, { left: t.left, top: t.top }]}
            contentFit="cover"
            transition={0}
            cachePolicy="memory-disk"
          />
        ))}

        {circle ? (
          <View
            pointerEvents="none"
            style={[
              styles.circle,
              {
                left: lngToWorldX(circle.lng, zoom) - left - circleRadiusPx,
                top: latToWorldY(circle.lat, zoom) - top - circleRadiusPx,
                width: circleRadiusPx * 2,
                height: circleRadiusPx * 2,
                borderRadius: circleRadiusPx,
              },
            ]}
          />
        ) : null}

        {markers.map((m) => {
          const x = lngToWorldX(m.lng, zoom) - left;
          const y = latToWorldY(m.lat, zoom) - top;
          if (x < -80 || y < -60 || x > width + 80 || y > height + 60) return null;
          return (
            <Pressable
              key={m.id}
              onPress={m.onPress}
              accessibilityRole="button"
              accessibilityLabel={m.label}
              style={[styles.pinWrap, { left: x, top: y }]}
            >
              <View style={[styles.pin, m.selected && styles.pinSelected]}>
                <Text style={[styles.pinText, m.selected && { color: colors.white }]} numberOfLines={1}>
                  {m.label}
                </Text>
              </View>
              <View style={[styles.pinStem, m.selected && { borderTopColor: colors.coral }]} />
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.coral} />
        </View>
      ) : null}

      {showControls && interactive ? (
        <View style={styles.controls}>
          <Pressable onPress={() => changeZoom(1)} style={styles.control} accessibilityLabel="Zoom in">
            <Ionicons name="add" size={20} color={colors.charcoal} />
          </Pressable>
          <Pressable onPress={() => changeZoom(-1)} style={[styles.control, { marginTop: 1 }]} accessibilityLabel="Zoom out">
            <Ionicons name="remove" size={20} color={colors.charcoal} />
          </Pressable>
          <Pressable
            onPress={() => {
              setCenter(initialCenter);
              setZoom(initialZoom);
              emit(initialCenter, initialZoom, width, height);
            }}
            style={[styles.control, { marginTop: 8 }]}
            accessibilityLabel="Reset map"
          >
            <Ionicons name="locate-outline" size={18} color={colors.charcoal} />
          </Pressable>
        </View>
      ) : null}

      <Text style={styles.attribution} pointerEvents="none">
        © OpenStreetMap · CARTO
      </Text>
      {dragging ? <View pointerEvents="none" style={StyleSheet.absoluteFill} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { overflow: 'hidden', backgroundColor: '#E7ECEE', borderRadius: radius.lg },
  tile: { position: 'absolute', width: TILE_SIZE, height: TILE_SIZE },
  pinWrap: { position: 'absolute', alignItems: 'center', marginLeft: -40, marginTop: -44, width: 80 },
  pin: {
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.white,
    borderWidth: 1, borderColor: colors.border, ...shadows.md,
  },
  pinSelected: { backgroundColor: colors.coral, borderColor: colors.coral, transform: [{ scale: 1.08 }] },
  pinText: { fontFamily: fonts.bold, fontSize: 12, color: colors.charcoal },
  pinStem: {
    width: 0, height: 0, borderLeftWidth: 6, borderRightWidth: 6, borderTopWidth: 8,
    borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: colors.white, marginTop: -1,
  },
  circle: {
    position: 'absolute', backgroundColor: 'rgba(232, 93, 74, 0.16)', borderWidth: 1.5, borderColor: 'rgba(232, 93, 74, 0.55)',
  },
  controls: { position: 'absolute', right: spacing.md, top: spacing.md },
  control: {
    width: 40, height: 40, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center',
    ...shadows.sm,
  },
  attribution: {
    position: 'absolute', right: 6, bottom: 4, fontSize: 9, color: colors.slate, backgroundColor: 'rgba(255,255,255,0.75)',
    paddingHorizontal: 4, paddingVertical: 1, borderRadius: 4,
  },
  loading: {
    position: 'absolute', left: spacing.md, top: spacing.md, width: 36, height: 36, borderRadius: 18,
    backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', ...shadows.sm,
  },
});