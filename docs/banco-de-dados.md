# Banco de Dados e Políticas RLS

Todo o modelo relacional do Zelo está declarado de forma **idempotente** em [`../supabase/schema.sql`](../supabase/schema.sql) para PostgreSQL no Supabase. Todas as 10 tabelas residem no schema `public`, possuem **Row Level Security (RLS)** habilitado e cascata de exclusão (`ON DELETE CASCADE`) vinculada a `auth.users`.

---

## Diagrama Entidade-Relacionamento (ER)

```mermaid
erDiagram
  profiles ||--o| active_timers : "user_id (1:1)"
  profiles ||--o{ time_entries : "user_id"
  profiles ||--o{ monthly_schedules : "user_id"
  profiles ||--o{ students : "user_id"
  profiles ||--o{ student_visits : "user_id"
  students ||--o{ student_visits : "student_id"
  profiles ||--o{ shepherd_families : "owner_id (elder)"
  profiles ||--o{ shepherd_visits : "owner_id (elder)"
  shepherd_families ||--o{ shepherd_visits : "family_id"
  profiles ||--o{ group_report_checks : "owner_id (elder)"
  profiles ||--o{ talks : "owner_id (elder)"

  profiles {
    uuid id PK "FK -> auth.users.id"
    text display_name
    text role "publisher | elder"
    boolean is_pioneer
    integer annual_goal_minutes "padrao 36000 (600h)"
    timestamptz created_at
  }

  active_timers {
    uuid user_id PK "FK -> profiles.id"
    timestamptz started_at
    bigint accumulated_ms
    timestamptz updated_at
  }

  time_entries {
    uuid id PK
    uuid user_id FK
    date entry_date
    integer duration_minutes
    text source "timer | manual"
    text category "convencional | cartas | testemunho_publico | ldc"
    text notes
    timestamptz created_at
  }

  monthly_schedules {
    uuid id PK
    uuid user_id FK
    text year_month "YYYY-MM (unico por usuario)"
    integer goal_minutes
    date_array planned_dates
    timestamptz updated_at
  }

  students {
    uuid id PK
    uuid user_id FK
    text name
    text phone
    text address
    text publication
    text current_lesson
    date next_visit_date
    date last_visit_date
    text status "active | paused | archived"
    text notes
    timestamptz created_at
  }

  student_visits {
    uuid id PK
    uuid student_id FK
    uuid user_id FK
    date visit_date
    text summary
    timestamptz created_at
  }

  shepherd_families {
    uuid id PK
    uuid owner_id FK
    text family_name
    text members_names
    text phone
    text address
    text priority "normal | attention | urgent"
    date last_visit_date
    date next_visit_date
    text notes
    timestamptz created_at
  }

  shepherd_visits {
    uuid id PK
    uuid family_id FK
    uuid owner_id FK
    date visit_date
    text companion
    text summary
    timestamptz created_at
  }

  group_report_checks {
    uuid id PK
    uuid owner_id FK
    text year_month "YYYY-MM"
    text member_key
    text member_name
    boolean submitted
    timestamptz updated_at
  }

  talks {
    uuid id PK
    uuid owner_id FK
    text title
    text theme
    text talk_type "publico | meio_semana | parte | outro"
    integer duration_minutes
    date scheduled_date
    text content_html
    timestamptz created_at
    timestamptz updated_at
  }
```

---

## Dicionário de tabelas (`public`)

### Módulos gerais (`publisher` e `elder`)

1. **`profiles`** — Perfil estendido 1:1 com `auth.users`.
   - `role`: restrito por `CHECK (role IN ('elder', 'publisher'))`, padrão `'publisher'`.
   - `is_pioneer`: habilita métricas e gráficos do Ano de Serviço na interface (`default false`).
   - `annual_goal_minutes`: alvo anual em minutos (`default 36000`, equivalente a 600 horas, `CHECK >= 0`).
2. **`active_timers`** — Estado sincronizado do cronômetro ativo ou pausado (1 linha por `user_id`), com `accumulated_ms >= 0` e `started_at` nulo quando pausado/zerado.
3. **`time_entries`** — Registros consolidados de atividade (`duration_minutes > 0`), origem (`'timer'` ou `'manual'`) e categoria (`'convencional'`, `'cartas'`, `'testemunho_publico'` ou `'ldc'`). Índice: `idx_time_entries_user_date (user_id, entry_date)`.
4. **`monthly_schedules`** — Planejamento mensal com restrição única `uq_monthly_schedules_user_month (user_id, year_month)`, formato `YYYY-MM` validado por regex e array `planned_dates date[]`.
5. **`students`** — Cadastro de estudantes da Bíblia com `status` (`'active'`, `'paused'`, `'archived'`). Índice: `idx_students_user_status (user_id, status)`.
6. **`student_visits`** — Histórico de visitas vinculadas a um estudante (`student_id`) e ao proprietário (`user_id`). Índice: `idx_student_visits_student_date (student_id, visit_date DESC)`.

