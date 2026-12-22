# Roadmap — Klipper Wealth OS

> **Arquivo histórico — não usar como fila de execução ou status vigente.** Consulte o [roadmap único](ROADMAP.md) e o [catálogo do workflow](docs/history/WORKFLOW.md). Evidências, limitações e decisões originais foram preservadas.


> **Consulta histórica:** o acompanhamento consolidado está em [ROADMAP.md](ROADMAP.md). Status e prioridades deste documento refletem a data da análise; confirme no código antes de executar.

**Gerado em:** 2026-07-06
**Auditado em:** 2026-07-27 — as 6 lacunas abaixo foram confirmadas como implementadas
(schema, serviços, endpoints e UI, todas com teste automatizado associado), via leitura
direta do código em `apps/klipper-api` e `apps/klipper-web`. Este documento passa a
funcionar como registro histórico da decisão de produto + mapa de onde cada peça mora
no código, não mais como lista de pendências.
**Base:** resumo de arquitetura/produto do Klipper (monorepo `apps/klipper-web` + `apps/klipper-api` + `apps/quebec-web`, Nuxt 4 + Rails 8)
**Objetivo deste documento:** fechar as 5 lacunas entre o Klipper atual (orçamento/investimento genérico) e o "wealth OS" real que o uso pessoal do Roberto exige — gestão familiar multi-portador, extrato/fatura em PDF, e priorização de dívida.

Este arquivo deve viver na raiz do repo (ou em `docs/`) e ser referenciado no `CLAUDE.md` do projeto, para que qualquer sessão do Claude Code o leia antes de propor mudanças.

## Feature de produto — Método Kakebo

**Estado atual: feature especificada; implementação pendente.** O Kakebo entra
como um ciclo mensal de consciência financeira, complementar ao orçamento por
categoria e à classificação `natureza` já existentes. A especificação completa,
com os quatro pilares, as quatro perguntas obrigatórias e os critérios de aceite,
está em [`docs/KAKEBO.md`](docs/KAKEBO.md).

O primeiro incremento deve criar a persistência do mês Kakebo e o resumo por
pilar no backend antes da tela `/kakebo`. Não usar `localStorage` para dados
financeiros ou respostas de fechamento.

---

## Como usar este roadmap com o Claude Code

O Klipper já passou por 3 reescritas de stack (Streamlit → Next.js → Nuxt/Rails). Isso normalmente não acontece por o Claude Code "não entregar" — acontece quando cada sessão recebe um pedido vago e reinterpreta o problema do zero, sem uma âncora de decisão já tomada. Este roadmap existe para ser essa âncora. Regras de uso:

1. **Uma lacuna por sessão/branch.** Nunca peça "implementa o roadmap inteiro". Cada item abaixo é uma unidade de trabalho fechada, com seu próprio critério de aceite.
2. **Peça um plano antes do código.** Primeiro prompt de cada sessão: *"Antes de escrever código, me mostra o plano: migrations necessárias, endpoints novos/alterados, componentes Vue afetados. Não escreva código ainda."* Só aprove o código depois de revisar esse plano — é o que evita retrabalho tipo as reescritas anteriores.
3. **Aponte para o padrão existente, nunca deixe o Claude Code inventar um novo.** Ex: *"Use o BaseModal e o composable useModal já existentes para este novo modal, não crie um padrão novo."* Mesma lógica para os design tokens (`tokens.css`) e o `JwtService`.
4. **Defina "pronto" com teste, não com "parece que funciona".** Peça que o Claude Code escreva um teste (RSpec no Rails, Vitest no Nuxt) que comprove o critério de aceite antes de considerar o item fechado.
5. **Revise o diff antes de mergear.** Especialmente nos itens 1 e 2 (schema novo) — mudança de modelo de dados é a mais cara de desfazer depois.

As Lacunas 1 a 5 estão implementadas e dependiam umas das outras na ordem **1 → 2 → 3 → 4 → 5** (cada uma estruturava os dados da seguinte). As Lacunas 6 e 7, abertas, são independentes entre si e podem ser executadas em qualquer ordem.

As Lacunas tratam de **capacidade financeira**. A seção "Revisão de UX/produto — 2026-09-16" (UX-R1..UX-R7), logo após a Lacuna 7, trata de **consolidação do frontend** — mesma disciplina de critério de aceite, escopo diferente.

---

## Lacuna 1 — Importação de extrato/fatura em PDF (não só CSV)

**Prioridade:** Alta — é a base de tudo, sem isso o resto do roadmap não tem dado real para trabalhar.

**Estado atual: ✅ Implementado.** Backend: `app/services/pdf_import_service.rb` +
`app/services/pdf_adapters/{registry,base_adapter,itau_extrato_adapter,itau_fatura_adapter}.rb`,
`Api::V1::ImportsController#preview`/`#confirm`. Frontend: `pages/importar.vue` +
`composables/useImport.ts` (`previewFile`/`confirmImport`) — aceita CSV e PDF, com tela
de preview antes de confirmar.

**Necessidade real:** ler PDF de extrato de conta-corrente (Itaú) e fatura de cartão (Itaú Personnalité, Santander, Nubank), cada um com layout diferente.

**Critério de aceite:**
- Upload de PDF → extração de linhas (data, descrição, valor, saldo quando houver) → tela de preview antes de confirmar import (igual ao fluxo de CSV já existente)
- Suporta pelo menos 2 layouts de origem distintos (extrato de conta Itaú + fatura de cartão Itaú) via um padrão de "adapter por instituição" — não um parser único genérico, porque cada banco formata diferente
- Falha de parsing mostra erro claro (linha/página) em vez de importar dado incorreto silenciosamente

**Nota técnica:** cada instituição financeira precisa de um adapter próprio (`ItauExtratoAdapter`, `ItauFaturaAdapter`, `SantanderFaturaAdapter`, `NubankFaturaAdapter`). Resista à tentação de um parser universal — a experiência de campo (esta análise manual) mostrou que os leiautes variam bastante mesmo dentro do mesmo banco (extrato de conta ≠ fatura de cartão).

---

## Lacuna 1.5 — Deduplicação de importação

**Prioridade:** Alta — bloqueia confiar o uso real no Klipper assim que a Lacuna 1 estiver no ar.

**Estado atual: ✅ Implementado.** Migration
`db/migrate/20260707120000_add_dedupe_hash_to_transactions.rb`, cálculo em
`app/services/bank_import/dedupe_hash.rb` (SHA256 de user/conta/data/descrição/valor/tipo),
rejeição em `app/services/bank_import/transaction_writer.rb`. Frontend: tela de resultado
mostra `result.duplicates` ("X duplicata(s) ignorada(s)") em `pages/importar.vue`.

**Necessidade real:** a primeira vez que um extrato/fatura com período sobreposto ao de uma
importação anterior for reimportado, o sistema vai duplicar transação sem esse mecanismo.

**Critério de aceite:**
- Hash único por transação (`data + descrição + valor + conta`) calculado no momento da
  persistência (CSV e PDF)
- `confirm` (Lacuna 1) e o import de CSV rejeitam/ignoram duplicata exata em vez de criar uma
  nova transação silenciosamente
- Não precisa ser sofisticado (sem UI de "revisar duplicatas" nesta fase) — só não duplicar

**Nota técnica:** provável coluna `dedup_hash` (ou índice único calculado) em `transactions`;
verificar antes de criar cada transação nova, tanto no fluxo de CSV quanto no `confirm` do PDF.

---

## Lacuna 2 — Portador (quem gastou) no modelo de dados

**Prioridade:** Alta.

**Estado atual: ✅ Implementado.** Backend: model `app/models/member.rb`, migrations
`create_members`/`add_member_to_transactions` (FK opcional em `transactions`),
`Api::V1::MembersController`, matching automático em `app/services/bank_import/member_matcher.rb`.
Frontend: `pages/portadores.vue` + `ModalNovoMembro.vue`, filtro por portador em
`pages/dashboard.vue` e `pages/relatorios.vue`.

**Necessidade real:** cada lançamento (principalmente os de cartão) precisa carregar um portador.

**Critério de aceite:**
- Nova entidade `portador` (ou `membro_familia`): nome, relação (titular/dependente)
- Cada `transacao` ganha uma FK opcional para `portador` (opcional porque nem toda transação tem portador definido, ex: PIX de conta corrente)
- Import de fatura de cartão (Lacuna 1) já popula o portador automaticamente quando o PDF identifica o nome do titular do cartão (a maioria das faturas já traz isso por seção)
- Relatórios e dashboard podem filtrar por portador

---

## Lacuna 3 — Classificação Fixo × Cartão/Parcelamento × Variável, e Rotineiro × Pontual

**Prioridade:** Média-alta.

