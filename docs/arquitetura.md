# Arquitetura do Sistema

O **Zelo** adota uma arquitetura **SPA/PWA *offline-first* conectada diretamente a um Backend-as-a-Service (Supabase)** e servida estaticamente via **Vercel**. Não há servidor intermediário Node/Express: toda a autorização de dados é imposta diretamente no PostgreSQL por meio de **Row Level Security (RLS)**, triggers e funções `SECURITY DEFINER`.

---

## Diagrama de arquitetura e fluxo de dados

```mermaid
flowchart LR
  subgraph Vercel["Deploy Vercel (Hospedagem Estática)"]
    CDN["Edge CDN (dist/ + assets + ícones PWA)"]
    REWRITE["vercel.json (Rewrites SPA preservando sw.js e manifest)"]
  end

  subgraph Cliente["Cliente PWA (Navegador Mobile / Tablet / Desktop)"]
    SW["Service Worker Workbox (vite-plugin-pwa autoUpdate)"]
    UI["React 19 + Router 7 (AppShell M3: Dock Mobile / Rail Tablet)"]
    TIMER["usePersistentTimer (Reconciliação por Timestamp)"]
    RQ["TanStack React Query 5 (networkMode: offlineFirst)"]
    LS[("localStorage (zelo-rq-cache, zelo-timer-*, zelo-auth-session, zelo-theme)")]
  end

  subgraph Supabase["Supabase (BaaS)"]
    AUTH["Supabase Auth (E-mail/Senha + JWT)"]
    PG["PostgREST + PostgreSQL (10 Tabelas com RLS + is_elder)"]
    RPC["RPC get_couple_progress(p_year_month) (Totais Agregados)"]
  end

  CDN --> SW
  REWRITE --> UI
  SW <--> UI
  UI --> TIMER
  UI --> RQ
  TIMER <--> LS
  RQ <--> LS
  UI <-->|"signInWithPassword / Sessão JWT"| AUTH
  TIMER <-->|"Upsert / Select active_timers"| PG
  RQ <-->|"CRUD autenticado via @supabase/supabase-js"| PG
  RQ <-->|"supabase.rpc('get_couple_progress')"| RPC
```

---

## Camadas da aplicação (`src/`)

| Pasta | Responsabilidade | Arquivos principais |
| :--- | :--- | :--- |
| `src/contexts/` | Estado transversal de autenticação/perfil e tema visual | `AuthContext.tsx`, `ThemeContext.tsx` |
| `src/lib/` | Instância do Supabase, persistência do React Query, cálculos de data/ritmo, categorias e curvas de animação | `supabase.ts`, `queryClient.ts`, `paceFeedback.ts`, `dateUtils.ts`, `categories.ts`, `motion.ts` |
| `src/hooks/` | Camada de acesso a dados, mutações otimistas, sincronização do cronômetro e utilitários de UI | `usePersistentTimer.ts`, `useTimeEntries.ts`, `useStudents.ts`, `useShepherding.ts`, `useGroupReports.ts`, `useTalks.ts` |
| `src/pages/` | Composição das 6 telas principais roteadas pelo `App.tsx` | `LoginPage.tsx`, `HomePage.tsx`, `SchedulePage.tsx`, `StudentsPage.tsx`, `ShepherdingPage.tsx`, `TalksPage.tsx` |
| `src/components/` | Shell de navegação responsivo, modais estilo *bottom sheet* e editor/leitor de discursos | `layout/AppShell.tsx`, `timer/*`, `students/*`, `shepherding/*`, `talks/*`, `common/ZeloLogo.tsx` |
| `src/styles/` | Tokens semânticos Material Design 3 Expressive, tipografia (`Roboto Flex` e `Plus Jakarta Sans`) e superfícies Liquid Glass | `m3-tokens.css`, `../index.css` |
| `src/types/` | Contratos TypeScript alinhados às tabelas e retornos de RPC do PostgreSQL | `database.ts` |

---

## Estratégia Offline-First e persistência local

O Zelo foi projetado para operar em campo mesmo com conexões móveis instáveis, combinando quatro mecanismos no cliente:

