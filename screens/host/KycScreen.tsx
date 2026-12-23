import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { useAsync } from '../../lib/hooks';
import { pickImage } from '../../lib/picker';
import { Badge, Button, Card, Chip, Input, LoadingState, Notice, Row, SandboxBadge } from '../../components/ui';
import { formatDate, maskDocument } from '../../lib/format';
import { RootStackParamList } from '../../navigation/types';
import { KycSubmission } from '../../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const DOCS: { id: KycSubmission['documentType']; label: string }[] = [
  { id: 'aadhaar', label: 'Aadhaar' },
  { id: 'passport', label: 'Passport' },
  { id: 'pan', label: 'PAN' },
  { id: 'driving_license', label: 'Driving licence' },
];

export function KycScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, user, isSandbox, toast, refreshUser } = useApp();
  const { data: submission, loading, error: loadError, refresh } = useAsync(() => client.getKyc(token!), [client, token]);

  const [legalName, setLegalName] = useState(user?.name ?? '');
  const [docType, setDocType] = useState<KycSubmission['documentType']>('passport');
  const [docNumber, setDocNumber] = useState('');
  const [front, setFront] = useState<string | null>(null);
  const [back, setBack] = useState<string | null>(null);
  const [selfie, setSelfie] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const status =
    submission?.status ??
    (user?.hostProfile?.kycStatus === 'verified' || user?.hostProfile?.kycStatus === 'rejected'
      ? user.hostProfile.kycStatus
      : 'not_started');

  const upload = async (setter: (v: string | null) => void) => {
    const uri = await pickImage([4, 3]);
    if (!uri) return;
    setBusy(true);
    try {
      setter(await client.uploadImage(token!, uri, 'document'));
    } catch (err: any) {
      toast(err?.message ?? 'Upload failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    if (legalName.trim().length < 3) return setError('Enter your full legal name');
    if (docNumber.trim().length < 4) return setError('Enter your document number');
    if (!front) return setError('Upload the front of your document');
    setBusy(true);
    setError(null);
    try {
      await client.submitKyc(token!, {
        legalName: legalName.trim(),
        documentType: docType,
        documentNumber: docNumber.trim(),
        documentFrontUri: front,
        documentBackUri: back ?? undefined,
        selfieUri: selfie ?? undefined,
      });
      await refreshUser();
      refresh();
      toast('Submitted for verification', 'success');
    } catch (err: any) {
      setError(err?.message ?? 'Could not submit');
    } finally {
      setBusy(false);
    }
  };

  const simulateApproval = async () => {
    if (!client.simulateKycApproval) return;
    setBusy(true);
    try {
      await client.simulateKycApproval(token!);
      await refreshUser();
      refresh();
      toast('KYC marked verified (simulated)', 'info');
    } catch (err: any) {
      toast(err?.message ?? 'Could not simulate approval', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading && !submission) return <LoadingState label="Loading verification status…" />;

  const statusCard = {
    not_started: { tone: 'warning' as const, title: 'Verification not started', body: 'Complete KYC to publish listings and receive payouts.' },
    pending: { tone: 'info' as const, title: 'Under review', body: 'Our team reviews documents within 24 hours. Listings stay private until approval.' },
    verified: { tone: 'success' as const, title: 'Identity verified', body: 'You can publish listings and receive payouts.' },
    rejected: { tone: 'error' as const, title: 'Verification rejected', body: user?.hostProfile?.kycRejectionReason ?? 'Please resubmit with clearer documents.' },
  }[status];

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Badge label={statusCard.title} tone={statusCard.tone} icon={status === 'verified' ? 'checkmark-circle' : 'shield-checkmark-outline'} />
            {isSandbox ? <SandboxBadge label="Simulated" /> : null}
          </Row>
          <Text style={[text.body, { marginTop: spacing.md }]}>{statusCard.body}</Text>
          {submission ? (
            <View style={{ marginTop: spacing.md, gap: 4 }}>
              <Text style={text.tiny}>Submitted {formatDate(submission.submittedAt.slice(0, 10))}</Text>
              <Text style={text.tiny}>
                {submission.documentType.replace('_', ' ')} · {submission.documentNumberMasked}
              </Text>
              {submission.reviewedAt ? <Text style={text.tiny}>Reviewed {formatDate(submission.reviewedAt.slice(0, 10))}</Text> : null}
            </View>
          ) : null}
        </Card>

        {loadError ? (
          <Notice
            tone="warning"
            title="Verification status could not be loaded"
            body="You can still submit your documents below. Refresh this screen after submission."
          />
        ) : null}

        {isSandbox ? (
          <Notice
            tone="warning"
            title="Sandbox verification"
            body="Submissions stay pending until an admin approves them. The real approval happens in the admin dashboard."
            icon="flask-outline"
          />
        ) : null}

        {status === 'verified' ? (
          <Card style={{ marginTop: spacing.lg }}>
            <Row style={{ gap: spacing.md }}>
              <View style={styles.verifiedIcon}>
                <Ionicons name="shield-checkmark" size={24} color={colors.success} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={text.h3}>Verified on {submission?.reviewedAt ? formatDate(submission.reviewedAt.slice(0, 10)) : '—'}</Text>
                <Text style={[text.small, { marginTop: 2 }]}>Your document number is stored masked: {submission?.documentNumberMasked}</Text>
              </View>
            </Row>
          </Card>
        ) : null}

        {status === 'pending' ? (
          <Card style={{ marginTop: spacing.lg }}>
            <Text style={text.h3}>Documents received</Text>
            <Row style={{ gap: spacing.sm, marginTop: spacing.md }}>
              {submission?.documentFrontUri ? <Image source={{ uri: submission.documentFrontUri }} style={styles.thumb} contentFit="cover" /> : null}
              {submission?.documentBackUri ? <Image source={{ uri: submission.documentBackUri }} style={styles.thumb} contentFit="cover" /> : null}
              {submission?.selfieUri ? <Image source={{ uri: submission.selfieUri }} style={styles.thumb} contentFit="cover" /> : null}
            </Row>
            {isSandbox && client.simulateKycApproval ? (
              <Button label="Simulate admin approval" variant="outline" size="sm" icon="flask-outline" loading={busy} onPress={simulateApproval} style={{ marginTop: spacing.lg, alignSelf: 'flex-start' }} />
            ) : null}
          </Card>
        ) : null}

        {status === 'not_started' || status === 'rejected' ? (
          <View style={{ marginTop: spacing.xl }}>
            <Text style={text.h3}>Submit your documents</Text>
            <Input label="Full legal name" value={legalName} onChangeText={setLegalName} autoCapitalize="words" containerStyle={{ marginTop: spacing.md }} />
            <Text style={styles.label}>Document type</Text>
            <View style={styles.chips}>
              {DOCS.map((d) => (
                <Chip key={d.id} label={d.label} selected={docType === d.id} onPress={() => setDocType(d.id)} />
              ))}
            </View>
            <Input
              label="Document number"
              placeholder="A12345678"
              value={docNumber}
              onChangeText={setDocNumber}
              autoCapitalize="characters"
              containerStyle={{ marginTop: spacing.lg }}
            />
            <Text style={[text.tiny, { marginTop: 4 }]}>Stored as {maskDocument(docNumber || '0000')} after submission.</Text>

            <Text style={[styles.label, { marginTop: spacing.xl }]}>Document images</Text>
            <Row style={{ gap: spacing.md }}>
              <UploadTile label="Front" uri={front} onPress={() => void upload(setFront)} required />
              <UploadTile label="Back" uri={back} onPress={() => void upload(setBack)} />
              <UploadTile label="Selfie" uri={selfie} onPress={() => void upload(setSelfie)} />
            </Row>

            {error ? <Notice tone="error" body={error} /> : null}

            <Button
              label="Submit for verification"
              size="lg"
              fullWidth
              loading={busy}
              onPress={submit}
              style={{ marginTop: spacing.xl, marginBottom: insets.bottom + spacing.xl }}
            />
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function UploadTile({ label, uri, onPress, required }: { label: string; uri: string | null; onPress: () => void; required?: boolean }) {
  return (
    <Pressable onPress={onPress} style={styles.tile} accessibilityRole="button">
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <>
          <Ionicons name="cloud-upload-outline" size={22} color={colors.coral} />
          <Text style={[text.tiny, { marginTop: 4 }]}>
            {label}
            {required ? ' *' : ''}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, backgroundColor: colors.surface, paddingBottom: spacing.xxxl },
  label: { fontFamily: fonts.semibold, fontSize: 12, color: colors.slate, marginBottom: 6, marginTop: spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    flex: 1, height: 96, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.coral,
    backgroundColor: colors.coralTint, alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  thumb: { width: 76, height: 76, borderRadius: radius.md, backgroundColor: colors.surfaceAlt },
  verifiedIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.successSoft, alignItems: 'center', justifyContent: 'center' },
});