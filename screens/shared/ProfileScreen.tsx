import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, shadows, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { Avatar, Badge, Button, Card, Notice, Row, SandboxBadge } from '../../components/ui';
import { IconName } from '../../lib/amenities';
import { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function ProfileScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { user, token, client, setUser, activeMode, switchMode, canHost, isSandbox, signOut, toast } = useApp();
  const [becoming, setBecoming] = React.useState(false);

  const becomeHost = async () => {
    if (!token) return navigation.navigate('Auth');
    setBecoming(true);
    try {
      const updated = await client.becomeHost(token, {});
      setUser(updated);
      await switchMode('host');
      toast('Host profile created — verify your identity to publish', 'info');
      navigation.navigate('Kyc');
    } catch (err: any) {
      toast(err?.message ?? 'Could not start hosting', 'error');
    } finally {
      setBecoming(false);
    }
  };

  if (!user) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + spacing.xl }]}>
        <Card style={{ alignItems: 'center', paddingVertical: spacing.xxl }}>
          <View style={styles.guestIcon}>
            <Ionicons name="person-outline" size={28} color={colors.coral} />
          </View>
          <Text style={[text.h2, { marginTop: spacing.md }]}>You’re browsing as a guest</Text>
          <Text style={[text.small, { textAlign: 'center', marginTop: 4, maxWidth: 280 }]}>
            Sign in to book stays, save wishlists and message hosts.
          </Text>
          <Button label="Sign in" fullWidth onPress={() => navigation.navigate('Auth')} style={{ marginTop: spacing.xl }} />
          <Button label="Create an account" variant="outline" fullWidth onPress={() => navigation.navigate('Auth')} style={{ marginTop: spacing.sm }} />
        </Card>
        <Button label="Help & support" variant="ghost" icon="help-circle-outline" onPress={() => navigation.navigate('Support')} style={{ marginTop: spacing.lg }} />
      </View>
    );
  }

  const isHostMode = activeMode === 'host';
  const isAdmin = user.role === 'admin';
  const kyc = user.hostProfile?.kycStatus;

  const menu: { icon: IconName; label: string; sub?: string; onPress: () => void; badge?: string }[] = [
    { icon: 'person-outline', label: 'Edit profile', onPress: () => navigation.navigate('EditProfile') },
    { icon: 'notifications-outline', label: 'Notifications', onPress: () => navigation.navigate('Notifications') },
    { icon: 'pricetag-outline', label: 'Offers & coupons', onPress: () => navigation.navigate('Coupons') },
    { icon: 'help-circle-outline', label: 'Help & support', onPress: () => navigation.navigate('Support') },
    { icon: 'settings-outline', label: 'Settings', onPress: () => navigation.navigate('Settings') },
  ];

  const hostMenu: { icon: IconName; label: string; sub?: string; onPress: () => void; badge?: string }[] = [
    {
      icon: 'shield-checkmark-outline',
      label: 'Identity verification',
      sub: kyc === 'verified' ? 'Verified' : kyc === 'pending' ? 'Under review' : kyc === 'rejected' ? 'Action needed' : 'Required to publish listings',
      badge: kyc === 'verified' ? 'Verified' : kyc === 'pending' ? 'Pending' : undefined,
      onPress: () => navigation.navigate('Kyc'),
    },
    { icon: 'wallet-outline', label: 'Payout method', sub: user.hostProfile?.payoutMethod ? (user.hostProfile.payoutMethod.type === 'upi' ? user.hostProfile.payoutMethod.upiId : `Bank •••• ${user.hostProfile.payoutMethod.accountLast4}`) : 'Add a bank account or UPI ID', onPress: () => navigation.navigate('PayoutMethod') },
    { icon: 'star-outline', label: 'Guest reviews', onPress: () => navigation.navigate('HostReviews') },
    { icon: 'pricetag-outline', label: 'Offers & coupons', sub: 'Create discounts for your listings', onPress: () => navigation.navigate('HostCoupons') },
  ];

  return (
    <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + spacing.lg }]} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Avatar uri={user.avatar} name={user.name} size={72} />
        <View style={{ flex: 1 }}>
          <Text style={text.h1} numberOfLines={1}>
            {user.name}
          </Text>
          <Text style={text.small} numberOfLines={1}>
            {user.email}
          </Text>
          <Row style={{ gap: 6, marginTop: 6 }}>
            <Badge label={isHostMode ? 'Host' : 'Guest'} tone={isHostMode ? 'charcoal' : 'coral'} />
            {user.verified ? <Badge label="Verified email" tone="success" icon="checkmark-circle" /> : null}
            {user.hostProfile?.superhost ? <Badge label="Superhost" tone="coral" icon="ribbon-outline" /> : null}
          </Row>
        </View>
      </View>

      {isSandbox ? (
        <Pressable onPress={() => navigation.navigate('SandboxInfo')} style={styles.sandboxRow} accessibilityRole="button">
          <SandboxBadge />
          <Text style={[text.tiny, { flex: 1, color: colors.slate }]}>
            Running on local demo data. Bookings and payments are simulated.
          </Text>
          <Ionicons name="chevron-forward" size={16} color={colors.faint} />
        </Pressable>
      ) : null}

      {isAdmin ? (
        <Card style={styles.modeCard}>
          <Text style={text.h3}>Admin tools</Text>
          <Text style={[text.small, { marginTop: 4 }]}>Approve host identity and listing submissions.</Text>
          <Button label="Open admin approval" icon="shield-checkmark-outline" onPress={() => navigation.navigate('AdminDashboard')} style={{ marginTop: spacing.md, alignSelf: 'flex-start' }} />
        </Card>
      ) : canHost ? (
        <Card style={styles.modeCard}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Text style={text.h3}>{isHostMode ? 'Hosting mode' : 'Travelling mode'}</Text>
              <Text style={[text.small, { marginTop: 2 }]}>
                {isHostMode ? 'Manage listings, bookings and payouts.' : 'Search, book and review stays.'}
              </Text>
            </View>
            <Button
              label={isHostMode ? 'Switch to guest' : 'Switch to host'}
              variant="outline"
              size="sm"
              icon="swap-horizontal-outline"
              onPress={() => void switchMode(isHostMode ? 'customer' : 'host')}
            />
          </Row>
          {isHostMode && kyc !== 'verified' ? (
            <Notice
              tone="warning"
              title="Identity not verified"
              body="You can draft listings, but they cannot be published and payouts are disabled until KYC is approved."
            />
          ) : null}
        </Card>
      ) : (
        <Card style={styles.modeCard}>
          <Text style={text.h3}>Earn from your space</Text>
          <Text style={[text.small, { marginTop: 4 }]}>
            List a homestay, villa or apartment. Hosts keep 85% of the room tariff and cleaning fee.
          </Text>
          <Button label="Become a host" icon="home-outline" loading={becoming} onPress={becomeHost} style={{ marginTop: spacing.md, alignSelf: 'flex-start' }} />
        </Card>
      )}

      {isAdmin ? (
        <>
          <Text style={styles.section}>Administration</Text>
          <View style={styles.menu}>
            <MenuRow icon="shield-checkmark-outline" label="Approvals" sub="Review KYC and listings" onPress={() => navigation.navigate('AdminDashboard')} />
          </View>
        </>
      ) : canHost && isHostMode ? (
        <>
          <Text style={styles.section}>Hosting</Text>
          <View style={styles.menu}>
            {hostMenu.map((item) => (
              <MenuRow key={item.label} {...item} />
            ))}
          </View>
        </>
      ) : null}

      <Text style={styles.section}>Account</Text>
      <View style={styles.menu}>
        {menu.map((item) => (
          <MenuRow key={item.label} {...item} />
        ))}
      </View>

      <Button label="Sign out" variant="danger" fullWidth onPress={signOut} style={{ marginTop: spacing.xl }} />
      <Text style={[text.tiny, { textAlign: 'center', marginTop: spacing.md }]}>StayFinder · {isSandbox ? 'sandbox build' : 'live'}</Text>
    </ScrollView>
  );
}

