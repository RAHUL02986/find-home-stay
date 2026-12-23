import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { Badge, Button, Card, LoadingState, Notice, Row, SandboxBadge } from '../../components/ui';
import { formatDate, formatINR } from '../../lib/format';
import { colors, fonts, radius, spacing, text } from '../../theme';

export function CouponsScreen() {
  const { client, token, toast, isSandbox } = useApp();
  const { data, loading } = useAsync(() => client.listCoupons(token), [client, token]);

  if (loading) return <LoadingState label="Loading offers…" />;

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {isSandbox ? (
        <Notice tone="warning" title="Demo offers" body="These coupons work in the sandbox checkout so you can test the discount flow." icon="flask-outline" />
      ) : null}
      <View style={{ gap: spacing.md, marginTop: spacing.lg }}>
        {(data ?? []).map((c) => (
          <Card key={c.code}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={styles.codeBox}>
                <Text style={styles.code}>{c.code}</Text>
              </View>
              <Badge label={c.type === 'percent' ? `${c.value}% off` : `${formatINR(c.value)} off`} tone="coral" />
            </Row>
            <Text style={[text.h3, { marginTop: spacing.md }]}>{c.title}</Text>
            <Text style={[text.small, { marginTop: 4 }]}>{c.description}</Text>
            <View style={styles.terms}>
              {c.minOrder ? <Text style={text.tiny}>Min. booking {formatINR(c.minOrder)}</Text> : null}
              {c.minNights ? <Text style={text.tiny}>Min. {c.minNights} nights</Text> : null}
              {c.maxDiscount ? <Text style={text.tiny}>Up to {formatINR(c.maxDiscount)}</Text> : null}
              {c.firstBookingOnly ? <Text style={text.tiny}>First booking only</Text> : null}
              <Text style={text.tiny}>Valid till {formatDate(c.expiresAt.slice(0, 10))}</Text>
            </View>
            <Button
              label="Use at checkout"
              variant="outline"
              size="sm"
              icon="pricetag-outline"
              onPress={() => toast(`Enter ${c.code} on the payment step`, 'info')}
              style={{ marginTop: spacing.md, alignSelf: 'flex-start' }}
            />
          </Card>
        ))}
      </View>
      <View style={{ marginTop: spacing.xl, alignItems: 'center' }}>
        {isSandbox ? <SandboxBadge label="Sandbox offers" /> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, paddingBottom: spacing.xxxl },
  codeBox: {
    paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.sm, borderWidth: 1.5, borderStyle: 'dashed',
    borderColor: colors.coral, backgroundColor: colors.coralTint,
  },
  code: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.coralDark, letterSpacing: 1 },
  terms: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.md },
});