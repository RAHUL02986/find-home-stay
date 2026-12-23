import React from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextStyle, View, ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fonts, radius, shadows, spacing, text } from '../theme';
import { IconName } from '../lib/amenities';
import { initials } from '../lib/format';
import { Image } from 'expo-image';

/* ------------------------------- Button --------------------------------- */

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  iconRight?: IconName;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label, onPress, variant = 'primary', size = 'md', icon, iconRight, loading, disabled, fullWidth, style,
}: ButtonProps) {
  const height = size === 'sm' ? 38 : size === 'lg' ? 54 : 48;
  const palette: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
    primary: { bg: colors.coral, fg: colors.white },
    secondary: { bg: colors.charcoal, fg: colors.white },
    outline: { bg: 'transparent', fg: colors.charcoal, border: colors.border },
    ghost: { bg: 'transparent', fg: colors.coral },
    danger: { bg: colors.errorSoft, fg: colors.error },
  };
  const p = palette[variant];
  const isDisabled = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={isDisabled ? undefined : onPress}
      style={({ pressed }) => [
        styles.button,
        {
          height,
          backgroundColor: p.bg,
          borderColor: p.border ?? 'transparent',
          borderWidth: p.border ? 1 : 0,
          opacity: isDisabled ? 0.55 : pressed ? 0.86 : 1,
          paddingHorizontal: size === 'sm' ? spacing.md : spacing.xl,
        },
        fullWidth && { alignSelf: 'stretch' },
        variant === 'primary' && !isDisabled && shadows.sm,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={p.fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={size === 'sm' ? 16 : 18} color={p.fg} /> : null}
          <Text
            numberOfLines={1}
            style={[styles.buttonLabel, { color: p.fg, fontSize: size === 'sm' ? 14 : size === 'lg' ? 16 : 15 }]}
          >
            {label}
          </Text>
          {iconRight ? <Ionicons name={iconRight} size={size === 'sm' ? 16 : 18} color={p.fg} /> : null}
        </>
      )}
    </Pressable>
  );
}

/* -------------------------------- Card ---------------------------------- */

export function Card({ children, style, padded = true }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) {
  return <View style={[styles.card, padded && { padding: spacing.lg }, style]}>{children}</View>;
}

/* -------------------------------- Chip ---------------------------------- */

