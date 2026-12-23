import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { Calendar, DayMeta } from '../../components/Calendar';
import { Button, Card, Chip, Input, LoadingState, Notice, Row } from '../../components/ui';
import { addDays, formatDate, formatINR, todayISO } from '../../lib/format';
import { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function AvailabilityScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'Availability'>>();
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, toast } = useApp();
  const { propertyId, roomId: initialRoomId } = route.params;

  const { data: property, loading } = useAsync(
    () => (propertyId ? client.getProperty(token, propertyId) : client.listHostProperties(token!).then((list) => list[0] ?? null)),
    [client, token, propertyId],
  );
  const rooms = property?.rooms ?? [];
  const [roomId, setRoomId] = useState(initialRoomId || rooms[0]?.id || '');
  React.useEffect(() => {
    if (!roomId && rooms[0]) setRoomId(rooms[0].id);
  }, [rooms, roomId]);

  const from = todayISO();
  const to = addDays(from, 120);
  const { data: days, refresh } = useAsync(() => (roomId ? client.getRoomAvailability(roomId, from, to) : Promise.resolve([])), [client, roomId, from, to]);

  const [selected, setSelected] = useState<string[]>([]);
  const [priceText, setPriceText] = useState('');
  const [busy, setBusy] = useState(false);

  const dayMeta: Record<string, DayMeta> = useMemo(() => {
    const out: Record<string, DayMeta> = {};
    (days ?? []).forEach((d) => {
      out[d.date] = { disabled: false, blocked: d.blocked, booked: d.totalUnits - d.unitsAvailable, price: d.price };
    });
    return out;
  }, [days]);

  const room = rooms.find((r) => r.id === roomId);
  const blockedDates = (days ?? []).filter((d) => d.blocked).map((d) => d.date);
  const bookedDates = (days ?? []).filter((d) => !d.blocked && d.unitsAvailable === 0).map((d) => d.date);

  const apply = async (patch: { blocked?: boolean; price?: number }) => {
    if (!selected.length || !roomId) return;
    setBusy(true);
    try {
      await client.setRoomAvailability(token!, roomId, selected, patch);
      toast(`Updated ${selected.length} date${selected.length === 1 ? '' : 's'}`, 'success');
      setSelected([]);
      setPriceText('');
      refresh();
    } catch (err: any) {
      toast(err?.message ?? 'Could not update availability', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState label="Loading availability…" />;

  if (!property || rooms.length === 0) {
    return (
      <View style={styles.empty}>
        <Notice tone="info" body="Add a property and at least one room to manage availability." />
        <Button label="Add property" onPress={() => navigation.navigate('PropertyEditor')} style={{ marginTop: spacing.lg }} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxxl }]} keyboardShouldPersistTaps="handled">
      {rooms.length > 1 ? (
        <View style={styles.chips}>
          {rooms.map((r) => (
            <Chip key={r.id} label={r.name} selected={r.id === roomId} onPress={() => { setRoomId(r.id); setSelected([]); }} />
          ))}
        </View>
      ) : null}

      <Card style={{ marginTop: spacing.lg }}>
        <Text style={text.h3}>{room?.name}</Text>
        <Text style={[text.small, { marginTop: 2 }]}>
          Base rate {formatINR(room?.basePrice ?? 0)} · {room?.totalUnits} unit{room?.totalUnits === 1 ? '' : 's'} · weekends +15%
        </Text>
        <View style={{ marginTop: spacing.lg }}>
          <Calendar
            mode="multi"
            selectedDates={selected}
            onToggleDate={(date) => setSelected((s) => (s.includes(date) ? s.filter((x) => x !== date) : [...s, date]))}
            dayMeta={dayMeta}
            showPrices
            minDate={from}
          />
        </View>
        <Row style={{ gap: spacing.lg, marginTop: spacing.md }}>
          <Row style={{ gap: 6 }}>
            <View style={[styles.legend, { backgroundColor: colors.errorSoft }]} />
            <Text style={text.tiny}>Blocked</Text>
          </Row>
          <Row style={{ gap: 6 }}>
            <View style={[styles.legend, { backgroundColor: colors.coralTint, borderWidth: 1, borderColor: colors.coral }]} />
            <Text style={text.tiny}>Selected</Text>
          </Row>
          <Row style={{ gap: 6 }}>
            <View style={[styles.legend, { backgroundColor: colors.infoSoft }]} />
            <Text style={text.tiny}>Booked</Text>
          </Row>
        </Row>
      </Card>

      <Card style={{ marginTop: spacing.lg }}>
        <Text style={text.h3}>{selected.length} date{selected.length === 1 ? '' : 's'} selected</Text>
        {selected.length ? (
          <Text style={[text.small, { marginTop: 4 }]} numberOfLines={3}>
            {selected.slice().sort().map((d) => formatDate(d, 'short')).join(', ')}
            {selected.length > 12 ? '…' : ''}
          </Text>
        ) : (
          <Text style={[text.small, { marginTop: 4 }]}>Tap dates on the calendar to select them.</Text>
        )}
        <Row style={{ gap: spacing.sm, marginTop: spacing.lg }}>
          <Button label="Block" variant="danger" size="sm" disabled={!selected.length || busy} onPress={() => void apply({ blocked: true })} style={{ flex: 1 }} />
          <Button label="Unblock" variant="outline" size="sm" disabled={!selected.length || busy} onPress={() => void apply({ blocked: false })} style={{ flex: 1 }} />
        </Row>
        <Row style={{ gap: spacing.sm, marginTop: spacing.md }}>
          <Input label="Custom price (₹)" placeholder="6500" value={priceText} onChangeText={setPriceText} keyboardType="number-pad" containerStyle={{ flex: 1 }} />
          <Button
            label="Set price"
            size="sm"
            disabled={!selected.length || !priceText || busy}
            onPress={() => void apply({ price: Math.round(Number(priceText) * 100) })}
            style={{ alignSelf: 'flex-end', height: 48 }}
          />
        </Row>
      </Card>

      <Card style={{ marginTop: spacing.lg }}>
        <Text style={text.h3}>Blocked dates</Text>
        {blockedDates.length === 0 ? (
          <Text style={[text.small, { marginTop: 4 }]}>No blocked dates in the next 120 days.</Text>
        ) : (
          <Text style={[text.small, { marginTop: 4 }]}>{blockedDates.slice(0, 20).map((d) => formatDate(d, 'short')).join(' · ')}{blockedDates.length > 20 ? '…' : ''}</Text>
        )}
        <Text style={[text.h3, { marginTop: spacing.lg }]}>Fully booked</Text>
        {bookedDates.length === 0 ? (
          <Text style={[text.small, { marginTop: 4 }]}>No fully booked dates yet.</Text>
        ) : (
          <Text style={[text.small, { marginTop: 4 }]}>{bookedDates.slice(0, 20).map((d) => formatDate(d, 'short')).join(' · ')}</Text>
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, backgroundColor: colors.surface },
  empty: { flex: 1, padding: spacing.xl, justifyContent: 'center', backgroundColor: colors.surface },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  legend: { width: 14, height: 14, borderRadius: 4 },
});