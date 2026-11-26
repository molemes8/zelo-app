import {
  QueryClient,
  dehydrate,
  hydrate,
  type DehydratedState,
} from '@tanstack/react-query';

const CACHE_KEY = 'zelo-rq-cache';
const MAX_CACHE_AGE_MS = 1000 * 60 * 60 * 24; // 24h

interface PersistedPayload {
  timestamp: number;
  state: DehydratedState;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 min
      gcTime: MAX_CACHE_AGE_MS,
      retry: 1,
      refetchOnWindowFocus: false,
      networkMode: 'offlineFirst',
    },
    mutations: {
      networkMode: 'offlineFirst',
    },
  },
});

function restorePersistedCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as PersistedPayload;
    if (!parsed || typeof parsed.timestamp !== 'number') return;
    if (Date.now() - parsed.timestamp > MAX_CACHE_AGE_MS) {
      localStorage.removeItem(CACHE_KEY);
      return;
    }
    hydrate(queryClient, parsed.state);
  } catch {
    localStorage.removeItem(CACHE_KEY);
  }
}

restorePersistedCache();

let persistTimer: number | undefined;

queryClient.getQueryCache().subscribe(() => {
  if (typeof window === 'undefined') return;
  window.clearTimeout(persistTimer);
  persistTimer = window.setTimeout(() => {
    try {
      const dehydrated = dehydrate(queryClient, {
        shouldDehydrateQuery: (query) => query.state.status === 'success',
      });
      const payload: PersistedPayload = {
        timestamp: Date.now(),
        state: dehydrated,
      };
      localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota or serialization errors
    }
  }, 400);
});

export function clearPersistedQueryCache() {
  window.clearTimeout(persistTimer);
  queryClient.clear();
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {
    // Ignore storage errors
  }
}
