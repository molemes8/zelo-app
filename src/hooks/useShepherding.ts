import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { addMonthsToLocalDate } from '../lib/dateUtils';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  ShepherdFamily,
  ShepherdPriority,
  ShepherdVisit,
} from '../types/database';

export function shepherdFamiliesQueryKey(userId: string | undefined) {
  return ['shepherd_families', userId] as const;
}

export function shepherdVisitsQueryKey(
  userId: string | undefined,
  familyId: string | undefined,
) {
  return ['shepherd_visits', userId, familyId] as const;
}

function sortVisitsDesc(visits: ShepherdVisit[]): ShepherdVisit[] {
  return [...visits].sort((a, b) => {
    if (a.visit_date !== b.visit_date) {
      return b.visit_date.localeCompare(a.visit_date);
    }
    return b.created_at.localeCompare(a.created_at);
  });
}

function getLatestVisitDate(visits: ShepherdVisit[]): string | null {
  if (visits.length === 0) return null;
  let latest = visits[0].visit_date;
  for (const visit of visits) {
    if (visit.visit_date > latest) {
      latest = visit.visit_date;
    }
  }
  return latest;
}

function generateTempId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useShepherdFamilies() {
  const { user, profile } = useAuth();
  const userId = user?.id;
  const isElder = Boolean(user && profile?.role === 'elder');

  return useQuery<ShepherdFamily[]>({
    queryKey: shepherdFamiliesQueryKey(userId),
    enabled: Boolean(isElder && isSupabaseConfigured),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('shepherd_families')
        .select(
          'id, owner_id, family_name, members_names, phone, address, priority, last_visit_date, next_visit_date, notes, created_at',
        )
        .eq('owner_id', userId!)
        .order('family_name', { ascending: true });

      if (error) {
        throw error;
      }

      return (data ?? []) as ShepherdFamily[];
    },
  });
}

export function useShepherdVisits(familyId: string | null | undefined) {
  const { user, profile } = useAuth();
  const userId = user?.id;
  const isElder = Boolean(user && profile?.role === 'elder');

  return useQuery<ShepherdVisit[]>({
    queryKey: shepherdVisitsQueryKey(userId, familyId ?? undefined),
    enabled: Boolean(isElder && familyId && isSupabaseConfigured),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('shepherd_visits')
        .select(
          'id, family_id, owner_id, visit_date, companion, summary, created_at',
        )
        .eq('owner_id', userId!)
        .eq('family_id', familyId!)
        .order('visit_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      return (data ?? []) as ShepherdVisit[];
    },
  });
}

export interface ShepherdFamilyFormInput {
  family_name: string;
  members_names: string;
  priority: ShepherdPriority;
  next_visit_date: string | null;
  notes: string;
}

export interface UpdateShepherdFamilyInput extends ShepherdFamilyFormInput {
  id: string;
}

