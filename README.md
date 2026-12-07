# Zelo

PWA *offline-first* para controle pessoal de tempo de pregação, planejamento mensal e anual (Ano de Serviço), acompanhamento de estudantes da Bíblia e ferramentas dedicadas para anciãos (pastoreio do grupo e preparação/apresentação de discursos em Modo Livro). O Zelo resolve a fragmentação de anotações manuais ao unificar cronômetro resiliente, metas de ritmo e histórico sincronizado em nuvem com privacidade estrita por usuário via Row Level Security (RLS).

![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-1E3A5F?style=flat-square)
![React 19](https://img.shields.io/badge/React-19.0-61DAFB?style=flat-square&logo=react&logoColor=0B1522)
![TypeScript 5.7](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite 6](https://img.shields.io/badge/Vite-6.2-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4.0-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_RLS-3ECF8E?style=flat-square&logo=supabase&logoColor=0B1522)
![PWA](https://img.shields.io/badge/PWA-Offline--First-C5A059?style=flat-square)

---

## Demonstração

As capturas de tela e GIFs demonstrativos ficam centralizados em [`./docs/assets/`](./docs/assets/README.md).

<!-- TODO: confirmar — adicione as capturas reais em ./docs/assets/ conforme o guia ./docs/assets/README.md e descomente a tabela abaixo:
| Início e Cronômetro (Mobile) | Modo Livro / Tribuna (Tablet) | Fluxo de Metas (GIF) |
| :---: | :---: | :---: |
| ![Tela inicial no celular](./docs/assets/home-mobile.png) | ![Modo Livro no tablet](./docs/assets/discursos-modo-livro-tablet.png) | ![Demonstração de uso](./docs/assets/demo-fluxo.gif) |
-->

- **Mobile (`< 768px`):** barra superior compacta e *Floating Navigation Dock* inferior em estilo Material Design 3 Expressive / Liquid Glass.
- **Tablet e Desktop (`>= 768px`):** *Navigation Rail* lateral fixa e leitor paginado em tela cheia para uso na tribuna.

---

## Funcionalidades principais

### Perfil Publicador / Pioneiro (`role = 'publisher'` ou `'elder'`)
- **Cronômetro persistente e híbrido:** iniciar, pausar, retomar e finalizar sessões com persistência imediata em `localStorage` e reconciliação automática com o Supabase (`active_timers`) ao retomar foco ou conexão.
- **Registros e categorias de atividade:** lançamentos via cronômetro ou manuais classificados em *Convencional*, *Cartas*, *Testemunho público* e *LDC (crédito)*, com separação automática entre horas de campo e crédito LDC no relatório mensal.
- **Programação mensal e Ano de Serviço:** metas mensais (atalhos de 15h, 30h, 50h ou valor livre), seleção de dias planejados da semana, cálculo diário de ritmo e acompanhamento da meta anual de pioneiro (padrão 600h, setembro a agosto).
- **Progresso compartilhado (casal):** card resumo com totais agregados do mês e do Ano de Serviço via RPC segura (`get_couple_progress`), sem expor anotações pessoais.
- **Estudantes da Bíblia:** cadastro de estudantes (*ativos*, *pausados*, *arquivados*), publicação/lição atual, agendamento de próxima visita com alertas de atraso e histórico de visitas.

### Módulos exclusivos para Ancião (`role = 'elder'`)
- **Pastoreio do grupo:** gestão de famílias por prioridade (*normal*, *atenção*, *urgente*), alerta automático de necessidade de visita (data agendada ou mais de 8 meses sem visita), histórico com acompanhante e checklist mensal de entrega de relatórios do grupo.
- **Discursos e Modo Livro (Tribuna):** editor *rich text* (Tiptap) com higienização automática de textos colados do Word, destaque para textos bíblicos e **Modo Livro** paginado em 1 ou 2 colunas, temas de leitura (*Marfim*, *Claro*, *Escuro*), ajuste de fonte e cronômetro integrado.

---

## Tecnologias utilizadas

| Camada | Tecnologia | Papel no projeto |
| :--- | :--- | :--- |
| Frontend & Build | React 19, TypeScript 5.7, Vite 6 | SPA tipada (`strict`) com *code-splitting* por rota e por vendor |
| Roteamento & Estado | React Router DOM 7.2, TanStack React Query 5.66 | Guardas de rota e estado assíncrono `offlineFirst` com cache local de 24h |
| Estilização & UI | Tailwind CSS 4, Tokens M3 Expressive, Motion 12, Lucide | Design system responsivo com tema claro/escuro/sistema |
| Editor Rich Text | Tiptap 3.35 (`starter-kit`, `highlight`, `underline`, `placeholder`) | Edição de esboços de discursos e preparação para leitura |
| Backend (BaaS) | Supabase (`@supabase/supabase-js` 2.49) | Autenticação por e-mail/senha, PostgreSQL, RLS estrito e RPC |
| PWA & Deploy | `vite-plugin-pwa` 0.21 (Workbox), Vercel | Manifesto instalável, Service Worker `autoUpdate` e rewrites de SPA |

---

## Pré-requisitos

- **Node.js** `>= 20 LTS` e **npm**
- Uma conta e um projeto (plano gratuito) no [Supabase](https://supabase.com/)

---

## Instalação e execução local

<!-- TODO: confirmar URL pública final do repositório Git para o comando git clone abaixo -->

```bash
# 1. Clone o repositório e acesse a pasta
git clone https://github.com/molemes8/zelo-app.git
cd zelo-app

# 2. Instale as dependências
npm install

# 3. Crie o arquivo .env a partir do exemplo
cp .env.example .env
# (No Windows PowerShell: Copy-Item .env.example .env)
```

4. Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no arquivo `.env`.
5. No painel do Supabase, abra o **SQL Editor**, cole todo o conteúdo de [`./supabase/schema.sql`](./supabase/schema.sql) e execute-o (o script é idempotente).
6. Em **Authentication → Users** no Supabase, crie seu usuário com e-mail e senha (marque *Auto Confirm User* para acesso imediato).
7. Inicie o servidor de desenvolvimento:

```bash
npm run dev
```

### Scripts disponíveis no `package.json`

| Comando | Descrição |
| :--- | :--- |
| `npm run dev` | Inicia o servidor local de desenvolvimento Vite com HMR |
| `npm run build` | Executa a checagem de tipos (`tsc -b`) e gera o bundle de produção + PWA em `dist/` |
| `npm run preview` | Serve localmente o build gerado em `dist/` para homologação |
| `npm run typecheck` | Valida a tipagem TypeScript (`tsc --noEmit`) sem emitir arquivos |

Para detalhes completos de configuração do Supabase, consulte [`./docs/instalacao.md`](./docs/instalacao.md).

---

## Variáveis de ambiente

| Nome | Descrição | Obrigatória? | Exemplo |
| :--- | :--- | :---: | :--- |
| `VITE_SUPABASE_URL` | URL base da API do projeto no Supabase (`Project Settings > API`) | Sim | `https://seu-projeto.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Chave pública anônima (`anon` / `public`) usada pelo cliente com RLS | Sim | `sua-chave-anon-publica` |

> **Segurança:** nunca utilize a chave `service_role` em variáveis `VITE_*`, pois elas são expostas no bundle do navegador.

---

## Exemplos de uso

- **Registrar sessão de campo:** na tela **Início** (`/`), toque em **Iniciar** no cronômetro (mesmo que o aparelho fique sem sinal ou em segundo plano, o tempo é preservado). Ao pausar e tocar em **Finalizar**, escolha a categoria (*Convencional*, *Cartas*, *Testemunho público* ou *LDC*), adicione observações opcionais e salve.
- **Planejar o mês e acompanhar as 600h:** acesse **Metas** (`/programacao`), defina o alvo de horas do mês e marque os dias da semana planejados; o Zelo calcula automaticamente a média diária restante. Para habilitar o painel anual de pioneiro, ajuste `is_pioneer = true` no perfil.
- **Habilitar módulos de Ancião (`Pastoreio` e `Discursos`):** por segurança, nenhum usuário pode alterar o próprio `role` pelo aplicativo. Promova a conta manualmente pelo **SQL Editor** do Supabase:

```sql
update public.profiles
   set role = 'elder',
       display_name = 'João Silva'
 where id = '<UUID_DO_USUARIO>';
```

---

## Estrutura de pastas

```text
zelo-app/
├── .github/                  # Templates de Issues (bug/sugestão) e Pull Request
├── docs/                     # Documentação técnica, operacional e pasta assets/
├── public/                   # Ícones estáticos do PWA (192x192, 512x512, maskable, Apple)
├── src/
│   ├── components/
│   │   ├── common/           # Identidade visual (ZeloLogo)
│   │   ├── layout/           # AppShell responsivo (Top Bar, Dock mobile e Rail tablet)
│   │   ├── shepherding/      # Sheets de famílias, visitas de pastoreio e checklist do grupo
│   │   ├── students/         # Sheets de cadastro, detalhes e visitas de estudantes
│   │   ├── talks/            # Editor Tiptap, Modo Livro (TalkReaderModal) e sanitização HTML
│   │   └── timer/            # Sheets de finalização, lançamento manual, histórico e gráficos
│   ├── contexts/             # AuthContext (sessão/perfil Supabase) e ThemeContext (claro/escuro)
│   ├── hooks/                # Hooks de domínio (React Query + cronômetro persistente)
│   ├── lib/                  # Cliente Supabase, cache React Query, datas, categorias e ritmo
│   ├── pages/                # Telas roteadas (Login, Home, Schedule, Students, Shepherding, Talks)
│   ├── styles/               # Tokens CSS Material Design 3 Expressive (m3-tokens.css)
│   ├── types/                # Interfaces TypeScript espelhando o schema do banco (database.ts)
│   ├── App.tsx               # Provedores globais, rotas e guardas RequireAuth / RequireElder
│   └── main.tsx              # Ponto de entrada React
├── supabase/
│   └── schema.sql            # Schema PostgreSQL completo, triggers, RLS, RPC e GRANTs
├── .env.example              # Modelo documentado de variáveis de ambiente
├── vercel.json               # Regras de rewrite da SPA preservando assets e Service Worker
└── vite.config.ts            # Configuração Vite, Tailwind CSS 4, VitePWA e manualChunks
```

---

## Rotas e endpoints

### Rotas da aplicação (SPA)

| Rota | Página | Acesso | Finalidade |
| :--- | :--- | :--- | :--- |
| `/login` | `LoginPage` | Público | Autenticação por e-mail e senha no Supabase Auth |
| `/` | `HomePage` | `RequireAuth` | Cronômetro, lançamentos manuais, relatório mensal, gráfico anual e card do casal |
| `/programacao` | `SchedulePage` | `RequireAuth` | Definição de meta mensal, dias planejados e resumo do Ano de Serviço |
| `/estudantes` | `StudentsPage` | `RequireAuth` | Cadastro de estudantes da Bíblia e registro de visitas |
| `/pastoreio` | `ShepherdingPage` | `RequireAuth` + `RequireElder` | Famílias do grupo, visitas de pastoreio e checklist mensal de relatórios |
| `/discursos` | `TalksPage` | `RequireAuth` + `RequireElder` | Gestão de esboços no editor Tiptap e apresentação em Modo Livro |

### Camada de dados (Supabase BaaS)

O projeto não utiliza servidor intermediário REST próprio; a comunicação ocorre diretamente via `@supabase/supabase-js` protegido por RLS:
- **Tabelas PostgREST (`public`):** `profiles`, `active_timers`, `time_entries`, `monthly_schedules`, `students`, `student_visits` (acesso individual) e `shepherd_families`, `shepherd_visits`, `group_report_checks`, `talks` (exclusivas `is_elder()`).
- **RPC PostgreSQL:** `public.get_couple_progress(p_year_month)` — retorna somatórios mensais, LDC e acumulado do Ano de Serviço dos perfis cadastrados. Detalhes completos em [`./docs/api.md`](./docs/api.md).

---

## Deploy

O repositório está pronto para deploy estático gratuito na **Vercel** com suporte completo a PWA:

1. Importe o repositório na Vercel (preset **Vite**, comando `npm run build`, diretório de saída `dist`).
2. Cadastre `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` em **Environment Variables**.
3. Publique o projeto — o arquivo [`./vercel.json`](./vercel.json) já garante o roteamento da SPA sem interceptar `sw.js`, `workbox-*.js` ou `manifest.webmanifest`.

Consulte o passo a passo completo e dicas de instalação no celular/tablet em [`./docs/deploy.md`](./docs/deploy.md).

---

## Documentação completa

- [**Índice da Documentação**](./docs/index.md)
- [**Arquitetura e Funcionamento Offline-First**](./docs/arquitetura.md)
- [**Guia de Instalação Local e Setup do Supabase**](./docs/instalacao.md)
- [**Banco de Dados, Diagrama ER e Políticas RLS**](./docs/banco-de-dados.md)
- [**Camada de Dados, Hooks e RPCs (Supabase)**](./docs/api.md)
- [**Deploy na Vercel e Operação do PWA**](./docs/deploy.md)
- [**Registro de Decisões de Arquitetura (ADRs)**](./docs/decisoes.md)
- [**Perguntas Frequentes (FAQ)**](./docs/faq.md)
- [**Solução de Problemas (Troubleshooting)**](./docs/solucao-de-problemas.md)

---

## Como contribuir

Contribuições, correções de bugs e melhorias de documentação são bem-vindas! Antes de abrir uma *Issue* ou *Pull Request*, leia:

- [**Guia de Contribuição (`CONTRIBUTING.md`)**](./CONTRIBUTING.md)
- [**Código de Conduta (`CODE_OF_CONDUCT.md`)**](./CODE_OF_CONDUCT.md)
- [**Histórico de Alterações (`CHANGELOG.md`)**](./CHANGELOG.md)

---

## Licença

Distribuído sob a licença **MIT**. Consulte o arquivo [`./LICENSE`](./LICENSE) para o texto integral.

---

## Autor e contato

**Matheus Lemes**

- GitHub: [https://github.com/molemes8](https://github.com/molemes8)
<!-- TODO: confirmar LinkedIn ou e-mail de contato público, caso deseje exibir -->
