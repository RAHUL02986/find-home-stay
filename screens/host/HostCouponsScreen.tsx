import React, { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { Button, Card, Chip, Input, LoadingState, Notice, Row, SectionHeader } from '../../components/ui';
import { Coupon, CouponInput } from '../../types';

function defaultExpiry() {
  const date = new Date();
  date.setDate(date.getDate() + 30);
  return date.toISOString().slice(0, 10);
}

export function HostCouponsScreen() {
  const insets = useSafeAreaInsets();
  const { client, token, toast } = useApp();
  const { data, loading, refreshing, error, refresh } = useAsync(() => client.listHostCoupons(token), [client, token]);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'percent' | 'flat'>('percent');
  const [value, setValue] = useState('');
  const [maxDiscount, setMaxDiscount] = useState('');
  const [minOrder, setMinOrder] = useState('');
  const [minNights, setMinNights] = useState('');
  const [expiresAt, setExpiresAt] = useState(defaultExpiry);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const createCoupon = async () => {
    const numericValue = Number(value);
    if (!/^[A-Z0-9]{3,24}$/i.test(code.trim())) return setFormError('Use 3–24 letters or numbers for the coupon code');
    if (title.trim().length < 3) return setFormError('Enter a coupon title');
    if (!Number.isFinite(numericValue) || numericValue <= 0) return setFormError('Enter a valid discount value');
    if (type === 'percent' && numericValue > 100) return setFormError('Percentage discount cannot exceed 100');
    if (!expiresAt || Number.isNaN(new Date(`${expiresAt}T23:59:59`).getTime())) return setFormError('Enter a valid expiry date');
    if (new Date(`${expiresAt}T23:59:59`).getTime() <= Date.now()) return setFormError('Expiry date must be in the future');

    const input: CouponInput = {
      code: code.trim().toUpperCase(),
      title: title.trim(),
      description: description.trim(),
      type,
      value: type === 'flat' ? Math.round(numericValue * 100) : numericValue,
      maxDiscount: maxDiscount ? Math.round(Number(maxDiscount) * 100) : undefined,
      minOrder: minOrder ? Math.round(Number(minOrder) * 100) : undefined,
      minNights: minNights ? Number(minNights) : undefined,
      expiresAt: new Date(`${expiresAt}T23:59:59`).toISOString(),
      applicableCities: [],
    };
    if (input.maxDiscount != null && input.maxDiscount <= 0) return setFormError('Maximum discount must be greater than zero');
    if (input.minOrder != null && input.minOrder <= 0) return setFormError('Minimum booking value must be greater than zero');
    if (input.minNights != null && (!Number.isInteger(input.minNights) || input.minNights <= 0)) return setFormError('Minimum nights must be a positive whole number');

    setSaving(true);
    setFormError(null);
    try {
      await client.createHostCoupon(token, input);
      setCode('');
      setTitle('');
      setDescription('');
      setValue('');
      setMaxDiscount('');
      setMinOrder('');
      setMinNights('');
      toast('Coupon created', 'success');
      refresh();
    } catch (err: any) {
      setFormError(err?.message ?? 'Could not create coupon');
    } finally {
      setSaving(false);
    }
  };

  const toggleCoupon = async (coupon: Coupon) => {
    try {
      await client.setHostCouponActive(token, coupon.id!, !coupon.active);
      toast(coupon.active ? 'Coupon paused' : 'Coupon activated', 'success');
      refresh();
    } catch (err: any) {
      toast(err?.message ?? 'Could not update coupon', 'error');
    }
  };

  if (loading && !data) return <LoadingState label="Loading coupons…" />;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.coral} />}
      >
        <Notice tone="info" title="Coupons apply to your listings" body="Customers can use the code on bookings for properties you host. Existing platform coupons remain available." />

        <SectionHeader title="Create a coupon" subtitle="Set a discount for your listings" />
        <Card>
          <Input label="Coupon code" placeholder="WEEKEND10" value={code} onChangeText={setCode} autoCapitalize="characters" />
          <Input label="Title" placeholder="Weekend special" value={title} onChangeText={setTitle} containerStyle={{ marginTop: spacing.lg }} />
          <Input label="Description" placeholder="A short offer description" value={description} onChangeText={setDescription} multiline containerStyle={{ marginTop: spacing.lg }} />
          <Text style={styles.label}>Discount type</Text>
          <Row style={{ gap: spacing.sm }}>
            <Chip label="Percentage" selected={type === 'percent'} onPress={() => setType('percent')} />
            <Chip label="Fixed ₹" selected={type === 'flat'} onPress={() => setType('flat')} />
          </Row>
          <Input label={type === 'percent' ? 'Percentage (%)' : 'Discount amount (₹)'} value={value} onChangeText={setValue} keyboardType="decimal-pad" containerStyle={{ marginTop: spacing.lg }} />
          {type === 'percent' ? (
            <Input label="Maximum discount (₹, optional)" value={maxDiscount} onChangeText={setMaxDiscount} keyboardType="decimal-pad" containerStyle={{ marginTop: spacing.lg }} />
          ) : null}
          <Input label="Minimum booking value (₹, optional)" value={minOrder} onChangeText={setMinOrder} keyboardType="decimal-pad" containerStyle={{ marginTop: spacing.lg }} />
          <Input label="Minimum nights (optional)" value={minNights} onChangeText={setMinNights} keyboardType="number-pad" containerStyle={{ marginTop: spacing.lg }} />
          <Input label="Expiry date (YYYY-MM-DD)" value={expiresAt} onChangeText={setExpiresAt} autoCapitalize="none" containerStyle={{ marginTop: spacing.lg }} />
          {formError ? <View style={{ marginTop: spacing.lg }}><Notice tone="error" body={formError} /></View> : null}
          <Button label="Create coupon" fullWidth loading={saving} onPress={createCoupon} style={{ marginTop: spacing.lg }} />
        </Card>

        <SectionHeader title="Your coupons" subtitle="Pause or activate an offer" style={{ marginTop: spacing.xl }} />
        {error ? <Notice tone="error" body={error} /> : null}
        {!data?.length ? (
          <Card><Text style={text.small}>You have not created any coupons yet.</Text></Card>
        ) : (
          <View style={{ gap: spacing.md }}>
            {data.map((coupon) => (
              <Card key={coupon.id ?? coupon.code}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.code}>{coupon.code}</Text>
                    <Text style={[text.h3, { marginTop: 4 }]}>{coupon.title}</Text>
                    <Text style={[text.small, { marginTop: 4 }]}>{coupon.description || 'No description'}</Text>
                  </View>
                  <Text style={[styles.status, coupon.active ? styles.active : styles.paused]}>{coupon.active ? 'Active' : 'Paused'}</Text>
                </Row>
                <Text style={[text.small, { marginTop: spacing.md }]}>
                  {coupon.type === 'percent' ? `${coupon.value}% off` : `₹${coupon.value / 100} off`} · expires {new Date(coupon.expiresAt).toLocaleDateString('en-IN')}
                  {coupon.usedCount ? ` · ${coupon.usedCount} used` : ''}
                </Text>
                <Button
                  label={coupon.active ? 'Pause coupon' : 'Activate coupon'}
                  variant="outline"
                  size="sm"
                  onPress={() => toggleCoupon(coupon)}
                  style={{ marginTop: spacing.md, alignSelf: 'flex-start' }}
                />
              </Card>
            ))}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, backgroundColor: colors.surface, gap: spacing.md },
  label: { fontFamily: fonts.semibold, fontSize: 13, color: colors.slate, marginTop: spacing.lg, marginBottom: spacing.sm },
  code: { fontFamily: fonts.extrabold, fontSize: 16, color: colors.coral },
  status: { fontFamily: fonts.semibold, fontSize: 12, paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: 12 },
  active: { color: colors.success, backgroundColor: colors.successSoft },
  paused: { color: colors.muted, backgroundColor: colors.surfaceAlt },
});
