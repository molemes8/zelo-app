# Changelog

Todas as mudanças relevantes deste projeto serão documentadas neste arquivo.

O formato segue o padrão [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e este projeto adota o [Versionamento Semântico (SemVer)](https://semver.org/lang/pt-BR/).

---

## [Não publicado]

### Adicionado
- Documentação completa do repositório em português (`README.md`, guias técnicos e operacionais em `./docs/`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `LICENSE` MIT e templates do GitHub em `./.github/`).
- Comentários explicativos e avisos de segurança em `./.env.example`.

---

## [0.1.0] - 2026-11-27

### Adicionado
- **Layout responsivo para Tablet/Desktop (`>= 768px`):** `Navigation Rail` lateral fixa no padrão Material Design 3 Expressive em substituição automática ao dock flutuante mobile (`bbe76c7`).
- **Módulo de Discursos (`/discursos`, exclusivo `role = 'elder'`):** tabela `public.talks` com RLS, editor *rich text* Tiptap com limpeza de HTML colado do Word, destaque de textos bíblicos e **Modo Livro (Tribuna)** paginado em 1 ou 2 colunas com temas *Marfim*, *Claro* e *Escuro*, ajuste tipográfico e cronômetro integrado (`bbe76c7`).
- **Acompanhamento do Ano de Serviço (600h) e feedbacks de ritmo:** cálculo de saldo e ritmo mensal/anual (`paceFeedback.ts`), gráfico do Ano de Serviço (setembro a agosto) e suporte a perfil pioneiro (`is_pioneer` e `annual_goal_minutes` em `public.profiles`) (`2096adf`).
- **Card de Progresso Compartilhado:** RPC `public.get_couple_progress(p_year_month)` retornando somatórios agregados do mês, créditos LDC e acumulado do Ano de Serviço sem expor notas pessoais (`7a3601d`, `44c0031`).
- **Versão inicial completa do PWA Zelo (`7a3601d`, `58b63e5`):**
  - Autenticação por e-mail/senha via Supabase Auth e cache *offline-first* com TanStack React Query persistido em `localStorage`;
  - Cronômetro persistente (`usePersistentTimer`) sincronizado com `public.active_timers`, lançamentos manuais por categoria (*Convencional*, *Cartas*, *Testemunho público*, *LDC*), histórico em *bottom sheet* e relatório mensal;
  - Programação mensal de metas e dias da semana (`/programacao`);
  - Gestão de estudantes da Bíblia e histórico de visitas (`/estudantes`);
  - Módulo de Pastoreio do grupo e checklist mensal de entrega de relatórios (`/pastoreio`, exclusivo `role = 'elder'`);
  - Manifesto PWA instalável, Service Worker `autoUpdate` (`vite-plugin-pwa`), tema claro/escuro/sistema e configuração de deploy estático (`vercel.json`).

### Alterado
- Identidade visual com paleta azul marinho editorial, ouro champanhe, superfícies *Liquid Glass*, logo oficial, menu flutuante M3 e tipografia `Roboto Flex` + `Plus Jakarta Sans` (`58b63e5`, `4f53ccb`).
- Hierarquia visual do card mensal na `HomePage` com agrupamento da ação de registro manual junto ao cronômetro (`82d0903`).

### Corrigido
- Alinhamento dos nomes das colunas retornadas pela RPC `public.get_couple_progress` com o contrato TypeScript do frontend (`44c0031`).
- Versionamento da `queryKey` do cache de progresso compartilhado (`v2`) e proteção de `formatMinutes` contra valores `NaN` oriundos de cache legado (`288997b`, `e0ce8c0`).
