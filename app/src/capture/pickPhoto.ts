// 앨범에서 두피 사진 한 장 고르기 (현미경 앱·USB 카메라로 찍어 둔 사진). 촬영 가이드와 카메라 화면이 같이 쓴다.
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { backend } from '@/data';

export type PickResult = { kind: 'picked'; uri: string } | { kind: 'canceled' } | { kind: 'denied' } | { kind: 'error'; message: string };

export async function pickPhoto(): Promise<PickResult> {
  backend.track('photo_picker_open');
  try {
    if (Platform.OS !== 'web') {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      // iOS '일부 사진만 허용'(limited)도 고를 수 있다
      if (!perm.granted && perm.accessPrivileges !== 'limited') {
        backend.track('photo_picker_denied');
        return { kind: 'denied' };
      }
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsEditing: false, selectionLimit: 1 });
    const uri = res.canceled ? null : res.assets?.[0]?.uri;
    if (!uri) return { kind: 'canceled' };
    backend.track('photo_uploaded');
    return { kind: 'picked', uri };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    backend.track('photo_picker_error', { message: message.slice(0, 200) });
    return { kind: 'error', message };
  }
}

export const PICK_MESSAGE = {
  denied: '사진 보관함 접근이 꺼져 있어요. 설정 → Expo Go(또는 두피로그) → 사진에서 허용해 주세요.',
  error: '사진을 열지 못했어요. 다시 시도해 주세요.',
} as const;