export function Chip({
  label, selected, onPress, icon, count,
}: { label: string; selected?: boolean; onPress?: () => void; icon?: IconName; count?: number }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.chip,
        selected && { backgroundColor: colors.charcoal, borderColor: colors.charcoal },
        pressed && { opacity: 0.8 },
      ]}
    >
      {icon ? <Ionicons name={icon} size={15} color={selected ? colors.white : colors.slate} /> : null}
      <Text style={[styles.chipLabel, selected && { color: colors.white }]} numberOfLines={1}>
        {label}
      </Text>
      {count != null ? (
        <View style={[styles.chipCount, selected && { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
          <Text style={[styles.chipCountText, selected && { color: colors.white }]}>{count}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/* ------------------------------- Badge ---------------------------------- */

export type Tone = 'coral' | 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'charcoal';

const TONES: Record<Tone, { bg: string; fg: string }> = {
  coral: { bg: colors.coralSoft, fg: colors.coralDark },
  success: { bg: colors.successSoft, fg: colors.success },
  warning: { bg: colors.warningSoft, fg: colors.warning },
  error: { bg: colors.errorSoft, fg: colors.error },
  info: { bg: colors.infoSoft, fg: colors.info },
  neutral: { bg: colors.surfaceAlt, fg: colors.slate },
  charcoal: { bg: colors.charcoal, fg: colors.white },
};

export function Badge({ label, tone = 'neutral', icon, style }: { label: string; tone?: Tone; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  const t = TONES[tone];
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }, style]}>
      {icon ? <Ionicons name={icon} size={12} color={t.fg} /> : null}
      <Text style={[styles.badgeText, { color: t.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/* ---------------------------- Section header ---------------------------- */

export function SectionHeader({ title, subtitle, actionLabel, onAction, style }: {
  title: string; subtitle?: string; actionLabel?: string; onAction?: () => void; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.sectionHeader, style]}>
      <View style={{ flex: 1 }}>
        <Text style={text.h3}>{title}</Text>
        {subtitle ? <Text style={[text.small, { marginTop: 2 }]}>{subtitle}</Text> : null}
      </View>
      {actionLabel ? (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button">
          <Text style={styles.link}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/* -------------------------------- Input --------------------------------- */

export interface InputProps extends TextInputProps {
  label?: string;
  error?: string | null;
  icon?: IconName;
  rightIcon?: IconName;
  onRightIconPress?: () => void;
  containerStyle?: StyleProp<ViewStyle>;
}

export function Input({ label, error, icon, rightIcon, onRightIconPress, containerStyle, style, ...rest }: InputProps) {
  return (
    <View style={containerStyle}>
      {label ? <Text style={styles.inputLabel}>{label}</Text> : null}
      <View style={[styles.inputWrap, !!error && { borderColor: colors.error }]}>
        {icon ? <Ionicons name={icon} size={18} color={colors.muted} /> : null}
        <TextInput
          placeholderTextColor={colors.faint}
          style={[styles.input, style]}
          {...rest}
        />
        {rightIcon ? (
          <Pressable onPress={onRightIconPress} hitSlop={8} accessibilityRole="button">
            <Ionicons name={rightIcon} size={18} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.inputError}>{error}</Text> : null}
    </View>
  );
}

/* ------------------------------- Avatar --------------------------------- */

export function Avatar({ uri, name, size = 44, style }: { uri?: string; name: string; size?: number; style?: StyleProp<ViewStyle> }) {
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.surfaceAlt }, style as any]}
        contentFit="cover"
        transition={150}
      />
    );
  }
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.coralSoft, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Text style={{ fontFamily: fonts.bold, fontSize: size * 0.36, color: colors.coralDark }}>{initials(name)}</Text>
    </View>
  );
}

/* -------------------------------- Stars --------------------------------- */

export function Rating({ value, size = 14, showValue = true, count }: { value: number; size?: number; showValue?: boolean; count?: number }) {
  const full = Math.round(value);
  return (
    <View style={styles.row}>
      <Ionicons name="star" size={size} color={colors.gold} />
      {showValue ? (
        <Text style={{ fontFamily: fonts.semibold, fontSize: size, color: colors.charcoal, marginLeft: 3 }}>
          {value ? value.toFixed(2).replace(/\.00$/, '') : 'New'}
        </Text>
      ) : null}
      {count != null ? <Text style={[text.small, { marginLeft: 3 }]}>({count})</Text> : null}
      <View style={{ width: 0, height: 0, opacity: full < 0 ? 1 : 0 }} />
    </View>
  );
}

/* -------------------------------- Misc ---------------------------------- */

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: 1, backgroundColor: colors.divider }, style]} />;
}

export function IconButton({ icon, onPress, size = 40, tone = 'surface', accessibilityLabel }: {
  icon: IconName; onPress?: () => void; size?: number; tone?: 'surface' | 'white' | 'charcoal' | 'coral'; accessibilityLabel?: string;
}) {
  const bg = tone === 'white' ? colors.white : tone === 'charcoal' ? colors.charcoal : tone === 'coral' ? colors.coral : colors.surface;
  const fg = tone === 'charcoal' || tone === 'coral' ? colors.white : colors.charcoal;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? icon}
      hitSlop={6}
      style={({ pressed }) => [
        {
          width: size, height: size, borderRadius: size / 2, backgroundColor: bg,
          alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1,
        },
        tone === 'white' && shadows.sm,
      ]}
    >
      <Ionicons name={icon} size={size * 0.48} color={fg} />
    </Pressable>
  );
}

export function EmptyState({ icon, title, body, actionLabel, onAction }: {
  icon: IconName; title: string; body: string; actionLabel?: string; onAction?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={28} color={colors.coral} />
      </View>
      <Text style={[text.h3, { textAlign: 'center' }]}>{title}</Text>
      <Text style={[text.small, { textAlign: 'center', maxWidth: 300 }]}>{body}</Text>
      {actionLabel ? <Button label={actionLabel} onPress={onAction} style={{ marginTop: spacing.sm }} /> : null}
    </View>
  );
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={colors.coral} />
      <Text style={[text.small, { marginTop: spacing.sm }]}>{label}</Text>
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.errorSoft }]}>
        <Ionicons name="cloud-offline-outline" size={26} color={colors.error} />
      </View>
      <Text style={[text.h3, { textAlign: 'center' }]}>Something went wrong</Text>
      <Text style={[text.small, { textAlign: 'center', maxWidth: 300 }]}>{message}</Text>
      {onRetry ? <Button label="Try again" variant="outline" onPress={onRetry} style={{ marginTop: spacing.sm }} /> : null}
    </View>
  );
}

