import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, radius, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { pickImage } from '../../lib/picker';
import { Avatar, Button, Input, Notice } from '../../components/ui';
import { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function EditProfileScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, user, setUser, toast } = useApp();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [city, setCity] = useState(user?.city ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [avatar, setAvatar] = useState(user?.avatar);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changeAvatar = async () => {
    const uri = await pickImage([1, 1]);
    if (!uri || !token) return;
    setUploading(true);
    try {
      const url = await client.uploadImage(token, uri, 'avatar');
      setAvatar(url);
      toast('Photo updated — save to apply', 'info');
    } catch (err: any) {
      toast(err?.message ?? 'Could not upload the photo', 'error');
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (name.trim().length < 2) return setError('Enter your name');
    setSaving(true);
    setError(null);
    try {
      const updated = await client.updateProfile(token, { name: name.trim(), phone: phone.trim() || undefined, city: city.trim() || undefined, bio: bio.trim() || undefined, avatar });
      setUser(updated);
      toast('Profile updated', 'success');
      navigation.goBack();
    } catch (err: any) {
      setError(err?.message ?? 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.avatarBlock}>
          <Avatar uri={avatar} name={name || 'You'} size={92} />
          <Pressable onPress={changeAvatar} style={styles.changePhoto} accessibilityRole="button" disabled={uploading}>
            <Ionicons name="camera-outline" size={15} color={colors.coral} />
            <Text style={styles.changePhotoText}>{uploading ? 'Uploading…' : 'Change photo'}</Text>
          </Pressable>
        </View>

        <Input label="Full name" value={name} onChangeText={setName} autoCapitalize="words" />
        <Input label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" containerStyle={{ marginTop: spacing.lg }} />
        <Input label="City" value={city} onChangeText={setCity} containerStyle={{ marginTop: spacing.lg }} />
        <Input
          label="About you"
          placeholder="A line or two for hosts and guests"
          value={bio}
          onChangeText={setBio}
          multiline
          containerStyle={{ marginTop: spacing.lg }}
          style={{ minHeight: 96, textAlignVertical: 'top' }}
        />

        {error ? <Notice tone="error" body={error} /> : null}

        <Button label="Save changes" size="lg" fullWidth loading={saving} onPress={save} style={{ marginTop: spacing.xl, marginBottom: insets.bottom + spacing.xl }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, backgroundColor: colors.white, flexGrow: 1 },
  avatarBlock: { alignItems: 'center', marginBottom: spacing.xl },
  changePhoto: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.md, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.coralSoft },
  changePhotoText: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12, color: colors.coralDark },
});