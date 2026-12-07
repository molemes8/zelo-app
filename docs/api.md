# Camada de Dados, Hooks e RPCs (Supabase)

O Zelo **não possui uma API REST tradicional própria**. Toda comunicação de rede acontece diretamente entre o cliente (`@supabase/supabase-js`) e os serviços **Auth** e **PostgREST / RPC** do Supabase, encapsulada em hooks customizados baseados no **TanStack React Query**.

---

## 1. Cliente Supabase e Autenticação

- **Inicialização (`src/lib/supabase.ts`):**
  - Lê `import.meta.env.VITE_SUPABASE_URL` e `import.meta.env.VITE_SUPABASE_ANON_KEY`.
  - Expõe a flag `isSupabaseConfigured` (que valida se as variáveis existem e não contêm os placeholders `seu-projeto` ou `sua-chave`). Caso não esteja configurado, a tela de login exibe um banner orientativo sem quebrar a renderização.
  - Configura `persistSession: true`, `autoRefreshToken: true`, `detectSessionInUrl: false` e `storageKey: 'zelo-auth-session'`.
- **Operações de Auth (`src/contexts/AuthContext.tsx`):**
  - `supabase.auth.getSession()` e `supabase.auth.onAuthStateChange(...)` para hidratação e escuta reativa da sessão.
  - `supabase.auth.signInWithPassword({ email, password })` para login.
  - `supabase.auth.signOut()` seguido de `clearPersistedQueryCache()` para limpeza integral dos dados em cache no dispositivo.
  - Query `['profile', user?.id]` buscando `id, display_name, role, is_pioneer, annual_goal_minutes, created_at` em `public.profiles`.

---

## 2. RPC PostgreSQL: `get_couple_progress`

Única *Remote Procedure Call* do sistema, declarada em [`../supabase/schema.sql`](../supabase/schema.sql) e consumida em `src/hooks/useTimeEntries.ts` (`useCoupleProgress`).

### Assinatura e chamada no cliente

```ts
const { data, error } = await supabase.rpc('get_couple_progress', {
  p_year_month: yearMonth, // Formato obrigatório: 'YYYY-MM' (ex.: '2026-11')
});
```

### Contrato de retorno (`CoupleProgressRow[]`)

| Coluna | Tipo SQL | Tipo TS | Descrição |
| :--- | :--- | :--- | :--- |
| `user_id` | `uuid` | `string` | Identificador do perfil em `public.profiles` |
| `display_name` | `text` | `string` | Nome de exibição configurado no perfil |
| `is_me` | `boolean` | `boolean` | `true` quando `user_id = auth.uid()` |
| `is_pioneer` | `boolean` | `boolean` | Indica se o usuário acompanha meta anual de pioneiro |
| `annual_goal_minutes` | `integer` | `number` | Meta anual em minutos (ex.: `36000` = 600h) |
| `month_total_minutes` | `integer` | `number` | Soma total de `duration_minutes` no mês `p_year_month` (todas as categorias) |
| `month_ldc_minutes` | `integer` | `number` | Soma de `duration_minutes` no mês apenas para `category = 'ldc'` |
| `service_year_minutes` | `integer` | `number` | Acumulado do Ano de Serviço até o fim do mês consultado |

### Regras de negócio e segurança da RPC
- **Validação:** retorna vazio caso `auth.uid()` seja nulo e lança exceção caso `p_year_month` não respeite a regex `^\d{4}-\d{2}$`.
- **Cálculo do Ano de Serviço:** meses de setembro (`09`) a dezembro (`12`) iniciam o Ano de Serviço em `01/09` do mesmo ano até `31/08` do ano seguinte; meses de janeiro (`01`) a agosto (`08`) iniciam em `01/09` do ano anterior até `31/08` do ano corrente.
- **Privacidade:** por ser `SECURITY DEFINER`, agrega somatórios de todos os registros de `public.profiles` da instância (concebida para uma instância privada compartilhada pelo casal), sem expor `notes`, datas individuais ou tabelas de estudantes/pastoreio/discursos.

---

## 3. Mapa de Hooks e Operações PostgREST por Domínio

| Hook / Arquivo | Tabelas / RPC acessadas | Query Keys principais | Operações realizadas |
| :--- | :--- | :--- | :--- |
| `usePersistentTimer` (`src/hooks/usePersistentTimer.ts`) | `active_timers` | Estado local + `localStorage` (`zelo-timer-<uid>`) | `SELECT` inicial/reconciliação por `user_id` e `UPSERT` (`onConflict: 'user_id'`) ao iniciar, pausar ou resetar. |
| `useTimeEntries` (`src/hooks/useTimeEntries.ts`) | `time_entries`, `monthly_schedules`, `student_visits`, RPC `get_couple_progress` | `['time_entries', uid, ym]`, `['service_year_entries', uid, sy]`, `['monthly_schedule', uid, ym]`, `['monthly_studies_count', uid, ym]`, `['couple_progress', 'v2', uid, ym]` | Listagem mensal e anual, contagem distinta de `student_id` visitados no mês, CRUD otimista de registros de tempo e `UPSERT`/`DELETE` de metas mensais. |
| `useStudents` (`src/hooks/useStudents.ts`) | `students`, `student_visits` | `['students', uid]`, `['student_visits', uid, studentId]` | CRUD de estudantes e registro/edição/exclusão de visitas com recálculo automático de `last_visit_date` e atualização de `current_lesson` / `next_visit_date`. |
| `useShepherding` (`src/hooks/useShepherding.ts`) | `shepherd_families`, `shepherd_visits` | `['shepherd_families', uid]`, `['shepherd_visits', uid, familyId]` | Habilitado apenas quando `profile.role === 'elder'`. CRUD de famílias e visitas de pastoreio com sincronização automática da data da última visita na família. |
| `useGroupReports` (`src/hooks/useGroupReports.ts`) | `group_report_checks` | `['group_report_checks', uid, ym]` | Habilitado apenas para `elder`. Lista e alterna (`UPSERT` em `owner_id,year_month,member_key`) o status `submitted` dos relatórios mensais dos membros do grupo. |
| `useTalks` (`src/hooks/useTalks.ts`) | `talks` | `['talks', uid]` | Habilitado apenas para `elder`. Listagem ordenada por `updated_at DESC`, criação, salvamento do esboço HTML e exclusão de discursos. |
