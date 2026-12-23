import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useWishlist } from '../../context/WishlistContext';
import { useAsync } from '../../lib/hooks';
import { ListingCard } from '../../components/ListingCard';
import { Button, Chip, EmptyState, Input, LoadingState } from '../../components/ui';
import { RootStackParamList } from '../../navigation/types';
import { Property } from '../../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function WishlistScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, user } = useApp();
  const { collections, createCollection, deleteCollection } = useWishlist();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [name, setName] = useState('');

  const active = collections.find((c) => c.id === activeId) ?? collections[0];
  const ids = active?.propertyIds ?? [];

  const { data, loading } = useAsync(async () => {
    if (!user || !ids.length) return [] as Property[];
    const results = await Promise.all(ids.map((id) => client.getProperty(token, id).catch(() => null)));
    return results.filter(Boolean) as Property[];
  }, [client, token, user?.id, ids.join(',')]);

  const list = useMemo(() => data ?? [], [data]);

  if (!user) {
    return (
      <View style={styles.root}>
        <EmptyState
          icon="heart-outline"
          title="Save stays you love"
          body="Sign in to build wishlists and plan trips with friends."
          actionLabel="Sign in"
          onAction={() => navigation.navigate('Auth')}
        />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.md }]}>
        <Text style={text.h1}>Wishlists</Text>
        <Text style={[text.small, { marginTop: 2 }]}>Organise saved stays into lists.</Text>
        <View style={styles.chips}>
          {collections.map((c) => (
            <Chip
              key={c.id}
              label={c.name}
              count={c.propertyIds.length}
              selected={c.id === active?.id}
              onPress={() => setActiveId(c.id)}
            />
          ))}
          <Chip label="New list" icon="add" onPress={() => setNewOpen(true)} />
        </View>
      </View>

      {loading ? (
        <LoadingState label="Loading saved stays…" />
      ) : list.length === 0 ? (
        <EmptyState
          icon="heart-outline"
          title={active ? `“${active.name}” is empty` : 'Nothing saved yet'}
          body="Tap the heart on any stay to save it here."
          actionLabel="Explore stays"
          onAction={() => navigation.navigate('Main')}
        />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <ListingCard property={item} onPress={() => navigation.navigate('PropertyDetail', { propertyId: item.id })} style={styles.card} />
          )}
          contentContainerStyle={{ padding: spacing.xl, paddingBottom: insets.bottom + 96 }}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={
            collections.length > 1 && active ? (
              <Pressable onPress={() => void deleteCollection(active.id)} style={styles.delete} accessibilityRole="button">
                <Ionicons name="trash-outline" size={15} color={colors.error} />
                <Text style={styles.deleteText}>Delete “{active.name}”</Text>
              </Pressable>
            ) : undefined
          }
        />
      )}

      <Modal visible={newOpen} transparent animationType="slide" onRequestClose={() => setNewOpen(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
            <Text style={text.h2}>New list</Text>
            <Input placeholder="Goa in December" value={name} onChangeText={setName} containerStyle={{ marginTop: spacing.lg }} autoFocus />
            <Button
              label="Create"
              fullWidth
              disabled={!name.trim()}
              onPress={async () => {
                await createCollection(name.trim());
                setName('');
                setNewOpen(false);
              }}
              style={{ marginTop: spacing.lg }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  header: { paddingHorizontal: spacing.xl, paddingBottom: spacing.lg, backgroundColor: colors.white },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.lg },
  card: { marginBottom: spacing.lg },
  delete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: spacing.lg },
  deleteText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.error },
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.xl },
});