### Módulos exclusivos de Ancião (`role = 'elder'`)

7. **`shepherd_families`** — Famílias acompanhadas pelo ancião (`owner_id`), lista textual de membros (`members_names`, separados por vírgula), `priority` (`'normal'`, `'attention'`, `'urgent'`) e datas de última/próxima visita. Índice: `idx_shepherd_families_owner_priority (owner_id, priority)`.
8. **`shepherd_visits`** — Histórico de visitas de pastoreio com campo `companion` (acompanhante) e `summary`. Índice: `idx_shepherd_visits_family_date (family_id, visit_date DESC)`.
9. **`group_report_checks`** — Marcação mensal de entrega de relatórios por membro do grupo, com constraint única `uq_group_report_checks_owner_month_member (owner_id, year_month, member_key)`.
10. **`talks`** — Esboços de discursos com `talk_type` (`'publico'`, `'meio_semana'`, `'parte'`, `'outro'`), `duration_minutes > 0`, `scheduled_date` opcional e conteúdo HTML higienizado (`content_html`). Índice: `idx_talks_owner_updated (owner_id, updated_at DESC)`.

---

## Funções e Triggers do banco

| Objeto | Tipo | Comportamento |
| :--- | :--- | :--- |
| `public.set_updated_at()` | Trigger Function | Atualiza `new.updated_at = now()` em `BEFORE UPDATE` nas tabelas `active_timers`, `monthly_schedules`, `group_report_checks` e `talks`. |
| `public.handle_new_user()` | Trigger Function (`SECURITY DEFINER`) | Disparada em `AFTER INSERT ON auth.users`; cria automaticamente o registro em `public.profiles` com `role = 'publisher'` e `display_name` extraído de `raw_user_meta_data->>'display_name'` ou do prefixo do e-mail. |
| `public.prevent_profile_role_change()` | Trigger Function (`SECURITY DEFINER`) | Disparada em `BEFORE UPDATE ON public.profiles`; bloqueia qualquer alteração em `role` quando `auth.uid() IS NOT NULL` (requisições via API cliente), permitindo promoção apenas via SQL Editor / `service_role`. |
| `public.is_elder()` | Helper SQL (`SECURITY DEFINER`) | Retorna `true` se o `auth.uid()` autenticado possui `role = 'elder'` em `public.profiles`. Permissão `EXECUTE` revogada de `public` e concedida apenas a `authenticated`. |
| `public.get_couple_progress(p_year_month text)` | RPC (`SECURITY DEFINER`) | Retorna totais agregados mensais, créditos LDC e acumulado do Ano de Serviço para os perfis cadastrados, sem expor notas nem registros individuais. Detalhes em [`./api.md`](./api.md). |

---

## Matriz de Políticas RLS (`authenticated`)

Nenhum acesso anônimo (`anon`) é permitido nas tabelas. Para usuários autenticados (`to authenticated`):

| Tabela | Policy | Operações | Regra `USING` / `WITH CHECK` |
| :--- | :--- | :--- | :--- |
| `profiles` | `profiles_select_own` / `profiles_update_own` | `SELECT`, `UPDATE` | `id = auth.uid()` e, no `UPDATE`, exige que `role` permaneça idêntico ao valor atual no banco. Não há `INSERT` nem `DELETE` direto pelo cliente. |
| `active_timers` | `active_timers_all_own` | `ALL` | `user_id = auth.uid()` |
| `time_entries` | `time_entries_all_own` | `ALL` | `user_id = auth.uid()` |
| `monthly_schedules` | `monthly_schedules_all_own` | `ALL` | `user_id = auth.uid()` |
| `students` | `students_all_own` | `ALL` | `user_id = auth.uid()` |
| `student_visits` | `student_visits_all_own` | `ALL` | `user_id = auth.uid()` + verificação `EXISTS` garantindo que `student_id` também pertence a `auth.uid()`. |
| `shepherd_families` | `shepherd_families_elder_own` | `ALL` | `owner_id = auth.uid() AND public.is_elder()` |
| `shepherd_visits` | `shepherd_visits_elder_own` | `ALL` | `owner_id = auth.uid() AND public.is_elder()` + `EXISTS` confirmando que `family_id` pertence ao mesmo `owner_id`. |
| `group_report_checks` | `group_report_checks_elder_own` | `ALL` | `owner_id = auth.uid() AND public.is_elder()` |
| `talks` | `talks_elder_own` | `ALL` | `owner_id = auth.uid() AND public.is_elder()` |
