# Solução de Problemas (Troubleshooting)

Guia rápido para diagnosticar e corrigir falhas comuns durante a instalação local, autenticação, sincronização ou deploy do **Zelo**.

---

## 1. Banner na tela de login: *"Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env"*

- **Causa:** a flag `isSupabaseConfigured` (`src/lib/supabase.ts`) detectou que as variáveis estão vazias ou ainda contêm os valores de exemplo (`seu-projeto` / `sua-chave`).
- **Como resolver:**
  1. Confirme que você criou o arquivo `.env` na raiz do projeto (e não apenas editou o `.env.example`).
  2. Verifique se os nomes começam exatamente com `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
  3. **Reinicie o servidor Vite** (`Ctrl + C` e `npm run dev`), pois alterações em `.env` não são recarregadas sem reiniciar o processo.
  4. Se o problema ocorrer na **Vercel**, confira **Settings → Environment Variables** e execute um **Redeploy** (variáveis Vite são embutidas durante o `npm run build`).

---

## 2. Erro ao entrar: *"E-mail ainda não confirmado no Supabase Auth."*

- **Causa:** o usuário foi criado no Supabase Auth sem a opção *Auto Confirm User* marcada e o link de confirmação por e-mail não foi aberto.
- **Como resolver:** no painel do Supabase, acesse **Authentication → Users**, clique no usuário criado e selecione **Confirm user** (ou recrie o usuário marcando **Auto Confirm User**).

---

## 3. Erro SQL ou API: *"Não é permitido alterar a função (role) do próprio perfil."*

- **Causa:** tentativa de atualizar a coluna `role` da tabela `public.profiles` a partir de uma requisição autenticada com JWT de usuário (`auth.uid() IS NOT NULL`), bloqueada pelo trigger `prevent_profile_role_change()` e pela policy `profiles_update_own`.
- **Como resolver:** execute o `UPDATE public.profiles SET role = 'elder' WHERE id = '<UUID_DO_USUARIO>';` exclusivamente pelo **SQL Editor** do painel do Supabase.

---

## 4. Promovi minha conta para `elder` no banco, mas as abas "Grupo" e "Discursos" ainda não aparecem

- **Causa:** o React Query persiste as queries bem-sucedidas em `localStorage` (`zelo-rq-cache`) com `staleTime` de 5 minutos e validade de até 24 horas para funcionamento offline.
- **Como resolver:** toque no botão **Sair** (ícone de logout no topo no celular ou na base da Navigation Rail no tablet) e faça login novamente. O `signOut` chama `clearPersistedQueryCache()`, forçando uma nova leitura imediata de `public.profiles`.

---

## 5. Erro `relation "public.profiles" does not exist` ou falha na RPC `get_couple_progress`

- **Causa:** o schema do banco ainda não foi aplicado ou está desatualizado em relação à versão atual do código (por exemplo, falta da tabela `talks` ou das colunas novas da RPC `get_couple_progress`).
- **Como resolver:** abra o **SQL Editor** do Supabase, cole a versão mais recente completa de [`../supabase/schema.sql`](../supabase/schema.sql) e clique em **Run**. Como o script é idempotente, ele atualizará funções, colunas e policies sem apagar seus dados existentes.

---

## 6. O PWA instalado no celular/tablet não exibiu uma atualização recém-publicada

- **Causa:** o Service Worker anterior ainda controla a janela aberta do PWA enquanto baixa a nova versão em segundo plano.
- **Como resolver:**
  1. Com conexão à internet ativa, aguarde alguns segundos na tela inicial do app.
  2. Feche completamente a janela do PWA (remova dos apps recentes do iOS/Android) e abra-o novamente para ativar o novo bundle.

---

## 7. Erro `404 Not Found` ao recarregar a página em `/programacao`, `/estudantes` ou `/discursos`

- **Causa:** hospedagem estática servindo o diretório `dist/` sem regra de fallback de SPA para `/index.html`.
- **Como resolver:** na Vercel, mantenha o arquivo [`../vercel.json`](../vercel.json) na raiz do repositório. Em outros provedores estáticos, adicione uma regra de rewrite equivalente apontando rotas de navegação para `/index.html` sem interceptar `/assets/*`, `sw.js`, `workbox-*.js` e `manifest.webmanifest`.
