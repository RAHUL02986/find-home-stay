import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Switch, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, shadows, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { Badge, Button, EmptyState, ErrorState, IconButton, LoadingState, Notice, Row } from '../../components/ui';
import { BED_LABELS } from '../../lib/amenities';
import { formatINR } from '../../lib/format';
import { RootStackParamList } from '../../navigation/types';
import { Property } from '../../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function HostListingsScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, user, toast } = useApp();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const { data, loading, refreshing, error, refresh } = useAsync(() => client.listHostProperties(token!), [client, token]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const togglePublish = async (p: Property) => {
    setBusyId(p.id);
    try {
      await client.setPropertyPublished(token!, p.id, !p.isPublished);
      toast(p.isPublished ? 'Listing unpublished' : 'Listing published', 'success');
      refresh();
    } catch (err: any) {
      toast(err?.message ?? 'Could not update the listing', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const kycVerified = user?.hostProfile?.kycStatus === 'verified';

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <View style={{ flex: 1 }}>
          <Text style={text.h1}>Your listings</Text>
          <Text style={[text.small, { marginTop: 2 }]}>Properties, rooms and availability</Text>
        </View>
        <IconButton icon="add" tone="coral" onPress={() => navigation.navigate('PropertyEditor')} accessibilityLabel="Add property" />
      </View>

      {!kycVerified ? (
        <View style={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.md }}>
          <Notice
            tone="warning"
            title="Drafts only"
            body="Verify your identity to publish listings. You can still create properties and rooms."
            icon="shield-checkmark-outline"
          />
        </View>
      ) : null}

      {loading && !refreshing ? (
        <LoadingState label="Loading listings…" />
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : (
        <FlatList
          data={data ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: spacing.xl, paddingBottom: insets.bottom + 96, gap: spacing.md, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.coral} colors={[colors.coral]} />}
          ListEmptyComponent={
            <EmptyState
              icon="home-outline"
              title="No properties yet"
              body="Create your first listing — add photos, rooms and pricing, then publish when you are ready."
              actionLabel="Add property"
              onAction={() => navigation.navigate('PropertyEditor')}
            />
          }
          renderItem={({ item }) => {
            const rooms = item.rooms ?? [];
            const open = expanded === item.id;
            return (
              <View style={styles.card}>
                <Pressable onPress={() => setExpanded(open ? null : item.id)} style={styles.cardHead} accessibilityRole="button">
                  <Image source={{ uri: item.images[0] }} style={styles.image} contentFit="cover" />
                  <View style={{ flex: 1 }}>
                    <Row style={{ gap: 6 }}>
                      <Badge
                        label={item.isPublished ? 'Published' : item.approvalStatus === 'approved' ? 'Ready to publish' : 'Pending admin approval'}
                        tone={item.isPublished ? 'success' : item.approvalStatus === 'approved' ? 'warning' : 'neutral'}
                      />
                      {item.instantBook ? <Badge label="Instant" tone="charcoal" icon="flash" /> : null}
                    </Row>
                    <Text style={[text.h3, { marginTop: 6 }]} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={[text.small, { marginTop: 2 }]} numberOfLines={1}>
                      {item.city}, {item.state} · {rooms.length} room{rooms.length === 1 ? '' : 's'}
                    </Text>
                    <Text style={[text.smallMedium, { color: colors.charcoal, marginTop: 4 }]}>
                      from {formatINR(item.basePrice)} / night
                    </Text>
                  </View>
                  <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
                </Pressable>

                {open ? (
                  <View style={styles.cardBody}>
                    <Row style={{ justifyContent: 'space-between', marginBottom: spacing.md }}>
                      <Text style={text.small}>{item.approvalStatus === 'approved' ? 'Published' : 'Pending admin approval'}</Text>
                      <Switch
                        value={item.isPublished}
                        onValueChange={() => void togglePublish(item)}
                        trackColor={{ true: colors.coral }}
                        disabled={busyId === item.id}
                      />
                    </Row>
                    {rooms.map((r) => (
                      <View key={r.id} style={styles.room}>
                        <View style={{ flex: 1 }}>
                          <Text style={text.bodyMedium}>{r.name}</Text>
                          <Text style={text.tiny}>
                            {r.bedCount} {BED_LABELS[r.bedType]} · {r.maxGuests} guests · {r.totalUnits} unit{r.totalUnits === 1 ? '' : 's'}
                          </Text>
                          <Text style={[text.smallMedium, { color: colors.coralDark, marginTop: 2 }]}>{formatINR(r.basePrice)} / night</Text>
                        </View>
                        <Pressable onPress={() => navigation.navigate('Availability', { roomId: r.id, propertyId: item.id })} style={styles.roomAction} accessibilityLabel="Availability">
                          <Ionicons name="calendar-outline" size={17} color={colors.charcoal} />
                        </Pressable>
                        <Pressable onPress={() => navigation.navigate('RoomEditor', { propertyId: item.id, roomId: r.id })} style={styles.roomAction} accessibilityLabel="Edit room">
                          <Ionicons name="create-outline" size={17} color={colors.charcoal} />
                        </Pressable>
                      </View>
                    ))}
                    <Row style={{ gap: spacing.sm, marginTop: spacing.md }}>
                      <Button label="Add room" variant="outline" size="sm" icon="add" onPress={() => navigation.navigate('RoomEditor', { propertyId: item.id })} />
                      <Button label="Edit property" variant="outline" size="sm" icon="create-outline" onPress={() => navigation.navigate('PropertyEditor', { propertyId: item.id })} />
                    </Row>
                  </View>
                ) : null}
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: spacing.xl, paddingBottom: spacing.lg, backgroundColor: colors.white },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, ...shadows.sm, overflow: 'hidden' },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  image: { width: 84, height: 84, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
  cardBody: { paddingHorizontal: spacing.md, paddingBottom: spacing.md, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.md },
  room: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm,
    borderBottomWidth: 1, borderBottomColor: colors.divider,
  },
  roomAction: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
});