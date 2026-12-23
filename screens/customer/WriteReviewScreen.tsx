import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, spacing, text } from '../../theme';
import { useApp } from '../../context/AppContext';
import { Button, Card, Input, Notice } from '../../components/ui';
import { RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const PROMPTS = [
  'What did you enjoy most about the place?',
  'How was the check-in and communication with the host?',
  'Was the listing accurate?',
  'What should future guests know?',
];

export function WriteReviewScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'WriteReview'>>();
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { client, token, toast } = useApp();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (comment.trim().length < 20) {
      setError('Write at least 20 characters so your review is useful.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await client.createReview(token, route.params.bookingId, rating, comment.trim());
      toast('Thanks for your review', 'success');
      navigation.goBack();
    } catch (err: any) {
      setError(err?.message ?? 'Could not submit the review');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card>
          <Text style={text.h3}>How was your stay?</Text>
          <View style={styles.stars}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Ionicons
                key={n}
                name={n <= rating ? 'star' : 'star-outline'}
                size={34}
                color={n <= rating ? colors.gold : colors.faint}
                onPress={() => setRating(n)}
                suppressHighlighting
              />
            ))}
          </View>
          <Text style={[text.small, { textAlign: 'center' }]}>
            {rating === 5 ? 'Exceptional' : rating === 4 ? 'Very good' : rating === 3 ? 'Good' : rating === 2 ? 'Below average' : 'Poor'}
          </Text>
        </Card>

        <Text style={[text.h3, { marginTop: spacing.xl, marginBottom: spacing.sm }]}>Things you might mention</Text>
        {PROMPTS.map((p) => (
          <View key={p} style={styles.prompt}>
            <Ionicons name="ellipse" size={6} color={colors.muted} />
            <Text style={[text.small, { flex: 1 }]}>{p}</Text>
          </View>
        ))}

        <Input
          label="Your review"
          placeholder="The house was spotless and the host left a hand-drawn map of the best beaches…"
          multiline
          numberOfLines={6}
          value={comment}
          onChangeText={setComment}
          containerStyle={{ marginTop: spacing.xl }}
          style={{ minHeight: 140, textAlignVertical: 'top' }}
        />
        <Text style={[text.tiny, { marginTop: 6 }]}>{comment.trim().length}/20 minimum characters</Text>

        {error ? <Notice tone="error" body={error} /> : null}

        <Button label="Publish review" size="lg" fullWidth loading={submitting} onPress={submit} style={{ marginTop: spacing.xl, marginBottom: insets.bottom + spacing.xl }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, backgroundColor: colors.white, flexGrow: 1 },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm, marginVertical: spacing.lg },
  prompt: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 6 },
});