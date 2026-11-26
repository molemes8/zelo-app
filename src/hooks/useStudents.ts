import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Student, StudentStatus, StudentVisit } from '../types/database';

export function studentsQueryKey(userId: string | undefined) {
  return ['students', userId] as const;
}

export function studentVisitsQueryKey(
  userId: string | undefined,
  studentId: string | undefined,
) {
  return ['student_visits', userId, studentId] as const;
}

function sortVisitsDesc(visits: StudentVisit[]): StudentVisit[] {
  return [...visits].sort((a, b) => {
    if (a.visit_date !== b.visit_date) {
      return b.visit_date.localeCompare(a.visit_date);
    }
    return b.created_at.localeCompare(a.created_at);
  });
}

function getLatestVisitDate(visits: StudentVisit[]): string | null {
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

export function useStudents() {
  const { user } = useAuth();
  const userId = user?.id;

  return useQuery<Student[]>({
    queryKey: studentsQueryKey(userId),
    enabled: Boolean(userId && isSupabaseConfigured),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('students')
        .select(
          'id, user_id, name, phone, address, publication, current_lesson, next_visit_date, last_visit_date, status, notes, created_at',
        )
        .eq('user_id', userId!)
        .order('name', { ascending: true });

      if (error) {
        throw error;
      }

      return (data ?? []) as Student[];
    },
  });
}

export function useStudentVisits(studentId: string | null | undefined) {
  const { user } = useAuth();
  const userId = user?.id;

  return useQuery<StudentVisit[]>({
    queryKey: studentVisitsQueryKey(userId, studentId ?? undefined),
    enabled: Boolean(userId && studentId && isSupabaseConfigured),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('student_visits')
        .select('id, student_id, user_id, visit_date, summary, created_at')
        .eq('user_id', userId!)
        .eq('student_id', studentId!)
        .order('visit_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      return (data ?? []) as StudentVisit[];
    },
  });
}

export interface StudentFormInput {
  name: string;
  phone: string;
  address: string;
  publication: string;
  current_lesson: string;
  next_visit_date: string | null;
  status: StudentStatus;
  notes: string;
}

export interface UpdateStudentInput extends StudentFormInput {
  id: string;
}

