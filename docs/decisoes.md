# Registro de Decisões de Arquitetura (ADRs)

Este documento registra as principais decisões técnicas identificadas diretamente no código-fonte do **Zelo**, explicando o contexto, a solução adotada e suas implicações.

---

## ADR-001: Acesso direto ao Supabase com RLS estrito (sem backend intermediário)

- **Contexto:** o aplicativo precisa autenticar usuários, sincronizar dados estruturados entre dispositivos (celular e tablet) e operar com custo zero de infraestrutura dedicada.
- **Decisão:** conectar a SPA diretamente ao Supabase via `@supabase/supabase-js` usando apenas a chave pública `anon`, delegando toda a segurança de leitura e escrita ao PostgreSQL por meio de **Row Level Security (RLS)** e triggers em [`../supabase/schema.sql`](../supabase/schema.sql).
- **Consequências:**
  - Elimina latência, manutenção e hospedagem de uma API intermediária.
  - Exige disciplina rigorosa nas policies SQL: todas as 10 tabelas verificam `auth.uid()`, e relacionamentos filhos (`student_visits`, `shepherd_visits`) validam com `EXISTS` a posse do registro pai.

---

## ADR-002: Cronômetro híbrido (`localStorage` + tabela `active_timers`) baseado em carimbo de tempo

- **Contexto:** navegadores móveis (especialmente iOS Safari e WebViews de PWA) congelam `setInterval` quando a tela é bloqueada ou o app vai para segundo plano, e o usuário pode iniciar ou pausar o cronômetro em locais sem sinal de internet.
- **Decisão:** em `src/hooks/usePersistentTimer.ts`, gravar imediatamente cada ação em `localStorage` (`zelo-timer-<userId>`) guardando `startedAt` (epoch ms), `accumulatedMs` e `updatedAt`, calculando o tempo exibido sempre por `Date.now() - startedAt + accumulatedMs` e reconciliando de forma assíncrona com `public.active_timers` pelo maior `updatedAt`.
- **Consequências:**
  - Zero perda de contagem quando o sistema operacional suspende o PWA em segundo plano.
  - Continuidade entre dispositivos: um cronômetro iniciado no celular pode ser visualizado ou pausado no tablet assim que houver conexão.

---

## ADR-003: Defesa em profundidade e imutabilidade de `role` para módulos de Ancião

- **Contexto:** os módulos de **Pastoreio** (`/pastoreio`) e **Discursos** (`/discursos`) contêm anotações sensíveis que só devem estar acessíveis a usuários com perfil `role = 'elder'`. Como o cliente usa uma SPA pública, esconder links na interface não é suficiente.
- **Decisão:** aplicar proteção em três níveis:
  1. **UI / Rotas (`src/App.tsx` e `AppShell.tsx`):** oculta os itens de navegação e bloqueia as rotas com o componente `RequireElder`.
  2. **Policies RLS (`public.is_elder()`):** as tabelas `shepherd_families`, `shepherd_visits`, `group_report_checks` e `talks` exigem `owner_id = auth.uid() AND public.is_elder()` diretamente no banco.
  3. **Bloqueio de auto-promoção:** a policy `profiles_update_own` e o trigger `prevent_profile_role_change()` impedem que um usuário autenticado altere sua própria coluna `role` via API cliente.
- **Consequências:** a promoção para `'elder'` só pode ser feita administrativamente no **SQL Editor** do Supabase (onde `auth.uid()` é `NULL`).

---

## ADR-004: Editor Tiptap sob demanda com higienização de HTML do Word e Modo Livro

- **Contexto:** esboços de discursos costumam ser redigidos ou copiados de editores externos (como Microsoft Word/Google Docs), que injetam estilos inline pesados, tags proprietárias e fontes incompatíveis com leitura fluida na tribuna.
- **Decisão:** carregar o módulo de discursos via `React.lazy`, utilizar o Tiptap (`StarterKit`, `Highlight`, `Underline`, `Placeholder`) e processar colagens e leituras com `cleanPastedWordHtml` e `sanitizeTalkHtmlForReader` (`src/components/talks/talkUtils.ts`), preservando apenas tags semânticas seguras (`H1`–`H6`, `P`, `UL`, `OL`, `LI`, `BLOCKQUOTE`, `STRONG`, `EM`, `U`, `MARK`, `BR`). Para apresentação, `TalkReaderModal.tsx` pagina o conteúdo em CSS multi-colunas (Modo Livro) com temas dedicados (*Marfim*, *Claro*, *Escuro*) e cronômetro integrado.
- **Consequências:** bundle inicial leve para quem usa apenas o cronômetro na `HomePage` e formatação consistente na tribuna sem risco de injeção de scripts ou quebra de layout.

---

## ADR-005: Escopo de instância privada no Card do Casal e constantes de grupo em forks

- **Contexto:** o Zelo foi originalmente construído para uso privado (`"Zelo • Uso privado"` na tela de login e `"private": true` no `package.json`). Duas escolhas no código refletem esse escopo:
  1. A RPC `public.get_couple_progress(p_year_month)` agrega os minutos de todos os registros existentes em `public.profiles` da instância Supabase (assumindo que apenas os membros do casal possuem conta naquele projeto).
  2. O hook `src/hooks/useGroupReports.ts` define constantes locais (`OVERSEER_HOUSEHOLD_FAMILY` e `OVERSEER_HOUSEHOLD_MEMBERS`) para incluir automaticamente a família do dirigente no topo do checklist mensal de relatórios antes de listar as famílias cadastradas em `shepherd_families`.
- **Consequências para reutilização / forks:**
  - Caso reutilize o projeto para uso próprio, mantenha uma instância Supabase dedicada apenas aos usuários desejados no card compartilhado (ou filtre os IDs na RPC `get_couple_progress`).
  - Caso utilize o módulo de Pastoreio em outro grupo, ajuste ou esvazie as constantes `OVERSEER_HOUSEHOLD_FAMILY` e `OVERSEER_HOUSEHOLD_MEMBERS` em `src/hooks/useGroupReports.ts` (ou cadastre a própria família diretamente na tela de Pastoreio).
