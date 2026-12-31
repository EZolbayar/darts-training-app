import { Alert, Platform } from 'react-native';

/** Asks before an action: Alert on phones, the browser's confirm on web (where Alert has no buttons). */
export function confirmAction(
  title: string,
  message: string,
  confirmText: string,
  destructive = false,
): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(globalThis.confirm?.(`${title}\n\n${message}`) ?? true);
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Болих', style: 'cancel', onPress: () => resolve(false) },
        { text: confirmText, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
