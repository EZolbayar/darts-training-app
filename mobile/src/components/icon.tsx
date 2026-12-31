import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { Colors } from '@/constants/theme';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

/** SF Symbols on iOS, Material Symbols on Android and web. */
const ICONS = {
  home: { ios: 'house.fill', android: 'home', web: 'home' },
  history: { ios: 'clock.arrow.circlepath', android: 'history', web: 'history' },
  stats: { ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' },
  profile: { ios: 'person.crop.circle', android: 'person', web: 'person' },
  target: { ios: 'scope', android: 'track_changes', web: 'track_changes' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  checkCircle: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  cancel: { ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' },
  undo: { ios: 'arrow.uturn.backward', android: 'undo', web: 'undo' },
  minus: { ios: 'minus', android: 'remove', web: 'remove' },
  plus: { ios: 'plus', android: 'add', web: 'add' },
  play: { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' },
  pause: { ios: 'pause.fill', android: 'pause', web: 'pause' },
  replay: { ios: 'arrow.counterclockwise', android: 'replay', web: 'replay' },
  next: { ios: 'forward.end.fill', android: 'skip_next', web: 'skip_next' },
  chevron: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  cloudDone: { ios: 'checkmark.icloud', android: 'cloud_done', web: 'cloud_done' },
  cloudUpload: { ios: 'icloud.and.arrow.up', android: 'cloud_upload', web: 'cloud_upload' },
  sync: { ios: 'arrow.triangle.2.circlepath', android: 'sync', web: 'sync' },
  trash: { ios: 'trash', android: 'delete', web: 'delete' },
  timer: { ios: 'timer', android: 'timer', web: 'timer' },
  stretch: { ios: 'figure.flexibility', android: 'self_improvement', web: 'self_improvement' },
  mind: { ios: 'brain.head.profile', android: 'psychology', web: 'psychology' },
  trophy: { ios: 'trophy.fill', android: 'emoji_events', web: 'emoji_events' },
  flame: { ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  note: { ios: 'square.and.pencil', android: 'edit_note', web: 'edit_note' },
  eye: { ios: 'eye', android: 'visibility', web: 'visibility' },
  eyeOff: { ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' },
  friends: { ios: 'person.2.fill', android: 'group', web: 'group' },
  personAdd: { ios: 'person.badge.plus', android: 'person_add', web: 'person_add' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  send: { ios: 'paperplane.fill', android: 'send', web: 'send' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
} as const satisfies Record<string, SymbolName>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 22, color = Colors.text }: { name: IconName; size?: number; color?: ColorValue }) {
  return <SymbolView name={ICONS[name]} size={size} tintColor={color} />;
}
