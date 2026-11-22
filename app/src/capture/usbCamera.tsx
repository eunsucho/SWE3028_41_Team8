// USB(UVC) 현미경 카메라: 꽂혀 있는지 보기 + 실시간 화면 + 촬영.
// 네이티브 쪽은 app/modules/usb-camera (안드로이드 전용, UVCAndroid). Expo Go·iOS·웹에는 모듈이 없어 supported=false로 조용히 빠진다.
import { requireNativeView, requireOptionalNativeModule } from 'expo';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Platform, type ViewProps } from 'react-native';

export type UsbDevice = { name: string; vendorId: number; productId: number };
export type UsbStatus = 'searching' | 'permission' | 'streaming' | 'denied' | 'detached' | 'closed';
export type UsbPhoto = { uri: string; width: number; height: number };

type StatusEvent = { nativeEvent: { status: UsbStatus; name: string | null; width: number; height: number } };
type ErrorEvent = { nativeEvent: { message: string } };

const native = Platform.OS === 'android'
  ? requireOptionalNativeModule<{ getDevices(): UsbDevice[] }>('UsbCamera')
  : null;

/** 이 앱 빌드에 USB 카메라 기능이 들어 있나 (안드로이드 개발·APK 빌드만 true) */
export const usbCameraSupported = native != null;

const POLL_MS = 1500;

/** 꽂혀 있는 USB 카메라 목록. 화면이 떠 있는 동안 1.5초마다 다시 본다 */
export function useUsbDevices(enabled = true): UsbDevice[] {
  const [devices, setDevices] = useState<UsbDevice[]>([]);
  useEffect(() => {
    if (!native || !enabled) return;
    const check = () => {
      try {
        const list = native.getDevices();
        setDevices((prev) => (sameDevices(prev, list) ? prev : list));
      } catch {
        setDevices((prev) => (prev.length ? [] : prev));
      }
    };
    check();
    const id = setInterval(check, POLL_MS);
    return () => clearInterval(id);
  }, [enabled]);
  return devices;
}

function sameDevices(a: UsbDevice[], b: UsbDevice[]) {
  return a.length === b.length && a.every((d, i) => d.vendorId === b[i].vendorId && d.productId === b[i].productId);
}

type NativeProps = ViewProps & {
  onStatus?: (e: StatusEvent) => void;
  onError?: (e: ErrorEvent) => void;
  onFrameStats?: (e: { nativeEvent: { sharpness: number; brightness: number } }) => void;
  onSnapButton?: () => void;
};
type NativeRef = { takePicture(): Promise<UsbPhoto> };

const NativeView: React.ComponentType<NativeProps & { ref?: React.Ref<NativeRef> }> | null =
  usbCameraSupported ? requireNativeView('UsbCamera') : null;

export type UsbCameraHandle = { takePicture(): Promise<UsbPhoto> };
export type UsbStreamInfo = { deviceName: string | null; width: number; height: number };
type Props = ViewProps & {
  onStatus?: (status: UsbStatus, info: UsbStreamInfo) => void;
  onError?: (message: string) => void;
  /** 0.15초마다 미리보기 선명도(라플라시안 분산)·밝기(0~1) */
  onFrameStats?: (sharpness: number, brightness: number) => void;
  /** 현미경 몸통의 Snap 버튼 (버튼 신호를 보내는 기기만) */
  onSnapButton?: () => void;
};

/** USB 카메라 실시간 화면. 붙으면 카메라를 찾아 USB 사용 허락을 묻고 화면을 띄운다 */
export const UsbCameraView = forwardRef<UsbCameraHandle, Props>(function UsbCameraView({ onStatus, onError, onFrameStats, onSnapButton, ...rest }, ref) {
  const inner = useRef<NativeRef>(null);
  useImperativeHandle(ref, () => ({
    takePicture: () => {
      if (!inner.current) return Promise.reject(new Error('USB 카메라가 아직 준비되지 않았어요'));
      return inner.current.takePicture();
    },
  }), []);
  if (!NativeView) return null;
  return (
    <NativeView
      ref={inner}
      {...rest}
      onStatus={(e) => onStatus?.(e.nativeEvent.status, {
        deviceName: e.nativeEvent.name || null, width: e.nativeEvent.width, height: e.nativeEvent.height,
      })}
      onError={(e) => onError?.(e.nativeEvent.message)}
      onFrameStats={(e) => onFrameStats?.(e.nativeEvent.sharpness, e.nativeEvent.brightness)}
      onSnapButton={() => onSnapButton?.()}
    />
  );
});

/** 상태별 안내 문구 */
export const USB_STATUS_TEXT: Record<UsbStatus, string> = {
  searching: 'USB 카메라를 찾는 중이에요',
  permission: '화면에 뜨는 USB 사용 허락을 눌러 주세요',
  streaming: '',
  denied: 'USB 사용을 허락해야 볼 수 있어요. 케이블을 뺐다 다시 꽂아 주세요',
  detached: 'USB 카메라가 빠졌어요',
  closed: 'USB 카메라 연결이 끊겼어요. 다시 꽂아 주세요',
};
