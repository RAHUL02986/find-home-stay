import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { Button, Card, ErrorState, LoadingState, Notice, Row, SectionHeader } from '../../components/ui';
import { AdminProperty } from '../../types';

export function AdminDashboardScreen() {
  const insets = useSafeAreaInsets();
  const { client, token, toast } = useApp();
  const properties = useAsync(() => client.listAdminProperties(token), [client, token]);
  const kyc = useAsync(() => client.listPendingKyc(token), [client, token]);
  const [busyId, setBusyId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      properties.refresh();
      kyc.refresh();
    }, [properties.refresh, kyc.refresh]),
  );

  const approveKyc = async (id: string) => {
    setBusyId(id);
    try {
      await client.decideKyc(token, id, true);
      toast('Host identity approved', 'success');
      kyc.refresh();
      properties.refresh();
    } catch (err: any) {
      toast(err?.message ?? 'Could not approve KYC', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const approveProperty = async (property: AdminProperty) => {
    setBusyId(property.id);
    try {
      await client.setAdminPropertyPublished(token, property.id, true);
      toast('Listing approved and published', 'success');
      properties.refresh();
    } catch (err: any) {
      toast(err?.message ?? 'Could not approve listing', 'error');
    } finally {
      setBusyId(null);
    }
  };

  if ((properties.loading && !properties.data) || (kyc.loading && !kyc.data)) return <LoadingState label="Loading admin approvals…" />;
  if (properties.error) return <ErrorState message={properties.error} onRetry={properties.refresh} />;
  if (kyc.error) return <ErrorState message={kyc.error} onRetry={kyc.refresh} />;

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
      refreshControl={
        <RefreshControl
          refreshing={properties.refreshing || kyc.refreshing}
          onRefresh={() => { properties.refresh(); kyc.refresh(); }}
          tintColor={colors.coral}
        />
      }
    >
      <Notice tone="info" title="Approval workflow" body="Approve the host identity first, then approve the listing. Approved listings become visible to guests immediately." />

      <SectionHeader title="Pending identity checks" subtitle={`${kyc.data?.length ?? 0} awaiting review`} />
      {!kyc.data?.length ? (
        <Card><Text style={text.small}>No pending identity checks.</Text></Card>
      ) : (
        <View style={{ gap: spacing.md }}>
          {kyc.data.map((submission) => (
            <Card key={submission.id}>
              <Text style={text.h3}>{submission.legalName}</Text>
              <Text style={[text.small, { marginTop: 4 }]}>{submission.documentType.replace('_', ' ')} · {submission.documentNumberMasked}</Text>
              <Button label="Approve identity" size="sm" loading={busyId === submission.id} onPress={() => approveKyc(submission.id)} style={{ marginTop: spacing.md, alignSelf: 'flex-start' }} />
            </Card>
          ))}
        </View>
      )}

      <SectionHeader title="Listings" subtitle="Approve complete listings for the customer frontend" style={{ marginTop: spacing.xl }} />
      {!properties.data?.length ? (
        <Card><Text style={text.small}>No listings found.</Text></Card>
      ) : (
        <View style={{ gap: spacing.md }}>
          {properties.data.map((property) => {
            const canApprove = property.host.kycStatus === 'verified' && property.roomCount > 0 && property.images.length > 0;
            return (
              <Card key={property.id}>
                <Row style={{ alignItems: 'flex-start', gap: spacing.md }}>
                  {property.images[0] ? <Image source={{ uri: property.images[0] }} style={styles.image} contentFit="cover" /> : <View style={styles.image} />}
                  <View style={{ flex: 1 }}>
                    <Text style={text.h3}>{property.title}</Text>
                    <Text style={[text.small, { marginTop: 2 }]}>{property.city}, {property.state}</Text>
                    <Text style={[text.tiny, { marginTop: 4 }]}>Host: {property.host.name} · KYC: {property.host.kycStatus}</Text>
                    <Text style={[text.tiny, { marginTop: 2 }]}>{property.roomCount} room(s) · {property.images.length} photo(s)</Text>
                  </View>
                </Row>
                <Text style={[styles.status, property.isPublished ? styles.published : styles.pending]}>
                  {property.isPublished ? 'Published' : property.approvalStatus === 'approved' ? 'Approved' : 'Pending approval'}
                </Text>
                {!property.isPublished ? (
                  <Button
                    label="Approve and publish"
                    size="sm"
                    loading={busyId === property.id}
                    disabled={!canApprove}
                    onPress={() => approveProperty(property)}
                    style={{ marginTop: spacing.md, alignSelf: 'flex-start' }}
                  />
                ) : null}
                {!canApprove && !property.isPublished ? (
                  <Text style={[text.tiny, { color: colors.error, marginTop: spacing.sm }]}>
                    Requires verified KYC, at least one room and one photo.
                  </Text>
                ) : null}
              </Card>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, backgroundColor: colors.surface, gap: spacing.md },
  image: { width: 72, height: 72, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
  status: { fontFamily: fonts.semibold, fontSize: 12, marginTop: spacing.md, alignSelf: 'flex-start', paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: 12 },
  published: { color: colors.success, backgroundColor: colors.successSoft },
  pending: { color: colors.warning, backgroundColor: colors.warningSoft },
});