1. **Cache do React Query persistido em `localStorage` (`src/lib/queryClient.ts`):**
   - Configura `networkMode: 'offlineFirst'` para `queries` e `mutations`, `staleTime` de **5 minutos** e `gcTime` de **24 horas**.
   - Toda query com status `success` é desidratada (com *debounce* de `400ms`) na chave `zelo-rq-cache` e reidratada sincronamente na inicialização do app.
   - No logout (`signOut`), `clearPersistedQueryCache()` limpa a memória e remove `zelo-rq-cache`.
2. **Cronômetro persistente com reconciliação remota (`src/hooks/usePersistentTimer.ts`):**
   - Mantém o estado `{ startedAt, accumulatedMs, updatedAt }` por usuário na chave `localStorage` `zelo-timer-<userId>`.
   - Como o tempo decorrido é calculado por diferença de carimbo de tempo (`Date.now() - startedAt + accumulatedMs`), o cronômetro não perde precisão quando o iOS ou Android suspende a aba em segundo plano.
   - Nos eventos `visibilitychange`, `focus`, `online` e `storage`, o hook reconcilia o estado local com a tabela `public.active_timers` vencendo sempre o registro com `updatedAt` mais recente (e respeitando números de sequência `mutationSeqRef` para evitar condições de corrida).
3. **Atualizações otimistas nas mutações (`src/hooks/use*.ts`):**
   - Criação, edição e exclusão de registros de tempo, metas, estudantes, famílias, relatórios e visitas atualizam imediatamente o cache local via `onMutate`, com *rollback* automático em `onError` e revalidação em `onSettled`.
4. **Chaves de `localStorage` utilizadas pelo aplicativo:**

| Chave | Módulo | Conteúdo armazenado |
| :--- | :--- | :--- |
| `zelo-auth-session` | `src/lib/supabase.ts` | Sessão JWT e *refresh token* do Supabase Auth |
| `zelo-rq-cache` | `src/lib/queryClient.ts` | Snapshot desidratado das queries bem-sucedidas (expira em 24h) |
| `zelo-timer-<userId>` | `src/hooks/usePersistentTimer.ts` | Estado vivo/pausado do cronômetro do usuário autenticado |
| `zelo-theme` | `src/contexts/ThemeContext.tsx` e `index.html` | Preferência de tema (`system`, `light` ou `dark`) aplicada antes do primeiro *paint* |
| `zelo-talk-reader-font-size` | `src/components/talks/TalkReaderModal.tsx` | Tamanho da fonte no Modo Livro (`16px` a `28px`, padrão `20px`) |
| `zelo-talk-reader-theme` | `src/components/talks/TalkReaderModal.tsx` | Tema de leitura da tribuna (`ivory`, `light` ou `dark`) |

---

## Navegação responsiva e Code-Splitting

- **Adaptação Mobile vs. Tablet/Desktop (`src/components/layout/AppShell.tsx`):**
  - Abaixo de `768px` (`md`), exibe cabeçalho compacto com logo e um **Floating Navigation Dock** inferior translúcido com pílula ativa animada (`motion/react`).
  - A partir de `768px`, oculta o dock inferior e fixa uma **Navigation Rail** lateral à esquerda (`84px` de largura), ampliando a área útil central (`max-w-4xl` / `max-w-5xl`) — ideal para leitura de esboços no tablet.
- **Guardas de rota em duas camadas (`src/App.tsx`):**
  - `RequireAuth` redireciona usuários não autenticados para `/login`.
  - `RequireElder` redireciona usuários cujo `profile.role !== 'elder'` para `/` ao tentarem acessar `/pastoreio` ou `/discursos` (complementando o bloqueio real no banco via `public.is_elder()`).
- **Divisão de pacotes (`src/App.tsx` e `vite.config.ts`):**
  - `LoginPage` e `HomePage` carregam no bundle inicial para abertura instantânea do cronômetro; `SchedulePage`, `StudentsPage`, `ShepherdingPage` e `TalksPage` são carregadas sob demanda via `React.lazy` + `Suspense` (isolando o Tiptap apenas para quem acessa `/discursos`).
  - O Rollup separa dependências estáveis nos chunks `react-vendor` (React, Router, React Query), `supabase` (`@supabase/*`) e `motion` (`motion`).
