import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { Avatar, Button, Card, EmptyState, Input, LoadingState, Row } from '../../components/ui';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { formatDate } from '../../lib/format';
import { Review } from '../../types';

export function HostReviewsScreen() {
  const { client, token, toast } = useApp();
  const { data: properties } = useAsync(() => client.listHostProperties(token!), [client, token]);
  const ids = useMemo(() => (properties ?? []).map((p) => p.id), [properties]);
  const { data: reviews, loading, refresh } = useAsync(async () => {
    const lists = await Promise.all(ids.map((id) => client.getReviews(id)));
    return lists.flat().sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [client, ids.join(',')]);
  const [replyFor, setReplyFor] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [busy, setBusy] = useState(false);

  const sendReply = async (review: Review) => {
    if (replyText.trim().length < 4) return;
    setBusy(true);
    try {
      await client.replyToReview(token!, review.id, replyText.trim());
      setReplyFor(null);
      setReplyText('');
      refresh();
      toast('Reply posted', 'success');
    } catch (err: any) {
      toast(err?.message ?? 'Could not post the reply', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState label="Loading reviews…" />;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {(reviews ?? []).length === 0 ? (
        <EmptyState icon="star-outline" title="No reviews yet" body="Reviews from completed stays will show up here." />
      ) : (
        (reviews ?? []).map((r) => {
          const property = properties?.find((p) => p.id === r.propertyId);
          return (
            <Card key={r.id} style={{ marginBottom: spacing.md }}>
              <Row style={{ gap: spacing.sm }}>
                <Avatar uri={r.author.avatar} name={r.author.name} size={38} />
                <View style={{ flex: 1 }}>
                  <Text style={text.bodyMedium}>{r.author.name}</Text>
                  <Text style={text.tiny}>
                    {property?.title} · {formatDate(r.createdAt.slice(0, 10), 'monthYear')}
                  </Text>
                </View>
                <Row style={{ gap: 2 }}>
                  {Array.from({ length: r.rating }).map((_, i) => (
                    <Text key={i} style={{ color: colors.gold, fontSize: 12 }}>
                      ★
                    </Text>
                  ))}
                </Row>
              </Row>
              <Text style={[text.body, { marginTop: spacing.sm }]}>{r.comment}</Text>
              {r.hostReply ? (
                <View style={styles.reply}>
                  <Text style={[text.tiny, { color: colors.coralDark }]}>Your reply</Text>
                  <Text style={[text.small, { marginTop: 2 }]}>{r.hostReply.text}</Text>
                </View>
              ) : replyFor === r.id ? (
                <View style={{ marginTop: spacing.md }}>
                  <Input placeholder="Thank the guest or respond to their feedback…" value={replyText} onChangeText={setReplyText} multiline />
                  <Row style={{ gap: spacing.sm, marginTop: spacing.sm }}>
                    <Button label="Cancel" variant="ghost" size="sm" onPress={() => setReplyFor(null)} />
                    <Button label="Post reply" size="sm" loading={busy} onPress={() => void sendReply(r)} />
                  </Row>
                </View>
              ) : (
                <Button label="Reply" variant="outline" size="sm" onPress={() => setReplyFor(r.id)} style={{ marginTop: spacing.md, alignSelf: 'flex-start' }} />
              )}
            </Card>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, paddingBottom: spacing.xxxl, backgroundColor: colors.surface, flexGrow: 1 },
  reply: { marginTop: spacing.sm, paddingLeft: spacing.md, borderLeftWidth: 2, borderLeftColor: colors.coralSoft },
});