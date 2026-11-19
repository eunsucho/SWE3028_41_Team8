// 앱이 켜질 때 카탈로그를 불러온다: 폰에 저장해 둔 지난번 표 → 바로 적용, 그다음 Supabase에서 새로 받아 바꾸고 저장.
// 둘 다 없으면(처음 켰는데 오프라인) 앱 예비본 그대로.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { backend } from '.';
import { setCatalogFromRows, type CatalogRows } from './catalog';

const KEY = 'catalog:v1';
let started = false;

export async function loadCatalog(): Promise<void> {
  if (started) return;
  started = true;
  try {
    const cached = await AsyncStorage.getItem(KEY);
    if (cached) setCatalogFromRows(JSON.parse(cached) as CatalogRows);
  } catch {
    // 저장본이 깨졌으면 무시
  }
  try {
    const rows = await backend.getCatalog();
    if (!rows.ingredients.length && !rows.products.length && !rows.recommendations.length) return; // 표는 있는데 비어 있음
    setCatalogFromRows(rows);
    await AsyncStorage.setItem(KEY, JSON.stringify(rows)).catch(() => {});
  } catch {
    started = false; // 표가 아직 없거나 오프라인: 다음에 다시 시도
  }
}
