# Perguntas Frequentes (FAQ)

Respostas objetivas sobre as regras de funcionamento do **Zelo**, comprovadas diretamente pela implementação atual do repositório.

---

### 1. Por que não existe botão de "Criar conta" na tela de login?
O Zelo foi concebido para uso privado/pessoal. Por isso, a `LoginPage` (`src/pages/LoginPage.tsx`) implementa apenas login com e-mail e senha (`signInWithPassword`). Novos usuários devem ser cadastrados diretamente pelo administrador da instância no painel do Supabase em **Authentication → Users** (consulte [`./instalacao.md`](./instalacao.md)).

---

### 2. Como funciona o cálculo do Ano de Serviço e da meta de 600 horas?
O Ano de Serviço compreende sempre o período de **1º de setembro a 31 de agosto do ano seguinte** (implementado tanto no frontend em `src/lib/dateUtils.ts` / `paceFeedback.ts` quanto no banco na RPC `get_couple_progress`):
- Quando `is_pioneer = true` em `public.profiles`, a aplicação exibe o resumo anual, o gráfico do Ano de Serviço e os indicadores de ritmo (*Adiantado*, *No ritmo*, *Atenção*, *Atrasado*, *Muito atrasado* ou *Meta batida*).
- O alvo padrão é `annual_goal_minutes = 36000` (**600 horas**, média de **50h/mês**), mas o valor em minutos pode ser ajustado por usuário na coluna `annual_goal_minutes` da tabela `public.profiles`.

---

### 3. Qual a diferença entre as categorias de tempo e o crédito LDC?
Cada registro em `time_entries` recebe uma das quatro categorias definidas em `src/lib/categories.ts`:
- `convencional` (*Convencional*)
- `cartas` (*Cartas*)
- `testemunho_publico` (*Testemunho público*)
- `ldc` (*LDC (crédito)*)

Todos os minutos contam para o progresso total do mês e do Ano de Serviço, mas a função `splitFieldAndLdcMinutes` separa automaticamente **horas de campo** das **horas de crédito LDC** tanto no relatório mensal (`MonthlyReportSheet`) quanto no card de progresso do casal.

---

### 4. O que aparece no Card de Progresso do Casal? Ele expõe minhas anotações?
Não expõe nenhuma anotação. O componente `CoupleProgressCard` consome a RPC `public.get_couple_progress(p_year_month)`, que retorna **apenas somatórios numéricos** (total do mês, total LDC do mês, acumulado do Ano de Serviço e status de pioneiro) para os perfis existentes em `public.profiles` daquela instância Supabase. Observações (`notes`), estudantes, famílias e discursos permanecem 100% isolados por usuário via RLS.

---

### 5. Por que as abas "Grupo" (`/pastoreio`) e "Discursos" (`/discursos`) não aparecem para mim?
Esses dois módulos exigem `role = 'elder'` na tabela `public.profiles`. Por segurança, todo novo usuário nasce como `'publisher'` e o banco bloqueia alterações da própria coluna `role` pelo cliente. Para habilitar as abas, execute o comando `UPDATE` no **SQL Editor** do Supabase conforme documentado em [`./instalacao.md`](./instalacao.md) e refaça o login no app.

---

### 6. O cronômetro continua contando se eu bloquear a tela do celular ou ficar sem internet?
Sim. O hook `usePersistentTimer` grava o timestamp exato de início (`startedAt`) no `localStorage` do aparelho e calcula o tempo decorrido comparando o relógio atual (`Date.now()`) com `startedAt`. Assim, mesmo que o sistema operacional congele a aba em segundo plano ou não haja conexão móvel, o tempo real é preservado e sincronizado com a tabela `active_timers` assim que o sinal voltar.

---

### 7. Quando uma família entra no filtro "Precisam de visita" em Pastoreio?
De acordo com a função `needsShepherdVisit` em `src/pages/ShepherdingPage.tsx`, uma família é sinalizada automaticamente quando ocorre qualquer uma destas condições:
1. Ainda **nunca recebeu visita** registrada (`last_visit_date` nulo);
2. Possui uma **próxima visita agendada** para hoje ou data já vencida (`next_visit_date <= hoje`);
3. A **última visita ocorreu há 8 meses ou mais** (quando não há próxima data agendada).

---

### 8. Posso colar esboços direto do Microsoft Word ou Google Docs no editor de Discursos?
Sim. O editor (`TalkEditorView.tsx` + `talkUtils.ts`) intercepta o HTML colado com `cleanPastedWordHtml`, removendo tags proprietárias, fontes externas e estilos inline pesados, mas preservando títulos, parágrafos, listas, negrito, itálico, sublinhado e marcações de destaque para leitura limpa no **Modo Livro**.
