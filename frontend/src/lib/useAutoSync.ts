'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

export type SyncState = 'idle' | 'dirty' | 'syncing' | 'synced' | 'error';

export function useAutoSync(syncFn: () => Promise<boolean>, delayMs = 1500) {
  const [syncState, setSyncState] = useState<SyncState>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const [syncMessage, setSyncMessage] = useState<string>('');

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncFnRef = useRef(syncFn);
  syncFnRef.current = syncFn;
  const stateRef = useRef<SyncState>('idle');
  stateRef.current = syncState;

  const runSync = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setSyncState('syncing');
    setSyncMessage('Menyinkronkan ke Spreadsheet...');
    try {
      const ok = await syncFnRef.current();
      if (ok) {
        const now = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        setLastSyncedAt(now);
        setSyncState('synced');
        setSyncMessage(`Tersinkron otomatis (${now})`);
      } else {
        setSyncState('idle');
      }
      return ok;
    } catch (err) {
      setSyncState('error');
      setSyncMessage(err instanceof Error ? `${err.message} (Draft aman di perangkat)` : 'Gagal sinkron (Draft aman di perangkat)');
      return false;
    }
  }, []);

  const scheduleSync = useCallback(() => {
    setSyncState('dirty');
    setSyncMessage('Draft lokal tersimpan · akan sinkron otomatis...');
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      void runSync();
    }, delayMs);
  }, [delayMs, runSync]);

  const resetSyncState = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setSyncState('idle');
    setSyncMessage('');
  }, []);

  useEffect(() => {
    const onOnline = () => {
      if (stateRef.current === 'error' || stateRef.current === 'dirty') {
        void runSync();
      }
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (stateRef.current === 'dirty' || stateRef.current === 'syncing') {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('beforeunload', onBeforeUnload);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [runSync]);

  return { syncState, lastSyncedAt, syncMessage, scheduleSync, triggerSyncNow: runSync, resetSyncState };
}
