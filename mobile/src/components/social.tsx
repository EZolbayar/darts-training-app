import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Pill, Row, Text } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import {
  challengeState,
  displayName,
  initialOf,
  otherPlayer,
  settingsLabel,
  STATE_LABEL,
  type ChallengeState,
} from '@/lib/challenges';
import type { Challenge, Exercise, PublicUser } from '@/lib/types';

export function Avatar({ user, size = 40 }: { user: PublicUser; size?: number }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text variant={size > 48 ? 'title' : 'subheading'} color={Colors.primaryText}>
        {initialOf(user)}
      </Text>
    </View>
  );
}

/** A player with name and @handle; `right` holds actions, else the row opens the profile. */
export function PlayerRow({ user, right, onPress }: { user: PublicUser; right?: ReactNode; onPress?: () => void }) {
  const content = (
    <Row gap={Spacing.md} style={styles.row}>
      <Avatar user={user} />
      <View style={styles.flex}>
        <Text variant="subheading" numberOfLines={1}>
          {displayName(user)}
        </Text>
        {user.username && user.name ? <Text variant="caption">@{user.username}</Text> : null}
      </View>
      {right ?? (onPress ? <Icon name="chevron" size={20} color={Colors.textFaint} /> : null)}
    </Row>
  );
  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => pressed && styles.pressed}>
      {content}
    </Pressable>
  );
}

const STATE_COLORS: Record<ChallengeState, { color: string; bg: string }> = {
  yourTurn: { color: Colors.primaryText, bg: Colors.primary },
  waiting: { color: Colors.textMuted, bg: Colors.surfaceAlt },
  won: { color: Colors.hit, bg: Colors.hitSoft },
  lost: { color: Colors.miss, bg: Colors.missSoft },
  draw: { color: Colors.info, bg: Colors.infoSoft },
  declined: { color: Colors.textFaint, bg: Colors.surfaceAlt },
  cancelled: { color: Colors.textFaint, bg: Colors.surfaceAlt },
};

export function StatePill({ state }: { state: ChallengeState }) {
  const look = STATE_COLORS[state];
  return <Pill label={STATE_LABEL[state]} color={look.color} bg={look.bg} />;
}

/** The other player, the exercise and where the challenge stands; opens it. */
export function ChallengeRow({
  challenge,
  userId,
  exercise,
}: {
  challenge: Challenge;
  userId: string;
  exercise: Exercise | undefined;
}) {
  const other = otherPlayer(challenge, userId);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: challenge.id } })}
      style={({ pressed }) => pressed && styles.pressed}>
      <Row gap={Spacing.md} style={styles.row}>
        <Avatar user={other} />
        <View style={styles.flex}>
          <Text variant="subheading" numberOfLines={1}>
            {displayName(other)}
          </Text>
          <Text variant="caption" numberOfLines={1}>
            {exercise ? `${exercise.title} · ${settingsLabel(exercise, challenge.settings)}` : challenge.exerciseId}
          </Text>
        </View>
        <StatePill state={challengeState(challenge, userId)} />
      </Row>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { paddingVertical: Spacing.xs },
  pressed: { opacity: 0.7 },
  avatar: {
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
  },
});
