import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, spacing, text } from '../theme';
import { addDays, formatINR, parseISODate, toISODate, todayISO } from '../lib/format';

export interface DayMeta {
  disabled?: boolean;
  blocked?: boolean;
  booked?: number;
  price?: number;
  note?: string;
}

interface Props {
  mode?: 'range' | 'multi';
  checkIn?: string;
  checkOut?: string;
  onChange?: (checkIn?: string, checkOut?: string) => void;
  selectedDates?: string[];
  onToggleDate?: (date: string) => void;
  minDate?: string;
  dayMeta?: Record<string, DayMeta>;
  showPrices?: boolean;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function Calendar({
  mode = 'range', checkIn, checkOut, onChange, selectedDates = [], onToggleDate, minDate, dayMeta, showPrices,
}: Props) {
  const today = todayISO();
  const min = minDate ?? today;
  const [cursor, setCursor] = useState(() => {
    const base = checkIn ?? selectedDates[0] ?? today;
    const d = parseISODate(base);
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  const days = useMemo(() => {
    const first = new Date(cursor.year, cursor.month, 1);
    const startWeekday = first.getDay();
    const total = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const cells: (string | null)[] = [];
    for (let i = 0; i < startWeekday; i++) cells.push(null);
    for (let d = 1; d <= total; d++) cells.push(toISODate(new Date(cursor.year, cursor.month, d)));
    return cells;
  }, [cursor]);

  const step = (delta: number) => {
    const d = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
  };

  const onPressDay = (iso: string) => {
    if (mode === 'multi') {
      onToggleDate?.(iso);
      return;
    }
    if (!onChange) return;
    if (!checkIn || (checkIn && checkOut)) {
      onChange(iso, undefined);
    } else if (iso === checkIn) {
      onChange(undefined, undefined);
    } else if (iso < checkIn) {
      onChange(iso, undefined);
    } else {
      onChange(checkIn, iso);
    }
  };

  const canGoBack = toISODate(new Date(cursor.year, cursor.month, 1)) > addDays(min, -1);

  return (
    <View>
      <View style={styles.header}>
        <Pressable
          onPress={() => canGoBack && step(-1)}
          style={[styles.navBtn, !canGoBack && { opacity: 0.3 }]}
          accessibilityLabel="Previous month"
        >
          <Ionicons name="chevron-back" size={18} color={colors.charcoal} />
        </Pressable>
        <Text style={text.h3}>
          {MONTHS[cursor.month]} {cursor.year}
        </Text>
        <Pressable onPress={() => step(1)} style={styles.navBtn} accessibilityLabel="Next month">
          <Ionicons name="chevron-forward" size={18} color={colors.charcoal} />
        </Pressable>
      </View>

      <View style={styles.weekdays}>
        {WEEKDAYS.map((w) => (
          <Text key={w} style={styles.weekday}>
            {w}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {days.map((iso, i) => {
          if (!iso) return <View key={`empty-${i}`} style={styles.cell} />;
          const meta = dayMeta?.[iso];
          const isPast = iso < min;
          const disabled = isPast || meta?.disabled;
          const isStart = mode === 'range' && iso === checkIn;
          const isEnd = mode === 'range' && iso === checkOut;
          const inRange = mode === 'range' && checkIn && checkOut && iso > checkIn && iso < checkOut;
          const isSelected = mode === 'multi' && selectedDates.includes(iso);
          const dayNumber = Number(iso.slice(8, 10));
          return (
            <Pressable
              key={iso}
              onPress={() => !disabled && onPressDay(iso)}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel={iso}
              style={[
                styles.cell,
                inRange && styles.cellInRange,
                (isStart || isEnd || isSelected) && styles.cellEdge,
                isStart && { borderTopLeftRadius: radius.md, borderBottomLeftRadius: radius.md },
                isEnd && { borderTopRightRadius: radius.md, borderBottomRightRadius: radius.md },
                meta?.blocked && styles.cellBlocked,
              ]}
            >
              <View style={[styles.dayInner, (isStart || isEnd || isSelected) && styles.dayInnerEdge]}>
                <Text
                  style={[
                    styles.dayText,
                    disabled && styles.dayTextDisabled,
                    (isStart || isEnd || isSelected) && { color: colors.white },
                    meta?.blocked && !isSelected && { color: colors.error },
                  ]}
                >
                  {dayNumber}
                </Text>
              </View>
              {showPrices && meta?.price != null && !disabled ? (
                <Text style={styles.priceText} numberOfLines={1}>
                  {formatINR(meta.price, { compact: true }).replace('₹', '')}
                </Text>
              ) : null}
              {meta?.booked ? <View style={styles.bookedDot} /> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  navBtn: {
    width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white,
  },
  weekdays: { flexDirection: 'row', marginBottom: 6 },
  weekday: { flex: 1, textAlign: 'center', fontFamily: fonts.semibold, fontSize: 11, color: colors.muted },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 52, alignItems: 'center', justifyContent: 'center' },
  cellInRange: { backgroundColor: colors.coralTint },
  cellEdge: { backgroundColor: colors.coralTint },
  cellBlocked: { backgroundColor: colors.errorSoft },
  dayInner: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  dayInnerEdge: { backgroundColor: colors.coral },
  dayText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.charcoal },
  dayTextDisabled: { color: colors.faint },
  priceText: { fontFamily: fonts.medium, fontSize: 9, color: colors.muted, marginTop: -2 },
  bookedDot: { position: 'absolute', bottom: 3, width: 4, height: 4, borderRadius: 2, backgroundColor: colors.info },
});