export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.skeleton, style]} />;
}

export function Stepper({ value, min = 1, max = 10, onChange, label }: { value: number; min?: number; max?: number; onChange: (v: number) => void; label?: string }) {
  return (
    <View style={styles.row}>
      {label ? <Text style={[text.body, { flex: 1 }]}>{label}</Text> : null}
      <Pressable
        onPress={() => value > min && onChange(value - 1)}
        style={[styles.stepperBtn, value <= min && { opacity: 0.4 }]}
        accessibilityRole="button"
        accessibilityLabel="Decrease"
      >
        <Ionicons name="remove" size={16} color={colors.charcoal} />
      </Pressable>
      <Text style={{ fontFamily: fonts.semibold, fontSize: 15, minWidth: 28, textAlign: 'center', color: colors.charcoal }}>{value}</Text>
      <Pressable
        onPress={() => value < max && onChange(value + 1)}
        style={[styles.stepperBtn, value >= max && { opacity: 0.4 }]}
        accessibilityRole="button"
        accessibilityLabel="Increase"
      >
        <Ionicons name="add" size={16} color={colors.charcoal} />
      </Pressable>
    </View>
  );
}

export function Row({ children, style, gap = spacing.sm }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[styles.row, { gap }, style]}>{children}</View>;
}

export function KeyValue({ label, value, valueStyle, strong }: { label: string; value: string; valueStyle?: StyleProp<TextStyle>; strong?: boolean }) {
  return (
    <View style={styles.kv}>
      <Text style={[text.body, { color: colors.slate, flex: 1 }]}>{label}</Text>
      <Text style={[text.body, strong && { fontFamily: fonts.bold }, valueStyle]}>{value}</Text>
    </View>
  );
}

export function SandboxBadge({ label = 'Sandbox' }: { label?: string }) {
  return (
    <View style={styles.sandboxBadge}>
      <Ionicons name="flask-outline" size={11} color={colors.warning} />
      <Text style={styles.sandboxBadgeText}>{label}</Text>
    </View>
  );
}

export function Notice({ tone = 'info', title, body, icon }: { tone?: Tone; title?: string; body: string; icon?: IconName }) {
  const t = TONES[tone];
  return (
    <View style={[styles.notice, { backgroundColor: t.bg }]}>
      <Ionicons name={icon ?? (tone === 'error' ? 'alert-circle-outline' : tone === 'warning' ? 'warning-outline' : 'information-circle-outline')} size={18} color={t.fg} />
      <View style={{ flex: 1 }}>
        {title ? <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: t.fg, marginBottom: 2 }}>{title}</Text> : null}
        <Text style={{ fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: t.fg }}>{body}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  button: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
    borderRadius: radius.md,
  },
  buttonLabel: { fontFamily: fonts.bold, letterSpacing: 0.1 },
  card: {
    backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, ...shadows.sm,
  },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.md, height: 36,
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white,
  },
  chipLabel: { fontFamily: fonts.medium, fontSize: 13, color: colors.charcoal },
  chipCount: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  chipCountText: { fontFamily: fonts.semibold, fontSize: 10, color: colors.slate },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' },
  badgeText: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 0.2 },
  sectionHeader: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: spacing.md },
  link: { fontFamily: fonts.semibold, fontSize: 13, color: colors.coral },
  inputLabel: { fontFamily: fonts.semibold, fontSize: 12, color: colors.slate, marginBottom: 6 },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48, paddingHorizontal: spacing.md,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white,
  },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.charcoal, paddingVertical: 12 },
  inputError: { fontFamily: fonts.medium, fontSize: 12, color: colors.error, marginTop: 5 },
  empty: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingVertical: spacing.xxxl, paddingHorizontal: spacing.xl },
  emptyIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.coralSoft, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  loading: { alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xxxl },
  skeleton: { backgroundColor: colors.surfaceAlt, borderRadius: radius.md },
  stepperBtn: {
    width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white,
  },
  kv: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 5 },
  sandboxBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.warningSoft,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, alignSelf: 'flex-start',
  },
  sandboxBadgeText: { fontFamily: fonts.bold, fontSize: 10, color: colors.warning, letterSpacing: 0.4, textTransform: 'uppercase' },
  notice: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, alignItems: 'flex-start' },
});