export function useShepherdFamilyMutations() {
  const { user, profile } = useAuth();
  const userId = user?.id;
  const isElder = Boolean(user && profile?.role === 'elder');
  const queryClient = useQueryClient();

  const createFamily = useMutation({
    mutationFn: async (
      input: ShepherdFamilyFormInput,
    ): Promise<ShepherdFamily> => {
      if (!userId || !isElder) {
        throw new Error('Acesso restrito a anciãos.');
      }

      const { data, error } = await supabase
        .from('shepherd_families')
        .insert({
          owner_id: userId,
          family_name: input.family_name.trim(),
          members_names: input.members_names.trim(),
          phone: '',
          address: '',
          priority: input.priority,
          next_visit_date: input.next_visit_date || null,
          notes: input.notes.trim(),
        })
        .select(
          'id, owner_id, family_name, members_names, phone, address, priority, last_visit_date, next_visit_date, notes, created_at',
        )
        .single();

      if (error) {
        throw error;
      }

      return data as ShepherdFamily;
    },
    onMutate: async (input) => {
      const key = shepherdFamiliesQueryKey(userId);
      await queryClient.cancelQueries({ queryKey: key });
      const previousFamilies = queryClient.getQueryData<ShepherdFamily[]>(key);

      const optimisticFamily: ShepherdFamily = {
        id: generateTempId('temp-family'),
        owner_id: userId ?? '',
        family_name: input.family_name.trim(),
        members_names: input.members_names.trim(),
        phone: '',
        address: '',
        priority: input.priority,
        last_visit_date: null,
        next_visit_date: input.next_visit_date || null,
        notes: input.notes.trim(),
        created_at: new Date().toISOString(),
      };

      queryClient.setQueryData<ShepherdFamily[]>(key, (old = []) => [
        optimisticFamily,
        ...old,
      ]);

      return { previousFamilies, optimisticId: optimisticFamily.id };
    },
    onSuccess: (created, _input, context) => {
      if (!context) return;
      queryClient.setQueryData<ShepherdFamily[]>(
        shepherdFamiliesQueryKey(userId),
        (old = []) =>
          old.map((f) => (f.id === context.optimisticId ? created : f)),
      );
    },
    onError: (_err, _input, context) => {
      if (!context) return;
      queryClient.setQueryData(
        shepherdFamiliesQueryKey(userId),
        context.previousFamilies,
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: shepherdFamiliesQueryKey(userId),
      });
    },
  });

  const updateFamily = useMutation({
    mutationFn: async (
      input: UpdateShepherdFamilyInput,
    ): Promise<ShepherdFamily> => {
      if (!userId || !isElder) {
        throw new Error('Acesso restrito a anciãos.');
      }

      const { data, error } = await supabase
        .from('shepherd_families')
        .update({
          family_name: input.family_name.trim(),
          members_names: input.members_names.trim(),
          phone: '',
          address: '',
          priority: input.priority,
          next_visit_date: input.next_visit_date || null,
          notes: input.notes.trim(),
        })
        .eq('id', input.id)
        .eq('owner_id', userId)
        .select(
          'id, owner_id, family_name, members_names, phone, address, priority, last_visit_date, next_visit_date, notes, created_at',
        )
        .single();

      if (error) {
        throw error;
      }

      return data as ShepherdFamily;
    },
    onMutate: async (input) => {
      const key = shepherdFamiliesQueryKey(userId);
      await queryClient.cancelQueries({ queryKey: key });
      const previousFamilies = queryClient.getQueryData<ShepherdFamily[]>(key);

      queryClient.setQueryData<ShepherdFamily[]>(key, (old = []) =>
        old.map((family) =>
          family.id === input.id
            ? {
                ...family,
                family_name: input.family_name.trim(),
                members_names: input.members_names.trim(),
                phone: '',
                address: '',
                priority: input.priority,
                next_visit_date: input.next_visit_date || null,
                notes: input.notes.trim(),
              }
            : family,
        ),
      );

      return { previousFamilies };
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<ShepherdFamily[]>(
        shepherdFamiliesQueryKey(userId),
        (old = []) => old.map((f) => (f.id === updated.id ? updated : f)),
      );
    },
    onError: (_err, _input, context) => {
      if (!context) return;
      queryClient.setQueryData(
        shepherdFamiliesQueryKey(userId),
        context.previousFamilies,
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: shepherdFamiliesQueryKey(userId),
      });
    },
  });

  const deleteFamily = useMutation({
    mutationFn: async (familyId: string): Promise<void> => {
      if (!userId || !isElder) {
        throw new Error('Acesso restrito a anciãos.');
      }

      const { error } = await supabase
        .from('shepherd_families')
        .delete()
        .eq('id', familyId)
        .eq('owner_id', userId);

      if (error) {
        throw error;
      }
    },
    onMutate: async (familyId) => {
      const key = shepherdFamiliesQueryKey(userId);
      await queryClient.cancelQueries({ queryKey: key });
      const previousFamilies = queryClient.getQueryData<ShepherdFamily[]>(key);

      queryClient.setQueryData<ShepherdFamily[]>(key, (old = []) =>
        old.filter((f) => f.id !== familyId),
      );

      return { previousFamilies };
    },
    onError: (_err, _familyId, context) => {
      if (!context) return;
      queryClient.setQueryData(
        shepherdFamiliesQueryKey(userId),
        context.previousFamilies,
      );
    },
    onSettled: (_data, _err, familyId) => {
      void queryClient.invalidateQueries({
        queryKey: shepherdFamiliesQueryKey(userId),
      });
      queryClient.removeQueries({
        queryKey: shepherdVisitsQueryKey(userId, familyId),
      });
    },
  });

  return {
    createFamily,
    updateFamily,
    deleteFamily,
  };
}

