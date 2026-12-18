import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Alert, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Button, Card, Row, Screen, Text } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { API_URL } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useAuth } from '@/state/auth';
import { useSessions } from '@/state/sessions';

export default function ProfileScreen() {
  const { state: auth, notice, signOut } = useAuth();
  const { sync, syncing, lastSyncAt, syncError, unsyncedCount } = useSessions();

  function confirmSignOut() {
    const warning =
      unsyncedCount > 0
        ? `${unsyncedCount} бэлтгэл сервер рүү илгээгдээгүй байна. Дахин нэвтэрсний дараа илгээгдэнэ.`
        : 'Бэлтгэлүүд тань сервер дээр хадгалагдсан.';
    Alert.alert('Гарах уу?', warning, [
      { text: 'Болих', style: 'cancel' },
      { text: 'Гарах', style: 'destructive', onPress: () => void signOut() },
    ]);
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Text variant="title">Профайл</Text>
      </View>

      {auth.status === 'signedIn' ? (
        <Card>
          <Row gap={Spacing.md}>
            <View style={styles.avatar}>
              <Text variant="heading" color={Colors.primaryText}>
                {(auth.user.name ?? auth.user.email).slice(0, 1).toUpperCase()}
              </Text>
            </View>
            <View style={styles.flex}>
              <Text variant="subheading">{auth.user.name ?? 'Тоглогч'}</Text>
              <Text variant="caption">{auth.user.email}</Text>
            </View>
          </Row>
        </Card>
      ) : (
        <Card>
          <Text variant="subheading">Нэвтрээгүй байна</Text>
          {notice ? (
            <Text variant="body" color={Colors.primary}>
              {notice}
            </Text>
          ) : null}
          <Text variant="body" color={Colors.textMuted}>
            Бэлтгэлүүд энэ утсан дээр хадгалагдаж байна. Нэвтэрвэл сервер дээр нөөцлөгдөж, өөр төхөөрөмжөөс харах
            боломжтой болно.
          </Text>
          <Button title="Нэвтрэх / Бүртгүүлэх" onPress={() => router.push('/auth')} />
        </Card>
      )}

      {auth.status === 'signedIn' ? (
        <Card>
          <Row style={styles.spaceBetween}>
            <Text variant="subheading">Синк</Text>
            <Icon
              name={unsyncedCount ? 'cloudUpload' : 'cloudDone'}
              size={20}
              color={unsyncedCount ? Colors.textMuted : Colors.info}
            />
          </Row>
          <Text variant="body" color={Colors.textMuted}>
            {unsyncedCount ? `${unsyncedCount} бэлтгэл илгээгдэхийг хүлээж байна.` : 'Бүх бэлтгэл сервер дээр байна.'}
          </Text>
          {lastSyncAt ? <Text variant="caption">Сүүлд: {formatDateTime(lastSyncAt)}</Text> : null}
          {syncError ? (
            <Text variant="caption" color={Colors.miss}>
              {syncError}
            </Text>
          ) : null}
          <Button title="Одоо синк хийх" icon="sync" variant="secondary" loading={syncing} onPress={() => void sync()} />
        </Card>
      ) : null}

      <Card>
        <Text variant="subheading">Апп</Text>
        <Info label="Хувилбар" value={Constants.expoConfig?.version ?? '—'} />
        <Info label="Сервер" value={API_URL} />
      </Card>

      {auth.status === 'signedIn' ? (
        <Button title="Гарах" icon="logout" variant="danger" onPress={confirmSignOut} />
      ) : null}
    </Screen>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <Row style={styles.spaceBetween}>
      <Text variant="body" color={Colors.textMuted}>
        {label}
      </Text>
      <Text variant="body" numberOfLines={1} style={styles.value}>
        {value}
      </Text>
    </Row>
  );
}

const styles = StyleSheet.create({
  header: { marginTop: Spacing.sm },
  flex: { flex: 1 },
  spaceBetween: { justifyContent: 'space-between', gap: Spacing.md },
  value: { flexShrink: 1 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
