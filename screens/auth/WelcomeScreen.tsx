import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { Button, SandboxBadge } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';

type Props = NativeStackScreenProps<AuthStackParamList, 'Welcome'>;

const HERO = 'https://cdn.stocksnap.io/img-thumbs/960w/8512A55AD8.jpg';

export function WelcomeScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { continueAsGuest, isSandbox } = useApp();

  return (
    <View style={styles.root}>
      <View style={styles.hero}>
        <Image source={{ uri: HERO }} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
        <View style={styles.scrim} />
        <View style={[styles.heroContent, { paddingTop: insets.top + spacing.xl }]}>
          <View style={styles.logoRow}>
            <View style={styles.logoMark}>
              <Ionicons name="bed" size={20} color={colors.white} />
            </View>
            <Text style={styles.logoText}>StayFinder</Text>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.sheet, { paddingBottom: insets.bottom + spacing.xl }]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <Text style={text.display}>Stays that feel like someone’s home.</Text>
        <Text style={[text.body, { color: colors.slate, marginTop: spacing.sm }]}>
          Book verified homestays, villas and houseboats across India — or host your own space and earn.
        </Text>

        <View style={styles.features}>
          {[
            { icon: 'shield-checkmark-outline' as const, label: 'Verified hosts & properties' },
            { icon: 'lock-closed-outline' as const, label: 'Payments secured by Authorize.Net' },
            { icon: 'chatbubbles-outline' as const, label: 'Talk to your host before you book' },
          ].map((f) => (
            <View key={f.label} style={styles.feature}>
              <Ionicons name={f.icon} size={17} color={colors.coral} />
              <Text style={[text.small, { color: colors.charcoal, flex: 1 }]}>{f.label}</Text>
            </View>
          ))}
        </View>

        <Button label="Get started" size="lg" fullWidth onPress={() => navigation.navigate('SignUp')} />
        <Button label="Sign in" variant="outline" size="lg" fullWidth onPress={() => navigation.navigate('SignIn')} style={{ marginTop: spacing.md }} />
        <Pressable onPress={continueAsGuest} style={styles.guest} accessibilityRole="button">
          <Text style={styles.guestText}>Explore as guest</Text>
        </Pressable>

        {isSandbox ? (
          <View style={styles.sandbox}>
            <SandboxBadge />
            <Text style={[text.tiny, { color: colors.slate, flex: 1 }]}>
              No API is connected, so this build runs on local demo data. Bookings and payments are simulated and are
              never shown as real, verified transactions.
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.white },
  hero: { height: '44%', justifyContent: 'flex-start', backgroundColor: colors.surfaceAlt },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(38,50,56,0.34)' },
  heroContent: { paddingHorizontal: spacing.xl },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  logoMark: {
    width: 38, height: 38, borderRadius: radius.md, backgroundColor: colors.coral,
    alignItems: 'center', justifyContent: 'center',
  },
  logoText: { fontFamily: fonts.extrabold, fontSize: 21, color: colors.white, letterSpacing: -0.3 },
  sheet: {
    flexGrow: 1, backgroundColor: colors.white, marginTop: -spacing.xxl, borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl, paddingHorizontal: spacing.xl, paddingTop: spacing.xxl,
  },
  features: { marginVertical: spacing.xl, gap: spacing.md },
  feature: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  guest: { alignSelf: 'center', paddingVertical: spacing.lg },
  guestText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.slate },
  sandbox: {
    flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', backgroundColor: colors.surface,
    padding: spacing.md, borderRadius: radius.md, marginTop: spacing.sm,
  },
});