**Estado atual: ✅ Implementado.** Backend: migration `add_natureza_to_categories`, enum em
`app/models/category.rb`, cálculo de recorrência em
`app/services/category_recurrence_calculator.rb`, endpoint `natureza_split`. Frontend:
select de natureza em `ModalNovaCategoria.vue`, exibição ("presente em X dos últimos Y
meses") em `BudgetCategoryCard.vue`, gráfico donut fixo × cartão × variável no dashboard.

**Necessidade real:** replicar a lógica validada manualmente nesta análise — separar o que é compromisso fixo (pensão, aluguel, terapia, contas) do que é cartão/parcelamento (alavanca real de ajuste) e do que é variável; e separar o que é rotineiro (aparece na maioria dos meses) do que é pontual (evento isolado, tipo viagem ou quitação de financiamento).

**Critério de aceite:**
- Campo `natureza` na categoria: `fixo` / `cartao_parcelamento` / `variavel`
- Campo calculado `recorrencia` por categoria/lançamento recorrente: `rotineiro` (presente em ≥60% dos últimos N meses) / `ocasional` (30-60%) / `pontual` (<30%) — mesmo critério usado manualmente nesta análise
- Dashboard mostra o split fixo × cartão × variável (equivalente ao gráfico de pizza que já fizemos na planilha)
- Tela de categoria mostra "presente em X dos últimos Y meses" para o usuário decidir se algo é rotina ou não

---

## Lacuna 4 — Reembolso de convênio vinculado ao gasto de terapia

**Prioridade:** Média.

**Estado atual: ✅ Implementado.** Backend: FK `reimbursed_by_category_id` (self-referencing
em `Category`, migration `add_reimbursed_by_category_to_categories`),
`app/services/reimbursement_coverage_calculator.rb`, endpoint `reimbursement_coverage`.
Frontend: `ModalEditarReembolso.vue` (vínculo despesa↔receita), colunas de % de cobertura
em `pages/orcamento.vue`.

**Revisão do alerta (2026-09-15) — ler antes do critério de aceite abaixo.** "Alerta
visual se a cobertura cair muito abaixo da média histórica" **não** é comparação mês a
mês, e não deve voltar a ser. O convênio costuma pagar no mês seguinte ao do gasto, e
confrontar débito e crédito da mesma competência dá a um pagamento atrasado a assinatura
idêntica à de uma glosa — falso-positivo no chip do dashboard, e alarme mascarado no mês
seguinte, quando chegam dois reembolsos. `alert?` acumula os dois lados: os 3 meses
recentes (`ALERT_WINDOW_MONTHS`) contra os anteriores da janela, cada bloco somado antes
de virar razão. `coverage_pct` e `historical_avg_pct` seguem mensais — são números de
exibição, não a base do alerta. O preço aceito é detectar uma glosa real alguns meses
depois, quando ela já se sustenta.

**Necessidade real:** vincular lançamentos de despesa (ex: pagamento a terapeuta) a lançamentos de receita (reembolso do convênio), calculando % de cobertura ao longo do tempo — hoje isso só existe porque foi calculado manualmente na planilha.

**Critério de aceite:**
- Tag/vínculo entre uma categoria de despesa (ex: "Terapia Pedro") e uma categoria de receita (ex: "Reembolso Bradesco")
- Card ou tela mostrando: gasto no período, reembolsado no período, % de cobertura, e alerta visual se a cobertura cair muito abaixo da média histórica

---

## Lacuna 5 — Comparador de custo de dívida entre cartões (priorização de quitação)

**Prioridade:** Baixa-média (evento infrequente, mas de alto impacto quando ocorre — como visto nesta análise com a fatura Itaú Personnalité).

**Estado atual: ✅ Implementado.** Backend: migration `add_debt_fields_to_accounts` (saldo
de fatura, pagamento mínimo, juros rotativo a.m./a.a., IOF projetado em `Account`),
`app/services/debt_ranking_calculator.rb`, endpoint `debt_ranking`. Frontend:
`DebtRankingCard.vue` em `pages/contas.vue`, com simulação "pagando só o mínimo".

**Necessidade real:** dado o saldo em aberto e a taxa de juros do rotativo/parcelamento de cada cartão, ranquear qual quitar primeiro.

**Critério de aceite:**
- Campos por cartão: `saldo_fatura_atual`, `juros_rotativo_am`, `juros_rotativo_aa` (dado que já vem estampado na própria fatura, útil capturar no import da Lacuna 1)
- Tela (ou seção em `/contas`) que ranqueia os cartões por custo do rotativo, do mais caro para o mais barato
- Simulação simples: "se pagar só o mínimo por 1 mês, o saldo sobe para X" — replicando o cálculo que fizemos manualmente para a fatura Itaú

---

## Lacuna 6 — Previsão de fluxo de caixa e runway

**Prioridade:** Média.

**Estado atual: ❌ Não implementado.** Origem: análise de produto de 2026-09-15
(revisão de PM), triada contra o código no mesmo dia. Hoje todo relatório olha para
trás: `monthly`, `natureza_split`, `net_worth_history`. Nenhuma tela responde "com o
que já está lançado, sobra quanto no fim do mês?".

**Necessidade real:** os dados para isso já existem e não estão sendo usados — a
classificação Fixo × Cartão/Parcelamento × Variável (Lacuna 3, implementada) separa o
que é compromisso previsível do que é discricionário, e parcelas futuras de cartão são
lançamentos com `occurred_on` no futuro. A projeção é aritmética sobre isso, não
modelo estatístico: saldo atual + recorrentes previstos − compromissos já lançados.

**Critério de aceite:**
- Projeção de saldo até o fim do mês corrente a partir de dados já lançados, sem inventar
  tendência nem extrapolar média (regra de ouro: matemática ancora)
- A tela deixa explícito o que entrou na conta e o que não entrou — uma projeção que o
  usuário não consegue auditar é narrativa, não número
- Runway (por quantos meses o saldo cobre os compromissos fixos) só entra se houver base
  de fixos confiável; caso contrário fica fora desta fatia

---

## Lacuna 7 — Valor de mercado da carteira (as pontas já existem, falta o fio)

**Prioridade:** Média.

**Estado atual: ❌ Não implementado — mas quase todo o material está pronto.**
`StockQuoteService.fetch(tickers)` existe e está exposto em
`api/v1/quotes_controller.rb:10`. `Investment#current_value(current_price)` e
`#gain_loss(current_price)` existem em `app/models/investment.rb:32-37`. O que falta é
a ligação: o comentário em `investment.rb:9` diz, literalmente, que valor de mercado
"não existe em lugar nenhum do sistema hoje (`current_value`/`gain_loss` dependem de um
`current_price` externo que nenhum controller/service fornece)". `PortfolioService` não
consome cotação.

**Necessidade real:** `pages/investimentos.vue` mostra só `total_cost`. Isso foi
**decisão deliberada** (commit `905d8f1`, registrada nos bugs conhecidos abaixo): sem
`current_price`, não se inventa variação. Esta lacuna é o caminho legítimo para a
variação aparecer — buscar o preço, não fabricá-lo.

**Critério de aceite:**
- `PortfolioService` (ou equivalente) alimenta `current_price` a partir do
  `StockQuoteService`, com tratamento explícito de ticker sem cotação
- A tela distingue "sem cotação disponível" de "variação zero" — o mesmo erro do
  `?? 0` de `orcamento.vue` não pode ser reintroduzido aqui
- Cotação indisponível degrada para o comportamento atual (custo), nunca para um número
  inventado

---

## Revisão de UX/produto — 2026-09-16 (7 pontos)

**Origem:** análise de UX/produto trazida por Roberto em 2026-09-16 (sessão
`2c235661`). Registrada aqui em 2026-09-18 — até então vivia **só** no transcript da
sessão, sem entrada em nenhum documento. Status de cada ponto conferido contra o código
em 2026-09-18.

Ao contrário das Lacunas 1–7, estes não são buracos de capacidade financeira: são itens
de **consolidação** do frontend. O veredito da própria revisão: *"Não vejo necessidade
de redesenho visual amplo; vejo necessidade de consolidar e tornar o sistema mais
previsível."* A ordem de prioridade proposta na origem era textos/localização e
contraste → primitives → matriz de fluxos mobile.

### UX-R1 — Design drift: `style=` inline e CSS repetido entre modais

**Estado atual: ❌ Aberto.** 410 ocorrências de `style="` em 34 arquivos de
`apps/klipper-web` (medido em 2026-09-18).

**Problema:** espaçamento, tipografia e responsividade não têm ponto único de mudança.
É o mesmo defeito que a auditoria registra como ARCH-008 pelo lado do código (template e
CSS scoped duplicados quase byte a byte entre `ModalNovoLancamento` e
`ModalEditarLancamento`).

**Critério de aceite:** primitives consistentes — Button, Field, PageHeader, Card,
EmptyState, DataRow — usando **somente** os tokens de `tokens.css`; os modais de
novo/edição consomem as primitives em vez de repetir CSS.

### UX-R2 — Auditoria de contraste (WCAG)

**Estado atual: ❌ Aberto.** Não medido.

**Problema:** a paleta usa bastante `--t3`/`--t4` sobre fundo escuro — textos
auxiliares, datas, estados vazios e placeholders são os casos de risco. Separado disso:
débito × crédito não pode depender **só** de cor; o texto ou o ícone tem que carregar a
distinção (daltonismo, impressão, modo alto contraste).

**Critério de aceite:** contraste validado nos textos auxiliares contra o fundo real de
cada tela; débito/crédito distinguível sem depender de cor.

### UX-R3 — Textos técnicos expostos ao usuário

**Estado atual: ✅ Resolvido.** Verificado em 2026-09-18: `pages/transacoes.vue` exibe
"Saídas"/"Entradas"; `debit`/`credit` sobrevivem apenas como valor interno de filtro
(`activeFilter`), nunca renderizados.

### UX-R4 — Estados de tela padronizados

**Estado atual: 🟡 Parcial.** O #96 (ARCH-012) corrigiu o caso mais grave — relatório
exibindo `R$ 0,00` no lugar de dado que ainda não chegou — mas a padronização geral não
foi feita.