export function useStudentMutations() {
  const { user } = useAuth();
  const userId = user?.id;
  const queryClient = useQueryClient();

  const createStudent = useMutation({
    mutationFn: async (input: StudentFormInput): Promise<Student> => {
      if (!userId) {
        throw new Error('Usuário não autenticado.');
      }

      const { data, error } = await supabase
        .from('students')
        .insert({
          user_id: userId,
          name: input.name.trim(),
          phone: input.phone.trim(),
          address: input.address.trim(),
          publication: input.publication.trim(),
          current_lesson: input.current_lesson.trim(),
          next_visit_date: input.next_visit_date || null,
          status: input.status,
          notes: input.notes.trim(),
        })
        .select(
          'id, user_id, name, phone, address, publication, current_lesson, next_visit_date, last_visit_date, status, notes, created_at',
        )
        .single();

      if (error) {
        throw error;
      }

      return data as Student;
    },
    onMutate: async (input) => {
      const key = studentsQueryKey(userId);
      await queryClient.cancelQueries({ queryKey: key });
      const previousStudents = queryClient.getQueryData<Student[]>(key);

      const optimisticStudent: Student = {
        id: generateTempId('temp-student'),
        user_id: userId ?? '',
        name: input.name.trim(),
        phone: input.phone.trim(),
        address: input.address.trim(),
        publication: input.publication.trim(),
        current_lesson: input.current_lesson.trim(),
        next_visit_date: input.next_visit_date || null,
        last_visit_date: null,
        status: input.status,
        notes: input.notes.trim(),
        created_at: new Date().toISOString(),
      };

      queryClient.setQueryData<Student[]>(key, (old = []) => [
        optimisticStudent,
        ...old,
      ]);

      return { previousStudents, optimisticId: optimisticStudent.id };
    },
    onSuccess: (created, _input, context) => {
      if (!context) return;
      queryClient.setQueryData<Student[]>(studentsQueryKey(userId), (old = []) =>
        old.map((s) => (s.id === context.optimisticId ? created : s)),
      );
    },
    onError: (_err, _input, context) => {
      if (!context) return;
      queryClient.setQueryData(
        studentsQueryKey(userId),
        context.previousStudents,
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: studentsQueryKey(userId) });
    },
  });

  const updateStudent = useMutation({
    mutationFn: async (input: UpdateStudentInput): Promise<Student> => {
      if (!userId) {
        throw new Error('Usuário não autenticado.');
      }

      const { data, error } = await supabase
        .from('students')
        .update({
          name: input.name.trim(),
          phone: input.phone.trim(),
          address: input.address.trim(),
          publication: input.publication.trim(),
          current_lesson: input.current_lesson.trim(),
          next_visit_date: input.next_visit_date || null,
          status: input.status,
          notes: input.notes.trim(),
        })
        .eq('id', input.id)
        .eq('user_id', userId)
        .select(
          'id, user_id, name, phone, address, publication, current_lesson, next_visit_date, last_visit_date, status, notes, created_at',
        )
        .single();

      if (error) {
        throw error;
      }

      return data as Student;
    },
    onMutate: async (input) => {
      const key = studentsQueryKey(userId);
      await queryClient.cancelQueries({ queryKey: key });
      const previousStudents = queryClient.getQueryData<Student[]>(key);

      queryClient.setQueryData<Student[]>(key, (old = []) =>
        old.map((student) =>
          student.id === input.id
            ? {
                ...student,
                name: input.name.trim(),
                phone: input.phone.trim(),
                address: input.address.trim(),
                publication: input.publication.trim(),
                current_lesson: input.current_lesson.trim(),
                next_visit_date: input.next_visit_date || null,
                status: input.status,
                notes: input.notes.trim(),
              }
            : student,
        ),
      );

      return { previousStudents };
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<Student[]>(studentsQueryKey(userId), (old = []) =>
        old.map((s) => (s.id === updated.id ? updated : s)),
      );
    },
    onError: (_err, _input, context) => {
      if (!context) return;
      queryClient.setQueryData(
        studentsQueryKey(userId),
        context.previousStudents,
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: studentsQueryKey(userId) });
    },
  });

  const deleteStudent = useMutation({
    mutationFn: async (studentId: string): Promise<void> => {
      if (!userId) {
        throw new Error('Usuário não autenticado.');
      }

      const { error } = await supabase
        .from('students')
        .delete()
        .eq('id', studentId)
        .eq('user_id', userId);

      if (error) {
        throw error;
      }
    },
    onMutate: async (studentId) => {
      const key = studentsQueryKey(userId);
      await queryClient.cancelQueries({ queryKey: key });
      const previousStudents = queryClient.getQueryData<Student[]>(key);

      queryClient.setQueryData<Student[]>(key, (old = []) =>
        old.filter((s) => s.id !== studentId),
      );

      return { previousStudents };
    },
    onError: (_err, _studentId, context) => {
      if (!context) return;
      queryClient.setQueryData(
        studentsQueryKey(userId),
        context.previousStudents,
      );
    },
    onSettled: (_data, _err, studentId) => {
      void queryClient.invalidateQueries({ queryKey: studentsQueryKey(userId) });
      queryClient.removeQueries({
        queryKey: studentVisitsQueryKey(userId, studentId),
      });
    },
  });

  return {
    createStudent,
    updateStudent,
    deleteStudent,
  };
}

export interface RecordVisitInput {
  studentId: string;
  visit_date: string;
  summary: string;
  next_visit_date: string | null;
  current_lesson?: string;
  publication?: string;
}

export interface UpdateVisitInput {
  id: string;
  studentId: string;
  visit_date: string;
  summary: string;
}

export interface DeleteVisitInput {
  id: string;
  studentId: string;
}

