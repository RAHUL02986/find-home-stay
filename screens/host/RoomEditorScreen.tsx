import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { pickImage } from '../../lib/picker';
import { AMENITIES, BED_LABELS } from '../../lib/amenities';
import { Button, Chip, Input, LoadingState, Notice, Row, SectionHeader, Stepper } from '../../components/ui';
import { RootStackParamList } from '../../navigation/types';
import { BedType, RoomInput } from '../../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const BEDS: BedType[] = ['king', 'queen', 'double', 'twin', 'single', 'bunk', 'sofa'];

export function RoomEditorScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'RoomEditor'>>();
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, toast } = useApp();
  const { propertyId, roomId } = route.params;

  const { data: property, loading } = useAsync(() => client.getProperty(token, propertyId), [client, token, propertyId]);
  const existing = property?.rooms?.find((r) => r.id === roomId);

  const [form, setForm] = useState<RoomInput>({
    name: '', description: '', bedType: 'queen', bedCount: 1, maxGuests: 2, sizeSqFt: 350, images: [],
    amenities: ['wifi', 'hot_water'], basePrice: 450000, cleaningFee: 30000, totalUnits: 1, minNights: 1, isActive: true,
  });
  const [priceText, setPriceText] = useState('4500');
  const [cleaningText, setCleaningText] = useState('300');
  const [imageUrl, setImageUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (existing && !hydrated) {
      setForm({
        name: existing.name, description: existing.description, bedType: existing.bedType, bedCount: existing.bedCount,
        maxGuests: existing.maxGuests, sizeSqFt: existing.sizeSqFt, images: existing.images, amenities: existing.amenities,
        basePrice: existing.basePrice, cleaningFee: existing.cleaningFee, totalUnits: existing.totalUnits,
        minNights: existing.minNights, isActive: existing.isActive,
      });
      setPriceText(String(existing.basePrice / 100));
      setCleaningText(String(existing.cleaningFee / 100));
      setHydrated(true);
    }
  }, [existing, hydrated]);

  useEffect(() => {
    navigation.setOptions({ title: roomId ? 'Edit room' : 'New room' });
  }, [navigation, roomId]);

  const addPhoto = async () => {
    const uri = await pickImage();
    if (!uri) return;
    setUploading(true);
    try {
      const url = await client.uploadImage(token!, uri, 'property');
      setForm((f) => ({ ...f, images: [...f.images, url] }));
    } catch (err: any) {
      toast(err?.message ?? 'Upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    const basePrice = Math.round(Number(priceText) * 100);
    const cleaningFee = Math.round(Number(cleaningText) * 100);
    if (form.name.trim().length < 3) return setError('Name this room');
    if (!Number.isFinite(basePrice) || basePrice < 10000) return setError('Nightly price must be at least ₹100');
    if (form.images.length === 0) return setError('Add at least one photo of the room');
    setSaving(true);
    setError(null);
    try {
      await client.saveRoom(token!, propertyId, { ...form, basePrice, cleaningFee }, roomId);
      toast(roomId ? 'Room updated' : 'Room added', 'success');
      navigation.goBack();
    } catch (err: any) {
      setError(err?.message ?? 'Could not save the room');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading room…" />;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Input label="Room name" placeholder="Garden Suite" value={form.name} onChangeText={(name) => setForm((f) => ({ ...f, name }))} />
        <Input
          label="Description"
          placeholder="Opens onto the courtyard with a private sit-out."
          multiline
          value={form.description}
          onChangeText={(description) => setForm((f) => ({ ...f, description }))}
          containerStyle={{ marginTop: spacing.lg }}
          style={{ minHeight: 90, textAlignVertical: 'top' }}
        />

        <Text style={styles.label}>Bed type</Text>
        <View style={styles.chips}>
          {BEDS.map((b) => (
            <Chip key={b} label={BED_LABELS[b]} selected={form.bedType === b} onPress={() => setForm((f) => ({ ...f, bedType: b }))} />
          ))}
        </View>

        <View style={{ marginTop: spacing.lg }}>
          <Stepper label="Number of beds" value={form.bedCount} min={1} max={6} onChange={(bedCount) => setForm((f) => ({ ...f, bedCount }))} />
        </View>
        <View style={{ marginTop: spacing.md }}>
          <Stepper label="Max guests per room" value={form.maxGuests} min={1} max={10} onChange={(maxGuests) => setForm((f) => ({ ...f, maxGuests }))} />
        </View>
        <View style={{ marginTop: spacing.md }}>
          <Stepper label="Units of this room" value={form.totalUnits} min={1} max={20} onChange={(totalUnits) => setForm((f) => ({ ...f, totalUnits }))} />
        </View>
        <Input
          label="Room size (sq ft)"
          value={String(form.sizeSqFt)}
          keyboardType="number-pad"
          onChangeText={(v) => setForm((f) => ({ ...f, sizeSqFt: Number(v) || 0 }))}
          containerStyle={{ marginTop: spacing.lg }}
        />

        <SectionHeader title="Pricing" style={{ marginTop: spacing.xl }} />
        <Row style={{ gap: spacing.md }}>
          <Input label="Price per night (₹)" value={priceText} keyboardType="number-pad" onChangeText={setPriceText} containerStyle={{ flex: 1 }} />
          <Input label="Cleaning fee (₹)" value={cleaningText} keyboardType="number-pad" onChangeText={setCleaningText} containerStyle={{ flex: 1 }} />
        </Row>
        <Text style={[text.tiny, { marginTop: 4 }]}>Weekend rates are automatically 15% higher unless you set a custom price in Availability.</Text>

        <SectionHeader title="Photos" style={{ marginTop: spacing.xl }} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          {form.images.map((uri, i) => (
            <View key={`${uri}-${i}`} style={styles.photo}>
              <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
              <Pressable onPress={() => setForm((f) => ({ ...f, images: f.images.filter((_, idx) => idx !== i) }))} style={styles.photoRemove} accessibilityLabel="Remove photo">
                <Ionicons name="close" size={14} color={colors.white} />
              </Pressable>
            </View>
          ))}
          <Pressable onPress={addPhoto} style={styles.addPhoto} accessibilityRole="button" disabled={uploading}>
            <Ionicons name="camera-outline" size={22} color={colors.coral} />
            <Text style={[text.tiny, { marginTop: 4 }]}>{uploading ? 'Uploading…' : 'Add photo'}</Text>
          </Pressable>
        </ScrollView>
        <Row style={{ gap: spacing.sm, marginTop: spacing.md }}>
          <Input placeholder="Or paste an image URL" value={imageUrl} onChangeText={setImageUrl} autoCapitalize="none" containerStyle={{ flex: 1 }} />
          <Button
            label="Add"
            variant="outline"
            size="sm"
            disabled={!imageUrl.trim()}
            onPress={() => {
              setForm((f) => ({ ...f, images: [...f.images, imageUrl.trim()] }));
              setImageUrl('');
            }}
          />
        </Row>

        <SectionHeader title="Room amenities" style={{ marginTop: spacing.xl }} />
        <View style={styles.chips}>
          {AMENITIES.slice(0, 12).map((a) => (
            <Chip
              key={a.id}
              label={a.label}
              icon={a.icon}
              selected={form.amenities.includes(a.id)}
              onPress={() =>
                setForm((f) => ({
                  ...f,
                  amenities: f.amenities.includes(a.id) ? f.amenities.filter((x) => x !== a.id) : [...f.amenities, a.id],
                }))
              }
            />
          ))}
        </View>

        <Row style={{ gap: spacing.lg, marginTop: spacing.xl }}>
          <View style={{ flex: 1 }}>
            <Text style={text.bodyMedium}>Bookable</Text>
            <Text style={text.small}>Turn off to hide this room from search without deleting it.</Text>
          </View>
          <Switch value={form.isActive} onValueChange={(isActive) => setForm((f) => ({ ...f, isActive }))} trackColor={{ true: colors.coral }} />
        </Row>

        {error ? <Notice tone="error" body={error} /> : null}

        <Button
          label={roomId ? 'Save room' : 'Add room'}
          size="lg"
          fullWidth
          loading={saving}
          onPress={save}
          style={{ marginTop: spacing.xl, marginBottom: insets.bottom + spacing.xl }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, backgroundColor: colors.white, paddingBottom: spacing.xxxl },
  label: { fontFamily: fonts.semibold, fontSize: 12, color: colors.slate, marginBottom: 6, marginTop: spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  photo: { width: 110, height: 84, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  photoRemove: { position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  addPhoto: {
    width: 110, height: 84, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.coral,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.coralTint,
  },
});