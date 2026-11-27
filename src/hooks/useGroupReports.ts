import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { GroupReportCheck, ShepherdFamily } from '../types/database';

export function groupReportChecksQueryKey(
  userId: string | undefined,
  yearMonth: string,
) {
  return ['group_report_checks', userId, yearMonth] as const;
}

export interface GroupMemberItem {
  member_key: string;
  member_name: string;
  family_name: string;
}

const OVERSEER_HOUSEHOLD_FAMILY = 'Família Matheus Lemes';
const OVERSEER_HOUSEHOLD_MEMBERS = [
  'Matheus de Oliveira Lemes',
  'Vívian C. V. Lemes',
] as const;

export function normalizeMemberKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '_');
}

export function buildGroupMembersList(
  families: ShepherdFamily[],
): GroupMemberItem[] {
  const items: GroupMemberItem[] = [];
  const usedKeys = new Set<string>();

  const pushUnique = (memberName: string, familyName: string) => {
    const cleanName = memberName.trim();
    if (!cleanName) return;

    const baseKey = normalizeMemberKey(cleanName);
    let key = baseKey;
    let suffix = 2;
    while (usedKeys.has(key)) {
      key = `${baseKey}_${suffix}`;
      suffix += 1;
    }
    usedKeys.add(key);

    items.push({
      member_key: key,
      member_name: cleanName,
      family_name: familyName.trim() || cleanName,
    });
  };

  for (const name of OVERSEER_HOUSEHOLD_MEMBERS) {
    pushUnique(name, OVERSEER_HOUSEHOLD_FAMILY);
  }

  const sortedFamilies = [...families].sort((a, b) =>
    a.family_name.localeCompare(b.family_name, 'pt-BR'),
  );

  for (const family of sortedFamilies) {
    const rawMembers = family.members_names
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);

    if (rawMembers.length > 0) {
      for (const memberName of rawMembers) {
        pushUnique(memberName, family.family_name);
      }
    } else {
      pushUnique(family.family_name, family.family_name);
    }
  }

  return items;
}

export function useGroupReportChecks(yearMonth: string) {
  const { user, profile } = useAuth();
  const userId = user?.id;
  const isElder = Boolean(user && profile?.role === 'elder');

  return useQuery<GroupReportCheck[]>({
    queryKey: groupReportChecksQueryKey(userId, yearMonth),
    enabled: Boolean(
      isElder && isSupabaseConfigured && /^\d{4}-\d{2}$/.test(yearMonth),
    ),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('group_report_checks')
        .select(
          'id, owner_id, year_month, member_key, member_name, submitted, updated_at',
        )
        .eq('owner_id', userId!)
        .eq('year_month', yearMonth);

      if (error) {
        throw error;
      }

      return (data ?? []) as GroupReportCheck[];
    },
  });
}

export interface ToggleGroupReportInput {
  year_month: string;
  member_key: string;
  member_name: string;
  submitted: boolean;
}

export function useToggleGroupReport() {
  const { user, profile } = useAuth();
  const userId = user?.id;
  const isElder = Boolean(user && profile?.role === 'elder');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      input: ToggleGroupReportInput,
    ): Promise<GroupReportCheck> => {
      if (!userId || !isElder) {
        throw new Error('Acesso restrito a anciãos.');
      }

      const { data, error } = await supabase
        .from('group_report_checks')
        .upsert(
          {
            owner_id: userId,
            year_month: input.year_month,
            member_key: input.member_key,
            member_name: input.member_name,
            submitted: input.submitted,
          },
          { onConflict: 'owner_id,year_month,member_key' },
        )
        .select(
          'id, owner_id, year_month, member_key, member_name, submitted, updated_at',
        )
        .single();

      if (error) {
        throw error;
      }

      return data as GroupReportCheck;
    },
    onMutate: async (input) => {
      const key = groupReportChecksQueryKey(userId, input.year_month);
      await queryClient.cancelQueries({ queryKey: key });
      const previousChecks = queryClient.getQueryData<GroupReportCheck[]>(key);

      const optimisticCheck: GroupReportCheck = {
        id: `temp-check-${input.member_key}`,
        owner_id: userId ?? '',
        year_month: input.year_month,
        member_key: input.member_key,
        member_name: input.member_name,
        submitted: input.submitted,
        updated_at: new Date().toISOString(),
      };

      queryClient.setQueryData<GroupReportCheck[]>(key, (old = []) => {
        const exists = old.some((c) => c.member_key === input.member_key);
        if (exists) {
          return old.map((c) =>
            c.member_key === input.member_key
              ? {
                  ...c,
                  submitted: input.submitted,
                  member_name: input.member_name,
                  updated_at: optimisticCheck.updated_at,
                }
              : c,
          );
        }
        return [...old, optimisticCheck];
      });

      return { previousChecks, yearMonth: input.year_month };
    },
    onSuccess: (saved, _input, context) => {
      if (!context) return;
      queryClient.setQueryData<GroupReportCheck[]>(
        groupReportChecksQueryKey(userId, context.yearMonth),
        (old = []) => {
          const exists = old.some((c) => c.member_key === saved.member_key);
          if (exists) {
            return old.map((c) =>
              c.member_key === saved.member_key ? saved : c,
            );
          }
          return [...old, saved];
        },
      );
    },
    onError: (_err, _input, context) => {
      if (!context) return;
      queryClient.setQueryData(
        groupReportChecksQueryKey(userId, context.yearMonth),
        context.previousChecks,
      );
    },
    onSettled: (_data, _error, _input, context) => {
      if (!context) return;
      void queryClient.invalidateQueries({
        queryKey: groupReportChecksQueryKey(userId, context.yearMonth),
      });
    },
  });
}
