# Guia de Instalação Local e Setup do Supabase

Este guia descreve como configurar o **Zelo** do zero em ambiente local, provisionar o banco de dados PostgreSQL no Supabase e configurar os perfis de usuário (`publisher`, `is_pioneer` e `elder`).

---

## 1. Pré-requisitos

- **Node.js** `>= 20 LTS` (verifique com `node -v`)
- **npm** (instalado junto com o Node.js; verifique com `npm -v`)
- **Git** instalado
- Uma conta gratuita no [Supabase](https://supabase.com/)

---

## 2. Clonagem e dependências

<!-- TODO: confirmar URL pública final do repositório Git abaixo -->

```bash
git clone https://github.com/molemes8/zelo-app.git
cd zelo-app
npm install
```

---

## 3. Criação e configuração do projeto no Supabase

1. Acesse o painel do [Supabase](https://supabase.com/dashboard) e clique em **New project**.
2. Escolha um nome (ex.: `zelo-pwa`), defina uma senha forte para o banco PostgreSQL e selecione a região mais próxima (ex.: *South America — São Paulo*).
3. Aguarde o provisionamento concluir e acesse **Project Settings → API**:
   - Copie o valor de **Project URL**.
   - Em **Project API keys**, copie a chave **`anon` (`public`)**.

> **Atenção:** nunca copie a chave `service_role` para o frontend. Ela ignora todas as políticas de Row Level Security (RLS).

---

## 4. Configuração das variáveis de ambiente (`.env`)

Crie o arquivo `.env` na raiz do projeto a partir de [`../.env.example`](../.env.example):

```bash
# Linux / macOS
cp .env.example .env

# Windows (PowerShell)
Copy-Item .env.example .env
```

Edite o arquivo `.env` com as credenciais obtidas no passo anterior:

```dotenv
VITE_SUPABASE_URL=https://seu-id-real.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

---

## 5. Criação das tabelas, triggers, RLS e RPC

1. No painel do Supabase, abra **SQL Editor → New query**.
2. Copie integralmente o conteúdo de [`../supabase/schema.sql`](../supabase/schema.sql) e cole no editor.
3. Clique em **Run**.

O script é **100% idempotente** (`CREATE TABLE IF NOT EXISTS`, `CREATE OR REPLACE FUNCTION`, `DROP POLICY IF EXISTS`) e pode ser reexecutado com segurança sempre que houver atualização de schema.

---

## 6. Criação de usuários e configuração de perfis

Por ser um aplicativo de acesso restrito, o Zelo **não exibe tela pública de auto-cadastro**. As contas devem ser criadas no painel do Supabase:

1. No Supabase, acesse **Authentication → Users → Add user → Create new user**.
2. Informe **Email** e **Password**, marque **Auto Confirm User** e clique em **Create user**.
3. O trigger `on_auth_user_created` criará automaticamente a linha correspondente em `public.profiles` com `role = 'publisher'` e `is_pioneer = false`.

### Ajustes administrativos opcionais (via SQL Editor)

Substitua `<UUID_DO_USUARIO>` pelo **User UID** exibido em **Authentication → Users**:

#### Definir nome de exibição e ativar modo Pioneiro Regular (meta anual de 600h)

```sql
update public.profiles
   set display_name = 'Maria Silva',
       is_pioneer = true,
       annual_goal_minutes = 36000 -- 600 horas (em minutos)
 where id = '<UUID_DO_USUARIO>';
```

#### Promover usuário para Ancião (`Pastoreio` e `Discursos`)

```sql
update public.profiles
   set display_name = 'João Silva',
       role = 'elder'
 where id = '<UUID_DO_USUARIO>';
```

> Caso o usuário já esteja logado no aplicativo quando a promoção for executada, basta clicar em **Sair** e entrar novamente para limpar o cache local do perfil (`zelo-rq-cache`).

---

## 7. Executando e validando localmente

```bash
# Inicia o servidor de desenvolvimento (padrão: http://localhost:5173)
npm run dev

# Verifica a tipagem TypeScript sem gerar arquivos
npm run typecheck

# Gera o build de produção e artefatos PWA na pasta dist/
npm run build

# Testa localmente o pacote de produção compilado
npm run preview
```
