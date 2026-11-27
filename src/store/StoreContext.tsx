import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ValidationError } from '../domain/actions';
import { loadState, resetState, saveState, STORAGE_KEY } from '../domain/persistence';
import type { ActionContext, AppState, Role } from '../domain/types';

export const ROLE_LABEL: Record<Role, string> = {
  maker: 'メーカー担当者',
  retail: '小売・情報利用者',
  consumer: '消費者',
};

export const ROLE_ACTOR: Record<Role, string> = {
  maker: 'メーカー担当者（デモ）',
  retail: '小売担当者（デモ）',
  consumer: '消費者（デモ）',
};

const ROLE_KEY = 'blind-spot:role';

export interface Toast {
  id: number;
  kind: 'success' | 'error' | 'info';
  message: string;
}

interface StoreValue {
  state: AppState;
  role: Role;
  actor: string;
  setRole: (r: Role) => void;
  /** 状態遷移関数を実行する。検証エラーはトーストで表示し null を返す */
  run: <R extends { state: AppState }>(fn: (s: AppState, ctx: ActionContext) => R, successMessage?: string) => R | null;
  reset: () => void;
  toast: (message: string, kind?: Toast['kind']) => void;
  toasts: Toast[];
}

const StoreCtx = createContext<StoreValue | null>(null);

const storage = typeof window !== 'undefined' ? window.localStorage : null;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadState(storage));
  const [role, setRoleState] = useState<Role>(() => (storage?.getItem(ROLE_KEY) as Role) || 'maker');
  const [toasts, setToasts] = useState<Toast[]>([]);
  const stateRef = useRef(state);
  stateRef.current = state;
  const toastId = useRef(0);

  // 変更のたびに localStorage へ保存
  useEffect(() => saveState(storage, state), [state]);

  // 別タブ（例: Public Passport を別タブで開いている場合）と同期
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setState(loadState(storage));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const toast = useCallback((message: string, kind: Toast['kind'] = 'success') => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  const actor = ROLE_ACTOR[role];

  const run = useCallback(
    <R extends { state: AppState }>(fn: (s: AppState, ctx: ActionContext) => R, successMessage?: string) => {
      try {
        const result = fn(stateRef.current, { now: new Date().toISOString(), actor });
        stateRef.current = result.state;
        setState(result.state);
        if (successMessage) toast(successMessage);
        return result;
      } catch (e) {
        if (e instanceof ValidationError) {
          toast(e.message, 'error');
          return null;
        }
        throw e;
      }
    },
    [actor, toast],
  );

  const setRole = useCallback((r: Role) => {
    setRoleState(r);
    storage?.setItem(ROLE_KEY, r);
  }, []);

  const reset = useCallback(() => {
    const s = resetState(storage);
    stateRef.current = s;
    setState(s);
    toast('デモデータを初期状態に戻しました');
  }, [toast]);

  return (
    <StoreCtx.Provider value={{ state, role, actor, setRole, run, reset, toast, toasts }}>{children}</StoreCtx.Provider>
  );
}

export function useStore() {
  const v = useContext(StoreCtx);
  if (!v) throw new Error('StoreProvider がありません');
  return v;
}
