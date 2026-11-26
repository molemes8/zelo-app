import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import {
  getMonthDateRange,
  getServiceYearRange,
  getYearMonthFromDate,
} from '../lib/dateUtils';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  MonthlySchedule,
  TimeEntry,
  TimeEntrySource,
} from '../types/database';

export interface ServiceYearEntry {
  id: string;
  entry_date: string;
  duration_minutes: number;
}

export function timeEntriesQueryKey(userId: string | undefined, yearMonth: string) {
  return ['time_entries', userId, yearMonth] as const;
}

export function monthlyScheduleQueryKey(
  userId: string | undefined,
  yearMonth: string,
) {
  return ['monthly_schedule', userId, yearMonth] as const;
}

export function serviceYearEntriesQueryKey(
  userId: string | undefined,
  serviceYearLabel: string,
) {
  return ['service_year_entries', userId, serviceYearLabel] as const;
}

function sortTimeEntries(entries: TimeEntry[]): TimeEntry[] {
  return [...entries].sort((a, b) => {
    if (a.entry_date !== b.entry_date) {
      return b.entry_date.localeCompare(a.entry_date);
    }
    return b.created_at.localeCompare(a.created_at);
  });
}

export function useMonthlyTimeEntries(yearMonth: string) {
  const { user } = useAuth();
  const userId = user?.id;

  return useQuery<TimeEntry[]>({
    queryKey: timeEntriesQueryKey(userId, yearMonth),
    enabled: Boolean(userId && isSupabaseConfigured && /^\d{4}-\d{2}$/.test(yearMonth)),
    queryFn: async () => {
      const { startDate, endDate } = getMonthDateRange(yearMonth);
      const { data, error } = await supabase
        .from('time_entries')
        .select('id, user_id, entry_date, duration_minutes, source, notes, created_at')
        .eq('user_id', userId!)
        .gte('entry_date', startDate)
        .lte('entry_date', endDate)
        .order('entry_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      return (data ?? []) as TimeEntry[];
    },
  });
}

export function useMonthlySchedule(yearMonth: string) {
  const { user } = useAuth();
  const userId = user?.id;

  return useQuery<MonthlySchedule | null>({
    queryKey: monthlyScheduleQueryKey(userId, yearMonth),
    enabled: Boolean(userId && isSupabaseConfigured && /^\d{4}-\d{2}$/.test(yearMonth)),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('monthly_schedules')
        .select('id, user_id, year_month, goal_minutes, planned_dates, updated_at')
        .eq('user_id', userId!)
        .eq('year_month', yearMonth)
        .maybeSingle();

      if (error) {
        throw error;
      }

      return (data as MonthlySchedule | null) ?? null;
    },
  });
}

export function useServiceYearEntries(yearMonth: string) {
  const { user, profile } = useAuth();
  const userId = user?.id;
  const isPioneer = Boolean(profile?.is_pioneer);
  const isValidMonth = /^\d{4}-\d{2}$/.test(yearMonth);
  const range = isValidMonth ? getServiceYearRange(yearMonth) : null;

  return useQuery<ServiceYearEntry[]>({
    queryKey: serviceYearEntriesQueryKey(userId, range?.label ?? ''),
    enabled: Boolean(userId && isPioneer && isSupabaseConfigured && range),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('time_entries')
        .select('id, entry_date, duration_minutes')
        .eq('user_id', userId!)
        .gte('entry_date', range!.startDate)
        .lte('entry_date', range!.endDate);

      if (error) {
        throw error;
      }

      return (data ?? []) as ServiceYearEntry[];
    },
  });
}

export interface AddTimeEntryInput {
  entry_date: string;
  duration_minutes: number;
  source: TimeEntrySource;
  notes?: string;
}

export interface UpdateTimeEntryInput {
  id: string;
  previousEntryDate: string;
  entry_date: string;
  duration_minutes: number;
  notes?: string;
}

export interface DeleteTimeEntryInput {
  id: string;
  entry_date: string;
}

