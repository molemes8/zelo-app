-- ============================================================================
-- Zelo PWA — Supabase Schema & Strict Row Level Security (Idempotent)
-- ============================================================================

-- Extensão necessária para gen_random_uuid() em versões antigas do Postgres
create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- Função utilitária de atualização automática de updated_at
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 1. PROFILES
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  role text not null default 'publisher' check (role in ('elder', 'publisher')),
  is_pioneer boolean not null default false,
  annual_goal_minutes integer not null default 36000 check (annual_goal_minutes >= 0),
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists is_pioneer boolean not null default false;

alter table public.profiles
  add column if not exists annual_goal_minutes integer not null default 36000 check (annual_goal_minutes >= 0);

-- Trigger automático ao criar usuário no Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, role)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      split_part(coalesce(new.email, 'Usuário'), '@', 1)
    ),
    'publisher'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Impedir que o próprio usuário altere sua coluna role via API autenticada
-- (Alterações administrativas via SQL Editor / service_role possuem auth.uid() IS NULL)
create or replace function public.prevent_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and new.role is distinct from old.role then
    raise exception 'Não é permitido alterar a função (role) do próprio perfil.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_prevent_role_change on public.profiles;
create trigger trg_profiles_prevent_role_change
  before update on public.profiles
  for each row execute function public.prevent_profile_role_change();

-- ============================================================================
-- 2. ACTIVE TIMERS
-- ============================================================================
create table if not exists public.active_timers (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  started_at timestamptz null,
  accumulated_ms bigint not null default 0 check (accumulated_ms >= 0),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_active_timers_updated_at on public.active_timers;
create trigger trg_active_timers_updated_at
  before update on public.active_timers
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 3. TIME ENTRIES
-- ============================================================================
create table if not exists public.time_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  entry_date date not null,
  duration_minutes integer not null check (duration_minutes > 0),
  source text not null check (source in ('timer', 'manual')),
  category text not null default 'convencional' check (category in ('convencional', 'cartas', 'testemunho_publico', 'ldc')),
  notes text not null default '',
  created_at timestamptz not null default now()
);

alter table public.time_entries
  add column if not exists category text not null default 'convencional'
  check (category in ('convencional', 'cartas', 'testemunho_publico', 'ldc'));

create index if not exists idx_time_entries_user_date
  on public.time_entries (user_id, entry_date);

-- ============================================================================
-- 4. MONTHLY SCHEDULES
-- ============================================================================
create table if not exists public.monthly_schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  year_month text not null check (year_month ~ '^\d{4}-\d{2}$'),
  goal_minutes integer not null default 0 check (goal_minutes >= 0),
  planned_dates date[] not null default '{}',
  updated_at timestamptz not null default now(),
  constraint uq_monthly_schedules_user_month unique (user_id, year_month)
);

drop trigger if exists trg_monthly_schedules_updated_at on public.monthly_schedules;
create trigger trg_monthly_schedules_updated_at
  before update on public.monthly_schedules
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 5. STUDENTS
-- ============================================================================
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  phone text not null default '',
  address text not null default '',
  publication text not null default '',
  current_lesson text not null default '',
  next_visit_date date null,
  last_visit_date date null,
  status text not null default 'active' check (status in ('active', 'paused', 'archived')),
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_students_user_status
  on public.students (user_id, status);

