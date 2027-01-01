'use client';
import { useMemo, useSyncExternalStore } from 'react';
import { useAuth } from '../AuthProvider';

type Hero = 'boy' | 'girl';
type Item = {
  id: string;
  slot: 'scarf' | 'pin' | 'hair' | 'hat' | 'shirt' | 'jacket' | 'outfit' | 'trousers' | 'shoes' | 'pack' | 'accent';
  imageUrl: string;
  name: string;
  equipped: boolean;
};
type Snapshot = { hero: Hero | null; items: Item[]; busy: boolean; error: boolean };
const empty: Snapshot = { hero: null, items: [], busy: false, error: false };
const initial = () => empty;
type Change =
  | { action: 'choose' | 'initialize'; hero: Hero }
  | { action: 'reset' }
  | { action: 'equip'; slot: Item['slot']; itemId: string | null };

// One subscription per mounted account, including all animated actors.
function createStore(id: string) {
  let snapshot = empty;
  const listeners = new Set<() => void>();
  let controller: AbortController | undefined;
  function update(value: Snapshot) {
    snapshot = value;
    listeners.forEach((f) => f());
  }
  async function sync(change?: Change) {
    if (!id || snapshot.busy) return;
    controller?.abort();
    const request = new AbortController();
    controller = request;
    update({ ...snapshot, busy: true, error: false });
    try {
      let token: string | null = null;
      try {
        token = localStorage.getItem('token') || sessionStorage.getItem('token');
      } catch {}
      const response = await fetch('/api/student-experience/profile/adventurer', {
        signal: request.signal,
        cache: 'no-store',
        credentials: 'include',
        method: change ? 'PATCH' : 'GET',
        body: change ? JSON.stringify(change) : undefined,
        headers: {
          ...(change ? { 'Content-Type': 'application/json', 'x-appearance-account': id } : {}),
          ...(token && token !== 'cookie' ? { Authorization: 'Bearer ' + token } : {}),
        },
      });
      if (!response.ok) throw Error();
      const { data } = await response.json();
      if (request.signal.aborted) return;
      if (data.userId !== id) throw Error();
      if (!change && !data.hero) {
        let legacy = '';
        try {
          legacy = localStorage.getItem('midad-art:' + id) || '';
        } catch {}
        if (/^(girl|boy):\d{1,3}$/.test(legacy)) {
          snapshot = empty;
          await sync({ action: 'initialize', hero: legacy.startsWith('girl:') ? 'girl' : 'boy' });
          return;
        }
      }
      update({ hero: data.hero, items: data.items, busy: false, error: false });
    } catch {
      if (!request.signal.aborted) update({ ...empty, error: true });
    }
  }
  function refresh() {
    void sync();
  }
  return {
    sync,
    read: () => snapshot,
    subscribe(callback: () => void) {
      listeners.add(callback);
      if (listeners.size === 1 && id) {
        window.addEventListener('focus', refresh);
        window.addEventListener('online', refresh);
        refresh();
      }
      return () => {
        listeners.delete(callback);
        if (!listeners.size) {
          window.removeEventListener('focus', refresh);
          window.removeEventListener('online', refresh);
          controller?.abort();
          snapshot = empty;
        }
      };
    },
  };
}
const byAccount = new WeakMap<object, ReturnType<typeof createStore>>();
const guest = createStore('');
export function useAppearance() {
  const { user } = useAuth();
  const store = useMemo(() => {
    if (user?.role !== 'STUDENT') return guest;
    let current = byAccount.get(user);
    if (!current) {
      current = createStore(user.id);
      byAccount.set(user, current);
    }
    return current;
  }, [user]);
  const state = useSyncExternalStore(store.subscribe, store.read, initial);
  return { ...state, hero: state.hero || 'boy', sync: store.sync };
}
