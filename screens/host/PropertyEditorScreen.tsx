import React, { useMemo, useState } from 'react';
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
import { CITY_PRESETS } from '../../lib/cities';
import { AMENITIES, PROPERTY_TYPES } from '../../lib/amenities';
import { Button, Chip, Input, LoadingState, Notice, Row, SectionHeader, Stepper } from '../../components/ui';
import { RootStackParamList } from '../../navigation/types';
import { CancellationPolicy, PropertyInput, PropertyType } from '../../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const POLICIES: { id: CancellationPolicy; label: string }[] = [
  { id: 'flexible', label: 'Flexible' },
  { id: 'moderate', label: 'Moderate' },
  { id: 'strict', label: 'Strict' },
];

export function PropertyEditorScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'PropertyEditor'>>();
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, toast } = useApp();
  const propertyId = route.params?.propertyId;

  const { data: existing, loading } = useAsync(
    () => (propertyId ? client.getProperty(token, propertyId) : Promise.resolve(null)),
    [client, token, propertyId],
  );

  const [form, setForm] = useState<PropertyInput>({
    title: '', type: 'homestay', description: '', city: '', state: '', address: '',
    location: { lat: 15.5186, lng: 73.7626 }, images: [], amenities: ['wifi', 'hot_water'],
    cancellationPolicy: 'moderate', houseRules: ['No parties or events', 'Quiet hours after 10 PM'],
    checkInTime: '2:00 PM', checkOutTime: '11:00 AM', minNights: 1, maxNights: 28, instantBook: false,
  });
  const [ruleInput, setRuleInput] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  React.useEffect(() => {
    if (existing && !hydrated) {
      setForm({
        title: existing.title, type: existing.type, description: existing.description, city: existing.city,
        state: existing.state, address: existing.address, location: existing.location, images: existing.images,
        amenities: existing.amenities, cancellationPolicy: existing.cancellationPolicy, houseRules: existing.houseRules,
        checkInTime: existing.checkInTime, checkOutTime: existing.checkOutTime, minNights: existing.minNights,
        maxNights: existing.maxNights, instantBook: existing.instantBook,
      });
      setHydrated(true);
    }
  }, [existing, hydrated]);

  React.useLayoutEffect(() => {
    navigation.setOptions({ title: propertyId ? 'Edit property' : 'New property' });
  }, [navigation, propertyId]);

  const cityQuery = form.city.toLowerCase();
  const suggestions = useMemo(
    () => (cityQuery.length >= 2 ? CITY_PRESETS.filter((c) => c.city.toLowerCase().includes(cityQuery)).slice(0, 4) : []),
    [cityQuery],
  );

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
    if (form.title.trim().length < 6) return setError('Give your property a descriptive title (at least 6 characters)');
    if (!form.city.trim()) return setError('Choose a city');
    if (form.description.trim().length < 40) return setError('Add a description of at least 40 characters');
    setSaving(true);
    setError(null);
    try {
      await client.saveProperty(token!, form, propertyId);
      toast(propertyId ? 'Property updated' : 'Property created — add rooms next', 'success');
      navigation.goBack();
    } catch (err: any) {
      setError(err?.message ?? 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  if (loading && propertyId) return <LoadingState label="Loading property…" />;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <SectionHeader title="Basics" />
        <Input label="Property name" placeholder="Casa Solitude" value={form.title} onChangeText={(title) => setForm((f) => ({ ...f, title }))} />
        <Text style={styles.label}>Property type</Text>
        <View style={styles.chips}>
          {PROPERTY_TYPES.map((t) => (
            <Chip key={t.id} label={t.label} icon={t.icon} selected={form.type === t.id} onPress={() => setForm((f) => ({ ...f, type: t.id as PropertyType }))} />
          ))}
        </View>
        <Input
          label="Description"
          placeholder="What makes this place special?"
          multiline
          value={form.description}
          onChangeText={(description) => setForm((f) => ({ ...f, description }))}
          containerStyle={{ marginTop: spacing.lg }}
          style={{ minHeight: 120, textAlignVertical: 'top' }}
        />

        <SectionHeader title="Location" style={{ marginTop: spacing.xl }} />
        <Input label="City" placeholder="Candolim" value={form.city} onChangeText={(city) => setForm((f) => ({ ...f, city }))} />
        {suggestions.length > 0 ? (
          <View style={styles.suggestions}>
            {suggestions.map((c) => (
              <Pressable
                key={c.city}
                onPress={() => setForm((f) => ({ ...f, city: c.city, state: c.state, location: { lat: c.lat, lng: c.lng } }))}
                style={styles.suggestion}
                accessibilityRole="button"
              >
                <Ionicons name="location-outline" size={15} color={colors.coral} />
                <Text style={text.body}>
                  {c.city}, {c.state}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <Input label="State" value={form.state} onChangeText={(state) => setForm((f) => ({ ...f, state }))} containerStyle={{ marginTop: spacing.lg }} />
        <Input label="Address" value={form.address} onChangeText={(address) => setForm((f) => ({ ...f, address }))} containerStyle={{ marginTop: spacing.lg }} />
        <Row style={{ gap: spacing.md, marginTop: spacing.lg }}>
          <Input
            label="Latitude"
            value={String(form.location.lat)}
            keyboardType="numbers-and-punctuation"
            onChangeText={(v) => setForm((f) => ({ ...f, location: { ...f.location, lat: Number(v) || 0 } }))}
            containerStyle={{ flex: 1 }}
          />
          <Input
            label="Longitude"
            value={String(form.location.lng)}
            keyboardType="numbers-and-punctuation"
            onChangeText={(v) => setForm((f) => ({ ...f, location: { ...f.location, lng: Number(v) || 0 } }))}
            containerStyle={{ flex: 1 }}
          />
        </Row>
        <Text style={[text.tiny, { marginTop: 4 }]}>The map pin is placed at these coordinates.</Text>

        <SectionHeader title="Photos" subtitle="At least one photo is required to publish" style={{ marginTop: spacing.xl }} />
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

        <SectionHeader title="Amenities" style={{ marginTop: spacing.xl }} />
        <View style={styles.chips}>
          {AMENITIES.map((a) => (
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

        <SectionHeader title="House rules" style={{ marginTop: spacing.xl }} />
        {form.houseRules.map((r, i) => (
          <Row key={`${r}-${i}`} style={styles.rule}>
            <Text style={[text.body, { flex: 1 }]}>{r}</Text>
            <Pressable onPress={() => setForm((f) => ({ ...f, houseRules: f.houseRules.filter((_, idx) => idx !== i) }))} accessibilityLabel="Remove rule">
              <Ionicons name="close-circle-outline" size={18} color={colors.muted} />
            </Pressable>
          </Row>
        ))}
        <Row style={{ gap: spacing.sm, marginTop: spacing.sm }}>
          <Input placeholder="Add a rule" value={ruleInput} onChangeText={setRuleInput} containerStyle={{ flex: 1 }} />
          <Button
            label="Add"
            variant="outline"
            size="sm"
            disabled={!ruleInput.trim()}
            onPress={() => {
              setForm((f) => ({ ...f, houseRules: [...f.houseRules, ruleInput.trim()] }));
              setRuleInput('');
            }}
          />
        </Row>

        <SectionHeader title="Booking settings" style={{ marginTop: spacing.xl }} />
        <Text style={styles.label}>Cancellation policy</Text>
        <View style={styles.chips}>
          {POLICIES.map((p) => (
            <Chip key={p.id} label={p.label} selected={form.cancellationPolicy === p.id} onPress={() => setForm((f) => ({ ...f, cancellationPolicy: p.id }))} />
          ))}
        </View>
        <Row style={{ gap: spacing.md, marginTop: spacing.lg }}>
          <Input label="Check-in" value={form.checkInTime} onChangeText={(checkInTime) => setForm((f) => ({ ...f, checkInTime }))} containerStyle={{ flex: 1 }} />
          <Input label="Check-out" value={form.checkOutTime} onChangeText={(checkOutTime) => setForm((f) => ({ ...f, checkOutTime }))} containerStyle={{ flex: 1 }} />
        </Row>
        <View style={{ marginTop: spacing.lg }}>
          <Stepper label="Minimum nights" value={form.minNights} min={1} max={30} onChange={(minNights) => setForm((f) => ({ ...f, minNights }))} />
        </View>
        <View style={{ marginTop: spacing.md }}>
          <Stepper label="Maximum nights" value={form.maxNights} min={form.minNights} max={90} onChange={(maxNights) => setForm((f) => ({ ...f, maxNights }))} />
        </View>
        <Row style={{ gap: spacing.lg, marginTop: spacing.lg }}>
          <View style={{ flex: 1 }}>
            <Text style={text.bodyMedium}>Instant Book</Text>
            <Text style={text.small}>Guests are confirmed immediately once payment is verified.</Text>
          </View>
          <Switch value={form.instantBook} onValueChange={(instantBook) => setForm((f) => ({ ...f, instantBook }))} trackColor={{ true: colors.coral }} />
        </Row>

        {error ? <Notice tone="error" body={error} /> : null}

        <Button
          label={propertyId ? 'Save changes' : 'Create property'}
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
  suggestions: { marginTop: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  photo: { width: 110, height: 84, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  photoRemove: { position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  addPhoto: {
    width: 110, height: 84, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.coral,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.coralTint,
  },
  rule: { paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
});