**Problema:** cada página deveria ter estado explícito e consistente para carregando,
vazio, erro recuperável, sessão expirada e offline. O backend já diferencia parte desses
erros; o frontend pode transformar isso em ação clara ("Tentar novamente", "Entrar
novamente", "Criar primeiro lançamento") em vez de tela ambígua.

**Critério de aceite:** os cinco estados existem e são visualmente distintos em todas as
páginas com dado remoto; nenhum estado nulo renderiza como zero (ver também FIN-004 nos
bugs conhecidos, o mesmo erro no hero do dashboard).

### UX-R5 — Testar mobile por tarefa, não por viewport

**Estado atual: ❌ Aberto.**

**Problema:** conferir que a tela "cabe" em 375px não prova que a **tarefa** se completa
nela. Os fluxos de maior risco são os que combinam sticky header, teclado virtual e
modal.

**Critério de aceite:** matriz curta em 320/375/414 px cobrindo criar lançamento,
editar, excluir em massa, importar PDF, confirmar importação e navegar pelos relatórios.

### UX-R6 — Acessibilidade dos modais

**Estado atual: ❌ Aberto.** A auditoria confirma pelo outro lado: **ARCH-009** registra
que o componente-base compartilhado por todos os modais (Escape, focus trap, restauração
de foco) não tem cobertura de teste nenhuma, direta ou indireta.

**Critério de aceite:** teste garantindo que, ao fechar, o foco **retorna ao elemento
que abriu o modal**; que todo campo tem nome visível associado; e que erro de validação é
anunciado por leitor de tela.

### UX-R7 — Política única de cache/invalidação após mutation

**Estado atual: ❌ Aberto.**

**Problema:** os composables estão organizados, mas não há regra única de invalidação
depois de uma mutation. O sintoma é uma página exibir dado velho enquanto outra já
atualizou — falha silenciosa, sem erro em lugar nenhum.

**Critério de aceite:** política única e documentada de invalidação após mutation, e um
teste que prove que duas telas que leem o mesmo recurso não divergem depois de uma
escrita.

---

## Revisão de uso real — 2026-09-18 (primeiro uso local do app)

Roberto rodou o app localmente pela primeira vez: criou conta, importou um extrato real
(345 lançamentos, 02/01/2026 a 29/06/2026) e navegou. Os itens abaixo saíram desse uso,
não de auditoria automatizada. Ordem de execução acordada: UR-1 → UR-2 → UR-5 → UR-4.

### UR-1 — O painel diz "vazio" quando só o mês corrente está vazio

**Estado atual: ✅ Implementado.** PR #109 (`ff373f5`): `fetchLatestOccurredOn()` pergunta
pela última data registrada quando o mês corrente volta vazio, e o estado vazio passa a
dizer até quando vai o histórico, com atalho para os relatórios.

**Problema:** `dashboard.vue:181` busca apenas o mês corrente. Depois de importar 345
lançamentos de janeiro a junho, o painel (em setembro) mostrou *"Nenhum lançamento neste
mês ainda"*. Tecnicamente correto e funcionalmente uma mentira: o usuário conclui que a
importação falhou. Foi exatamente a conclusão do Roberto.

**Critério de aceite:** quando o mês corrente não tem lançamentos mas existem lançamentos
em outros meses, o estado vazio diz quantos existem e em que período, e oferece navegação
até eles. Teste cobrindo os dois casos: banco realmente vazio × mês corrente vazio com
histórico.

### UR-2 — Importação aceita extrato sem conta de destino

**Estado atual: ✅ Implementado.** PR #111 (`c7277cb`): `account_id` obrigatório em
`ImportsController#create` e `#confirm`, e a tela de importação oferece cadastrar a conta
na hora quando não existe nenhuma.

**Problema:** as 345 transações importadas ficaram com `account_id` nulo, e o usuário
tinha 0 contas cadastradas. Saldo por conta, patrimônio e a rastreabilidade de origem
(ver FIN-008) nascem quebrados, sem nenhum aviso no momento do import.

**Critério de aceite:** a importação não conclui sem conta de destino — ou exige a
seleção, ou oferece criar a conta no próprio fluxo. Teste que prove que não é possível
gravar lote de import com `account_id` nulo.

### UR-3 — Categorização automática cobriu 2% do extrato real

**Estado atual: ❌ Aberto. Precisa de investigação antes de virar tarefa.**

**Problema:** das 345 transações importadas, 338 ficaram sem categoria (97%). O
categorizador (fuzzy + regras locais, `auto_categorizer_service.rb`) acertou 7. Hipótese
a confirmar: as categorias semeadas no cadastro não casam com o vocabulário real do
extrato. Sem categoria, orçamento e relatórios por natureza ficam vazios mesmo com meio
ano de dados no banco.

**Critério de aceite:** medir a taxa de acerto contra o extrato real do Roberto antes de
mudar qualquer regra, e definir a meta de cobertura. Decisão de arquitetura já tomada:
fuzzy + regras local, não ML.

### UR-4 — "Primeiros Passos" no painel, substituindo o onboarding órfão

**Estado atual: 🟡 Implementado no painel; a tela órfã continua no repo.**
`components/ui/FirstSteps.vue` entrega o bloco com barra de progresso e as quatro etapas
marcadas pelos dados reais. Apagar `pages/onboarding.vue` e `useOnboarding.ts` ficou
pendente de confirmação explícita — nenhuma rota chega neles, então não há efeito para o
usuário.

**Problema:** `pages/onboarding.vue` existe, funciona (cria conta, categoria da meta e
orçamento do mês via `useOnboarding`) e tem teste — mas **nenhuma rota leva até ele**.
`useAuth.ts:33` manda direto para `/dashboard` depois do cadastro. O usuário novo cai num
painel vazio sem orientação nenhuma. Além disso, o onboarding promete o que o app não
faz: *"Conecte sua conta bancária"* (não existe Open Finance) e *"Importamos seu extrato
da B3"* logo acima de um aviso dizendo que isso chega em breve.

**Decisão:** o bloco de Primeiros Passos no painel substitui a tela de onboarding —
é retomável, não bloqueia, mostra progresso e ocupa com utilidade o espaço vazio. A
lógica de criar meta + orçamento é aproveitada; a tela órfã é aposentada.

**Critério de aceite:** bloco no topo do painel com barra de progresso ("1 de 4
concluídos · 25%"), etapas marcadas a partir dos dados que já existem (nunca de estado
inventado), cada item abrindo o modal correspondente, e opção de ocultar com a escolha
lembrada. Itens: (1) cadastrar primeira conta, (2) cadastrar cartões de crédito,
(3) registrar carteira de investimentos, (4) definir primeiro objetivo financeiro.
Nenhum texto promete conexão bancária ou importação B3.

### UR-5 — As ações rápidas existem, mas estão rotuladas como busca

**Estado atual: ✅ Implementado.** PR #113 (`1936bd6`): menu "Criar" no topo da sidebar
com lançamento, conta, cartão e investimento, cada um abrindo modal por cima da tela.

**Problema:** `CommandPalette.vue` já oferece Novo Lançamento, Nova Carteira/Cartão,
Aporte em Investimentos, Nova Categoria e Novo Portador, com atalhos ⌘K, `/` e `k`. O
acionador visível (`AppTopbar.vue:21`) é uma barra de busca com lupa: *"Buscar comandos,
páginas, lançamentos…"*. Ninguém clica em "Buscar" para cadastrar um cartão — o Roberto
usou o app e não encontrou. A sidebar (`AppSidebar.vue`) só tem links de navegação,
nenhum acionador de criação.

**Critério de aceite:** botão "+ Criar" em destaque no topo da sidebar, abrindo as mesmas
ações já registradas na paleta (sem reimplementar). Modal por cima, contexto preservado.
Esc e clique externo já funcionam em `BaseModal.vue` (linhas 11 e 72) — o que falta neles
é teste, coberto pelo ARCH-009.

### UR-6 — Cadastro não confirma nada

**Estado atual: 🟡 Parcial.** O UR-4 resolveu a metade "sabe o que fazer em seguida": o
painel do recém-cadastrado tem os Primeiros Passos. Falta a metade "recebido por nome" —
`useAuth.ts` continua navegando em silêncio.

**Problema:** `useAuth.ts:33` faz login automático após o cadastro e navega para
`/dashboard` sem nenhuma confirmação — sem toast, sem mensagem. A tela troca e o usuário
não sabe se a conta foi criada. O login automático em si é escolha deliberada e comum; o
defeito é o silêncio somado a um painel vazio como destino.

**Critério de aceite:** o usuário recém-cadastrado é recebido por nome e sabe o que fazer
em seguida. Atendido pelo UR-4 se o destino passar a ser o painel com Primeiros Passos.

### UR-7 — Cartão de crédito é primeira classe no domínio, não no banco

**Estado atual: ✅ Decidido em 2026-09-18, sem tarefa aberta imediata.**

**Contexto:** levantada a dúvida de separar cartão de crédito em entidade própria, por ser
central no Brasil e ter funcionalidades específicas. Levantamento do código: o cartão
**já** é tratado de forma específica — `accounts` tem `saldo_fatura_atual`,
`pagamento_minimo`, `juros_rotativo_am`, `juros_rotativo_aa` e `iof_projetado`;
`Account::DEBT_FIELDS` e o scope `with_debt_data` existem só para ele; `transactions` já
tem `installment_number`/`installment_total`; `Category` tem a natureza
`cartao_parcelamento`; e há `ModalEditarCartao.vue` ("Dados de dívida do cartão").

**Decisão:** manter cartão na tabela `accounts` e tratá-lo como primeira classe no domínio
e na interface. Separar em tabela própria obrigaria FK polimórfica ou dupla — 16 arquivos
entre `app/` e `spec/` referenciam `account_id`, e `Transaction belongs_to :account` — sem
nenhum campo que não caiba numa coluna de `accounts`.

**O que falta de fato para o cartão brasileiro** (nenhum exige tabela nova): dia de
fechamento e de vencimento (sem eles não se sabe em qual fatura a compra cai), limite
total e disponível, e a fatura como agrupamento com ciclo, vencimento e status. A entidade
ausente é **fatura**, não cartão — se um dia valer criar tabela, é essa.

---

## Bugs conhecidos (achados em auditoria, não silenciar)

### `investimentos.vue` — header com valores hardcoded, não calculados

**Estado atual: ✅ Resolvido.** Commit `905d8f1` (2026-07-28) — novo
`PortfolioValueChip` usa `portfolio.total_cost` real do backend e exibe chip
neutro de variação (sem `current_price`/histórico, a variação não é inventada).

**Encontrado em:** auditoria de paridade visual do redesign (sessão de
2026-07-27, branch `sprint-1-onboarding-usabilidade`).

**Problema:** o header de `pages/investimentos.vue` mostrava "R$ 187.400" (total) e
"+14,2%" (variação) como texto fixo no template — não eram derivados de
`investments`/`portfolio` (dados reais do usuário).

---

### `orcamento.vue` — `spentRatio ?? 0` conflate "sem orçamento" com "0% gasto"

**Encontrado em:** code review do plano do Sprint 2 (sessão de 2026-07-28, branch
`sprint-1-onboarding-usabilidade`), aceito como risco conhecido antes do Green e
ainda não endereçado.

**Problema:** `budgetSpentRatio()` (`composables/useBudgetKpis.ts`) retorna `null`
corretamente quando `allocated <= 0` (sem orçamento definido), mas
`pages/orcamento.vue:118` faz `budgetSpentRatio(...) ?? 0` antes de passar pro
`InstrumentReadout`. Resultado: uma categoria sem limite definido mas com gasto
lançado (`spent > 0`, `allocated = 0`) mostra a mesma barra "0% gasto" de uma
categoria realmente zerada — visualmente indistinguíveis.

**Prioridade:** baixa-média — não é dado incorreto (matemática está certa), mas é
ambiguidade visual num critério que o usuário precisa distinguir rápido no
dia a dia (orçamento zerado vs. orçamento inexistente).

**Critério de aceite:** `InstrumentReadout` (ou `orcamento.vue`) trata o `null` de
`budgetSpentRatio` como estado distinto de "0%" — ex: badge/texto "sem orçamento
definido" em vez de barra vazia — em vez de forçar `?? 0`.

---

### `configuracoes.vue` — a página inteira usa tokens CSS que não existem

**Encontrado em:** triagem da revisão de PM (sessão de 2026-09-15), confirmado por
leitura direta do CSS.

**Problema:** `pages/configuracoes.vue` referencia seis custom properties — `--ink`,
`--ink-3`, `--rule`, `--space-3`, `--space-4`, `--space-5` — e **nenhuma das seis está
definida** em `assets/css/tokens.css`, em `main.css`, ou em qualquer outro lugar de
`apps/klipper-web`. Não são tokens legados de um tema antigo que ainda resolvem: são
variáveis indefinidas, então cada `var(--ink)` cai no valor herdado/inicial. A paleta
real do projeto usa outros nomes (`--t1`..`--t4` para texto, `--bd`/`--bd2` para régua,
`--r`/`--r-sm` para raio).

**Prioridade:** média — medindo a adesão aos tokens página a página, `configuracoes.vue`
é a **única** exceção do app inteiro: 1 token real contra 10 indefinidos, enquanto as
outras 12 páginas com estilo vão de 8 a 51 tokens reais e **zero** indefinidos. É o
último resto da Fatia 3 do redesign náutico (ver `docs/design/ROADMAP_REDESIGN_KLIPPER.md`):
a tela não acompanha mudança de tema nenhuma e pode já estar visualmente quebrada sem
ninguém ter olhado.

**Critério de aceite:** os seis usos mapeados para tokens reais de `tokens.css`, com
revisão visual da tela; nenhuma `var(--*)` indefinida restante no arquivo.

---

### `dashboard.vue` — chip de alerta acumulado colado no número mensal

**Encontrado em:** correção do falso-positivo do alerta de reembolso (sessão de
2026-09-15). Criado pela própria correção e registrado no mesmo dia.

**Problema:** `coverage_pct` é do mês de referência, mas `alert` passou a comparar
blocos acumulados (ver Lacuna 4). Em `pages/dashboard.vue:116` os dois dividem o mesmo
chip, então um mês em que o convênio ainda não pagou exibe "0% coberto" **sem** destaque
de alerta. O comportamento está correto — é exatamente o falso-positivo que foi removido
— mas a leitura sugere que o alarme está quebrado.

**Prioridade:** baixa-média — mesma família do `?? 0` acima: matemática certa, leitura
ambígua. Não corrompe dado nem decisão.

**Critério de aceite:** o dashboard distingue as duas escalas — ex: o chip referencia a
janela ("cobertura acumulada abaixo da média") em vez de colar no número do mês, ou um
mês sem reembolso ganha rótulo próprio ("aguardando reembolso") em vez de 0% cru.

---

## Backlog priorizado de execução (produto + segurança, auditorias 2026-07-27 a 2026-07-29)

> Roadmap único — não existe roadmap de produto e roadmap de segurança em
> paralelo. Cada item carrega duas etiquetas independentes: **Categoria**
> (Segurança/Financeiro/UX/Observabilidade/Arquitetura) e **Prioridade**
> (P0/P1/P2). **Sprint** é a ordem de execução real e é campo separado da
> Prioridade — um P1 pode rodar antes de um P0 se desbloquear os demais
> (caso de OBS-1). Atualizar a coluna Status a cada sessão que tocar um
> destes itens — este backlog é vivo.

**IDs de segurança:** os achados da auditoria de segurança de 2026-07-29 têm
ID técnico próprio (`H1`, `M3`, `L7`...) documentado em
[`docs/security/audit-2026-07-29.md`](docs/security/audit-2026-07-29.md) —
esse arquivo é um **snapshot imutável**, não editar para refletir progresso.
No roadmap, cada achado ganha um ID próprio de backlog (`SEC-01`...`SEC-16`,
namespace único, sem colidir com IDs de auditorias futuras) e a coluna
**Origem** aponta de volta para o ID técnico — é o de-para entre os dois
documentos. Os 10 achados de severidade Low (`L1`-`L10`, robustez de baixo
risco) são agrupados por tema em 3 itens (`SEC-14`/`SEC-15`/`SEC-16`) para não
inflar a tabela — os IDs individuais continuam existindo, só que no arquivo
de auditoria, não aqui.

Domínios **Arquitetura** e **Performance**: nenhum achado aberto confirmado
nesta rodada — não incluídos abaixo para não inventar item sem evidência.

### Visão geral

| ID | Categoria | Origem | Prioridade | Risco | Valor | Esforço | Owner | Status | Sprint | Source | Validação |
|----|---|---|:---:|:---:|:---:|:---:|---|:---:|:---:|---|---|
| OBS-1 | Observabilidade | Manual Audit (roadmap original) | P1 | Baixo | Alto | M | DevOps | **Done** | **0** | User Request | QA (dry-run) + Produção |
| FIN-1 | Financeiro | Manual Audit (roadmap original) | **P0** | Alto | Muito alto | L | Backend | **Done** | 1 | Manual Audit | Automatizado + Fixture |
| SEC-03 | Segurança | H1 | **P0** | Alto | Alto | M | Backend | **Done** | 1 | Security Audit | **PoC (request spec)** + Automatizado |
| SEC-04 | Segurança | H2 | **P0** | Alto | Alto | M | Backend | **Done** | 1 | Security Audit | **PoC (request spec)** + Automatizado |
| SEC-05 | Segurança | H3 | **P0** | Alto | Alto | M | Backend | **Done** | 1 | Security Audit | **PoC (request spec)** + Automatizado |
| FIN-2 | Financeiro | Manual Audit (roadmap original) | P1 | Médio | Alto | M | Backend | **Done** | 2 | Manual Audit | Automatizado + Fixture |
| UX-1 | UX | Manual Audit (roadmap original) | P1 | Médio | Alto | S | Frontend | **Done** | 2 | Manual Audit | Automatizado + Manual |
| SEC-06 | Segurança | H4 | P2 | Baixo | Baixo | S | Backend | **Done** | 2 | Security Audit | Decisão + bump de gem |
| SEC-14 | Segurança | L1+L2+L4+L5 | P2 | Baixo | Baixo | M | Backend | **Done** | 2 | Security Audit | RSpec (erro por linha) + teste manual |
| SEC-01 | Segurança | Manual Audit (roadmap original) | P1 | Médio | Alto | L | Backend | **Done** | 3 | Manual Audit | Automatizado + Manual |
| UX-2 | UX | Manual Audit (roadmap original) | P1 | Baixo | Médio | S | Frontend | **Done** | 3 | Manual Audit | Manual |
| SEC-07 | Segurança | M1 | P1 | Médio | Médio | S | Backend | **Done** | 3 | Security Audit | RSpec (token_version pós-troca) |
| SEC-08 | Segurança | M2 | P1 | Médio | Médio | M | Backend | **Done** | 3 | Security Audit | Teste manual (throttle) + RSpec |
| SEC-09 | Segurança | M3 | P1 | Baixo | Médio | XS | Backend | **Done** | 3 | Security Audit | Teste manual (redirect HTTPS) |
| SEC-02 | Segurança | Manual Audit (roadmap original) | P2 | Baixo | Médio | M | Backend | **Done** | 4 | Manual Audit | Decisão registrada |
| SEC-10 | Segurança | M4 | P2 | Baixo | Baixo | XS | Backend | **Done** | 4 | Security Audit | `bundler-audit` limpo |
| SEC-11 | Segurança | M5 | P2 | Baixo | Baixo | S | Frontend | **Done** | 4 | Security Audit | `npm audit` limpo |
| SEC-12 | Segurança | M6 | P2 | Baixo | Médio | S | Frontend | **Done** | 4 | Security Audit | Decisão registrada |
| SEC-13 | Segurança | M7 | P2 | Baixo | Médio | S | DevOps | **Done** | 4 | Security Audit | Revisão de permissões do workflow |
| SEC-15 | Segurança | L7+L8+L9 | P2 | Baixo | Baixo | S | DevOps | **Done** | 4 | Security Audit | Revisão manual + Dependabot ativo |
| SEC-16 | Segurança | L3+L6+L10 | P2 | Baixo | Baixo | S | Backend | **Done** | 4 | Security Audit | RSpec (timing) + teste manual |
| FIN-3 | Financeiro | Bug Report | P2 | Baixo | Baixo | S | Frontend | **Done** | 5 | Bug Report | Automatizado |
| UX-3 | UX | Manual Audit (roadmap original) | P2 | Baixo | Baixo | XS | Frontend | **Done** | 5 | Manual Audit | Manual |
| UX-4 | UX | Manual Audit (roadmap original) | P2 | Baixo | Baixo | S | Frontend | **Done** | 5 | Manual Audit | Manual |
| UX-5 | UX | Manual Audit (roadmap original) | P2 | Baixo | Baixo | XS | Frontend | **Done** | 5 | Manual Audit | Manual/Decisão |
| SEC-17 | Segurança | M8 | P1 | Médio | Médio | M | Backend | **Done** | 6 | Security Audit | **PoC (request spec)** + Automatizado |
| SEC-18 | Segurança | L11 | P2 | Baixo | Baixo | XS | Frontend/Backend | **Done** | 6 | Security Audit | Decisão registrada |
| SEC-19 | Segurança | Pós-merge (cookie não-httpOnly) | P2 | Baixo | Médio | S | Frontend/Backend | **Done** | 7 | User Request | Console sem violações de CSP + regressão manual |
| SEC-20 | Segurança | Pós-merge (rastreabilidade de import/export) | P2 | Baixo | Médio | M | Backend | **Done** | 7 | User Request | RSpec (log gerado) + revisão de performance |
| SEC-21 | Segurança | Strix scan (white-box, 2026-08-20) | P3 | Nenhum | Baixo | S | Backend | **Done** | 8 | Strix (auto-pentest) | Benchmark manual (achado original refutado) |
| SEC-22 | Segurança | Strix scan (white-box, 2026-08-20) | P2 | Baixo | Baixo | S | Backend | **Done** | 8 | Strix (auto-pentest) | RSpec |
| SEC-23 | Segurança | Strix scan (white-box, 2026-08-20) | P4 | Nenhum | Nenhum | — | Backend | **Done** (revertido) | 8 | Strix (auto-pentest) | RSpec (regressão de UX evitada) |
| SEC-24 | Segurança | `npm audit` (drift pós-SEC-11) | P2 | Baixo | Baixo | XS | Frontend | **Done** | 8 | Manual Audit | `npm audit` limpo (não-breaking) |
| SEC-25 | Segurança | `bundler-audit` (drift pós-SEC-10) | P2 | Baixo | Baixo | XS | Backend | **Done** | 8 | Manual Audit | `bundler-audit` limpo |

**Progresso**

```
Total   ██████████  100%  (34/34 done)
P0      ██████████  100%  (4/4 done)
P1      ██████████  100%  (9/9 done)
P2      ██████████  100%  (19/19 done)
P3+P4   ██████████  100%  (2/2 done)   — SEC-21/SEC-23, achados refutados/revertidos do Strix
```

`SEC-15` fechado (2026-08-15): `RAILS_ALLOWED_HOSTS` configurado no Render pelo
usuário. `SEC-19`/`SEC-20` fechados (2026-08-20) — CSP restritiva e trilha de
auditoria de import/export, backlog Sprint 7 pedido pelo usuário pós-merge.
`OBS-1` fechado (2026-08-20) — `environment: production` confirmado via API do
Vercel: todo deployment originado de push em `main` sai com `target:
"production"` e alias nos domínios de produção (`klipper.quebec.com.br`
incluso); branches do Dependabot corretamente saem como preview (`target:
null`). `SEC-21`-`SEC-25` (Sprint 8) abertos e fechados em 2026-08-20 a partir
de um scan white-box do Strix (`usestrix/strix`, agente autônomo de pentest)
contra `apps/klipper-api` e `apps/klipper-web`. Dos 5 achados que entraram no
backlog, só **3 se confirmaram reais** (`SEC-22` CSV injection, `SEC-24`/
`SEC-25` drift de dependência) — `SEC-21` (ReDoS) foi **refutado**: minha
primeira "confirmação" com benchmark tinha um bug (`Timeout.timeout` sem
`require "timeout"`, `NameError` mascarado de timeout), reteste rigoroso não
reproduziu nada. `SEC-23` (`member_id` fora da assinatura do SEC-17) era real
mas o fix inicial (implementado e revertido no mesmo dia) quebrava a
correção manual de portador em `importar.vue` — o campo é editável por
design, não deveria ter sido tratado como os outros 5 campos imutáveis do
`RowSigner`. Um 6º achado do Strix (JWT de 30 dias) foi descartado de saída
por já ser o `SEC-02`, com risco aceito documentado. Ver as entradas
individuais abaixo pra detalhe de cada investigação.

**Smoke test de produção passou (2026-08-15)** — validação end-to-end pós
cadeia de fixes de deploy (`CORS_ORIGINS`, `RAILS_ALLOWED_HOSTS`,
`NUXT_PUBLIC_API_URL`, ver [`docs/operations/matriz-erros.md`](docs/operations/matriz-erros.md)):
`/api/v1/health` 200, preflight CORS liberado pro domínio custom, `klipper.quebec.com.br`
e `klipper-app.vercel.app` redirecionando corretamente pra `/login` sem sessão,
Painel autenticado com 10/10 chamadas de API em 200 batendo em
`klipper-api.onrender.com` (não mais `localhost`), navegação Painel → Transações
sem erros de console. Confiança agora inclui confirmação externa via browser real,
não só env var + teste unitário.

### Sprint 0 — Observabilidade primeiro

Ativar o agente de relatório **antes** de começar a mexer em código —
qualquer mudança feita a partir daqui já entra no histórico/tendência do
sistema de auditoria automática, em vez de nascer sem rastro.

**OBS-1 [P1 · Risco Baixo · Valor Alto · Owner DevOps · Source: User Request · Status: Done]** — Agente de relatório
estruturado construído em 2026-07-29, não commitado nem ativado.
- **Onde:** `.github/workflows/{agent-pr-review,agent-full-report}.yml`, `.github/claude-prompts/`, `.github/scripts/`, `reports/`, `docs/adrs/` — todos untracked.
- **Dependências:** nenhuma técnica; requer decisão do usuário sobre commitar.
- **Critério de aceite (execução, não desenho):**
  1. ✅ Commit dos arquivos já criados.
  2. ✅ Secret `CLAUDE_CODE_OAUTH_TOKEN` configurado no repo (2026-08-15, confirmado via `gh secret list`).
  3. ✅ GitHub → Settings → Actions: "Allow GitHub Actions to create and approve pull requests" habilitado (2026-08-15).
  4. ✅ `environment: production` nos Deployments do Vercel↔GitHub — confirmado (2026-08-20) via API do Vercel (`get_project`/`list_deployments` no projeto `klipper`, team `robertos-projects-ecea69db`): o deployment mais recente (`dpl_EVLDky4JCgerodRM3vjr1xftebRQ`, origem `githubCommitRef: "main"`) tem `target: "production"`, `state: READY`, e alias inclui `klipper.quebec.com.br`; o padrão se repete em todo deploy de `main` no histórico, enquanto branches do Dependabot saem corretamente como preview (`target: null`).
- **Validação:** `workflow_dispatch` de `agent-full-report.yml` em modo `fast` (QA/dry-run) → confirmar PR automático com `reports/` preenchido (produção).

### Sprint 1 — Segurança crítica + uso real

Os três achados de BOLA/IDOR abaixo (SEC-03/04/05) entram antes de qualquer
outra coisa: são P0, permitem que um usuário leia ou altere dado de outro
usuário, e três subsistemas independentes (orçamento, transações/
investimentos, importação) foram encontrados com o mesmo padrão de falha —
alta confiança de que é um problema sistêmico, não um caso isolado.

**SEC-03 [P0 · Risco Alto · Valor Alto · Owner Backend · Origem: H1 · Source: Security Audit · Status: Done]** — BOLA: `Budget` aceita `category_id` de outro usuário, exposto via `BudgetEngine#summary`.
- **Onde:** `app/controllers/api/v1/budgets_controller.rb` (`budget_params` sem revalidação) + `app/services/budget_engine.rb#summary` (linhas 25-27, expõe `category.name`/`icon`/`natureza` do FK não validado). Detalhe completo em [`docs/security/audit-2026-07-29.md#h1`](docs/security/audit-2026-07-29.md).
- **Critério de aceite (nesta ordem):**
  1. **PoC de reprodução cross-user** — request spec com 2 usuários: usuário A cria budget com `category_id` de uma categoria do usuário B; confirmar que `GET /budgets/summary` de A retorna `category_name`/`category_icon`/`natureza` de B. Isso confirma o problema é reproduzível e que nenhuma outra camada de proteção (ex: validação de model) já bloqueia o caso.
  2. Só então: revalidar `category_id` contra `current_user.categories` em `create`/`update` de `budgets_controller.rb`.
- **Validação:** RSpec (request spec do PoC vira o teste de regressão do fix).

**SEC-04 [P0 · Risco Alto · Valor Alto · Owner Backend · Origem: H2 · Source: Security Audit · Status: Done]** — BOLA: `Transaction`/`Investment` aceitam `account_id`/`category_id`/`member_id` de outro usuário.
- **Onde:** `app/controllers/api/v1/transactions_controller.rb#update` + `app/controllers/api/v1/investments_controller.rb#create`/`#update` (FKs de `transaction_params`/`investment_params` sem revalidação). Detalhe completo em [`docs/security/audit-2026-07-29.md#h2`](docs/security/audit-2026-07-29.md).
- **Critério de aceite (nesta ordem):**
  1. **PoC de reprodução cross-user** — request spec: usuário A edita uma transação/investimento próprio setando `account_id`/`member_id` de B; confirmar que o registro passa a aparecer nos totais da conta de B.
  2. Só então: revalidar cada FK contra `current_user.<associação>` em ambos os controllers.
- **Validação:** RSpec (request spec do PoC vira o teste de regressão do fix).

**SEC-05 [P0 · Risco Alto · Valor Alto · Owner Backend · Origem: H3 · Source: Security Audit · Status: Done]** — Mesmo padrão de BOLA no fluxo de importação (CSV/PDF).
- **Onde:** `app/controllers/api/v1/imports_controller.rb` → `CsvImportService`/`PdfImportService` → `BankImport::TransactionWriter#write!` (não valida `account_id`/`member_id` contra `@user`). Detalhe completo em [`docs/security/audit-2026-07-29.md#h3`](docs/security/audit-2026-07-29.md).
- **Critério de aceite (nesta ordem):**
  1. **PoC de reprodução cross-user** — request spec: usuário A importa um CSV informando `account_id` de B; confirmar que a transação é gravada contra a conta de B.
  2. Só então: validar `account_id`/`member_id` dentro de `BankImport::TransactionWriter#write!` (ponto único, reusado por CSV e PDF).
- **Validação:** RSpec (request spec do PoC vira o teste de regressão do fix).

**FIN-1 [P0 · Risco Alto · Valor Muito alto · Owner Backend · Source: Manual Audit · Status: Done]** — Import de PDF só cobria Itaú — Nubank/BTG sem adapter.
- **Onde:** `app/services/pdf_adapters/registry.rb` (`ADAPTERS = [ItauExtratoAdapter, ItauFaturaAdapter, NubankFaturaAdapter, BtgExtratoAdapter]`).
- **Impacto:** contas Nubank/BTG já cadastradas na família não importavam PDF — uso real bloqueado.
- **Dependências:** nenhuma. Desbloqueia UX-1.
- **Critério de aceite:** `NubankFaturaAdapter` e `BtgExtratoAdapter` registrados, com teste de parsing, PDFs de exemplo importam sem erro.
- **Validação:** RSpec com fixture de PDF real por banco.
- **Progresso:** `NubankFaturaAdapter` — parser de fatura (coluna única, ano inferido pela data de emissão), testado contra fixture real (`Modelo_Bancos/Nubank_2026-07-10.pdf`) e casos sintéticos (titular, seção "Pagamentos" sem titular, virada de ano). `BtgExtratoAdapter` — parser da seção "Conta corrente - Movimentação" do extrato de conta investimento (única seção do relatório equivalente a um ledger de lançamentos; as demais são posição de carteira), testado contra fixture real (`Modelo_Bancos/report_146828241.pdf`) e casos sintéticos; contorna um bug do PDF gerado pelo BTG (ToUnicode CMap incompleto mapeia a letra "a" minúscula como NUL em títulos/cabeçalhos — não afeta as linhas de dados).

### Sprint 2 — Importação e UX

**FIN-2 [P1 · Risco Médio · Valor Alto · Owner Backend · Source: Manual Audit · Status: Done]** — Import CSV exige colunas/formato fixo em português.
- **Onde:** `app/services/csv_import_service.rb` (`row["Data"]`/`row["Descrição"]`/`row["Valor"]`, `Date.strptime(..., "%d/%m/%Y")` hardcoded).
- **Impacto:** CSV de banco com nomes de coluna/formato de data diferente falha ou quebra.
- **Dependências:** nenhuma; roda em paralelo com FIN-1.
- **Critério de aceite:** CSV de pelo menos 2 formatos de exportação diferentes importa sem reformatação manual.
- **Validação:** RSpec com fixture por formato de CSV.

**UX-1 [P1 · Risco Médio · Valor Alto · Owner Frontend · Source: Manual Audit · Status: Done]** — Onboarding oferece 6 bancos como "conectáveis", só Itaú funciona; badges com letra hardcoded.
- **Onde:** `pages/onboarding.vue` (array `banks`, badges `label:'N'/'BTG'/...` em vez de `UiBankIcon`, já usado em `contas.vue`).
- **Dependências:** depende de FIN-1 estar concluído (lista de bancos ofertados deve refletir adapters reais).
- **Critério de aceite:** onboarding só lista como "conectável" banco com adapter implementado; badges usam `UiBankIcon`.
- **Validação:** teste de componente (Vitest) + conferência visual manual.

**SEC-06 [P2 · Risco Baixo · Valor Baixo · Owner Backend · Origem: H4 · Source: Security Audit · Status: Done]** — CVE `activestorage 8.1.3` (mitigado, não usado ativamente). Detalhe em [`docs/security/audit-2026-07-29.md#h4`](docs/security/audit-2026-07-29.md). **Critério de aceite:** bump para `>= 8.1.3.1` ou aceite de risco documentado. **Validação:** `bundler-audit` limpo para esta gem.

**SEC-14 [P2 · Risco Baixo · Valor Baixo · Owner Backend · Origem: L1+L2+L4+L5 · Source: Security Audit · Status: Done]** — Robustez de importação: exceção não tratada no parser de CSV (`ArgumentError` em `AmountParser`), exceção não tratada no `#preview` de PDF, sem limite de tamanho de arquivo, sem validação de magic bytes. Detalhe de cada achado em [`docs/security/audit-2026-07-29.md`](docs/security/audit-2026-07-29.md). **Critério de aceite:** os 4 achados corrigidos (rescue específico + limite de tamanho + checagem de magic bytes). **Validação:** RSpec com fixture inválida por achado + teste manual.

### Sprint 3 — Autenticação

**SEC-01 [P1 · Risco Médio · Valor Alto · Owner Backend · Source: Manual Audit]** · Status: Done — Não existe fluxo de recuperação de senha ("esqueci minha senha").
- **Onde:** `config/routes.rb`/`users_controller.rb` só tem troca de senha autenticada (exige `current_password`); sem mailer, sem token de reset, sem rota pública.
- **Impacto:** usuário que esquece a senha fica sem saída própria.
- **Dependências:** confirmar que há mecanismo de envio de e-mail configurado no Rails (ActionMailer/SMTP) antes de estimar — não verificado nesta rodada.
- **Critério de aceite:** usuário solicita reset por e-mail, recebe link com token de expiração curta, define nova senha sem precisar da antiga.
- **Validação:** RSpec (geração/expiração de token) + teste manual do fluxo de e-mail ponta a ponta.

**UX-2 [P1 · Risco Baixo · Valor Médio · Owner Frontend · Source: Manual Audit]** · Status: Done — Sessão expirada redireciona ao login silenciosamente, sem aviso.
- **Onde:** `composables/useApi.ts` (`onResponseError` no 401: zera token + `navigateTo('/login')`, sem toast).
- **Dependências:** nenhuma.
- **Critério de aceite:** usuário vê mensagem "sua sessão expirou" antes/ao ser redirecionado ao login.
- **Validação:** teste manual (forçar 401).

**SEC-07 [P1 · Risco Médio · Valor Médio · Owner Backend · Origem: M1 · Source: Security Audit]** · Status: Done — JWT não é revogado na troca de senha (`token_version` só incrementa no logout). Detalhe em [`docs/security/audit-2026-07-29.md#m1`](docs/security/audit-2026-07-29.md). **Critério de aceite:** `users_controller.rb#password` incrementa `token_version` também. **Validação:** RSpec (token emitido antes da troca deixa de ser aceito depois).

**SEC-08 [P1 · Risco Médio · Valor Médio · Owner Backend · Origem: M2 · Source: Security Audit]** · Status: Done — Ausência de rate limiting (`rack-attack` não presente) em `sign_in`/`sign_up`. Detalhe em [`docs/security/audit-2026-07-29.md#m2`](docs/security/audit-2026-07-29.md). **Critério de aceite:** `rack-attack` adicionado com throttle por IP e por e-mail nas duas rotas. **Validação:** teste manual (N tentativas bloqueadas) + RSpec.

**SEC-09 [P1 · Risco Baixo · Valor Médio · Owner Backend · Origem: M3 · Source: Security Audit]** · Status: Done — `force_ssl` desabilitado em produção (`config/environments/production.rb:25`). Detalhe em [`docs/security/audit-2026-07-29.md#m3`](docs/security/audit-2026-07-29.md). **Critério de aceite:** `config.force_ssl = true` habilitado (confirmar antes que não quebra o health check do proxy). **Validação:** teste manual (requisição HTTP redireciona para HTTPS).

### Sprint 4 — Hardening

**SEC-02 [P2 · Risco Baixo · Valor Médio · Owner Backend · Source: Manual Audit]** · Status: Done (risco aceito) — JWT sem refresh, só expiração fixa de 30 dias (`app/services/jwt_service.rb`, `EXPIRY = 30.days`). **Decisão (2026-07-30):** risco aceito documentadamente — uso solo atual não justifica a complexidade de refresh token/rotação. Revisitar este item antes de abrir a conta para multiusuário. **Validação:** decisão registrada no roadmap.

**SEC-10 [P2 · Risco Baixo · Valor Baixo · Owner Backend · Origem: M4 · Source: Security Audit · Status: Done]** — `loofah`/`rails-html-sanitizer` desatualizados — **hardening contínuo**. Detalhe em [`docs/security/audit-2026-07-29.md#m4`](docs/security/audit-2026-07-29.md). **Critério de aceite:** bump inicial (`loofah >= 2.25.2`, `rails-html-sanitizer >= 1.7.1`); depois disso, manutenção passa a ser automática via Dependabot — depende de SEC-15 corrigir a lacuna de ecossistema npm/bundler no `dependabot.yml` para não precisar reaparecer como item de roadmap a cada bump de rotina. **Validação:** `bundler-audit` limpo.

**SEC-11 [P2 · Risco Baixo · Valor Baixo · Owner Frontend · Origem: M5 · Source: Security Audit · Status: Done]** — Dependências npm vulneráveis em `klipper-web`/`quebec-web` (`tar` crítico, `shell-quote`/`svgo` altos) — **hardening contínuo**. Detalhe em [`docs/security/audit-2026-07-29.md#m5`](docs/security/audit-2026-07-29.md). **Critério de aceite:** `npm audit fix` (não-breaking) aplicado nos dois apps; bump breaking de `@nuxt/image` avaliado à parte; manutenção seguinte automática via Dependabot (mesma dependência de SEC-15 que SEC-10). **Validação:** `npm audit --production` limpo (ou só achados aceitos documentadamente).

**SEC-12 [P2 · Risco Baixo · Valor Médio · Owner Frontend · Origem: M6 · Source: Security Audit]** · Status: Done (risco aceito) — JWT em cookie não-`httpOnly` (`useApi.ts`, `useCookie`). Detalhe em [`docs/security/audit-2026-07-29.md#m6`](docs/security/audit-2026-07-29.md). **Decisão (2026-07-30):** risco aceito documentadamente — migrar para `httpOnly` tocaria login/logout/useApi/interceptors inteiro, esforço não justificado pelo perfil de uso solo atual. Revisitar antes de multiusuário. **Validação:** decisão registrada no roadmap.

**SEC-13 [P2 · Risco Baixo · Valor Médio · Owner DevOps · Origem: M7 · Source: Security Audit · Status: Done]** — Risco de prompt injection indireta (LLM01) em `agent-pr-review.yml` (repo público, PRs de fork processados por agente com Bash + `GH_TOKEN`). Detalhe em [`docs/security/audit-2026-07-29.md#m7`](docs/security/audit-2026-07-29.md). **Critério de aceite:** revisar escopo de permissões do `GH_TOKEN` para PRs de fork, ou restringir a `workflow_dispatch` manual para PRs externos. **Validação:** revisão manual da política de permissões do workflow.

**SEC-15 [P2 · Risco Baixo · Valor Baixo · Owner DevOps · Origem: L7+L8+L9 · Source: Security Audit · Status: Parcial (2/3)]** — Robustez de infraestrutura: `config.hosts` irrestrito, GitHub Actions pinadas por tag mutável, Dependabot sem ecossistema `npm`. Detalhe de cada achado em [`docs/security/audit-2026-07-29.md`](docs/security/audit-2026-07-29.md). **Critério de aceite:** os 3 achados corrigidos (`config.hosts` restrito ao domínio de produção; actions pinadas por SHA; `dependabot.yml` com entrada `npm` para `apps/klipper-web` e `apps/quebec-web`). **Feito (2026-07-30):** actions de `ci.yml`, `agent-pr-review.yml` e `agent-full-report.yml` pinadas por SHA de commit; `dependabot.yml` com entradas `npm` para `apps/klipper-web` e `apps/quebec-web`. **Feito (2026-08-14):** código de `config.hosts` implementado e commitado — `lib/allowed_hosts.rb` (`AllowedHosts.from_env`) + `config/environments/production.rb` lendo `RAILS_ALLOWED_HOSTS`; fail-open confirmado (hosts vazio não bloqueia nada), seguro de deployar mesmo antes da env var existir. **Feito (2026-08-15):** `RAILS_ALLOWED_HOSTS=klipper-api.onrender.com` configurado no dashboard do Render (klipper-api → Settings → Environment) pelo usuário. **Validação:** `spec/lib/allowed_hosts_spec.rb` verde + revisão manual + primeiro PR automático do Dependabot no ecossistema npm. (Não foi possível confirmar de fora via HTTP — o edge/Cloudflare do próprio Render intercepta Host header adulterado antes de chegar no Rails, mascarando o teste; confiança baseada em env var confirmada + cobertura de teste unitário.)

**SEC-16 [P2 · Risco Baixo · Valor Baixo · Owner Backend · Origem: L3+L6+L10 · Source: Security Audit · Status: Done]** — Robustez de aplicação: timing attack em `sign_in`, troca de e-mail sem reautenticação, Service Worker cacheando resposta financeira em disco. Detalhe de cada achado em [`docs/security/audit-2026-07-29.md`](docs/security/audit-2026-07-29.md). **Critério de aceite:** os 3 achados corrigidos (tempo constante em `sign_in`; `current_password` exigido para trocar e-mail; cache do Service Worker excluído das rotas `/api/v1/*` ou revisado). **Validação:** RSpec (timing + reauth) + teste manual (Service Worker).

### Sprint 5 — Polimento

**FIN-3 [P2 · Risco Baixo · Valor Baixo · Owner Frontend · Source: Bug Report · Status: Done]** — `orcamento.vue` — `budgetSpentRatio ?? 0` conflate "sem orçamento" com "0% gasto". Ver detalhe completo na seção do bug acima (critério de aceite já escrito lá). **Validação:** Vitest.

**UX-3 [P2 · Risco Baixo · Valor Baixo · Owner Frontend · Source: Manual Audit · Status: Done]** — 3 tokens de `tokens.css` ainda provisórios (`--ly2`, `--t4`, `--blt`, comentário "extrapolado"). **Decisão:** sem draft aprovado no repo para conferir os valores contra, optou-se por manter os valores como estão (já em uso em produção sem relato de problema) e apenas remover os comentários "extrapolado" que sinalizavam uma pendência inexistente. **Validação:** revisão manual do arquivo (`3b56b5f`).

**UX-4 [P2 · Risco Baixo · Valor Baixo · Owner Frontend · Source: Manual Audit · Status: Done]** — `KpiCard.vue`/`DebtAlarmBanner.vue` sem media query própria, dependem só do grid do pai colapsar. **Feito (1ª passada):** media query própria adicionada aos dois componentes. **Verificação visual (2ª passada, Chrome disponível):** o fix isolado era necessário mas insuficiente — achados adicionais, todos corrigidos:
- `AppSidebar.vue` tinha `display:flex` inline no `<nav>`, que por especificidade sempre vencia a regra `@media(max-width:768px){.shell-nav{display:none}}` em `main.css` — o sidebar nunca colapsava de fato no mobile (bug pré-existente, não introduzido por esta sessão). Regra movida para a classe `.shell-nav`.
- `.shell` (CSS Grid) e `.alarm-txt` (flexbox) sofriam "blowout": sem `min-width:0` explícito, itens de grid/flex não encolhem abaixo do conteúdo intrínseco mesmo em tracks `1fr`, estourando a viewport silenciosamente (`.shell` tem `overflow:hidden`, então nunca aparecia como scroll de página). Corrigido com `min-width:0` em `.shell-header`, `.shell-main` e `.alarm-txt`.
- `AppTopbar.vue` também estourava, independente do grid: bloco da marca reservava `var(--nav)` mesmo com sidebar oculto, e busca/botão "Lançamento" não encolhiam nem quebravam linha. Rótulos de texto (marca, busca, `⌘K`, "Lançamento") agora somem em mobile, mantendo só ícones.
- Corrigir o colapso do sidebar sem repor navegação teria deixado o mobile sem nenhuma forma de trocar de página — regressão funcional, não só visual. Achado o componente `MobileNav.vue` (barra inferior), já existente no repo mas nunca importado em nenhum layout e com tokens de cor legados (`--border`/`--ink-3`/`--accent`/`--space-2`, removidos de `tokens.css`). Decisão levada ao usuário via pergunta direta; escolhida a opção de terminar a integração: tokens remapeados para os atuais (`--bd`/`--t3`/`--t1`+`--brass`), rótulos alinhados aos do sidebar, componente conectado em `app.vue`.

Verificado visualmente em Chrome (~500px, abaixo do breakpoint de 768px): sidebar oculto, barra inferior fixa funcional (navegação entre as 5 rotas, indicador de item ativo, `padding-bottom` do conteúdo não sobrepõe a barra), topbar sem corte, `DebtAlarmBanner` sem clipping. Desktop (1400px) re-verificado sem regressão. 273/273 Vitest, `vue-tsc` sem novos erros vs. baseline. **Validação:** verificação visual manual (Chrome) + testes automatizados.

**UX-5 [P2 · Risco Baixo · Valor Baixo · Owner Frontend · Source: Manual Audit · Status: Done]** — `components/charts/PatrimonioTimeline.vue` órfão, com `MOCK_DATA`, não importado em nenhuma página. **Decisão do usuário:** implementar de verdade, com snapshot mensal daqui pra frente (sem fabricar histórico). **Feito:** não existia histórico real de patrimônio no schema — criada tabela `net_worth_snapshots` (migration + model + validações), `GET /api/v1/reports/net_worth` agora grava/atualiza (upsert) o snapshot do mês corrente a cada chamada, nova rota `GET /api/v1/reports/net_worth_history` (com filtro de período 3m/6m/1a/max) expõe a série para o frontend. `PatrimonioTimeline.vue` reescrito para consumir dados reais via `useReports`, com estado vazio explícito para quem ainda não acumulou ≥2 meses de snapshots (`v-show` em vez de `v-if` para não destruir o nó DOM do React island). Cobertura: 405/405 RSpec, 273/273 Vitest, `vue-tsc` sem novos erros vs. baseline, `npm run build` ok. **Validação:** testes automatizados (backend + frontend); sem histórico fabricado — o gráfico só populará com o uso real ao longo dos meses.

---

### Sprint 6 — Auditoria de segurança 2026-08-14 (plano de teste de regra de negócio)

Rodada focada em confirmar que toda regra de negócio financeira é processada
no backend (nunca confiada ao frontend) e que os endpoints seguem fechados.
Confirmou que `H1`/`H2`/`H3` (`SEC-03`/`04`/`05`) seguem corrigidos. Achado
novo, categoria não coberta na auditoria de 2026-07-29: dado financeiro
"processado" (linha de extrato já parseada) reenviado pelo cliente e aceito
sem revalidação contra o documento fonte. Detalhe completo em
[`docs/security/audit-2026-08-14.md`](docs/security/audit-2026-08-14.md).

**SEC-17 [P1 · Risco Médio · Valor Médio · Owner Backend · Origem: M8 · Source: Security Audit · Status: Done]** — `imports/confirm` não revalida `amount`/`description`/`occurred_on` contra o PDF original. `account_id`/`member_id` já são validados por posse (`SEC-05`), mas os valores financeiros da linha em si vinham direto de `params` sem vínculo ao `preview` que os gerou — um usuário podia capturar a resposta de `POST /imports/preview` e reenviar `POST /imports/confirm` com valores adulterados. **Feito:** `BankImport::RowSigner` (novo, `app/services/bank_import/row_signer.rb`) assina os 5 campos financeiros no `preview` via `Rails.application.message_verifier(:bank_import_row)` com TTL de 30min; `confirm` decodifica o token e persiste só os valores decodificados — qualquer campo solto reenviado pelo cliente é ignorado, não rejeitado (token ausente/adulterado/expirado é que gera erro de linha). **Validação:** PoC (request spec, `spec/requests/api/v1/imports_spec.rb`) reproduzindo a adulteração + regressão automatizada (`row_signer_spec.rb`, specs de `pdf_import_service` e request migrados).

**SEC-18 [P2 · Risco Baixo · Valor Baixo · Owner Frontend/Backend · Origem: L11 · Source: Security Audit · Status: Done]** — `pages/kira.vue` chama `POST /api/v1/kira/chat`, rota inexistente no backend (zero ocorrência em `routes.rb`/`app/controllers`; só resquício em `log/test.log`). Sem impacto de segurança (a chamada falhava com 404). **Feito:** removido o link "Kira" do `AppSidebar.vue` — a tela fica sem entrada de navegação até o backend ser implementado; `pages/kira.vue` não foi deletado. **Validação:** decisão registrada; sem regressão nos testes de frontend (274/274). **Revisto (2026-09-14):** decisão revertida — em vez de esperar o backend, a feature saiu. `pages/kira.vue` (385 linhas) deletado; era alcançável só digitando `/kira` na URL, sem link em `AppSidebar.vue` nem em `MobileNav.vue`, sem teste cobrindo e sem rota no backend. Recuperável em `git show 7461740:apps/klipper-web/pages/kira.vue` se Kira voltar ao escopo. **Validação:** 340/340 Vitest.

**SEC-19 [P2 · Risco Baixo · Valor Médio · Owner Frontend/Backend · Origem: pós-merge, cookie `klipper_token` não-`httpOnly` · Source: User Request · Status: Done]** — CSP restritiva para reduzir a superfície de XSS. O token JWT (`apps/klipper-web/composables/useApi.ts`) é lido em JS pelo cliente (não é `httpOnly`, por design — precisa montar o header `Authorization`), então um XSS hoje teria caminho livre pra roubar sessão; hoje não há vetor de XSS ativo conhecido (único `v-html` do frontend, em `MobileNav.vue`, renderiza ícone estático, não dado de usuário), mas CSP é defesa em profundidade pra esse cenário. **Escopo:** cabeçalho `Content-Security-Policy` (`script-src 'self'`, `style-src 'self' 'unsafe-inline'`, `connect-src 'self'`, `frame-ancestors 'none'`, `upgrade-insecure-requests`) — decidir se aplicado via `nitro`/middleware do Nuxt ou via proxy (Caddy local já existe como precedente). **Critério de aceite:** app funcional em uso normal, zero violação de CSP no console, sem quebrar recurso externo necessário (checar fontes, `@nuxt/image`, chamadas à API). **Feito (2026-08-20):** `server/middleware/csp.ts` (Nitro) — descartado o Caddyfile porque é só proxy local, não participa do deploy Vercel. Primeira versão com `script-src 'self'` puro quebrava a hidratação SSR do Nuxt (o próprio framework injeta `<script>window.__NUXT__=...</script>` inline); corrigido com nonce criptográfico por requisição (`server/plugins/csp-nonce.ts`, hook Nitro `render:html`), verificado manualmente batendo o nonce do header com o atributo `nonce=""` do script na mesma requisição via build de produção real. **Validação:** verificação manual (build de produção + curl, nonce conferido) + 302/302 Vitest.

**SEC-20 [P2 · Risco Baixo · Valor Médio · Owner Backend · Origem: pós-merge, rastreabilidade de import/export · Source: User Request · Status: Done]** — trilha de auditoria para operações em lote (`imports/confirm`, exports de relatório) que hoje não deixam registro de quem/quando/quantos-registros. **Escopo:** log enxuto (tabela nova ou reaproveitar padrão existente) para eventos `IMPORT_DATA`/`EXPORT_DATA` — timestamp, tipo, quantidade de registros afetados, status (sucesso/falha), checksum/hash do arquivo de origem; endpoint interno pra consulta do histórico. Entrada deve ser imutável (sem update/destroy exposto). **Critério de aceite:** toda importação/exportação gera 1 entrada de log, sem impacto perceptível na performance de upload/download. **Feito (2026-08-20):** tabela `audit_logs` sem `updated_at` (imutabilidade reforçada no schema) + `AuditLog#readonly?` (bloqueia update) + `before_destroy` levantando `ActiveRecord::ReadOnlyRecord`; `ImportsController` grava em `create`/`confirm` (sucesso e falha, com checksum SHA256 do CSV fonte quando aplicável); `ReportsController` grava via `after_action` nos 6 endpoints de relatório (só sucesso — `after_action` não dispara se a action levantar exceção, então falha de exportação não fica coberta hoje); `GET /api/v1/audit_logs` somente leitura, escopado por usuário. **Validação:** RSpec (RED confirmado antes do código) — 476/476 (443 prévios + 33 novos).

### Sprint 8 — Achados do scan Strix (white-box, 2026-08-20)

Rodada com `usestrix/strix` (agente autônomo de pentest) em modo white-box
(análise de código-fonte, sem alvo de rede — duas tentativas de black-box
contra a stack local falharam por instabilidade do sandbox do Strix ao
conectar na rede Docker do Klipper, não por problema no Klipper). Todos os
achados abaixo foram revisados manualmente contra o código antes de entrar
no backlog — um achado do Strix (JWT de 30 dias) foi descartado por
duplicar o `SEC-02` já decidido, e a severidade de `SEC-23` foi rebaixada
depois de confirmar uma camada de defesa já existente.

**SEC-21 [P3 · Risco Nenhum (refutado) · Valor Baixo · Owner Backend · Origem: Strix scan · Source: Strix (auto-pentest) · Status: Todo]** — ~~ReDoS nos 4 adapters de PDF~~. **Achado original refutado (2026-08-20).** O Strix reportou ReDoS via regex `\A...(.+?)\s+...\z`, com um PoC citando "15+ segundos" de travamento em 2000 caracteres — número nunca de fato executado (característica de LLM fabricando saída de benchmark plausível). Uma primeira verificação minha pareceu confirmar isso (linha de 500 chars "travando" >5s), mas o script tinha um bug: usava `Timeout.timeout` sem `require "timeout"`, gerando `NameError` (constante indefinida) que o `rescue` genérico capturou e reportou como timeout — falso positivo. Reteste rigoroso (`require "timeout"` correto, inputs adversariais de até 50.000 caracteres desenhados pra maximizar ambiguidade de backtracking) mostrou os 4 regex completando em <1ms em todos os casos — esperado, já que cada regex tem só **um** grupo lazy (`(.+?)`), não o padrão de quantificadores aninhados/sobrepostos que causa blowup exponencial de verdade; no máximo linear/quadrático, irrelevante pro tamanho de linha real de um PDF. **Mantido no backlog (P3, sem risco):** as guardas de tamanho de linha que já foram implementadas (~300-500 chars por adapter) não fazem mal — defesa em profundidade barata — mas não corrigem uma vulnerabilidade real, então não justificam esforço adicional. **O que É legítimo e foi mantido:** `MAX_PDF_PAGES`/timeout em `PdfImportService#preview` — ler milhares de páginas de PDF sem limite é gasto de recurso real, independente da questão do regex. **Lição registrada:** nunca aceitar "confirmei com benchmark" sem reexecutar o script na íntegra e conferir os requires — um `NameError` mascarado de timeout quase virou uma entrada permanente e incorreta no roadmap.

**SEC-22 [P2 · Risco Baixo · Valor Baixo · Owner Backend · Origem: Strix scan · Source: Strix (auto-pentest) · Status: Done]** — CSV Formula Injection: `CsvImportService#import_row` (`app/services/csv_import_service.rb:69-83`) não sanitiza células iniciadas com `=`, `+`, `-`, `@` antes de persistir `description`. Risco real hoje é limitado — não existe export de CSV no Klipper, o vetor exige o próprio usuário copiar dado pra planilha manualmente — mas é defesa em profundidade barata (OWASP CSV Injection). **Critério de aceite:** prefixar `'` em valores que começam com caractere-gatilho, antes de `TransactionWriter#write!`. **Feito (2026-08-20):** `sanitize_description` em `CsvImportService`, prefixa `'` nos 4 caracteres-gatilho. **Validação:** 5 specs novos (um por caractere-gatilho + caso negativo) — 488/488 RSpec verde.

**SEC-23 [P4 · Risco Nenhum (by design) · Valor Nenhum · Owner Backend · Origem: Strix scan · Source: Strix (auto-pentest) · Status: Done (revertido)]** — `member_id` fica fora do hash assinado pelo `RowSigner` (SEC-17) em `PdfImportService#serialize_row`/`#import_row`. **Fix inicial implementado e depois revertido (2026-08-20):** a primeira versão (assinar `member_id` como os outros 5 campos, travando no valor sugerido pelo preview) quebrava a tela de confirmação de import (`importar.vue:264`), onde o usuário corrige manualmente o portador auto-detectado antes de confirmar — o fix travava a escolha do usuário no valor da sugestão automática, ignorando silenciosamente a correção manual. **member_id é, por design, um campo editável pelo usuário** (diferente dos outros 5 campos, que são fato financeiro imutável rastreado ao PDF original) — não deveria ter sido tratado com o mesmo padrão do SEC-17. O risco real que o Strix apontou (cliente adulterando `member_id`) já era e continua coberto por `BankImport::TransactionWriter#write!:12` (valida posse contra `@user.members` — nunca permite atribuir a portador de outro usuário). **Validação:** revertido `serialize_row`/`import_row` ao comportamento original (com comentário explicando a decisão), teste de regressão do SEC-05 (cross-user `member_id` → erro "Portador inválido", 0 importado) restaurado, novo teste confirma que a correção manual do usuário é respeitada. 488/488 RSpec verde.

**SEC-24 [P2 · Risco Baixo · Valor Baixo · Owner Frontend · Origem: Manual Audit (`npm audit`, drift pós-SEC-11) · Source: Manual Audit · Status: Done]** — `npm audit` em `apps/klipper-web` mostra 8 vulnerabilidades (2 moderate, 6 high) — novas desde o último `npm audit fix` do SEC-11: `fast-uri` (high, host confusion via backslash), `js-yaml` (high, `CVE-2026-59870`, CPU quadrático em `!!omap`), `nanoid` (high, `GHSA-2v37-7h3g-55p8`, loop infinito com `size: 0` — é o achado que o Strix reportou como `CVE-2026-67213`, número não confirmado independentemente), `sharp`/libvips (high, múltiplos CVEs, requer bump breaking de `@nuxt/image`), `esbuild` (moderate, requer bump breaking de `@nuxt/fonts`). **Critério de aceite:** `npm audit fix` (não-breaking) resolve `fast-uri`/`js-yaml`/`nanoid`; bump breaking de `@nuxt/fonts`/`@nuxt/image` fica como decisão separada (mesmo padrão do SEC-11). **Feito (2026-08-20):** `npm audit fix` sem `--force` — `fast-uri` 3.1.4→3.1.5, `js-yaml` 4.3.0→4.3.1, `nanoid` 3.3.16→3.3.18; só `package-lock.json` mudou. Restam 5 achados (2 moderate `esbuild`, 3 high `sharp`) que exigem bump breaking — não cobertos aqui, ficam como item futuro se o usuário decidir encarar a quebra do `@nuxt/fonts`/`@nuxt/image`. **Validação:** `npm audit` confirma 8→5 (só os que exigem `--force`) + 302/302 Vitest + `npm run build` limpo, verificado de forma independente.

**SEC-25 [P2 · Risco Baixo · Valor Baixo · Owner Backend · Origem: Manual Audit (`bundler-audit`, drift pós-SEC-10) · Source: Manual Audit · Status: Done]** — gem `mail` em `2.9.0` (`Gemfile.lock`) tem advisory `GHSA-mvxr-6m87-mv2q` (medium — spoofing de endereço de e-mail via encoded-word RFC 2047 malformado), fix em `>= 2.9.1`. **Critério de aceite:** `bundle update mail`. **Feito (2026-08-20):** `mail` 2.9.0→2.9.1 (`net-imap` também bumpou como dependência transitiva, 0.6.4.1→0.6.6). **Validação:** `bundler-audit check` limpo.

---

## Fora de escopo deste roadmap (não confundir)

- Tema claro (dark-only hoje) — é backlog de design, não impacta a lógica financeira
- `/configuracoes` sem link de navegação — é ajuste de UI, resolver quando conveniente
- Autocomplete de bancos brasileiros (`@edusites/bancos-brasil` já instalado, não usado) — nice-to-have, não bloqueia nenhuma lacuna acima
- Aplicar `tabular-nums` fora do `.mono` — a regra **existe** (`main.css:37-42`, com
  `font-variant-numeric` e `font-feature-settings`) e está em uso em 13 arquivos; o que
  há é adesão opt-in, não ausência. Ajuste de UI, resolver quando conveniente
- Esteira operacional de reembolso de saúde (status Pago → Solicitado → Reembolsado/
  Glosado, protocolo, glosa, "contas a receber da saúde") — proposta pela revisão de PM
  de 2026-09-15 e **recusada no mesmo dia**. O dono desse domínio é o projeto
  Gestor-Reembolsos; o Klipper só quer o dinheiro (ver Lacuna 4 e a decisão de 2026-06-13
  que removeu a Fatia 6). Não reabrir sem decisão explícita em contrário

---

*Documento de referência para handoff com Claude Code. Gerado em 2026-07-06 a partir da
análise manual de fluxo de caixa, fixos x cartões, rotina x pontual, e prioridade de
quitação conduzida em julho/2026. Auditado em 2026-07-27 (leitura direta de código em
`apps/klipper-api` e `apps/klipper-web`, via agentes Explore em worktrees isoladas):
todas as 6 lacunas confirmadas como implementadas. As Lacunas 6 e 7 entraram depois, na
triagem da revisão de produto de 2026-09-15, e estão abertas — a frase acima cobre as
lacunas 1 a 5, que eram todas as que existiam naquela data.*