export interface RecordShepherdVisitInput {
  familyId: string;
  visit_date: string;
  companion: string;
  summary: string;
  next_visit_date?: string | null;
}

export interface UpdateShepherdVisitInput {
  id: string;
  familyId: string;
  visit_date: string;
  companion: string;
  summary: string;
}

export interface DeleteShepherdVisitInput {
  id: string;
  familyId: string;
}

export function useShepherdVisitMutations() {
  const { user, profile } = useAuth();
  const userId = user?.id;
  const isElder = Boolean(user && profile?.role === 'elder');
  const queryClient = useQueryClient();

  const recordVisit = useMutation({
    mutationFn: async (
      input: RecordShepherdVisitInput,
    ): Promise<{ visit: ShepherdVisit; family: ShepherdFamily }> => {
      if (!userId || !isElder) {
        throw new Error('Acesso restrito a anciãos.');
      }

      const { data: visitData, error: visitError } = await supabase
        .from('shepherd_visits')
        .insert({
          family_id: input.familyId,
          owner_id: userId,
          visit_date: input.visit_date,
          companion: input.companion.trim(),
          summary: input.summary.trim(),
        })
        .select(
          'id, family_id, owner_id, visit_date, companion, summary, created_at',
        )
        .single();

      if (visitError) {
        throw visitError;
      }

      const { data: latestRows } = await supabase
        .from('shepherd_visits')
        .select('visit_date')
        .eq('owner_id', userId)
        .eq('family_id', input.familyId)
        .order('visit_date', { ascending: false })
        .limit(1);

      const latestVisitDate =
        latestRows && latestRows.length > 0
          ? (latestRows[0] as { visit_date: string }).visit_date
          : input.visit_date;

      const resolvedNextVisitDate =
        input.next_visit_date || addMonthsToLocalDate(input.visit_date, 8);

      const { data: familyData, error: familyError } = await supabase
        .from('shepherd_families')
        .update({
          last_visit_date: latestVisitDate,
          next_visit_date: resolvedNextVisitDate,
        })
        .eq('id', input.familyId)
        .eq('owner_id', userId)
        .select(
          'id, owner_id, family_name, members_names, phone, address, priority, last_visit_date, next_visit_date, notes, created_at',
        )
        .single();

      if (familyError) {
        throw familyError;
      }

      return {
        visit: visitData as ShepherdVisit,
        family: familyData as ShepherdFamily,
      };
    },
    onMutate: async (input) => {
      const fKey = shepherdFamiliesQueryKey(userId);
      const vKey = shepherdVisitsQueryKey(userId, input.familyId);

      await Promise.all([
        queryClient.cancelQueries({ queryKey: fKey }),
        queryClient.cancelQueries({ queryKey: vKey }),
      ]);

      const previousFamilies = queryClient.getQueryData<ShepherdFamily[]>(fKey);
      const previousVisits = queryClient.getQueryData<ShepherdVisit[]>(vKey);

      const optimisticVisit: ShepherdVisit = {
        id: generateTempId('temp-svisit'),
        family_id: input.familyId,
        owner_id: userId ?? '',
        visit_date: input.visit_date,
        companion: input.companion.trim(),
        summary: input.summary.trim(),
        created_at: new Date().toISOString(),
      };

      const nextVisits = sortVisitsDesc([
        optimisticVisit,
        ...(previousVisits ?? []),
      ]);
      queryClient.setQueryData<ShepherdVisit[]>(vKey, nextVisits);

      const resolvedNextVisitDate =
        input.next_visit_date || addMonthsToLocalDate(input.visit_date, 8);

      queryClient.setQueryData<ShepherdFamily[]>(fKey, (old = []) =>
        old.map((family) => {
          if (family.id !== input.familyId) return family;
          const nextLastVisit =
            !family.last_visit_date || input.visit_date > family.last_visit_date
              ? input.visit_date
              : family.last_visit_date;
          return {
            ...family,
            last_visit_date: nextLastVisit,
            next_visit_date: resolvedNextVisitDate,
          };
        }),
      );

      return {
        previousFamilies,
        previousVisits,
        familyId: input.familyId,
        optimisticVisitId: optimisticVisit.id,
      };
    },
    onSuccess: ({ visit, family }, _input, context) => {
      if (!context) return;
      queryClient.setQueryData<ShepherdVisit[]>(
        shepherdVisitsQueryKey(userId, context.familyId),
        (old = []) =>
          sortVisitsDesc(
            old.map((v) => (v.id === context.optimisticVisitId ? visit : v)),
          ),
      );
      queryClient.setQueryData<ShepherdFamily[]>(
        shepherdFamiliesQueryKey(userId),
        (old = []) => old.map((f) => (f.id === family.id ? family : f)),
      );
    },
    onError: (_err, _input, context) => {
      if (!context) return;
      queryClient.setQueryData(
        shepherdFamiliesQueryKey(userId),
        context.previousFamilies,
      );
      queryClient.setQueryData(
        shepherdVisitsQueryKey(userId, context.familyId),
        context.previousVisits,
      );
    },
    onSettled: (_data, _err, input) => {
      void queryClient.invalidateQueries({
        queryKey: shepherdFamiliesQueryKey(userId),
      });
      void queryClient.invalidateQueries({
        queryKey: shepherdVisitsQueryKey(userId, input.familyId),
      });
    },
  });

  const updateVisit = useMutation({
    mutationFn: async (
      input: UpdateShepherdVisitInput,
    ): Promise<ShepherdVisit> => {
      if (!userId || !isElder) {
        throw new Error('Acesso restrito a anciãos.');
      }

      const { data, error } = await supabase
        .from('shepherd_visits')
        .update({
          visit_date: input.visit_date,
          companion: input.companion.trim(),
          summary: input.summary.trim(),
        })
        .eq('id', input.id)
        .eq('owner_id', userId)
        .select(
          'id, family_id, owner_id, visit_date, companion, summary, created_at',
        )
        .single();

      if (error) {
        throw error;
      }

      const { data: latestRows } = await supabase
        .from('shepherd_visits')
        .select('visit_date')
        .eq('owner_id', userId)
        .eq('family_id', input.familyId)
        .order('visit_date', { ascending: false })
        .limit(1);

      const latestVisitDate =
        latestRows && latestRows.length > 0
          ? (latestRows[0] as { visit_date: string }).visit_date
          : null;
      const nextVisitDate = latestVisitDate
        ? addMonthsToLocalDate(latestVisitDate, 8)
        : null;

      await supabase
        .from('shepherd_families')
        .update({
          last_visit_date: latestVisitDate,
          next_visit_date: nextVisitDate,
        })
        .eq('id', input.familyId)
        .eq('owner_id', userId);

      return data as ShepherdVisit;
    },
    onMutate: async (input) => {
      const fKey = shepherdFamiliesQueryKey(userId);
      const vKey = shepherdVisitsQueryKey(userId, input.familyId);

      await Promise.all([
        queryClient.cancelQueries({ queryKey: fKey }),
        queryClient.cancelQueries({ queryKey: vKey }),
      ]);

      const previousFamilies = queryClient.getQueryData<ShepherdFamily[]>(fKey);
      const previousVisits = queryClient.getQueryData<ShepherdVisit[]>(vKey);

      const nextVisits = sortVisitsDesc(
        (previousVisits ?? []).map((v) =>
          v.id === input.id
            ? {
                ...v,
                visit_date: input.visit_date,
                companion: input.companion.trim(),
                summary: input.summary.trim(),
              }
            : v,
        ),
      );
      queryClient.setQueryData<ShepherdVisit[]>(vKey, nextVisits);

      const latestDate = getLatestVisitDate(nextVisits);
      const nextDate = latestDate ? addMonthsToLocalDate(latestDate, 8) : null;
      queryClient.setQueryData<ShepherdFamily[]>(fKey, (old = []) =>
        old.map((f) =>
          f.id === input.familyId
            ? { ...f, last_visit_date: latestDate, next_visit_date: nextDate }
            : f,
        ),
      );

      return { previousFamilies, previousVisits, familyId: input.familyId };
    },
    onError: (_err, _input, context) => {
      if (!context) return;
      queryClient.setQueryData(
        shepherdFamiliesQueryKey(userId),
        context.previousFamilies,
      );
      queryClient.setQueryData(
        shepherdVisitsQueryKey(userId, context.familyId),
        context.previousVisits,
      );
    },
    onSettled: (_data, _err, input) => {
      void queryClient.invalidateQueries({
        queryKey: shepherdFamiliesQueryKey(userId),
      });
      void queryClient.invalidateQueries({
        queryKey: shepherdVisitsQueryKey(userId, input.familyId),
      });
    },
  });

  const deleteVisit = useMutation({
    mutationFn: async (input: DeleteShepherdVisitInput): Promise<void> => {
      if (!userId || !isElder) {
        throw new Error('Acesso restrito a anciãos.');
      }

      const { error } = await supabase
        .from('shepherd_visits')
        .delete()
        .eq('id', input.id)
        .eq('owner_id', userId);

      if (error) {
        throw error;
      }

      const { data: latestRows } = await supabase
        .from('shepherd_visits')
        .select('visit_date')
        .eq('owner_id', userId)
        .eq('family_id', input.familyId)
        .order('visit_date', { ascending: false })
        .limit(1);

      const latestVisitDate =
        latestRows && latestRows.length > 0
          ? (latestRows[0] as { visit_date: string }).visit_date
          : null;
      const nextVisitDate = latestVisitDate
        ? addMonthsToLocalDate(latestVisitDate, 8)
        : null;

      await supabase
        .from('shepherd_families')
        .update({
          last_visit_date: latestVisitDate,
          next_visit_date: nextVisitDate,
        })
        .eq('id', input.familyId)
        .eq('owner_id', userId);
    },
    onMutate: async (input) => {
      const fKey = shepherdFamiliesQueryKey(userId);
      const vKey = shepherdVisitsQueryKey(userId, input.familyId);

      await Promise.all([
        queryClient.cancelQueries({ queryKey: fKey }),
        queryClient.cancelQueries({ queryKey: vKey }),
      ]);

      const previousFamilies = queryClient.getQueryData<ShepherdFamily[]>(fKey);
      const previousVisits = queryClient.getQueryData<ShepherdVisit[]>(vKey);

      const nextVisits = (previousVisits ?? []).filter((v) => v.id !== input.id);
      queryClient.setQueryData<ShepherdVisit[]>(vKey, nextVisits);

      const latestDate = getLatestVisitDate(nextVisits);
      const nextDate = latestDate ? addMonthsToLocalDate(latestDate, 8) : null;
      queryClient.setQueryData<ShepherdFamily[]>(fKey, (old = []) =>
        old.map((f) =>
          f.id === input.familyId
            ? { ...f, last_visit_date: latestDate, next_visit_date: nextDate }
            : f,
        ),
      );

      return { previousFamilies, previousVisits, familyId: input.familyId };
    },
    onError: (_err, _input, context) => {
      if (!context) return;
      queryClient.setQueryData(
        shepherdFamiliesQueryKey(userId),
        context.previousFamilies,
      );
      queryClient.setQueryData(
        shepherdVisitsQueryKey(userId, context.familyId),
        context.previousVisits,
      );
    },
    onSettled: (_data, _err, input) => {
      void queryClient.invalidateQueries({
        queryKey: shepherdFamiliesQueryKey(userId),
      });
      void queryClient.invalidateQueries({
        queryKey: shepherdVisitsQueryKey(userId, input.familyId),
      });
    },
  });

  return {
    recordVisit,
    updateVisit,
    deleteVisit,
  };
}