-- ============================================================================
-- 6. STUDENT VISITS
-- ============================================================================
create table if not exists public.student_visits (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  visit_date date not null,
  summary text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_student_visits_student_date
  on public.student_visits (student_id, visit_date desc);

-- ============================================================================
-- 7. SHEPHERD FAMILIES (Exclusivo role = 'elder')
-- ============================================================================
create table if not exists public.shepherd_families (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  family_name text not null,
  members_names text not null default '',
  phone text not null default '',
  address text not null default '',
  priority text not null default 'normal' check (priority in ('normal', 'attention', 'urgent')),
  last_visit_date date null,
  next_visit_date date null,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_shepherd_families_owner_priority
  on public.shepherd_families (owner_id, priority);

-- ============================================================================
-- 8. SHEPHERD VISITS (Exclusivo role = 'elder')
-- ============================================================================
create table if not exists public.shepherd_visits (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.shepherd_families (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  visit_date date not null,
  companion text not null default '',
  summary text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_shepherd_visits_family_date
  on public.shepherd_visits (family_id, visit_date desc);

-- ============================================================================
-- HELPER FUNCTION: public.is_elder()
-- ============================================================================
create or replace function public.is_elder()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'elder'
  );
$$;

revoke all on function public.is_elder() from public;
grant execute on function public.is_elder() to authenticated;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) EM TODAS AS TABELAS
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.active_timers enable row level security;
alter table public.time_entries enable row level security;
alter table public.monthly_schedules enable row level security;
alter table public.students enable row level security;
alter table public.student_visits enable row level security;
alter table public.shepherd_families enable row level security;
alter table public.shepherd_visits enable row level security;

-- 1. Policies: profiles (somente o próprio usuário; role imutável)
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (id = auth.uid());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

-- 2. Policies: active_timers
drop policy if exists "active_timers_all_own" on public.active_timers;
create policy "active_timers_all_own"
  on public.active_timers
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 3. Policies: time_entries
drop policy if exists "time_entries_all_own" on public.time_entries;
create policy "time_entries_all_own"
  on public.time_entries
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 4. Policies: monthly_schedules
drop policy if exists "monthly_schedules_all_own" on public.monthly_schedules;
create policy "monthly_schedules_all_own"
  on public.monthly_schedules
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 5. Policies: students
drop policy if exists "students_all_own" on public.students;
create policy "students_all_own"
  on public.students
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 6. Policies: student_visits
drop policy if exists "student_visits_all_own" on public.student_visits;
create policy "student_visits_all_own"
  on public.student_visits
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (
      select 1
      from public.students s
      where s.id = student_id
        and s.user_id = auth.uid()
    )
  );

-- 7. Policies: shepherd_families (owner_id = auth.uid() AND public.is_elder())
drop policy if exists "shepherd_families_elder_own" on public.shepherd_families;
create policy "shepherd_families_elder_own"
  on public.shepherd_families
  for all
  to authenticated
  using (owner_id = auth.uid() and public.is_elder())
  with check (owner_id = auth.uid() and public.is_elder());

-- 8. Policies: shepherd_visits (owner_id = auth.uid() AND public.is_elder())
drop policy if exists "shepherd_visits_elder_own" on public.shepherd_visits;
create policy "shepherd_visits_elder_own"
  on public.shepherd_visits
  for all
  to authenticated
  using (owner_id = auth.uid() and public.is_elder())
  with check (
    owner_id = auth.uid()
    and public.is_elder()
    and exists (
      select 1
      from public.shepherd_families f
      where f.id = family_id
        and f.owner_id = auth.uid()
    )
  );

-- ============================================================================
-- 9. GROUP REPORT CHECKS (Exclusivo role = 'elder')
-- ============================================================================
create table if not exists public.group_report_checks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  year_month text not null check (year_month ~ '^\d{4}-\d{2}$'),
  member_key text not null,
  member_name text not null,
  submitted boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint uq_group_report_checks_owner_month_member unique (owner_id, year_month, member_key)
);

drop trigger if exists trg_group_report_checks_updated_at on public.group_report_checks;
create trigger trg_group_report_checks_updated_at
  before update on public.group_report_checks
  for each row execute function public.set_updated_at();

alter table public.group_report_checks enable row level security;

drop policy if exists "group_report_checks_elder_own" on public.group_report_checks;
create policy "group_report_checks_elder_own"
  on public.group_report_checks
  for all
  to authenticated
  using (owner_id = auth.uid() and public.is_elder())
  with check (owner_id = auth.uid() and public.is_elder());

-- ============================================================================
-- 10. TALKS (Discursos — Exclusivo role = 'elder')
-- ============================================================================
create table if not exists public.talks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  theme text not null default '',
  talk_type text not null default 'publico' check (talk_type in ('publico', 'meio_semana', 'parte', 'outro')),
  duration_minutes integer not null default 30 check (duration_minutes > 0),
  scheduled_date date null,
  content_html text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_talks_owner_updated
  on public.talks (owner_id, updated_at desc);

