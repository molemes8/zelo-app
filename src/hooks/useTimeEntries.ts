import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import {
  getMonthDateRange,
  getServiceYearRange,
  getYearMonthFromDate,
} from '../lib/dateUtils';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  CoupleProgressRow,
  MonthlySchedule,
  TimeEntry,
  TimeEntryCategory,
  TimeEntrySource,
} from '../types/database';

export interface ServiceYearEntry {
  id: string;
  entry_date: string;
  duration_minutes: number;
  category: TimeEntryCategory;
}

export function timeEntriesQueryKey(
  userId: string | undefined,
  yearMonth: string,
) {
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

export function monthlyStudiesCountQueryKey(
  userId: string | undefined,
  yearMonth: string,
) {
  return ['monthly_distinct_studies', userId, yearMonth] as const;
}

export function coupleProgressQueryKey(
  userId: string | undefined,
  yearMonth: string,
) {
  return ['couple_progress_v2', userId, yearMonth] as const;
}

function safeFiniteNumber(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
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
    enabled: Boolean(
      userId && isSupabaseConfigured && /^\d{4}-\d{2}$/.test(yearMonth),
    ),
    queryFn: async () => {
      const { startDate, endDate } = getMonthDateRange(yearMonth);
      const { data, error } = await supabase
        .from('time_entries')
        .select(
          'id, user_id, entry_date, duration_minutes, source, category, notes, created_at',
        )
        .eq('user_id', userId!)
        .gte('entry_date', startDate)
        .lte('entry_date', endDate)
        .order('entry_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      return ((data ?? []) as Array<Partial<TimeEntry>>).map((row) => ({
        ...(row as TimeEntry),
        category: (row.category ?? 'convencional') as TimeEntryCategory,
      }));
    },
  });
}

export function useMonthlySchedule(yearMonth: string) {
  const { user } = useAuth();
  const userId = user?.id;

  return useQuery<MonthlySchedule | null>({
    queryKey: monthlyScheduleQueryKey(userId, yearMonth),
    enabled: Boolean(
      userId && isSupabaseConfigured && /^\d{4}-\d{2}$/.test(yearMonth),
    ),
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
        .select('id, entry_date, duration_minutes, category')
        .eq('user_id', userId!)
        .gte('entry_date', range!.startDate)
        .lte('entry_date', range!.endDate);

      if (error) {
        throw error;
      }

      return ((data ?? []) as Array<Partial<ServiceYearEntry>>).map((row) => ({
        id: row.id ?? '',
        entry_date: row.entry_date ?? '',
        duration_minutes: Number(row.duration_minutes) || 0,
        category: (row.category ?? 'convencional') as TimeEntryCategory,
      }));
    },
  });
}

export function useMonthlyDistinctStudiesCount(yearMonth: string) {
  const { user } = useAuth();
  const userId = user?.id;

  return useQuery<number>({
    queryKey: monthlyStudiesCountQueryKey(userId, yearMonth),
    enabled: Boolean(
      userId && isSupabaseConfigured && /^\d{4}-\d{2}$/.test(yearMonth),
    ),
    queryFn: async () => {
      const { startDate, endDate } = getMonthDateRange(yearMonth);
      const { data, error } = await supabase
        .from('student_visits')
        .select('student_id')
        .eq('user_id', userId!)
        .gte('visit_date', startDate)
        .lte('visit_date', endDate);

      if (error) {
        throw error;
      }

      const distinctIds = new Set<string>();
      for (const row of (data ?? []) as Array<{ student_id: string }>) {
        if (row.student_id) {
          distinctIds.add(row.student_id);
        }
      }
      return distinctIds.size;
    },
  });
}

export function useCoupleProgress(yearMonth: string) {
  const { user } = useAuth();
  const userId = user?.id;

  return useQuery<CoupleProgressRow[]>({
    queryKey: coupleProgressQueryKey(userId, yearMonth),
    enabled: Boolean(
      userId && isSupabaseConfigured && /^\d{4}-\d{2}$/.test(yearMonth),
    ),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_couple_progress', {
        p_year_month: yearMonth,
      });

      if (error) {
        throw error;
      }

      return ((data ?? []) as Array<Partial<CoupleProgressRow>>).map((row) => ({
        user_id: row.user_id ?? '',
        display_name: row.display_name ?? '',
        is_me: Boolean(row.is_me),
        is_pioneer: Boolean(row.is_pioneer),
        annual_goal_minutes: safeFiniteNumber(row.annual_goal_minutes, 36000),
        month_total_minutes: safeFiniteNumber(row.month_total_minutes, 0),
        month_ldc_minutes: safeFiniteNumber(row.month_ldc_minutes, 0),
        service_year_minutes: safeFiniteNumber(row.service_year_minutes, 0),
      }));
    },
  });
}

export interface AddTimeEntryInput {
  entry_date: string;
  duration_minutes: number;
  source: TimeEntrySource;
  category?: TimeEntryCategory;
  notes?: string;
}

export interface UpdateTimeEntryInput {
  id: string;
  previousEntryDate: string;
  entry_date: string;
  duration_minutes: number;
  category?: TimeEntryCategory;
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

      const category: TimeEntryCategory = input.category ?? 'convencional';

      const { data, error } = await supabase
        .from('time_entries')
        .insert({
          user_id: userId,
          entry_date: input.entry_date,
          duration_minutes: Math.max(1, Math.round(input.duration_minutes)),
          source: input.source,
          category,
          notes: (input.notes ?? '').trim(),
        })
        .select(
          'id, user_id, entry_date, duration_minutes, source, category, notes, created_at',
        )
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
        category: input.category ?? 'convencional',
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
      void queryClient.invalidateQueries({
        queryKey: ['couple_progress_v2'],
      });
    },
  });

  const updateEntry = useMutation({
    mutationFn: async (input: UpdateTimeEntryInput): Promise<TimeEntry> => {
      if (!userId) {
        throw new Error('Usuário não autenticado.');
      }

      const patch: Record<string, string | number> = {
        entry_date: input.entry_date,
        duration_minutes: Math.max(1, Math.round(input.duration_minutes)),
        notes: (input.notes ?? '').trim(),
      };
      if (input.category) {
        patch.category = input.category;
      }

      const { data, error } = await supabase
        .from('time_entries')
        .update(patch)
        .eq('id', input.id)
        .eq('user_id', userId)
        .select(
          'id, user_id, entry_date, duration_minutes, source, category, notes, created_at',
        )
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

      const previousPrevMonthEntries =
        queryClient.getQueryData<TimeEntry[]>(prevKey);
      const previousNextMonthEntries =
        nextMonth !== prevMonth
          ? queryClient.getQueryData<TimeEntry[]>(nextKey)
          : undefined;

      const existing = previousPrevMonthEntries?.find(
        (item) => item.id === input.id,
      );
      const updatedOptimistic: TimeEntry = {
        id: input.id,
        user_id: existing?.user_id ?? userId ?? '',
        entry_date: input.entry_date,
        duration_minutes: Math.max(1, Math.round(input.duration_minutes)),
        source: existing?.source ?? 'manual',
        category: input.category ?? existing?.category ?? 'convencional',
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
      void queryClient.invalidateQueries({
        queryKey: ['couple_progress_v2'],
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
      void queryClient.invalidateQueries({
        queryKey: ['couple_progress_v2'],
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
