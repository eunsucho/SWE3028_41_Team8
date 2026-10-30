import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** 업로드 전 크기를 줄인다 (T2). 원본 해상도는 모델 입력(640×480)보다 훨씬 커서 전송만 느려진다. */
export const UPLOAD_MAX_WIDTH = 1280;
export const UPLOAD_QUALITY = 0.85;

export async function prepareForUpload(uri: string): Promise<{ uri: string; base64: string }> {
  const rendered = await ImageManipulator.manipulate(uri).resize({ width: UPLOAD_MAX_WIDTH }).renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: UPLOAD_QUALITY, base64: true });
  if (!saved.base64) throw new Error('image encoding failed');
  return { uri: saved.uri, base64: saved.base64 };
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

/** 경로용 ID. 보안 용도가 아니라 충돌만 피하면 된다. */
export function newId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}
