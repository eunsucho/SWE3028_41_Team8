/**
 * 실험 촬영일 알림 (기기 안에서 예약하는 로컬 알림 — 서버·푸시 토큰 필요 없음, Expo Go에서도 동작).
 * 웹에서는 아무것도 하지 않는다.
 */
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { backend } from '@/data';
import { reminderPlan } from '@/domain/experiment';

const CHANNEL = 'reminders';
const KIND = 'experiment-reminder';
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
      name: '촬영일 알림',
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
 * 지금 상태에 맞게 알림을 다시 맞춘다: 우리 알림을 모두 지우고, 진행 중 실험이 있고 알림 동의가 있으면 새로 예약.
 * 앱을 열 때, 실험을 시작·종료할 때 부른다.
 */
export async function syncReminders(): Promise<number> {
  if (!supported) return 0;
  await configureNotifications();

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled.filter((n) => n.content.data?.kind === KIND).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );

  const [profile, experiments] = await Promise.all([backend.getProfile(), backend.listExperiments()]);
  const running = experiments.find((e) => e.status === 'running');
  if (!running || !profile?.consent?.push) return 0;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return 0;

  const plan = reminderPlan(running);
  for (const p of plan) {
    await Notifications.scheduleNotificationAsync({
      content: { title: p.title, body: p.body, data: { kind: KIND, experimentId: running.id } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: p.weekday,
        hour: p.hour,
        minute: p.minute,
        channelId: CHANNEL,
      },
    });
  }
  return plan.length;
}

/** 알림을 눌렀을 때 실험 화면으로 가도록 경로를 돌려준다 */
export function experimentIdFromResponse(response: Notifications.NotificationResponse | null): string | null {
  const data = response?.notification.request.content.data;
  return data?.kind === KIND && typeof data.experimentId === 'string' ? data.experimentId : null;
}