function MenuRow({ icon, label, sub, onPress, badge }: { icon: IconName; label: string; sub?: string; onPress: () => void; badge?: string }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.menuRow, pressed && { backgroundColor: colors.surface }]} accessibilityRole="button">
      <View style={styles.menuIcon}>
        <Ionicons name={icon} size={19} color={colors.charcoal} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={text.bodyMedium}>{label}</Text>
        {sub ? <Text style={[text.tiny, { marginTop: 1 }]}>{sub}</Text> : null}
      </View>
      {badge ? <Badge label={badge} tone={badge === 'Verified' ? 'success' : 'warning'} /> : null}
      <Ionicons name="chevron-forward" size={16} color={colors.faint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface, paddingHorizontal: spacing.xl },
  scroll: { paddingHorizontal: spacing.xl, paddingBottom: 120, backgroundColor: colors.surface, flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  guestIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.coralSoft, alignItems: 'center', justifyContent: 'center' },
  sandboxRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.lg, padding: spacing.md,
    backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  modeCard: { marginTop: spacing.xl, gap: spacing.md },
  section: { fontFamily: fonts.bold, fontSize: 12, color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: spacing.xl, marginBottom: spacing.sm },
  menu: { backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, ...shadows.sm },
  menuRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.divider,
  },
  menuIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
});