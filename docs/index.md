# Documentação do Zelo

Bem-vindo à documentação técnica e operacional do **Zelo**, um Progressive Web App (PWA) *offline-first* construído com React 19, TypeScript, Tailwind CSS 4 e Supabase para controle pessoal de tempo de pregação, metas do Ano de Serviço, estudos bíblicos, pastoreio e discursos.

Para uma visão resumida e início rápido, consulte o [`README.md` na raiz do repositório](../README.md).

---

## Mapa da documentação

### Visão técnica e arquitetura
- [**Arquitetura e Estratégia Offline-First**](./arquitetura.md) — Fluxo completo entre Cliente PWA, cache local, Supabase e Vercel (com diagrama Mermaid), responsividade mobile/tablet e *code-splitting*.
- [**Banco de Dados e Políticas RLS**](./banco-de-dados.md) — Diagrama Entidade-Relacionamento (Mermaid), dicionário das 10 tabelas PostgreSQL, triggers de segurança e matriz de Row Level Security.
- [**Camada de Dados, Hooks e RPCs**](./api.md) — Integração direta com Supabase Auth, consultas PostgREST por domínio, chaves de cache React Query e contrato da RPC `get_couple_progress`.
- [**Decisões de Arquitetura (ADRs)**](./decisoes.md) — Justificativas técnicas comprovadas no código-fonte (BaaS sem backend intermediário, cronômetro híbrido, dupla guarda de Ancião, editor Tiptap e pontos de adaptação para forks).

### Guias operacionais e suporte
- [**Instalação Local e Setup do Supabase**](./instalacao.md) — Configuração passo a passo do ambiente Node.js, variáveis `.env`, execução do [`schema.sql`](../supabase/schema.sql), criação de usuários e promoção para perfil Ancião.
- [**Deploy na Vercel e Operação do PWA**](./deploy.md) — Publicação na Vercel, regras de rewrite do [`vercel.json`](../vercel.json), ciclo de atualização do Service Worker e instalação em dispositivos móveis.
- [**Perguntas Frequentes (FAQ)**](./faq.md) — Respostas diretas sobre regras de negócio (Ano de Serviço, perfil pioneiro, card do casal, uso offline e perfis de acesso).
- [**Solução de Problemas (Troubleshooting)**](./solucao-de-problemas.md) — Diagnóstico e correção dos erros mais comuns de variáveis de ambiente, autenticação, cache local e permissões RLS.
- [**Guia de Capturas e Mídia (`assets/`)**](./assets/README.md) — Padrão de nomes e dimensões para screenshots e GIFs demonstrativos.

---

## Perfis de usuário no sistema

O Zelo opera com dois níveis de permissão controlados na tabela `public.profiles` (coluna `role`) e validados tanto na interface quanto no banco de dados:

| Perfil (`role`) | Rotas liberadas | Módulos e recursos |
| :--- | :--- | :--- |
| `publisher` *(padrão)* | `/`, `/programacao`, `/estudantes` | Cronômetro persistente, lançamentos manuais, relatório mensal (com separação LDC), card do casal, metas mensais/anuais (pioneiro `is_pioneer = true`) e gestão de estudantes da Bíblia. |
| `elder` *(Ancião)* | Todas as anteriores + `/pastoreio`, `/discursos` | Todos os recursos de publicador/pioneiro, acrescidos da gestão de famílias/visitas de pastoreio, checklist mensal de relatórios do grupo e editor de discursos com Modo Livro para a tribuna. |
