import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  View,
  type ColorValue,
  type StyleProp,
  type TextProps as RNTextProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Colors, MaxContentWidth, Radius, Spacing } from '@/constants/theme';

export function tap(style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) {
  if (Platform.OS !== 'web') void Haptics.impactAsync(style);
}

type TextVariant = 'title' | 'heading' | 'subheading' | 'body' | 'label' | 'caption' | 'display';

export function Text({
  variant = 'body',
  color,
  style,
  ...rest
}: RNTextProps & { variant?: TextVariant; color?: ColorValue }) {
  return <RNText style={[textStyles[variant], color ? { color } : null, style]} {...rest} />;
}

const textStyles = StyleSheet.create({
  display: { color: Colors.text, fontSize: 72, fontWeight: '800', fontVariant: ['tabular-nums'] },
  title: { color: Colors.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  heading: { color: Colors.text, fontSize: 20, fontWeight: '700' },
  subheading: { color: Colors.text, fontSize: 16, fontWeight: '700' },
  body: { color: Colors.text, fontSize: 15, lineHeight: 22 },
  label: { color: Colors.textMuted, fontSize: 13, fontWeight: '600' },
  caption: { color: Colors.textMuted, fontSize: 12 },
});

/** A scrollable page with safe-area padding and a readable width on tablets. */
export function Screen({
  children,
  scroll = true,
  edges = ['top'],
  contentStyle,
}: {
  children: ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  contentStyle?: StyleProp<ViewStyle>;
}) {
  return (
    <SafeAreaView edges={edges} style={styles.screen}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.screenContent, contentStyle]}
          contentInsetAdjustmentBehavior="automatic">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.screenContent, styles.flex, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'hit' | 'miss';

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  loading,
  style,
  size = 'md',
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  size?: 'md' | 'lg';
}) {
  const palette = buttonPalette[variant];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        size === 'lg' && styles.buttonLarge,
        { backgroundColor: palette.bg, borderColor: palette.border },
        (disabled || loading) && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={size === 'lg' ? 22 : 18} color={palette.fg} /> : null}
          <Text variant="subheading" color={palette.fg} style={size === 'lg' && styles.buttonLargeText}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const buttonPalette: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
  primary: { bg: Colors.primary, fg: Colors.primaryText, border: Colors.primary },
  secondary: { bg: Colors.surfaceAlt, fg: Colors.text, border: Colors.border },
  ghost: { bg: 'transparent', fg: Colors.textMuted, border: 'transparent' },
  danger: { bg: Colors.missSoft, fg: Colors.miss, border: Colors.missSoft },
  hit: { bg: Colors.hit, fg: '#FFFFFF', border: Colors.hit },
  miss: { bg: Colors.miss, fg: '#FFFFFF', border: Colors.miss },
};

export function ProgressBar({ value, color = Colors.primary }: { value: number; color?: ColorValue }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: color }]} />
    </View>
  );
}

export function Pill({ label, color = Colors.textMuted, bg = Colors.surfaceAlt }: { label: string; color?: ColorValue; bg?: ColorValue }) {
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text variant="caption" color={color} style={styles.pillText}>
        {label}
      </Text>
    </View>
  );
}

export function StatTile({ label, value, hint, color }: { label: string; value: string; hint?: string; color?: ColorValue }) {
  return (
    <View style={styles.statTile}>
      <Text variant="caption">{label}</Text>
      <Text variant="heading" color={color} style={styles.statValue}>
        {value}
      </Text>
      {hint ? <Text variant="caption">{hint}</Text> : null}
    </View>
  );
}

export function SectionTitle({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={styles.sectionTitle}>
      <Text variant="label" style={styles.sectionTitleText}>
        {title.toUpperCase()}
      </Text>
      {right}
    </View>
  );
}

export function Row({ children, gap = Spacing.sm, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.row, { gap }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: Colors.background },
  screenContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl * 2,
    gap: Spacing.lg,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  button: {
    minHeight: 48,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  buttonLarge: { minHeight: 64, borderRadius: Radius.lg },
  buttonLargeText: { fontSize: 18 },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  progressTrack: { height: 8, borderRadius: Radius.pill, backgroundColor: Colors.surfaceAlt, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: Radius.pill },
  pill: { paddingHorizontal: Spacing.sm, paddingVertical: 3, borderRadius: Radius.pill, alignSelf: 'flex-start' },
  pillText: { fontWeight: '700' },
  statTile: {
    flex: 1,
    minWidth: 70,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: 2,
  },
  statValue: { fontVariant: ['tabular-nums'] },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: Spacing.sm },
  sectionTitleText: { letterSpacing: 0.8 },
  row: { flexDirection: 'row', alignItems: 'center' },
});
