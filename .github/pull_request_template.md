## Resumo das alterações
Descreva objetivamente o que este Pull Request faz e por quê.

## Issue relacionada
<!-- Ex.: Closes #12 (ou "N/A" se não houver issue aberta) -->

## Tipo de mudança
- [ ] `feat`: Nova funcionalidade
- [ ] `fix`: Correção de bug
- [ ] `refactor`: Refatoração sem mudança de comportamento externo
- [ ] `ui` / `style`: Ajustes visuais, tokens M3 ou animações
- [ ] `docs`: Criação ou atualização de documentação
- [ ] `db`: Alteração em `supabase/schema.sql` (tabelas, funções, RPC ou RLS)

## Como foi testado
Descreva os cenários verificados localmente:
- [ ] `npm run typecheck` executou sem erros
- [ ] `npm run build` compilou o bundle e o PWA sem erros
- [ ] Testado em layout Mobile (`< 768px`) e Tablet/Desktop (`>= 768px`) *(quando aplicável)*
- [ ] Testado nos temas Claro e Escuro *(quando aplicável)*

## Checklist final
- [ ] Meu código segue os padrões TypeScript (`strict`) do projeto
- [ ] Não incluí chaves secretas, arquivos `.env` nem dados pessoais reais (nomes, telefones, UUIDs privados)
- [ ] Caso tenha alterado `supabase/schema.sql`, mantive o script idempotente e com políticas RLS estritas
- [ ] Atualizei a documentação
