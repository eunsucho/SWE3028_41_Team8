/**
 * 촬영 알림 (기기 안에서 예약하는 로컬 알림 — 서버·푸시 토큰 필요 없음, Expo Go에서도 동작).
 * 11/29: 해보기와 상관없이 마이에서 고른 주기(매주·2주마다·한 달마다)·요일·시간에 알린다.
 * 2주마다·한 달마다는 반복 트리거가 없어서 앞으로 몇 번을 날짜로 예약하고, 앱을 열 때마다 다시 맞춘다.
 * 웹에서는 아무것도 하지 않는다.
 */
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { backend } from '@/data';
import { nextReminderDates, readReminderPrefs } from '@/domain/experiment';

const CHANNEL = 'reminders';
const KIND = 'shoot-reminder';
const OLD_KINDS = new Set(['experiment-reminder', KIND]);
const supported = Platform.OS === 'ios' || Platform.OS === 'android';

let configured = false;

/** 앱 시작 때 한 번: 앱이 열려 있을 때도 알림을 보여주고, 안드로이드 채널을 만든다 */
export async function configureNotifications() {
  if (!supported || configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: '촬영 알림',
      importance: AndroidImportance.DEFAULT,
    });
  }
}

/** 알림 권한 요청. 허용되면 true */
export async function requestReminderPermission(): Promise<boolean> {
  if (!supported) return false;
  await configureNotifications();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/**
 * 지금 설정에 맞게 알림을 다시 맞춘다: 우리 알림을 모두 지우고, 알림을 켰고 권한이 있으면 다음 몇 번을 예약.
 * 앱을 열 때, 마이에서 설정을 바꿀 때 부른다.
 */
export async function syncReminders(): Promise<number> {
  if (!supported) return 0;
  await configureNotifications();

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled.filter((n) => OLD_KINDS.has(String(n.content.data?.kind))).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );

  const profile = await backend.getProfile();
  const prefs = readReminderPrefs(profile?.notification_prefs);
  if (!prefs.on || !profile?.consent?.push) return 0;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return 0;

  const dates = nextReminderDates(prefs);
  for (const date of dates) {
    await Notifications.scheduleNotificationAsync({
      content: { title: '두피 촬영할 시간이에요', body: '지난번과 비교해 볼게요. 1분이면 돼요.', data: { kind: KIND } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
    });
  }
  return dates.length;
}

/** 촬영 알림을 눌러 앱을 열었는지 */
export function isShootReminder(response: Notifications.NotificationResponse | null): boolean {
  return OLD_KINDS.has(String(response?.notification.request.content.data?.kind));
}
