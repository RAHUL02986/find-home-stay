import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  LayoutChangeEvent,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, shadows, spacing } from '../theme';
import {
  boundsFor,
  Bounds,
  latToWorldY,
  lngToWorldX,
} from '../lib/geo';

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
  circle?: { lat: number; lng: number; radiusMeters: number };
  loading?: boolean;
}

function googleMapUrl(center: { lat: number; lng: number }, zoom: number) {
  return `https://www.google.com/maps?q=${center.lat},${center.lng}&z=${zoom}&output=embed`;
}

export function MapView({
  initialCenter,
  initialZoom = 12,
  markers,
  onRegionChange,
  style,
  showControls = true,
  loading,
}: Props) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const mapUrl = googleMapUrl(initialCenter, initialZoom);

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width === size.width && height === size.height) return;
    setSize({ width, height });
    onRegionChange?.({
      center: initialCenter,
      zoom: initialZoom,
      bounds: boundsFor(initialCenter, initialZoom, width, height),
    });
  };

  const markerPositions = useMemo(() => {
    if (!size.width || !size.height) return [];
    const cx = lngToWorldX(initialCenter.lng, initialZoom);
    const cy = latToWorldY(initialCenter.lat, initialZoom);
    const left = cx - size.width / 2;
    const top = cy - size.height / 2;

    return markers
      .map((marker) => ({
        marker,
        x: lngToWorldX(marker.lng, initialZoom) - left,
        y: latToWorldY(marker.lat, initialZoom) - top,
      }))
      .filter(({ x, y }) => x >= -80 && y >= -60 && x <= size.width + 80 && y <= size.height + 60);
  }, [initialCenter, initialZoom, markers, size]);

  const openGoogleMaps = () => {
    window.open(mapUrl.replace('&output=embed', ''), '_blank', 'noopener,noreferrer');
  };

  return (
    <View style={[styles.container, style]} onLayout={onLayout}>
      {React.createElement('iframe', {
        src: mapUrl,
        title: 'Google Map',
        loading: 'lazy',
        allowFullScreen: true,
        referrerPolicy: 'no-referrer-when-downgrade',
        style: { border: 0, width: '100%', height: '100%' },
      })}

      {markerPositions.map(({ marker, x, y }) => (
        <Pressable
          key={marker.id}
          onPress={marker.onPress}
          accessibilityRole="button"
          accessibilityLabel={marker.label}
          style={[styles.pinWrap, { left: x, top: y }]}
        >
          <View style={[styles.pin, marker.selected && styles.pinSelected]}>
            <Text style={[styles.pinText, marker.selected && { color: colors.white }]} numberOfLines={1}>
              {marker.label}
            </Text>
          </View>
          <View style={[styles.pinStem, marker.selected && { borderTopColor: colors.coral }]} />
        </Pressable>
      ))}

      {showControls ? (
        <Pressable onPress={openGoogleMaps} style={styles.openButton} accessibilityRole="button">
          <Ionicons name="open-outline" size={16} color={colors.charcoal} />
          <Text style={styles.openButtonText}>Open in Google Maps</Text>
        </Pressable>
      ) : null}

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.coral} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    backgroundColor: '#E7ECEE',
    borderRadius: radius.lg,
  },
  pinWrap: {
    position: 'absolute',
    alignItems: 'center',
    marginLeft: -40,
    marginTop: -44,
    width: 80,
  },
  pin: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.md,
  },
  pinSelected: {
    backgroundColor: colors.coral,
    borderColor: colors.coral,
  },
  pinText: {
    fontFamily: fonts.bold,
    fontSize: 12,
    color: colors.charcoal,
  },
  pinStem: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: colors.white,
    marginTop: -1,
  },
  openButton: {
    position: 'absolute',
    right: spacing.lg,
    top: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    height: 36,
    borderRadius: 18,
    ...shadows.md,
  },
  openButtonText: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    color: colors.charcoal,
  },
  loading: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
});
