import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Text } from '@/components/ui';
import { Colors, MaxContentWidth, Radius, Spacing } from '@/constants/theme';

/**
 * Web only. On web, NativeTabs draws its tab strip at the top of the page and has no option
 * to move it, so the web build uses headless tabs with the bar at the bottom, as on phones.
 * Keep the tabs in step with _layout.tsx.
 */
export default function TabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs style={styles.root}>
      <TabSlot style={styles.slot} />
      <TabList style={[styles.bar, { paddingBottom: Math.max(insets.bottom, Spacing.sm) }]}>
        <TabTrigger name="index" href="/" asChild>
          <TabButton icon="target" label="Бэлтгэл" />
        </TabTrigger>
        <TabTrigger name="history" href="/history" asChild>
          <TabButton icon="history" label="Түүх" />
        </TabTrigger>
        <TabTrigger name="stats" href="/stats" asChild>
          <TabButton icon="stats" label="Статистик" />
        </TabTrigger>
        <TabTrigger name="friends" href="/friends" asChild>
          <TabButton icon="friends" label="Найзууд" />
        </TabTrigger>
        <TabTrigger name="profile" href="/profile" asChild>
          <TabButton icon="profile" label="Профайл" />
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}

// TabTrigger passes its ref at runtime; its declared ref type (View's component type, not
// the instance) does not fit Pressable's, so it is left out of the props type.
type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> & { icon: IconName; label: string };

function TabButton({ icon, label, isFocused, ...props }: TabButtonProps) {
  const color = isFocused ? Colors.primary : Colors.textMuted;

  return (
    <Pressable {...props} role="tab" aria-selected={isFocused} style={styles.tab}>
      <View style={[styles.indicator, isFocused && styles.indicatorActive]}>
        <Icon name={icon} size={22} color={color} />
      </View>
      <Text variant="caption" color={isFocused ? Colors.text : Colors.textMuted} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  // TabSlot grows to fit its screen by default, which pushes the bar below the window.
  // Let it shrink so each screen scrolls inside the space above the bar.
  slot: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minHeight: 0,
  },
  bar: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingTop: Spacing.sm,
    backgroundColor: Colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  tab: {
    flex: 1,
    maxWidth: MaxContentWidth / 5,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  indicator: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
  },
  indicatorActive: {
    backgroundColor: Colors.surfaceAlt,
  },
});
