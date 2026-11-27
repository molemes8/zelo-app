import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Talk, TalkType } from '../types/database';

const TALK_SELECT =
  'id, owner_id, title, theme, talk_type, duration_minutes, scheduled_date, content_html, created_at, updated_at';

export function talksQueryKey(userId: string | undefined) {
  return ['talks', userId] as const;
}

function sortTalksByUpdatedDesc(talks: Talk[]): Talk[] {
  return [...talks].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export interface CreateTalkInput {
  title: string;
  theme?: string;
  talk_type?: TalkType;
  duration_minutes?: number;
  scheduled_date?: string | null;
  content_html?: string;
}

export interface UpdateTalkInput {
  id: string;
  title: string;
  theme: string;
  talk_type: TalkType;
  duration_minutes: number;
  scheduled_date: string | null;
  content_html: string;
}

export function useTalks() {
  const { user, profile } = useAuth();
  const userId = user?.id;
  const isElder = Boolean(user && profile?.role === 'elder');

  return useQuery<Talk[]>({
    queryKey: talksQueryKey(userId),
    enabled: Boolean(isElder && isSupabaseConfigured),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('talks')
        .select(TALK_SELECT)
        .eq('owner_id', userId!)
        .order('updated_at', { ascending: false });

      if (error) {
        throw error;
      }

      return (data ?? []) as Talk[];
    },
  });
}

export function useTalkMutations() {
  const { user, profile } = useAuth();
  const userId = user?.id;
  const isElder = Boolean(user && profile?.role === 'elder');
  const queryClient = useQueryClient();

  const createTalk = useMutation({
    mutationFn: async (input: CreateTalkInput): Promise<Talk> => {
      if (!userId || !isElder) {
        throw new Error('Acesso restrito a anciãos.');
      }

      const safeDuration = Math.max(
        1,
        Math.round(input.duration_minutes ?? 30),
      );

      const { data, error } = await supabase
        .from('talks')
        .insert({
          owner_id: userId,
          title: input.title.trim() || 'Novo discurso',
          theme: (input.theme ?? '').trim(),
          talk_type: input.talk_type ?? 'publico',
          duration_minutes: safeDuration,
          scheduled_date: input.scheduled_date || null,
          content_html: input.content_html ?? '',
        })
        .select(TALK_SELECT)
        .single();

      if (error) {
        throw error;
      }

      return data as Talk;
    },
    onSuccess: (created) => {
      queryClient.setQueryData<Talk[]>(talksQueryKey(userId), (old = []) =>
        sortTalksByUpdatedDesc([
          created,
          ...old.filter((t) => t.id !== created.id),
        ]),
      );
    },
  });

  const updateTalk = useMutation({
    mutationFn: async (input: UpdateTalkInput): Promise<Talk> => {
      if (!userId || !isElder) {
        throw new Error('Acesso restrito a anciãos.');
      }

      const safeDuration = Math.max(1, Math.round(input.duration_minutes));

      const { data, error } = await supabase
        .from('talks')
        .update({
          title: input.title.trim() || 'Sem título',
          theme: input.theme.trim(),
          talk_type: input.talk_type,
          duration_minutes: safeDuration,
          scheduled_date: input.scheduled_date || null,
          content_html: input.content_html,
        })
        .eq('id', input.id)
        .eq('owner_id', userId)
        .select(TALK_SELECT)
        .single();

      if (error) {
        throw error;
      }

      return data as Talk;
    },
    onMutate: async (input) => {
      const key = talksQueryKey(userId);
      const previousTalks = queryClient.getQueryData<Talk[]>(key);
      const nowIso = new Date().toISOString();

      queryClient.setQueryData<Talk[]>(key, (old = []) =>
        sortTalksByUpdatedDesc(
          old.map((talk) =>
            talk.id === input.id
              ? {
                  ...talk,
                  title: input.title.trim() || 'Sem título',
                  theme: input.theme.trim(),
                  talk_type: input.talk_type,
                  duration_minutes: Math.max(
                    1,
                    Math.round(input.duration_minutes),
                  ),
                  scheduled_date: input.scheduled_date || null,
                  content_html: input.content_html,
                  updated_at: nowIso,
                }
              : talk,
          ),
        ),
      );

      return { previousTalks };
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<Talk[]>(talksQueryKey(userId), (old = []) =>
        sortTalksByUpdatedDesc(
          old.map((talk) => (talk.id === updated.id ? updated : talk)),
        ),
      );
    },
    onError: (_err, _input, context) => {
      if (!context?.previousTalks) return;
      queryClient.setQueryData(talksQueryKey(userId), context.previousTalks);
    },
  });

  const deleteTalk = useMutation({
    mutationFn: async (talkId: string): Promise<void> => {
      if (!userId || !isElder) {
        throw new Error('Acesso restrito a anciãos.');
      }

      const { error } = await supabase
        .from('talks')
        .delete()
        .eq('id', talkId)
        .eq('owner_id', userId);

      if (error) {
        throw error;
      }
    },
    onMutate: async (talkId) => {
      const key = talksQueryKey(userId);
      await queryClient.cancelQueries({ queryKey: key });
      const previousTalks = queryClient.getQueryData<Talk[]>(key);

      queryClient.setQueryData<Talk[]>(key, (old = []) =>
        old.filter((talk) => talk.id !== talkId),
      );

      return { previousTalks };
    },
    onError: (_err, _talkId, context) => {
      if (!context) return;
      queryClient.setQueryData(talksQueryKey(userId), context.previousTalks);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: talksQueryKey(userId),
      });
    },
  });

  return {
    createTalk,
    updateTalk,
    deleteTalk,
  };
}
