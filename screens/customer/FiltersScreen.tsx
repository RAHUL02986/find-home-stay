import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { useSearch, QUICK_DATES } from '../../context/SearchContext';
import { Calendar } from '../../components/Calendar';
import { Button, Chip, Divider, Row, SectionHeader, Stepper } from '../../components/ui';
import { AMENITIES, PROPERTY_TYPES } from '../../lib/amenities';
import { formatDateRange, formatINR, nightsBetween } from '../../lib/format';
import { RootStackParamList } from '../../navigation/types';
import { PropertyType } from '../../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const PRICE_PRESETS = [
  { label: 'Under ₹4k', min: undefined, max: 400000 },
  { label: '₹4k – ₹7k', min: 400000, max: 700000 },
  { label: '₹7k – ₹12k', min: 700000, max: 1200000 },
  { label: 'Above ₹12k', min: 1200000, max: undefined },
];
const SORTS = [
  { id: 'recommended', label: 'Recommended' },
  { id: 'price_asc', label: 'Price: low to high' },
  { id: 'price_desc', label: 'Price: high to low' },
  { id: 'rating', label: 'Top rated' },
  { id: 'newest', label: 'Newest' },
] as const;

export function FiltersScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { params, replaceParams, reset } = useSearch();
  const [draft, setDraft] = useState(params);
  const [showCalendar, setShowCalendar] = useState(false);

  const nights = nightsBetween(draft.checkIn ?? '', draft.checkOut ?? '');
  const activeCount = useMemo(() => {
    let n = 0;
    if (draft.checkIn && draft.checkOut) n++;
    if ((draft.guests ?? 1) > 1) n++;
    if (draft.minPrice != null || draft.maxPrice != null) n++;
    if (draft.types?.length) n++;
    if (draft.amenities?.length) n++;
    if (draft.minRating) n++;
    if (draft.instantBook) n++;
    if (draft.freeCancellation) n++;
    return n;
  }, [draft]);

  const toggle = <T,>(list: T[] | undefined, value: T): T[] => {
    const current = list ?? [];
    return current.includes(value) ? current.filter((x) => x !== value) : [...current, value];
  };

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <SectionHeader title="When" subtitle={draft.checkIn && draft.checkOut ? `${formatDateRange(draft.checkIn, draft.checkOut)} · ${nights} night${nights === 1 ? '' : 's'}` : 'Add dates to see accurate availability'} />
        <Row style={{ flexWrap: 'wrap', gap: spacing.sm }}>
          {QUICK_DATES.map((q) => (
            <Chip key={q.id} label={q.label} onPress={() => setDraft((d) => ({ ...d, ...q.get() }))} />
          ))}
          <Chip label={showCalendar ? 'Hide calendar' : 'Pick dates'} icon="calendar-outline" selected={showCalendar} onPress={() => setShowCalendar((s) => !s)} />
          {draft.checkIn ? <Chip label="Clear" onPress={() => setDraft((d) => ({ ...d, checkIn: undefined, checkOut: undefined }))} /> : null}
        </Row>
        {showCalendar ? (
          <View style={styles.calendarBox}>
            <Calendar
              checkIn={draft.checkIn}
              checkOut={draft.checkOut}
              onChange={(checkIn, checkOut) => setDraft((d) => ({ ...d, checkIn, checkOut }))}
            />
          </View>
        ) : null}

        <Divider style={{ marginVertical: spacing.xl }} />

        <SectionHeader title="Who" subtitle="Guests per room" />
        <Stepper label="Guests" value={draft.guests ?? 1} min={1} max={10} onChange={(guests) => setDraft((d) => ({ ...d, guests }))} />

        <Divider style={{ marginVertical: spacing.xl }} />

        <SectionHeader title="Price per night" />
        <Row style={{ flexWrap: 'wrap', gap: spacing.sm }}>
          {PRICE_PRESETS.map((p) => {
            const selected = draft.minPrice === p.min && draft.maxPrice === p.max;
            return (
              <Chip
                key={p.label}
                label={p.label}
                selected={selected}
                onPress={() => setDraft((d) => ({ ...d, minPrice: selected ? undefined : p.min, maxPrice: selected ? undefined : p.max }))}
              />
            );
          })}
        </Row>
        {draft.minPrice != null || draft.maxPrice != null ? (
          <Text style={[text.tiny, { marginTop: spacing.sm }]}>
            {draft.minPrice != null ? `From ${formatINR(draft.minPrice)}` : 'Any minimum'} · {draft.maxPrice != null ? `up to ${formatINR(draft.maxPrice)}` : 'no maximum'}
          </Text>
        ) : null}

        <Divider style={{ marginVertical: spacing.xl }} />

        <SectionHeader title="Property type" />
        <Row style={{ flexWrap: 'wrap', gap: spacing.sm }}>
          {PROPERTY_TYPES.map((t) => (
            <Chip
              key={t.id}
              label={t.label}
              icon={t.icon}
              selected={draft.types?.includes(t.id as PropertyType) ?? false}
              onPress={() => setDraft((d) => ({ ...d, types: toggle(d.types, t.id as PropertyType) }))}
            />
          ))}
        </Row>

        <Divider style={{ marginVertical: spacing.xl }} />

        <SectionHeader title="Amenities" />
        <Row style={{ flexWrap: 'wrap', gap: spacing.sm }}>
          {AMENITIES.slice(0, 14).map((a) => (
            <Chip
              key={a.id}
              label={a.label}
              icon={a.icon}
              selected={draft.amenities?.includes(a.id) ?? false}
              onPress={() => setDraft((d) => ({ ...d, amenities: toggle(d.amenities, a.id) }))}
            />
          ))}
        </Row>

        <Divider style={{ marginVertical: spacing.xl }} />

        <SectionHeader title="Booking options" />
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={text.bodyMedium}>Instant Book</Text>
            <Text style={text.small}>Confirm immediately after payment — no waiting for the host.</Text>
          </View>
          <Switch value={!!draft.instantBook} onValueChange={(v) => setDraft((d) => ({ ...d, instantBook: v || undefined }))} trackColor={{ true: colors.coral }} />
        </View>
        <View style={[styles.switchRow, { marginTop: spacing.lg }]}>
          <View style={{ flex: 1 }}>
            <Text style={text.bodyMedium}>Free cancellation</Text>
            <Text style={text.small}>Flexible policy: full refund up to 24 hours before check-in.</Text>
          </View>
          <Switch value={!!draft.freeCancellation} onValueChange={(v) => setDraft((d) => ({ ...d, freeCancellation: v || undefined }))} trackColor={{ true: colors.coral }} />
        </View>

        <Divider style={{ marginVertical: spacing.xl }} />

        <SectionHeader title="Guest rating" />
        <Row style={{ gap: spacing.sm }}>
          {[4.5, 4, 3.5].map((r) => (
            <Chip key={r} label={`${r}+`} icon="star" selected={draft.minRating === r} onPress={() => setDraft((d) => ({ ...d, minRating: d.minRating === r ? undefined : r }))} />
          ))}
        </Row>

        <Divider style={{ marginVertical: spacing.xl }} />

        <SectionHeader title="Sort by" />
        <Row style={{ flexWrap: 'wrap', gap: spacing.sm }}>
          {SORTS.map((s) => (
            <Chip key={s.id} label={s.label} selected={(draft.sort ?? 'recommended') === s.id} onPress={() => setDraft((d) => ({ ...d, sort: s.id }))} />
          ))}
        </Row>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Button
          label="Reset"
          variant="ghost"
          onPress={() => {
            reset();
            navigation.goBack();
          }}
        />
        <Button
          label={`Show stays${activeCount ? ` (${activeCount})` : ''}`}
          onPress={() => {
            replaceParams(draft);
            navigation.goBack();
          }}
          style={{ flex: 1 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.white },
  content: { padding: spacing.xl, paddingBottom: spacing.xxxl },
  calendarBox: { marginTop: spacing.lg, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  footer: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.xl, paddingTop: spacing.md,
    borderTopWidth: 1, borderTopColor: colors.divider, backgroundColor: colors.white,
  },
});