export function useStudentVisitMutations() {
  const { user } = useAuth();
  const userId = user?.id;
  const queryClient = useQueryClient();

  const recordVisit = useMutation({
    mutationFn: async (
      input: RecordVisitInput,
    ): Promise<{ visit: StudentVisit; student: Student }> => {
      if (!userId) {
        throw new Error('Usuário não autenticado.');
      }

      const { data: visitData, error: visitError } = await supabase
        .from('student_visits')
        .insert({
          student_id: input.studentId,
          user_id: userId,
          visit_date: input.visit_date,
          summary: input.summary.trim(),
        })
        .select('id, student_id, user_id, visit_date, summary, created_at')
        .single();

      if (visitError) {
        throw visitError;
      }

      // Compute authoritative last_visit_date across all visits for this student
      const { data: latestRows } = await supabase
        .from('student_visits')
        .select('visit_date')
        .eq('user_id', userId)
        .eq('student_id', input.studentId)
        .order('visit_date', { ascending: false })
        .limit(1);

      const latestVisitDate =
        latestRows && latestRows.length > 0
          ? (latestRows[0] as { visit_date: string }).visit_date
          : input.visit_date;

      const studentPatch: Record<string, string | null> = {
        last_visit_date: latestVisitDate,
        next_visit_date: input.next_visit_date || null,
      };
      if (input.current_lesson !== undefined) {
        studentPatch.current_lesson = input.current_lesson.trim();
      }
      if (input.publication !== undefined) {
        studentPatch.publication = input.publication.trim();
      }

      const { data: studentData, error: studentError } = await supabase
        .from('students')
        .update(studentPatch)
        .eq('id', input.studentId)
        .eq('user_id', userId)
        .select(
          'id, user_id, name, phone, address, publication, current_lesson, next_visit_date, last_visit_date, status, notes, created_at',
        )
        .single();

      if (studentError) {
        throw studentError;
      }

      return {
        visit: visitData as StudentVisit,
        student: studentData as Student,
      };
    },
    onMutate: async (input) => {
      const sKey = studentsQueryKey(userId);
      const vKey = studentVisitsQueryKey(userId, input.studentId);

      await Promise.all([
        queryClient.cancelQueries({ queryKey: sKey }),
        queryClient.cancelQueries({ queryKey: vKey }),
      ]);

      const previousStudents = queryClient.getQueryData<Student[]>(sKey);
      const previousVisits = queryClient.getQueryData<StudentVisit[]>(vKey);

      const optimisticVisit: StudentVisit = {
        id: generateTempId('temp-visit'),
        student_id: input.studentId,
        user_id: userId ?? '',
        visit_date: input.visit_date,
        summary: input.summary.trim(),
        created_at: new Date().toISOString(),
      };

      const nextVisits = sortVisitsDesc([
        optimisticVisit,
        ...(previousVisits ?? []),
      ]);
      queryClient.setQueryData<StudentVisit[]>(vKey, nextVisits);

      queryClient.setQueryData<Student[]>(sKey, (old = []) =>
        old.map((s) => {
          if (s.id !== input.studentId) return s;
          const nextLastVisit =
            !s.last_visit_date || input.visit_date > s.last_visit_date
              ? input.visit_date
              : s.last_visit_date;
          return {
            ...s,
            last_visit_date: nextLastVisit,
            next_visit_date: input.next_visit_date || null,
            current_lesson:
              input.current_lesson !== undefined
                ? input.current_lesson.trim()
                : s.current_lesson,
            publication:
              input.publication !== undefined
                ? input.publication.trim()
                : s.publication,
          };
        }),
      );

      return {
        previousStudents,
        previousVisits,
        studentId: input.studentId,
        optimisticVisitId: optimisticVisit.id,
      };
    },
    onSuccess: ({ visit, student }, _input, context) => {
      if (!context) return;
      queryClient.setQueryData<StudentVisit[]>(
        studentVisitsQueryKey(userId, context.studentId),
        (old = []) =>
          sortVisitsDesc(
            old.map((v) => (v.id === context.optimisticVisitId ? visit : v)),
          ),
      );
      queryClient.setQueryData<Student[]>(
        studentsQueryKey(userId),
        (old = []) => old.map((s) => (s.id === student.id ? student : s)),
      );
    },
    onError: (_err, _input, context) => {
      if (!context) return;
      queryClient.setQueryData(
        studentsQueryKey(userId),
        context.previousStudents,
      );
      queryClient.setQueryData(
        studentVisitsQueryKey(userId, context.studentId),
        context.previousVisits,
      );
    },
    onSettled: (_data, _err, input) => {
      void queryClient.invalidateQueries({ queryKey: studentsQueryKey(userId) });
      void queryClient.invalidateQueries({
        queryKey: studentVisitsQueryKey(userId, input.studentId),
      });
    },
  });

  const updateVisit = useMutation({
    mutationFn: async (input: UpdateVisitInput): Promise<StudentVisit> => {
      if (!userId) {
        throw new Error('Usuário não autenticado.');
      }

      const { data, error } = await supabase
        .from('student_visits')
        .update({
          visit_date: input.visit_date,
          summary: input.summary.trim(),
        })
        .eq('id', input.id)
        .eq('user_id', userId)
        .select('id, student_id, user_id, visit_date, summary, created_at')
        .single();

      if (error) {
        throw error;
      }

      const { data: latestRows } = await supabase
        .from('student_visits')
        .select('visit_date')
        .eq('user_id', userId)
        .eq('student_id', input.studentId)
        .order('visit_date', { ascending: false })
        .limit(1);

      const latestVisitDate =
        latestRows && latestRows.length > 0
          ? (latestRows[0] as { visit_date: string }).visit_date
          : null;

      await supabase
        .from('students')
        .update({ last_visit_date: latestVisitDate })
        .eq('id', input.studentId)
        .eq('user_id', userId);

      return data as StudentVisit;
    },
    onMutate: async (input) => {
      const sKey = studentsQueryKey(userId);
      const vKey = studentVisitsQueryKey(userId, input.studentId);

      await Promise.all([
        queryClient.cancelQueries({ queryKey: sKey }),
        queryClient.cancelQueries({ queryKey: vKey }),
      ]);

      const previousStudents = queryClient.getQueryData<Student[]>(sKey);
      const previousVisits = queryClient.getQueryData<StudentVisit[]>(vKey);

      const nextVisits = sortVisitsDesc(
        (previousVisits ?? []).map((v) =>
          v.id === input.id
            ? { ...v, visit_date: input.visit_date, summary: input.summary.trim() }
            : v,
        ),
      );
      queryClient.setQueryData<StudentVisit[]>(vKey, nextVisits);

      const latestDate = getLatestVisitDate(nextVisits);
      queryClient.setQueryData<Student[]>(sKey, (old = []) =>
        old.map((s) =>
          s.id === input.studentId ? { ...s, last_visit_date: latestDate } : s,
        ),
      );

      return { previousStudents, previousVisits, studentId: input.studentId };
    },
    onError: (_err, _input, context) => {
      if (!context) return;
      queryClient.setQueryData(
        studentsQueryKey(userId),
        context.previousStudents,
      );
      queryClient.setQueryData(
        studentVisitsQueryKey(userId, context.studentId),
        context.previousVisits,
      );
    },
    onSettled: (_data, _err, input) => {
      void queryClient.invalidateQueries({ queryKey: studentsQueryKey(userId) });
      void queryClient.invalidateQueries({
        queryKey: studentVisitsQueryKey(userId, input.studentId),
      });
    },
  });

  const deleteVisit = useMutation({
    mutationFn: async (input: DeleteVisitInput): Promise<void> => {
      if (!userId) {
        throw new Error('Usuário não autenticado.');
      }

      const { error } = await supabase
        .from('student_visits')
        .delete()
        .eq('id', input.id)
        .eq('user_id', userId);

      if (error) {
        throw error;
      }

      const { data: latestRows } = await supabase
        .from('student_visits')
        .select('visit_date')
        .eq('user_id', userId)
        .eq('student_id', input.studentId)
        .order('visit_date', { ascending: false })
        .limit(1);

      const latestVisitDate =
        latestRows && latestRows.length > 0
          ? (latestRows[0] as { visit_date: string }).visit_date
          : null;

      await supabase
        .from('students')
        .update({ last_visit_date: latestVisitDate })
        .eq('id', input.studentId)
        .eq('user_id', userId);
    },
    onMutate: async (input) => {
      const sKey = studentsQueryKey(userId);
      const vKey = studentVisitsQueryKey(userId, input.studentId);

      await Promise.all([
        queryClient.cancelQueries({ queryKey: sKey }),
        queryClient.cancelQueries({ queryKey: vKey }),
      ]);

      const previousStudents = queryClient.getQueryData<Student[]>(sKey);
      const previousVisits = queryClient.getQueryData<StudentVisit[]>(vKey);

      const nextVisits = (previousVisits ?? []).filter((v) => v.id !== input.id);
      queryClient.setQueryData<StudentVisit[]>(vKey, nextVisits);

      const latestDate = getLatestVisitDate(nextVisits);
      queryClient.setQueryData<Student[]>(sKey, (old = []) =>
        old.map((s) =>
          s.id === input.studentId ? { ...s, last_visit_date: latestDate } : s,
        ),
      );

      return { previousStudents, previousVisits, studentId: input.studentId };
    },
    onError: (_err, _input, context) => {
      if (!context) return;
      queryClient.setQueryData(
        studentsQueryKey(userId),
        context.previousStudents,
      );
      queryClient.setQueryData(
        studentVisitsQueryKey(userId, context.studentId),
        context.previousVisits,
      );
    },
    onSettled: (_data, _err, input) => {
      void queryClient.invalidateQueries({ queryKey: studentsQueryKey(userId) });
      void queryClient.invalidateQueries({
        queryKey: studentVisitsQueryKey(userId, input.studentId),
      });
    },
  });

  return {
    recordVisit,
    updateVisit,
    deleteVisit,
  };
}
