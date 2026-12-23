import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, spacing, text } from '../theme';
import { PriceBreakdown as Pricing } from '../types';
import { formatINR } from '../lib/format';
import { HOST_COMMISSION_RATE, PLATFORM_FEE_RATE } from '../lib/pricing';

export function PriceBreakdown({ pricing, perspective = 'customer' }: { pricing: Pricing; perspective?: 'customer' | 'host' }) {
  const rows: { label: string; value: string; muted?: boolean; negative?: boolean }[] = [
    {
      label: `${formatINR(pricing.nightlyRate)} × ${pricing.nights} night${pricing.nights === 1 ? '' : 's'}${pricing.units > 1 ? ` × ${pricing.units} rooms` : ''}`,
      value: formatINR(pricing.roomSubtotal),
    },
  ];
  if (pricing.cleaningFee > 0) rows.push({ label: 'Cleaning fee', value: formatINR(pricing.cleaningFee) });
  if (pricing.discount > 0) {
    rows.push({ label: `Coupon ${pricing.couponCode ?? ''}`.trim(), value: `−${formatINR(pricing.discount)}`, negative: true });
  }
  if (perspective === 'customer') {
    rows.push({ label: `Service fee (${Math.round(PLATFORM_FEE_RATE * 100)}%)`, value: formatINR(pricing.serviceFee) });
    rows.push({ label: 'GST (12%)', value: formatINR(pricing.taxes) });
  } else {
    rows.push({
      label: `StayFinder commission (${Math.round(HOST_COMMISSION_RATE * 100)}%)`,
      value: `−${formatINR(pricing.hostCommission)}`,
      negative: true,
    });
  }

  return (
    <View>
      {rows.map((r, i) => (
        <View key={i} style={styles.row}>
          <Text style={[text.body, { color: colors.slate, flex: 1 }]} numberOfLines={2}>
            {r.label}
          </Text>
          <Text style={[text.body, r.negative && { color: colors.success, fontFamily: fonts.semibold }]}>{r.value}</Text>
        </View>
      ))}
      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>{perspective === 'customer' ? 'Total payable' : 'Your payout'}</Text>
        <Text style={styles.totalValue}>{formatINR(perspective === 'customer' ? pricing.total : pricing.hostPayout)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 6 },
  totalRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    borderTopWidth: 1, borderTopColor: colors.divider, marginTop: spacing.sm, paddingTop: spacing.md,
  },
  totalLabel: { fontFamily: fonts.bold, fontSize: 15, color: colors.charcoal },
  totalValue: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.charcoal },
});