drop trigger if exists trg_talks_updated_at on public.talks;
create trigger trg_talks_updated_at
  before update on public.talks
  for each row execute function public.set_updated_at();

alter table public.talks enable row level security;

drop policy if exists "talks_elder_own" on public.talks;
create policy "talks_elder_own"
  on public.talks
  for all
  to authenticated
  using (owner_id = auth.uid() and public.is_elder())
  with check (owner_id = auth.uid() and public.is_elder());

-- ============================================================================
-- RPC: public.get_couple_progress(p_year_month text)
-- Retorna apenas totais agregados do mês e do Ano de Serviço (sem notas/detalhes)
-- ============================================================================
create or replace function public.get_couple_progress(p_year_month text)
returns table (
  user_id uuid,
  display_name text,
  is_me boolean,
  is_pioneer boolean,
  annual_goal_minutes integer,
  month_total_minutes integer,
  month_ldc_minutes integer,
  service_year_minutes integer
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_year integer;
  v_month integer;
  v_month_start date;
  v_month_end date;
  v_sy_start date;
  v_sy_end date;
begin
  if auth.uid() is null then
    return;
  end if;

  if p_year_month !~ '^\d{4}-\d{2}$' then
    raise exception 'Formato inválido para p_year_month (esperado YYYY-MM).';
  end if;

  v_year := split_part(p_year_month, '-', 1)::integer;
  v_month := split_part(p_year_month, '-', 2)::integer;
  v_month_start := make_date(v_year, v_month, 1);
  v_month_end := (v_month_start + interval '1 month' - interval '1 day')::date;

  if v_month >= 9 then
    v_sy_start := make_date(v_year, 9, 1);
    v_sy_end := make_date(v_year + 1, 8, 31);
  else
    v_sy_start := make_date(v_year - 1, 9, 1);
    v_sy_end := make_date(v_year, 8, 31);
  end if;

  return query
  select
    p.id as user_id,
    p.display_name,
    (p.id = auth.uid()) as is_me,
    p.is_pioneer,
    p.annual_goal_minutes,
    coalesce(
      (
        select sum(te.duration_minutes)::integer
        from public.time_entries te
        where te.user_id = p.id
          and te.entry_date >= v_month_start
          and te.entry_date <= v_month_end
      ),
      0
    ) as month_total_minutes,
    coalesce(
      (
        select sum(te.duration_minutes)::integer
        from public.time_entries te
        where te.user_id = p.id
          and te.entry_date >= v_month_start
          and te.entry_date <= v_month_end
          and te.category = 'ldc'
      ),
      0
    ) as month_ldc_minutes,
    coalesce(
      (
        select sum(te.duration_minutes)::integer
        from public.time_entries te
        where te.user_id = p.id
          and te.entry_date >= v_sy_start
          and te.entry_date <= v_month_end
          and te.entry_date <= v_sy_end
      ),
      0
    ) as service_year_minutes
  from public.profiles p
  order by p.created_at asc;
end;
$$;

revoke all on function public.get_couple_progress(text) from public;
grant execute on function public.get_couple_progress(text) to authenticated;

-- ============================================================================
-- PERMISSÕES (GRANTs idempotentes para role authenticated)
-- ============================================================================
grant usage on schema public to authenticated;

grant select, update on public.profiles to authenticated;

grant select, insert, update, delete on
  public.active_timers,
  public.time_entries,
  public.monthly_schedules,
  public.students,
  public.student_visits,
  public.shepherd_families,
  public.shepherd_visits,
  public.group_report_checks,
  public.talks
to authenticated;

grant execute on function public.is_elder() to authenticated;
grant execute on function public.get_couple_progress(text) to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ============================================================================
-- DICA DE ADMINISTRAÇÃO (executar manualmente apenas via SQL Editor):
-- Para promover um dos 2 usuários para 'elder', rode:
--   update public.profiles
--      set role = 'elder', display_name = 'Nome'
--    where id = 'd3bc86ef-62a7-488a-8575-f3fcdef9ca5e';
-- ============================================================================
