# Deploy na Vercel e Operação do PWA

O Zelo é compilado como uma aplicação estática (`dist/`) pelo Vite + `vite-plugin-pwa`, pronta para hospedagem gratuita na **Vercel** com suporte nativo a instalação como aplicativo (PWA) em celulares, tablets e computadores.

---

## 1. Como funciona o build de produção

Ao executar `npm run build`, ocorrem duas etapas encadeadas definidas em [`../package.json`](../package.json):

1. **`tsc -b`**: valida rigorosamente os tipos TypeScript (`strict: true`) com base em `tsconfig.app.json` e `tsconfig.node.json`.
2. **`vite build`**:
   - Empacota a aplicação aplicando *manual chunks* configurados em [`../vite.config.ts`](../vite.config.ts) (`react-vendor`, `supabase` e `motion`) e chunks dinâmicos por rota (`SchedulePage`, `StudentsPage`, `ShepherdingPage`, `TalksPage`).
   - Gera automaticamente `manifest.webmanifest`, `sw.js` e o runtime do Workbox para cache de assets estáticos e funcionamento *offline-first*.

---

## 2. Passo a passo de deploy na Vercel

1. Suba o repositório para sua conta no GitHub (garantindo que o arquivo `.env` local **não** foi versionado — ele já está listado no `.gitignore`).
2. Acesse a [Vercel](https://vercel.com/), clique em **Add New… → Project** e importe o repositório `zelo-app`.
3. Confirme as configurações de build (detectadas automaticamente pelo preset **Vite**):
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Na seção **Environment Variables**, adicione as duas variáveis obrigatórias para os ambientes *Production*, *Preview* e *Development*:
   - `VITE_SUPABASE_URL` = URL do seu projeto Supabase
   - `VITE_SUPABASE_ANON_KEY` = chave pública `anon` do seu projeto Supabase
5. Clique em **Deploy**.

> **Importante:** como o Vite injeta variáveis `VITE_*` em **tempo de build**, qualquer alteração posterior em `VITE_SUPABASE_URL` ou `VITE_SUPABASE_ANON_KEY` no painel da Vercel exige um **Redeploy** para surtir efeito.

---

## 3. Papel do `vercel.json` no PWA

Em SPAs com `BrowserRouter`, acessar diretamente uma rota interna como `/programacao` ou `/discursos` exige que o servidor devolva `/index.html`. Porém, uma regra genérica que redirecionasse *tudo* para `/index.html` faria o navegador receber HTML ao requisitar `sw.js` ou `manifest.webmanifest`, quebrando o Service Worker.

Por isso, o arquivo [`../vercel.json`](../vercel.json) utiliza uma expressão regular com *negative lookahead*:

```json
{
  "rewrites": [
    {
      "source": "/((?!assets/|sw\\.js|workbox-.*\\.js|manifest\\.webmanifest|.*\\.(?:png|svg|ico|webp|jpg|jpeg)).*)",
      "destination": "/index.html"
    }
  ]
}
```

Essa regra garante que:
- Bundles JS/CSS em `/assets/`, ícones PNG/SVG/ICO/WebP/JPG, `manifest.webmanifest`, `sw.js` e `workbox-*.js` sejam entregues diretamente como arquivos estáticos;
- Qualquer rota de navegação da SPA (`/`, `/login`, `/programacao`, `/estudantes`, `/pastoreio`, `/discursos`) seja resolvida por `/index.html`.

Caso publique o Zelo em outro provedor estático gratuito (como Cloudflare Pages ou Netlify), replique essa mesma regra de fallback de SPA.

---

## 4. Instalação e atualização do PWA nos dispositivos

### Como instalar como aplicativo (`display: standalone`)
- **iPhone / iPad (Safari):** abra a URL publicada no Safari → toque no botão **Compartilhar** → selecione **Adicionar à Tela de Início**.
- **Android (Chrome / Edge):** abra a URL → toque no menu do navegador (`⋮`) → toque em **Instalar aplicativo** (ou aceite o banner de instalação).
- **Desktop (Chrome / Edge):** clique no ícone de instalação na lateral direita da barra de endereços.

### Ciclo de atualização (`registerType: 'autoUpdate'`)
O `vite-plugin-pwa` está configurado em modo `autoUpdate`. Sempre que um novo deploy é publicado na Vercel:
1. O navegador baixa em segundo plano os novos assets e o novo Service Worker na próxima abertura com internet.
2. O novo código assume automaticamente sem exigir desinstalação do ícone da tela inicial.
