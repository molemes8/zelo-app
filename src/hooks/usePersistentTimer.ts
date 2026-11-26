import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { ActiveTimer } from '../types/database';

export interface PersistedTimerState {
  startedAt: number | null;
  accumulatedMs: number;
  updatedAt: number;
}

const EMPTY_TIMER_STATE: PersistedTimerState = {
  startedAt: null,
  accumulatedMs: 0,
  updatedAt: 0,
};

function getStorageKey(userId: string): string {
  return `zelo-timer-${userId}`;
}

function readLocalTimer(userId: string): PersistedTimerState | null {
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedTimerState>;
    const startedAt =
      typeof parsed.startedAt === 'number' && Number.isFinite(parsed.startedAt)
        ? parsed.startedAt
        : null;
    const accumulatedMs =
      typeof parsed.accumulatedMs === 'number' &&
      Number.isFinite(parsed.accumulatedMs)
        ? Math.max(0, Math.floor(parsed.accumulatedMs))
        : 0;
    const updatedAt =
      typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
        ? parsed.updatedAt
        : 0;

    return { startedAt, accumulatedMs, updatedAt };
  } catch {
    return null;
  }
}

function writeLocalTimer(userId: string, state: PersistedTimerState): void {
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function removeLocalTimer(userId: string): void {
  try {
    localStorage.removeItem(getStorageKey(userId));
  } catch {
    // Ignore storage errors
  }
}

function parseRemoteTimer(row: ActiveTimer): PersistedTimerState {
  const startedAt = row.started_at ? Date.parse(row.started_at) : null;
  const updatedAt = row.updated_at ? Date.parse(row.updated_at) : 0;

  return {
    startedAt: startedAt !== null && Number.isFinite(startedAt) ? startedAt : null,
    accumulatedMs: Math.max(0, Math.floor(Number(row.accumulated_ms) || 0)),
    updatedAt: Number.isFinite(updatedAt) ? updatedAt : 0,
  };
}

function computeElapsedMs(state: PersistedTimerState, now: number): number {
  if (state.startedAt === null) {
    return Math.max(0, state.accumulatedMs);
  }
  const liveDelta = Math.max(0, now - state.startedAt);
  return Math.max(0, state.accumulatedMs + liveDelta);
}

export function usePersistentTimer() {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [timerState, setTimerState] = useState<PersistedTimerState>(() => {
    if (!userId) return EMPTY_TIMER_STATE;
    return readLocalTimer(userId) ?? EMPTY_TIMER_STATE;
  });

  const [elapsedMs, setElapsedMs] = useState<number>(() =>
    computeElapsedMs(timerState, Date.now()),
  );
  const [isSyncing, setIsSyncing] = useState(false);

  const stateRef = useRef<PersistedTimerState>(timerState);
  const mutationSeqRef = useRef(0);
  const pendingResetRef = useRef(false);

  const applyTimerState = useCallback((next: PersistedTimerState) => {
    stateRef.current = next;
    setTimerState(next);
    setElapsedMs(computeElapsedMs(next, Date.now()));
  }, []);

  const syncToSupabase = useCallback(
    async (
      targetUserId: string,
      stateToPush: PersistedTimerState,
      seq: number,
      isReset: boolean,
    ) => {
      if (!isSupabaseConfigured) return;

      setIsSyncing(true);
      try {
        const { data, error } = await supabase
          .from('active_timers')
          .upsert(
            {
              user_id: targetUserId,
              started_at:
                stateToPush.startedAt !== null
                  ? new Date(stateToPush.startedAt).toISOString()
                  : null,
              accumulated_ms: Math.max(0, Math.floor(stateToPush.accumulatedMs)),
              updated_at: new Date(
                stateToPush.updatedAt || Date.now(),
              ).toISOString(),
            },
            { onConflict: 'user_id' },
          )
          .select('user_id, started_at, accumulated_ms, updated_at')
          .maybeSingle();

        if (error) {
          return;
        }

        if (isReset) {
          pendingResetRef.current = false;
          return;
        }

        // Align local updatedAt with server timestamp only if no newer local action occurred
        if (data && mutationSeqRef.current === seq) {
          const remoteUpdatedAt = Date.parse(data.updated_at);
          if (Number.isFinite(remoteUpdatedAt)) {
            const aligned: PersistedTimerState = {
              ...stateToPush,
              updatedAt: Math.max(stateToPush.updatedAt, remoteUpdatedAt),
            };
            writeLocalTimer(targetUserId, aligned);
            stateRef.current = aligned;
            setTimerState(aligned);
          }
        }
      } catch {
        // Offline or transient network failure; localStorage remains authoritative
      } finally {
        setIsSyncing(false);
      }
    },
    [],
  );

  const reconcileWithRemote = useCallback(async () => {
    if (!userId || !isSupabaseConfigured) return;

    // Immediately refresh display from current timestamp before awaiting network
    const localSnapshot = readLocalTimer(userId);
    if (localSnapshot) {
      applyTimerState(localSnapshot);
    }

    // If a reset happened offline during this session, push the reset first
    if (pendingResetRef.current) {
      const seq = mutationSeqRef.current;
      await syncToSupabase(
        userId,
        { startedAt: null, accumulatedMs: 0, updatedAt: Date.now() },
        seq,
        true,
      );
      return;
    }

    const seqBeforeFetch = mutationSeqRef.current;
    setIsSyncing(true);

    try {
      const { data, error } = await supabase
        .from('active_timers')
        .select('user_id, started_at, accumulated_ms, updated_at')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) return;

      // Abort reconciliation if the user interacted with the timer during the fetch
      if (mutationSeqRef.current !== seqBeforeFetch) return;

      const latestLocal = readLocalTimer(userId);
      const remote = data ? parseRemoteTimer(data as ActiveTimer) : null;

      if (!remote && !latestLocal) {
        applyTimerState(EMPTY_TIMER_STATE);
        return;
      }

      if (remote && !latestLocal) {
        const hasActiveOrAccumulated =
          remote.startedAt !== null || remote.accumulatedMs > 0;
        if (hasActiveOrAccumulated) {
          writeLocalTimer(userId, remote);
          applyTimerState(remote);
        } else {
          applyTimerState(EMPTY_TIMER_STATE);
        }
        return;
      }

      if (!remote && latestLocal) {
        applyTimerState(latestLocal);
        if (latestLocal.startedAt !== null || latestLocal.accumulatedMs > 0) {
          void syncToSupabase(userId, latestLocal, seqBeforeFetch, false);
        }
        return;
      }

      // Both local and remote exist: choose the most recently updated record
      if (remote && latestLocal) {
        if (remote.updatedAt > latestLocal.updatedAt) {
          if (remote.startedAt === null && remote.accumulatedMs === 0) {
            removeLocalTimer(userId);
            applyTimerState(EMPTY_TIMER_STATE);
          } else {
            writeLocalTimer(userId, remote);
            applyTimerState(remote);
          }
        } else if (latestLocal.updatedAt > remote.updatedAt) {
          applyTimerState(latestLocal);
          void syncToSupabase(userId, latestLocal, seqBeforeFetch, false);
        } else {
          applyTimerState(latestLocal);
        }
      }
    } catch {
      // Offline; keep local state intact
    } finally {
      setIsSyncing(false);
    }
  }, [userId, applyTimerState, syncToSupabase]);

  // Load local state & reconcile when userId changes or hook mounts
  useEffect(() => {
    if (!userId) {
      applyTimerState(EMPTY_TIMER_STATE);
      return;
    }

    const stored = readLocalTimer(userId);
    applyTimerState(stored ?? EMPTY_TIMER_STATE);
    void reconcileWithRemote();
  }, [userId, applyTimerState, reconcileWithRemote]);

  // Recover & reconcile on iOS/Android background resume (visibilitychange, focus, online, storage)
  useEffect(() => {
    if (!userId) return;

    const handleResume = () => {
      setElapsedMs(computeElapsedMs(stateRef.current, Date.now()));
      void reconcileWithRemote();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        handleResume();
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== getStorageKey(userId)) return;
      const latest = readLocalTimer(userId);
      applyTimerState(latest ?? EMPTY_TIMER_STATE);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleResume);
    window.addEventListener('online', handleResume);
    window.addEventListener('storage', handleStorage);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleResume);
      window.removeEventListener('online', handleResume);
      window.removeEventListener('storage', handleStorage);
    };
  }, [userId, applyTimerState, reconcileWithRemote]);

  // Live ticker ONLY while running (startedAt !== null)
  useEffect(() => {
    if (timerState.startedAt === null) {
      setElapsedMs(Math.max(0, timerState.accumulatedMs));
      return;
    }

    const updateElapsed = () => {
      setElapsedMs(computeElapsedMs(stateRef.current, Date.now()));
    };

    updateElapsed();
    const intervalId = window.setInterval(updateElapsed, 250);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [timerState.startedAt, timerState.accumulatedMs]);

  const start = useCallback(() => {
    if (!userId) return;
    const current = stateRef.current;
    if (current.startedAt !== null) return;

    const now = Date.now();
    const next: PersistedTimerState = {
      startedAt: now,
      accumulatedMs: Math.max(0, current.accumulatedMs),
      updatedAt: now,
    };

    pendingResetRef.current = false;
    mutationSeqRef.current += 1;
    const seq = mutationSeqRef.current;

    writeLocalTimer(userId, next);
    applyTimerState(next);
    void syncToSupabase(userId, next, seq, false);
  }, [userId, applyTimerState, syncToSupabase]);

  const pause = useCallback(() => {
    if (!userId) return;
    const current = stateRef.current;
    if (current.startedAt === null) return;

    const now = Date.now();
    const accumulatedMs =
      Math.max(0, current.accumulatedMs) + Math.max(0, now - current.startedAt);
    const next: PersistedTimerState = {
      startedAt: null,
      accumulatedMs,
      updatedAt: now,
    };

    pendingResetRef.current = false;
    mutationSeqRef.current += 1;
    const seq = mutationSeqRef.current;

    writeLocalTimer(userId, next);
    applyTimerState(next);
    void syncToSupabase(userId, next, seq, false);
  }, [userId, applyTimerState, syncToSupabase]);

  const reset = useCallback(() => {
    if (!userId) return;

    const now = Date.now();
    pendingResetRef.current = true;
    mutationSeqRef.current += 1;
    const seq = mutationSeqRef.current;

    removeLocalTimer(userId);
    applyTimerState(EMPTY_TIMER_STATE);
    void syncToSupabase(
      userId,
      { startedAt: null, accumulatedMs: 0, updatedAt: now },
      seq,
      true,
    );
  }, [userId, applyTimerState, syncToSupabase]);

  const isRunning = timerState.startedAt !== null;
  const isPaused = !isRunning && elapsedMs > 0;

  return {
    timerState,
    elapsedMs,
    isRunning,
    isPaused,
    isSyncing,
    start,
    pause,
    reset,
    reconcileWithRemote,
  };
}
