import React, { useCallback, useRef, useState } from 'react';
import { Modal, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, ScrollViewInstance, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, spacing } from '../theme';

interface Props {
  images: string[];
  height?: number;
  style?: StyleProp<ViewStyle>;
  overlay?: React.ReactNode;
}

export function Gallery({ images, height = 300, style, overlay }: Props) {
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const [width, setWidth] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [fullIndex, setFullIndex] = useState(0);
  const fullRef = useRef<ScrollViewInstance>(null);

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!width) return;
      setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
    },
    [width],
  );

  const openFull = () => {
    setFullIndex(index);
    setFullscreen(true);
  };

  return (
    <View style={[{ height, backgroundColor: colors.surfaceAlt }, style]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={16}>
        {images.map((uri, i) => (
          <Pressable key={`${uri}-${i}`} onPress={openFull} style={{ width: width || 320, height }}>
            <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={220} />
          </Pressable>
        ))}
      </ScrollView>

      {overlay}

      <View style={styles.counter} pointerEvents="none">
        <Ionicons name="images-outline" size={13} color={colors.white} />
        <Text style={styles.counterText}>
          {index + 1} / {images.length}
        </Text>
      </View>

      <View style={styles.dots} pointerEvents="none">
        {images.slice(0, 8).map((_, i) => (
          <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
        ))}
      </View>

      <Modal visible={fullscreen} transparent animationType="fade" onRequestClose={() => setFullscreen(false)}>
        <View style={styles.fullscreen}>
          <ScrollView
            ref={fullRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            contentOffset={{ x: fullIndex * (width || 320), y: 0 }}
            onMomentumScrollEnd={(e) => setFullIndex(Math.round(e.nativeEvent.contentOffset.x / (width || 320)))}
          >
            {images.map((uri, i) => (
              <View key={`full-${i}`} style={{ width: width || 320, height: '100%', justifyContent: 'center' }}>
                <Image source={{ uri }} style={{ width: '100%', height: '80%' }} contentFit="contain" transition={150} />
              </View>
            ))}
          </ScrollView>
          <Pressable onPress={() => setFullscreen(false)} style={[styles.close, { top: insets.top + spacing.md }]} accessibilityLabel="Close gallery">
            <Ionicons name="close" size={22} color={colors.white} />
          </Pressable>
          <Text style={[styles.fullCounter, { bottom: insets.bottom + spacing.xl }]}>
            {fullIndex + 1} / {images.length}
          </Text>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  counter: {
    position: 'absolute', right: spacing.md, bottom: spacing.md, flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: 'rgba(38,50,56,0.62)', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999,
  },
  counterText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.white },
  dots: { position: 'absolute', left: 0, right: 0, bottom: spacing.md + 4, flexDirection: 'row', justifyContent: 'center', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.5)' },
  dotActive: { backgroundColor: colors.white, width: 16 },
  fullscreen: { flex: 1, backgroundColor: '#10181C' },
  close: {
    position: 'absolute', right: spacing.lg, width: 42, height: 42, borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center',
  },
  fullCounter: { position: 'absolute', alignSelf: 'center', fontFamily: fonts.semibold, fontSize: 13, color: colors.white },
});