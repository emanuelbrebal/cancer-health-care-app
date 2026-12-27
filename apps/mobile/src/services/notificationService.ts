import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const HISTORY_KEY = 'oncomente:notification-history';

export interface NotificationRecord {
  id: string;
  title: string;
  body: string;
  read: boolean;
  created_at: string;
  treatmentId?: string;
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export const NOTIFICATION_CHANNEL = 'oncomente';

// No Android, som e destaque vêm do canal: ele precisa existir antes de qualquer agendamento.
export async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL, {
    name: 'OncoMente',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#9B5DE0',
  });
}

export async function hasPermission(): Promise<boolean> {
  const { status } = await Notifications.getPermissionsAsync();
  return status === 'granted';
}

export async function requestPermissions(): Promise<boolean> {
  await ensureChannel();
  if (await hasPermission()) return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

export async function getNotificationHistory(): Promise<NotificationRecord[]> {
  const raw = await AsyncStorage.getItem(HISTORY_KEY);
  return raw ? JSON.parse(raw) : [];
}

export async function addToHistory(record: Omit<NotificationRecord, 'id'>): Promise<void> {
  const history = await getNotificationHistory();
  const newRecord: NotificationRecord = { ...record, id: Date.now().toString() };
  await AsyncStorage.setItem(
    HISTORY_KEY,
    JSON.stringify([newRecord, ...history].slice(0, 50)),
  );
}

export async function markAsRead(id: string): Promise<void> {
  const history = await getNotificationHistory();
  const updated = history.map((n) => (n.id === id ? { ...n, read: true } : n));
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
}

export async function markAllAsRead(): Promise<void> {
  const history = await getNotificationHistory();
  const updated = history.map((n) => ({ ...n, read: true }));
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
}

export async function removeHistoryByTreatmentId(treatmentId: string): Promise<void> {
  const history = await getNotificationHistory();
  const filtered = history.filter((n) => n.treatmentId !== treatmentId);
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(filtered));
}
