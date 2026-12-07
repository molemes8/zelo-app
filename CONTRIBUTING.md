# Guia de Contribuição

Obrigado pelo interesse em contribuir com o **Zelo**! Este documento reúne o fluxo de trabalho, os padrões técnicos e os cuidados de segurança e privacidade adotados neste repositório.

Ao participar deste projeto, você concorda em respeitar o nosso [**Código de Conduta**](./CODE_OF_CONDUCT.md).

---

## 1. Preparando o ambiente local

1. Certifique-se de ter o **Node.js `>= 20 LTS`** instalado.
2. Siga o passo a passo completo em [`./docs/instalacao.md`](./docs/instalacao.md) para configurar suas variáveis locais no `.env` e aplicar [`./supabase/schema.sql`](./supabase/schema.sql) em um projeto Supabase de desenvolvimento.
3. Antes de codificar, familiarize-se com a organização de camadas e cache *offline-first* em [`./docs/arquitetura.md`](./docs/arquitetura.md).

---

## 2. Fluxo de branches e Pull Requests

1. Crie uma branch descritiva a partir da branch principal:
   - `feat/nome-da-funcionalidade`
   - `fix/descricao-da-correcao`
   - `docs/assunto-documentado`
   - `refactor/escopo-refatorado`
2. Mantenha commits pequenos, atômicos e em português, seguindo o padrão **Conventional Commits** utilizado no histórico do projeto:
   - `feat: adiciona filtro por categoria no histórico`
   - `fix(cronometro): evita duplicação ao reconectar offline`
   - `refactor(home): simplifica hierarquia do card mensal`
   - `ui: ajusta contraste dos chips no modo escuro`
   - `docs: atualiza guia de deploy na Vercel`
3. Preencha todos os itens do [template de Pull Request](./.github/pull_request_template.md), incluindo a atualização da documentação correspondente.

---

## 3. Verificações obrigatórias antes de abrir um PR

Execute localmente os scripts reais do [`./package.json`](./package.json) e garanta que ambos passem sem erros:

```bash
# 1. Validação estrita de tipos TypeScript
npm run typecheck

# 2. Compilação completa de produção + geração dos artefatos PWA
npm run build
```

Se a alteração envolver layout, sheets ou navegação, valide também:
- **Responsividade:** viewport Mobile (`< 768px`, Floating Dock) e Tablet/Desktop (`>= 768px`, Navigation Rail);
- **Temas:** modo Claro e modo Escuro (`zelo-theme`);
- **Resiliência offline:** comportamento com cache do React Query (`networkMode: 'offlineFirst'`).

---

## 4. Diretrizes de Banco de Dados, Segurança e Privacidade

- **Idempotência SQL:** qualquer alteração no banco deve ser refletida em [`./supabase/schema.sql`](./supabase/schema.sql) usando construções idempotentes (`CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, `DROP POLICY IF EXISTS`).
- **Row Level Security (RLS) inegociável:** toda nova tabela deve ter `ENABLE ROW LEVEL SECURITY` e policies restritas a `to authenticated` validando `auth.uid()` (e `public.is_elder()` quando pertencer aos módulos exclusivos de ancião).
- **Zero dados sensíveis ou pessoais:** nunca inclua chaves reais, arquivos `.env`, UUIDs reais de contas, telefones, endereços ou nomes pessoais reais em código, commits, testes, prints ou documentação. Utilize apenas placeholders e dados fictícios.