function generateTempId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `temp-${crypto.randomUUID()}`;
  }
  return `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useTimeEntryMutations() {
  const { user } = useAuth();
  const userId = user?.id;
  const queryClient = useQueryClient();

  const addEntry = useMutation({
    mutationFn: async (input: AddTimeEntryInput): Promise<TimeEntry> => {
      if (!userId) {
        throw new Error('Usuário não autenticado.');
      }

      const { data, error } = await supabase
        .from('time_entries')
        .insert({
          user_id: userId,
          entry_date: input.entry_date,
          duration_minutes: Math.max(1, Math.round(input.duration_minutes)),
          source: input.source,
          notes: (input.notes ?? '').trim(),
        })
        .select('id, user_id, entry_date, duration_minutes, source, notes, created_at')
        .single();

      if (error) {
        throw error;
      }

      return data as TimeEntry;
    },
    onMutate: async (input) => {
      const targetMonth = getYearMonthFromDate(input.entry_date);
      const key = timeEntriesQueryKey(userId, targetMonth);

      await queryClient.cancelQueries({ queryKey: key });
      const previousEntries = queryClient.getQueryData<TimeEntry[]>(key);

      const optimisticEntry: TimeEntry = {
        id: generateTempId(),
        user_id: userId ?? '',
        entry_date: input.entry_date,
        duration_minutes: Math.max(1, Math.round(input.duration_minutes)),
        source: input.source,
        notes: (input.notes ?? '').trim(),
        created_at: new Date().toISOString(),
      };

      queryClient.setQueryData<TimeEntry[]>(key, (old = []) =>
        sortTimeEntries([optimisticEntry, ...old]),
      );

      return {
        previousEntries,
        targetMonth,
        optimisticId: optimisticEntry.id,
      };
    },
    onSuccess: (created, _input, context) => {
      if (!context) return;
      const key = timeEntriesQueryKey(userId, context.targetMonth);
      queryClient.setQueryData<TimeEntry[]>(key, (old = []) =>
        sortTimeEntries(
          old.map((item) => (item.id === context.optimisticId ? created : item)),
        ),
      );
    },
    onError: (_error, _input, context) => {
      if (!context) return;
      const key = timeEntriesQueryKey(userId, context.targetMonth);
      queryClient.setQueryData(key, context.previousEntries);
    },
    onSettled: (_data, _error, _input, context) => {
      if (!context) return;
      void queryClient.invalidateQueries({
        queryKey: timeEntriesQueryKey(userId, context.targetMonth),
      });
      void queryClient.invalidateQueries({
        queryKey: ['service_year_entries', userId],
      });
    },
  });

  const updateEntry = useMutation({
    mutationFn: async (input: UpdateTimeEntryInput): Promise<TimeEntry> => {
      if (!userId) {
        throw new Error('Usuário não autenticado.');
      }

      const { data, error } = await supabase
        .from('time_entries')
        .update({
          entry_date: input.entry_date,
          duration_minutes: Math.max(1, Math.round(input.duration_minutes)),
          notes: (input.notes ?? '').trim(),
        })
        .eq('id', input.id)
        .eq('user_id', userId)
        .select('id, user_id, entry_date, duration_minutes, source, notes, created_at')
        .single();

      if (error) {
        throw error;
      }

      return data as TimeEntry;
    },
    onMutate: async (input) => {
      const prevMonth = getYearMonthFromDate(input.previousEntryDate);
      const nextMonth = getYearMonthFromDate(input.entry_date);
      const prevKey = timeEntriesQueryKey(userId, prevMonth);
      const nextKey = timeEntriesQueryKey(userId, nextMonth);

      await queryClient.cancelQueries({ queryKey: prevKey });
      if (nextMonth !== prevMonth) {
        await queryClient.cancelQueries({ queryKey: nextKey });
      }

      const previousPrevMonthEntries = queryClient.getQueryData<TimeEntry[]>(prevKey);
      const previousNextMonthEntries =
        nextMonth !== prevMonth
          ? queryClient.getQueryData<TimeEntry[]>(nextKey)
          : undefined;

      const existing = previousPrevMonthEntries?.find((item) => item.id === input.id);
      const updatedOptimistic: TimeEntry = {
        id: input.id,
        user_id: existing?.user_id ?? userId ?? '',
        entry_date: input.entry_date,
        duration_minutes: Math.max(1, Math.round(input.duration_minutes)),
        source: existing?.source ?? 'manual',
        notes: (input.notes ?? '').trim(),
        created_at: existing?.created_at ?? new Date().toISOString(),
      };

      if (prevMonth === nextMonth) {
        queryClient.setQueryData<TimeEntry[]>(prevKey, (old = []) =>
          sortTimeEntries(
            old.map((item) => (item.id === input.id ? updatedOptimistic : item)),
          ),
        );
      } else {
        queryClient.setQueryData<TimeEntry[]>(prevKey, (old = []) =>
          old.filter((item) => item.id !== input.id),
        );
        queryClient.setQueryData<TimeEntry[]>(nextKey, (old = []) =>
          sortTimeEntries([
            updatedOptimistic,
            ...old.filter((item) => item.id !== input.id),
          ]),
        );
      }

      return {
        prevMonth,
        nextMonth,
        previousPrevMonthEntries,
        previousNextMonthEntries,
      };
    },
    onSuccess: (updated, _input, context) => {
      if (!context) return;
      const nextKey = timeEntriesQueryKey(userId, context.nextMonth);
      queryClient.setQueryData<TimeEntry[]>(nextKey, (old = []) =>
        sortTimeEntries(
          old.map((item) => (item.id === updated.id ? updated : item)),
        ),
      );
    },
    onError: (_error, _input, context) => {
      if (!context) return;
      queryClient.setQueryData(
        timeEntriesQueryKey(userId, context.prevMonth),
        context.previousPrevMonthEntries,
      );
      if (context.nextMonth !== context.prevMonth) {
        queryClient.setQueryData(
          timeEntriesQueryKey(userId, context.nextMonth),
          context.previousNextMonthEntries,
        );
      }
    },
    onSettled: (_data, _error, _input, context) => {
      if (!context) return;
      void queryClient.invalidateQueries({
        queryKey: timeEntriesQueryKey(userId, context.prevMonth),
      });
      if (context.nextMonth !== context.prevMonth) {
        void queryClient.invalidateQueries({
          queryKey: timeEntriesQueryKey(userId, context.nextMonth),
        });
      }
      void queryClient.invalidateQueries({
        queryKey: ['service_year_entries', userId],
      });
    },
  });

  const deleteEntry = useMutation({
    mutationFn: async (input: DeleteTimeEntryInput): Promise<void> => {
      if (!userId) {
        throw new Error('Usuário não autenticado.');
      }

      const { error } = await supabase
        .from('time_entries')
        .delete()
        .eq('id', input.id)
        .eq('user_id', userId);

      if (error) {
        throw error;
      }
    },
    onMutate: async (input) => {
      const targetMonth = getYearMonthFromDate(input.entry_date);
      const key = timeEntriesQueryKey(userId, targetMonth);

      await queryClient.cancelQueries({ queryKey: key });
      const previousEntries = queryClient.getQueryData<TimeEntry[]>(key);

      queryClient.setQueryData<TimeEntry[]>(key, (old = []) =>
        old.filter((item) => item.id !== input.id),
      );

      return { previousEntries, targetMonth };
    },
    onError: (_error, _input, context) => {
      if (!context) return;
      queryClient.setQueryData(
        timeEntriesQueryKey(userId, context.targetMonth),
        context.previousEntries,
      );
    },
    onSettled: (_data, _error, _input, context) => {
      if (!context) return;
      void queryClient.invalidateQueries({
        queryKey: timeEntriesQueryKey(userId, context.targetMonth),
      });
      void queryClient.invalidateQueries({
        queryKey: ['service_year_entries', userId],
      });
    },
  });

  return {
    addEntry,
    updateEntry,
    deleteEntry,
  };
}

export interface SaveMonthlyScheduleInput {
  year_month: string;
  goal_minutes: number;
  planned_dates: string[];
}

export function useSaveMonthlySchedule() {
  const { user } = useAuth();
  const userId = user?.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      input: SaveMonthlyScheduleInput,
    ): Promise<MonthlySchedule> => {
      if (!userId) {
        throw new Error('Usuário não autenticado.');
      }

      const normalizedDates = Array.from(new Set(input.planned_dates)).sort();
      const safeGoalMinutes = Math.max(0, Math.round(input.goal_minutes));

      const { data, error } = await supabase
        .from('monthly_schedules')
        .upsert(
          {
            user_id: userId,
            year_month: input.year_month,
            goal_minutes: safeGoalMinutes,
            planned_dates: normalizedDates,
          },
          { onConflict: 'user_id,year_month' },
        )
        .select('id, user_id, year_month, goal_minutes, planned_dates, updated_at')
        .single();

      if (error) {
        throw error;
      }

      return data as MonthlySchedule;
    },
    onMutate: async (input) => {
      const key = monthlyScheduleQueryKey(userId, input.year_month);
      await queryClient.cancelQueries({ queryKey: key });
      const previousSchedule =
        queryClient.getQueryData<MonthlySchedule | null>(key);

      const normalizedDates = Array.from(new Set(input.planned_dates)).sort();
      const optimisticSchedule: MonthlySchedule = {
        id: previousSchedule?.id ?? `temp-schedule-${input.year_month}`,
        user_id: userId ?? '',
        year_month: input.year_month,
        goal_minutes: Math.max(0, Math.round(input.goal_minutes)),
        planned_dates: normalizedDates,
        updated_at: new Date().toISOString(),
      };

      queryClient.setQueryData<MonthlySchedule | null>(key, optimisticSchedule);

      return { previousSchedule, yearMonth: input.year_month };
    },
    onSuccess: (saved, _input, context) => {
      if (!context) return;
      queryClient.setQueryData<MonthlySchedule | null>(
        monthlyScheduleQueryKey(userId, context.yearMonth),
        saved,
      );
    },
    onError: (_error, _input, context) => {
      if (!context) return;
      queryClient.setQueryData(
        monthlyScheduleQueryKey(userId, context.yearMonth),
        context.previousSchedule,
      );
    },
    onSettled: (_data, _error, _input, context) => {
      if (!context) return;
      void queryClient.invalidateQueries({
        queryKey: monthlyScheduleQueryKey(userId, context.yearMonth),
      });
    },
  });
}

export function useClearMonthlySchedule() {
  const { user } = useAuth();
  const userId = user?.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (yearMonth: string): Promise<void> => {
      if (!userId) {
        throw new Error('Usuário não autenticado.');
      }

      const { error } = await supabase
        .from('monthly_schedules')
        .delete()
        .eq('user_id', userId)
        .eq('year_month', yearMonth);

      if (error) {
        throw error;
      }
    },
    onMutate: async (yearMonth) => {
      const key = monthlyScheduleQueryKey(userId, yearMonth);
      await queryClient.cancelQueries({ queryKey: key });
      const previousSchedule =
        queryClient.getQueryData<MonthlySchedule | null>(key);

      queryClient.setQueryData<MonthlySchedule | null>(key, null);

      return { previousSchedule, yearMonth };
    },
    onError: (_error, _yearMonth, context) => {
      if (!context) return;
      queryClient.setQueryData(
        monthlyScheduleQueryKey(userId, context.yearMonth),
        context.previousSchedule,
      );
    },
    onSettled: (_data, _error, _yearMonth, context) => {
      if (!context) return;
      void queryClient.invalidateQueries({
        queryKey: monthlyScheduleQueryKey(userId, context.yearMonth),
      });
    },
  });
}
