import { SCHEMA_VERSION, createSeedState } from './seed';
import type { AppState } from './types';

export const STORAGE_KEY = 'blind-spot:state:v1';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** 保存済みデータを読み込む。無い・壊れている・形式が古い場合は初期デモデータを返す */
export function loadState(storage: KeyValueStorage | null): AppState {
  if (!storage) return createSeedState();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as AppState;
    if (parsed?.schemaVersion !== SCHEMA_VERSION || !Array.isArray(parsed.evidences)) return createSeedState();
    return parsed;
  } catch {
    return createSeedState();
  }
}

export function saveState(storage: KeyValueStorage | null, state: AppState) {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 容量超過などは無視（プロトタイプ）
  }
}

export function resetState(storage: KeyValueStorage | null): AppState {
  const s = createSeedState();
  saveState(storage, s);
  return s;
}
